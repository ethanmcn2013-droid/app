import assert from "node:assert/strict";
import test from "node:test";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import { copyText } from "@/lib/copy-text";
import {
  countLine,
  differenceLine,
  differencesLine,
  newLinkLine,
  REVIEW_SHARE_STATES,
  reviewSharedPage,
  reviewShareState,
  SHARE_COPY,
  shareRows,
  shareStatusOf,
  type ShareRow,
} from "./share-model";

const TODAY = "2026-07-16";
const NOW = new Date("2026-07-16T08:00:00.000Z");

const node = (id: string, title: string, date: string | null, over: Partial<EffectiveNode> = {}): EffectiveNode => ({
  id, title, projectSlug: "plan", workspaceSlug: "ws", status: "next", targetDate: date, sourceTargetDate: date, sortOrder: 1, lane: "Next",
  audienceState: "next", sourceAudienceState: "next", audienceStateOverride: null, hidden: false, laneOverride: null, labelOverride: null,
  dateOverride: null, dateOverrideMode: "inherit", source: "manual", driftDetected: false, updatedAt: NOW, ...over,
});
const NODES = [
  node("cake", "Cake tasting", "2026-08-12"),
  node("flowers", "Flowers", null),
  node("venue", "Venue booked", "2026-03-14"),
  node("band", "Band", "2026-09-01", { hidden: true }),
  node("tent", "Tent", "2026-09-02", { audienceState: "cancelled" }),
  node("invites", "Invitations sent", "2026-08-01"),
];
const review = (say: string | null, shared = false) =>
  reviewSharedPage(say, { shared, visibleNodeIds: ["cake", "invites", "venue"], nodes: NODES, today: TODAY, publicationId: "page" });

test("the sheet lists the plan's own dates by day, without removed or cancelled ones", () => {
  const rows = shareRows(NODES, new Set(["cake", "band"]));
  assert.deepEqual(rows.map((row) => [row.id, row.visible]), [["venue", false], ["invites", false], ["cake", true], ["flowers", false]]);
});

test("the count line says what guests get and what stays with the owner", () => {
  const rows = (shown: number, own: number): ShareRow[] =>
    Array.from({ length: shown + own }, (_, at) => ({ id: String(at), title: "A date", date: null, visible: at < shown }));
  assert.equal(countLine(rows(5, 3), false), "Guests will see 5 dates. 3 are just for you.");
  assert.equal(countLine(rows(1, 1), false), "Guests will see 1 date. 1 is just for you.");
  assert.equal(countLine(rows(4, 0), true), "Guests see all 4 dates.");
  assert.equal(countLine(rows(1, 0), true), "Guests see 1 date.");
  assert.equal(countLine(rows(0, 4), false), "Guests will see no dates yet.");
  assert.equal(countLine(rows(0, 4), true), "Guests see no dates.");
});

test("a page whose link has ended is not called shared", () => {
  assert.equal(shareStatusOf(null), "private");
  assert.equal(shareStatusOf({ state: "draft", hasWorkingLink: false }), "private");
  assert.equal(shareStatusOf({ state: "published", hasWorkingLink: true }), "on");
  assert.equal(shareStatusOf({ state: "published", hasWorkingLink: false }), "no-link");
  assert.equal(shareStatusOf({ state: "unpublished", hasWorkingLink: false }), "off");
});

test("a new link says who stays, and never invents a number", () => {
  assert.equal(newLinkLine(42), "The old link stops working. The 42 people following stay with you.");
  assert.equal(newLinkLine(1), "The old link stops working. The 1 person following stays with you.");
  assert.equal(newLinkLine(0), "The old link stops working.");
  assert.equal(newLinkLine(null), "The old link stops working. Anyone following stays with you.");
});

test("a difference is said from both sides", () => {
  const base = { nodeId: "cake", kind: "changed", pageTitle: "Cake tasting", pageDate: "2026-08-05", planTitle: "Cake tasting", planDate: "2026-08-12" } as const;
  assert.deepEqual(differenceLine(base, TODAY), { title: "Cake tasting", text: "Guests see 5 August. You have 12 August." });
  assert.equal(differenceLine({ ...base, pageDate: base.planDate, pageTitle: "Cake" }, TODAY).text, "Guests see it as Cake.");
  assert.equal(differenceLine({ ...base, pageTitle: "Cake", planDate: null }, TODAY).text, "Guests see Cake, 5 August. You have no day.");
  assert.equal(differenceLine({ ...base, pageDate: base.planDate }, TODAY).text, "Its details have changed.");
  assert.deepEqual(differenceLine({ ...base, kind: "gone", planTitle: null, planDate: null }, TODAY), {
    title: "Cake tasting", text: "Guests still see this. It is not on your timeline any more.",
  });
  assert.deepEqual(differenceLine({ nodeId: "", kind: "countdown", pageTitle: "Wedding day", pageDate: "2026-08-05", planTitle: null, planDate: null }, TODAY), {
    title: "The countdown", text: "Guests count down to 5 August, but no date they can see is on that day. Updating the page stops that count.",
  });
  assert.equal(differencesLine(1), "1 date differs from the shared page");
  assert.equal(differencesLine(2), "2 dates differ from the shared page");
});

test("review mode reaches every state the sheet has", () => {
  const reached = new Set(REVIEW_SHARE_STATES.map((say) => shareStatusOf(review(say))));
  assert.deepEqual([...reached].sort(), ["no-link", "off", "on", "private"]);
  assert.equal(reviewShareState("share-made-up"), null);
  assert.equal(reviewShareState(undefined), null);
  assert.equal(shareStatusOf(review(null, true)), "on");
  assert.equal(shareStatusOf(review("share-private", true)), "private", "the address wins over the plan");
  assert.deepEqual(review("share-empty").visibleNodeIds, []);
  assert.equal(review("share-cannot-show").canCopyLink, false);
  assert.equal(review("share-ends").linkEndsOn, "2027-10-01");
  assert.equal(review("share-older").olderLinks.length, 1);
  assert.deepEqual(review("share-differs").differences.map((row) => [row.nodeId, row.pageDate, row.planDate]), [
    ["invites", "2026-07-25", "2026-08-01"], ["cake", "2026-08-12", "2026-08-12"],
  ]);
});

test("the copy is plain: dates, no exclamation marks, no publishing words", () => {
  for (const line of Object.values(SHARE_COPY)) assert.doesNotMatch(line, /!|milestone|publish|revoke|rotate|token/i, line);
});

test("a copy that is refused, or has nothing to copy, says so", async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const written: string[] = [];
  const clipboard = { writeText: async (value: string) => { written.push(value); } };
  Object.defineProperty(globalThis, "navigator", { value: { clipboard }, configurable: true });
  try {
    assert.equal(await copyText("one"), true);
    assert.equal(await copyText(Promise.resolve("two")), true);
    assert.equal(await copyText(Promise.resolve(null)), false);
    clipboard.writeText = async () => { throw new Error("refused"); };
    assert.equal(await copyText("three"), false);
    assert.deepEqual(written, ["one", "two"]);
  } finally {
    if (before) Object.defineProperty(globalThis, "navigator", before);
    else Reflect.deleteProperty(globalThis, "navigator");
  }
});
