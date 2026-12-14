/**
 * The news offer, the pure half: its words, how a finished send is put, and
 * review mode's invented offers. No DOM, no actions, and safe in the browser.
 */

import { newsMessage, NEWS_VIEW_LABEL } from "@/modules/timeline/lib/guest-news-message";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import type { GuestNewsOffer, GuestNewsProgress } from "@/modules/timeline/server/guest-news";

export const NEWS_COPY = {
  see: "See the email",
  notNow: "Not now",
  subject: "Subject",
  whole: "This is the whole email. It goes to each person separately.",
  unsubscribe: "Unsubscribe",
  sending: "Sending…",
  done: "Done",
  close: "Close",
  gone: "There is nothing left to tell them.",
  goneHelp: "The date went back, or guests can no longer see it. Nothing was sent.",
  mayClose: "You can close this. It carries on.",
  failed: "That did not go through. Try again. Nobody gets the email twice.",
  notSaved: "That did not save. Try again.",
} as const;

const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

/** The bar: what guests now see, and the question. */
export function offerLine(offer: GuestNewsOffer): Readonly<{ now: string; ask: string }> {
  return {
    now: offer.kind === "photos" || !offer.toDay ? "Guests can see the photos now." : `Guests now see ${offer.toDay} for ${offer.title}.`,
    ask: `Tell the ${people(offer.recipientCount)} following?`,
  };
}

export const sendLabel = (count: number): string => `Send to ${people(count)}`;
export const sheetTitle = (count: number): string => `Tell the ${people(count)} following`;

/** Nothing was sent, because this is no longer what the owner was looking at. */
export function changedLine(before: GuestNewsOffer, after: GuestNewsOffer): string {
  const same = before.subject === after.subject && before.body === after.body;
  return same
    ? `${people(after.recipientCount)} ${after.recipientCount === 1 ? "is" : "are"} following now. Nothing has been sent yet.`
    : "The email has changed, so read it again. Nothing has been sent yet.";
}

/** A send the owner has pressed. `lost`: it is on its way, and nobody can say how far it got. */
export type NewsSend = Readonly<{ count: number; state: "going" | "done" | "stalled" | "lost"; progress: GuestNewsProgress | null }>;

/** "Sent to 42 people." or "Sent to 40. 2 did not go through." */
export function sendLine({ count, state, progress }: NewsSend): Readonly<{ line: string; note: string | null }> {
  if (state === "lost") return { line: `On its way to ${people(count)}.`, note: null };
  const { sent, notSent, skipped, waiting } = progress ?? { sent: 0, notSent: 0, skipped: 0, waiting: count };
  if (state === "going") return { line: `Sending to ${people(count)}…`, note: sent > 0 ? `${sent} sent so far.` : null };
  if (state === "stalled") {
    return sent > 0
      ? { line: `Sent to ${sent} so far.`, note: `The other ${waiting} will go within a day.` }
      : { line: "Still waiting to go.", note: waiting === 1 ? "The email will go within a day." : "The emails will go within a day." };
  }
  const note = [
    notSent > 0 ? (notSent === 1 ? "It is not sent again, in case it arrived." : "They are not sent again, in case some arrived.") : "",
    skipped > 0 ? `${skipped} ${skipped === 1 ? "was" : "were"} left out, because they stopped following or the news changed.` : "",
  ].filter(Boolean).join(" ") || null;
  if (notSent === 0) return { line: sent > 0 ? `Sent to ${people(sent)}.` : "No emails were sent.", note };
  return { line: sent > 0 ? `Sent to ${sent}. ${notSent} did not go through.` : notSent === 1 ? "The email did not go through." : "None of the emails went through.", note };
}

/**
 * False when a date has moved on, or gone from guests, since the offer was
 * read. The page catches up after a save; until then the old news is not shown.
 */
export function stillNews(offer: GuestNewsOffer, nodes: readonly EffectiveNode[], visibleIds: ReadonlySet<string>): boolean {
  const node = offer.nodeId === null ? undefined : nodes.find((other) => other.id === offer.nodeId);
  return !node || (!node.hidden && node.targetDate === offer.toDate && visibleIds.has(node.id));
}

// ── Review mode: every follower and every send here is invented ────────────

/** Each opens the page with an offer. Most change how the send goes. */
export const REVIEW_NEWS_STATES = [
  "news", "news-one", "news-many", "news-photos", "news-none",
  "news-changed", "news-gone", "news-failed", "news-slow", "news-not-sent", "news-left-out", "news-stalled", "news-lost", "news-keep-failed",
] as const;
export type ReviewNewsState = (typeof REVIEW_NEWS_STATES)[number];

export const reviewNewsState = (say: string | null | undefined): ReviewNewsState | null =>
  REVIEW_NEWS_STATES.find((state) => state === say) ?? null;

type ReviewPlan = Readonly<{ planName: string; today: string; followers: number }>;

function reviewOffer(plan: ReviewPlan, about: Readonly<{ nodeId: string | null; title: string; fromDate: string | null; toDate: string | null }>): GuestNewsOffer {
  const kind = about.nodeId === null ? "photos" : "date";
  const id = `review-${about.nodeId ?? "photos"}-${about.fromDate}-${about.toDate}`;
  return {
    ...about,
    ...newsMessage({ kind, planName: plan.planName, title: about.title, fromDate: about.fromDate, toDate: about.toDate, today: plan.today }),
    id, kind, recipientCount: plan.followers, linkLabel: NEWS_VIEW_LABEL, key: `${id}-${plan.followers}`,
  };
}

/** How many people review mode says are following. */
export const reviewFollowers = (say: string | null | undefined, usual: number): number =>
  say === "news-none" ? 0 : say === "news-one" ? 1 : usual;

/** The offers the address asks for: dates guests see, as if each had just moved by a week. */
export function reviewNewsOffers(
  say: string | null | undefined,
  plan: ReviewPlan & Readonly<{ nodes: readonly EffectiveNode[]; visibleIds: readonly string[] }>,
): readonly GuestNewsOffer[] {
  const state = reviewNewsState(say);
  if (!state || plan.followers === 0) return [];
  if (state === "news-photos") return [reviewOffer(plan, { nodeId: null, title: plan.planName, fromDate: null, toDate: null })];
  const weekBefore = (date: string) => new Date(Date.parse(`${date}T00:00:00Z`) - 7 * 86_400_000).toISOString().slice(0, 10);
  return plan.nodes
    .flatMap((node) => (node.targetDate && node.targetDate >= plan.today && !node.hidden && plan.visibleIds.includes(node.id) ? [{ ...node, targetDate: node.targetDate }] : []))
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate))
    .slice(0, state === "news-many" ? 3 : 1)
    .map((node) => reviewOffer(plan, { nodeId: node.id, title: node.title, fromDate: weekBefore(node.targetDate), toDate: node.targetDate }));
}

/** An offer already answered in this review, by date. */
export type ReviewAnswers = ReadonlyMap<string, Readonly<{ sent: boolean; fromDate: string | null; toDate: string | null }>>;

/** The dates moved on this screen, offered as the server would offer them: undone is not news. */
export function reviewMoves(
  plan: ReviewPlan & Readonly<{ before: readonly EffectiveNode[]; nodes: readonly EffectiveNode[]; visibleIds: ReadonlySet<string>; seenIds: readonly string[]; answers: ReviewAnswers }>,
): readonly GuestNewsOffer[] {
  if (plan.followers === 0) return [];
  return plan.nodes.flatMap((node) => {
    const start = plan.before.find((other) => other.id === node.id);
    if (!start || !node.targetDate || node.hidden || !plan.seenIds.includes(node.id) || !plan.visibleIds.has(node.id)) return [];
    const answer = plan.answers.get(node.id);
    const fromDate = answer ? answer.toDate : start.targetDate;
    const takenBack = answer && !answer.sent && node.targetDate === answer.fromDate;
    if (node.targetDate === fromDate || takenBack) return [];
    return [reviewOffer(plan, { nodeId: node.id, title: node.title, fromDate, toDate: node.targetDate })];
  });
}

/** How a send ends in review. */
export function reviewProgress(say: ReviewNewsState | null, count: number): GuestNewsProgress {
  const missed = Math.min(say === "news-not-sent" ? 2 : say === "news-left-out" ? 1 : say === "news-stalled" ? 12 : 0, count);
  return {
    recipientCount: count,
    sent: count - missed,
    notSent: say === "news-not-sent" ? missed : 0,
    skipped: say === "news-left-out" ? missed : 0,
    waiting: say === "news-stalled" ? missed : 0,
  };
}
