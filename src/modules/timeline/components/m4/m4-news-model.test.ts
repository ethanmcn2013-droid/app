import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import type { GuestNewsProgress } from "@/modules/timeline/server/guest-news";
import {
  changedLine,
  NEWS_COPY,
  offerLine,
  REVIEW_NEWS_STATES,
  reviewFollowers,
  reviewMoves,
  reviewNewsOffers,
  reviewNewsState,
  reviewProgress,
  sendLabel,
  sendLine,
  stillNews,
  type ReviewAnswers,
} from "./m4-news-model";

const TODAY = "2026-07-16";
const node = (id: string, title: string, date: string | null, over: Partial<EffectiveNode> = {}): EffectiveNode => ({
  id, title, projectSlug: "plan", workspaceSlug: "ws", status: "next", targetDate: date, sourceTargetDate: date, sortOrder: 1, lane: "Next",
  audienceState: "next", sourceAudienceState: "next", audienceStateOverride: null, hidden: false, laneOverride: null, labelOverride: null,
  dateOverride: null, dateOverrideMode: "inherit", source: "manual", driftDetected: false, updatedAt: new Date("2026-07-16T08:00:00.000Z"), ...over,
});
const NODES = [
  node("venue", "Venue booked", "2026-03-14"), node("reply", "Reply by", "2026-08-13"), node("dress", "The dress", "2026-08-20"),
  node("cake", "Cake tasting", "2026-09-12"), node("day", "The big day", "2027-06-05"),
];
const SEEN = ["venue", "reply", "cake", "day"];
const plan = { planName: "Spring party", today: TODAY, followers: 42 };
const review = (say: string | null, followers = 42) => reviewNewsOffers(say, { ...plan, followers, nodes: NODES, visibleIds: SEEN });
const progress = (over: Partial<GuestNewsProgress>): GuestNewsProgress => ({ recipientCount: 42, sent: 0, notSent: 0, skipped: 0, waiting: 0, ...over });

test("the bar says what guests now see and asks about the right number of people", () => {
  const [offer] = review("news");
  assert.deepEqual(offerLine(offer), { now: "Guests now see 13 August for Reply by.", ask: "Tell the 42 people following?" });
  assert.equal(offerLine({ ...offer, recipientCount: 1 }).ask, "Tell the 1 person following?");
  assert.equal(offerLine(review("news-photos")[0]).now, "Guests can see the photos now.");
  assert.equal(sendLabel(42), "Send to 42 people");
  assert.equal(sendLabel(1), "Send to 1 person");
});

test("the email shown is the server's own wording", () => {
  const [offer] = review("news");
  assert.equal(offer.subject, "Reply by is now 13 August");
  assert.equal(offer.body, "Spring party has a new date. Reply by moved from 6 August to 13 August.");
  assert.equal(offer.linkLabel, "See the timeline");
  const server = readFileSync(new URL("../../server/guest-news.ts", import.meta.url), "utf8");
  assert.match(server, /import \{ newsMessage, NEWS_VIEW_LABEL \} from "@\/modules\/timeline\/lib\/guest-news-message"/);
});

test("a finished send is said truthfully, whatever came of it", () => {
  const done = (over: Partial<GuestNewsProgress>) => sendLine({ count: 42, state: "done", progress: progress(over) });
  assert.deepEqual(done({ sent: 42 }), { line: "Sent to 42 people.", note: null });
  assert.equal(done({ sent: 40, notSent: 2 }).line, "Sent to 40. 2 did not go through.");
  assert.equal(done({ sent: 41, skipped: 1 }).line, "Sent to 41 people.");
  assert.match(done({ sent: 41, skipped: 1 }).note ?? "", /^1 was left out/);
  assert.equal(done({ notSent: 42 }).line, "None of the emails went through.");
  assert.equal(done({ notSent: 1 }).line, "The email did not go through.");
  assert.equal(done({ skipped: 42 }).line, "No emails were sent.");
  // Never "sent" while some are still to go, or when nobody knows.
  assert.equal(sendLine({ count: 42, state: "going", progress: null }).line, "Sending to 42 people…");
  assert.deepEqual(sendLine({ count: 42, state: "stalled", progress: progress({ sent: 30, waiting: 12 }) }), { line: "Sent to 30 so far.", note: "The other 12 will go within a day." });
  assert.equal(sendLine({ count: 42, state: "stalled", progress: progress({ waiting: 42 }) }).line, "Still waiting to go.");
  assert.equal(sendLine({ count: 1, state: "lost", progress: null }).line, "On its way to 1 person.");
});

test("a changed email or count says so, and that nothing went", () => {
  const [offer] = review("news");
  assert.equal(changedLine(offer, { ...offer, recipientCount: 41 }), "41 people are following now. Nothing has been sent yet.");
  assert.equal(changedLine(offer, { ...offer, recipientCount: 1 }), "1 person is following now. Nothing has been sent yet.");
  assert.match(changedLine(offer, { ...offer, body: "Other" }), /^The email has changed.*Nothing has been sent yet\.$/);
});

test("an offer goes as soon as its date moves on, is removed or is kept from guests", () => {
  const [offer] = review("news");
  const seen = new Set(SEEN);
  const without = (over: Partial<EffectiveNode>) => NODES.map((other) => (other.id === "reply" ? { ...other, ...over } : other));
  assert.equal(stillNews(offer, NODES, seen), true);
  assert.equal(stillNews(offer, without({ targetDate: "2026-08-20" }), seen), false);
  assert.equal(stillNews(offer, without({ hidden: true }), seen), false);
  assert.equal(stillNews(offer, NODES, new Set(["cake"])), false);
  assert.equal(stillNews(review("news-photos")[0], NODES, new Set()), true);
});

test("review offers only dates guests see, and nothing without followers", () => {
  assert.deepEqual(review("news-many").map((offer) => offer.nodeId), ["reply", "cake", "day"]);
  assert.deepEqual(review(null), []);
  assert.deepEqual(review("news-made-up"), []);
  assert.deepEqual(review("news-none", reviewFollowers("news-none", 42)), []);
  assert.equal(review("news-one", reviewFollowers("news-one", 42))[0].recipientCount, 1);
  for (const say of REVIEW_NEWS_STATES) assert.equal(reviewNewsState(say), say);
});

test("moving a date in review makes the offer the server would, and an undo leaves none", () => {
  const moved = (id: string, date: string) => NODES.map((other) => (other.id === id ? { ...other, targetDate: date } : other));
  const offers = (nodes: readonly EffectiveNode[], answers: ReviewAnswers = new Map(), followers = 42) =>
    reviewMoves({ ...plan, followers, before: NODES, nodes, visibleIds: new Set(SEEN), seenIds: SEEN, answers });
  const [offer] = offers(moved("reply", "2026-08-27"));
  assert.equal(offer.body, "Spring party has a new date. Reply by moved from 13 August to 27 August.");
  assert.deepEqual(offers(NODES), []);
  assert.deepEqual(offers(moved("dress", "2026-08-27")), [], "a private date is never news");
  assert.deepEqual(offers(moved("reply", "2026-08-27"), new Map(), 0), []);
  const answer = (sent: boolean): ReviewAnswers => new Map([["reply", { sent, fromDate: "2026-08-13", toDate: "2026-08-27" }]]);
  assert.deepEqual(offers(moved("reply", "2026-08-27"), answer(false)), []);
  assert.deepEqual(offers(NODES, answer(false)), [], "taking back a move nobody was told about is not news");
  assert.match(offers(NODES, answer(true))[0].body, /moved from 27 August to 13 August/, "taking back one they were told about is");
});

test("review sends add up to everyone", () => {
  for (const say of [null, ...REVIEW_NEWS_STATES]) for (const count of [1, 42]) {
    const { sent, notSent, skipped, waiting } = reviewProgress(say, count);
    assert.equal(sent + notSent + skipped + waiting, count, `${say} ${count}`);
  }
});

test("the copy is plain: dates, people following, no exclamation marks", () => {
  for (const line of Object.values(NEWS_COPY)) assert.doesNotMatch(line, /!|milestone|subscriber|recipient|notif|queue/i, line);
});

test("only the owner's press sends, only what is on screen, and review calls no server", () => {
  const hook = readFileSync(new URL("../../app/plan/[projectSlug]/_components/use-news-offer.ts", import.meta.url), "utf8");
  const view = readFileSync(new URL("./m4-news-offer.tsx", import.meta.url), "utf8");
  const page = readFileSync(new URL("../../app/plan/[projectSlug]/page.tsx", import.meta.url), "utf8");
  // One call to send, with the key of the email on screen, and never from an effect.
  assert.equal(hook.split("sendGuestNewsAction(").length - 1, 1);
  assert.match(hook, /review \? await reviewSend\(shown\) : await sendGuestNewsAction\(workspaceSlug, shown\.id, shown\.key\)/);
  for (const effect of hook.match(/useEffect\([\s\S]*?\}, \[[^\]]*\]\)/g) ?? []) assert.doesNotMatch(effect, /send|Action/);
  // Two presses sit between the bar and an email: the bar opens the email, and only the sheet sends it.
  assert.equal(view.split("news.send)").length - 1, 1);
  assert.doesNotMatch(view.slice(view.indexOf("<section"), view.indexOf("</section>")), /news\.send\b/);
  assert.match(hook, /if \(review\) \{[\s\S]{0,160}\} else \{\s+const result = await dismissGuestNewsAction/);
  assert.match(hook, /review \? reviewFollow\(result\.recipientCount\) : follow\(/);
  // Offers are read only for an owner who may email people.
  assert.match(page, /: owns && !archived && shared \? await readGuestNews\(workspace\.slug, sharedPage\?\.publicationId\) : \[\];/);
  assert.match(readFileSync(new URL("../../app/plan/[projectSlug]/_components/m4-owner-view.tsx", import.meta.url), "utf8"), /live: shared && canChange,/);
});

test("the bar never shows to a guest, and stays still under reduced motion", () => {
  const css = readFileSync(new URL("./m4-news-offer.module.css", import.meta.url), "utf8");
  assert.match(css, /\[data-m4\]\[data-viewer="guest"\] ~ \.bar \{ display: none; \}/);
  assert.match(css, /@keyframes newsIn \{ from \{ opacity: 0; transform: translateY\(8px\); \} \}/);
  assert.match(css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)")), /\.bar \{ animation: none; \}/);
});
