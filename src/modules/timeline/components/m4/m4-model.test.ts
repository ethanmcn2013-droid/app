import assert from "node:assert/strict";
import test from "node:test";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { groupPlanNodes, planGroupKey, planCounts } from "@/modules/timeline/lib/plan-view";
import { buildM4Model, phoneRows } from "./m4-model";

type Item = { id: string; title: string; date?: string; state: "now" | "next" | "later" | "covered" };

function dto(items: Item[], today = "2026-07-16", extra: Partial<AudienceTimelineDto> = {}): AudienceTimelineDto {
  const states = ["covered", "now", "next", "later"] as const;
  return {
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "couple",
    publicationId: "preview",
    label: "Rowan & Ivy",
    lastUpdatedAt: "2026-07-15T10:00:00.000Z",
    today,
    sections: states
      .map((state) => ({ state, label: state, items: items.filter((i) => i.state === state).map((i) => ({ publicId: i.id, title: i.title, date: i.date, state: i.state })) }))
      .filter((s) => s.items.length > 0),
    ...extra,
  } as AudienceTimelineDto;
}

const plan: Item[] = [
  { id: "a", title: "Book the venue", date: "2026-01-10", state: "covered" },
  { id: "b", title: "Send save the dates", date: "2026-03-01", state: "later" },
  { id: "c", title: "Menu tasting", date: "2026-08-01", state: "now" },
  { id: "d", title: "Final numbers", date: "2026-09-05", state: "next" },
  { id: "e", title: "The day", date: "2026-10-03", state: "later" },
];

test("counts come from one place and add up", () => {
  const m = buildM4Model(dto(plan), { viewer: "owner", hiddenCount: 2, undatedCount: 1 });
  assert.equal(m.counts.total, 5);
  assert.equal(m.counts.done, 1);
  assert.equal(m.counts.passed, 1);
  assert.equal(m.counts.toCome, 3);
  assert.equal(m.counts.hidden, 2);
  assert.equal(m.counts.undated, 1);
  assert.match(m.progress.text, /^1 of 5/);
});

test("a past, open milestone reads as passed, never upcoming", () => {
  const m = buildM4Model(dto(plan), { viewer: "guest" });
  const b = m.marks.find((x) => x.id === "b");
  assert.equal(b?.state, "passed");
  assert.equal(m.marks[m.nextIndex]?.id, "c");
});

test("the last dated milestone is the final one and drives the countdown", () => {
  const m = buildM4Model(dto(plan), { viewer: "guest" });
  assert.equal(m.marks[m.finalIndex]?.id, "e");
  assert.equal(m.hero.big, "79");
});

test("an empty plan says so instead of inventing a date", () => {
  const m = buildM4Model(dto([]), { viewer: "owner" });
  assert.equal(m.empty, true);
  assert.equal(m.marks.length, 0);
});

test("phone list folds settled rows into one line", () => {
  const m = buildM4Model(dto(plan), { viewer: "guest" });
  const folded = phoneRows(m, false, false);
  assert.equal(folded[0]?.kind, "done");
  const open = phoneRows(m, true, false);
  assert.ok(open.filter((r) => r.kind === "row").length >= folded.filter((r) => r.kind === "row").length);
});

test("editor groups: a past open milestone is never under Later", () => {
  const node = { audienceState: "later" as const, targetDate: "2026-03-01" };
  assert.equal(planGroupKey(node), "later");
  assert.equal(planGroupKey(node, "2026-07-16"), "late");
  const groups = groupPlanNodes(
    [{ id: "x", title: "x", sortOrder: 0, hidden: false, ...node }] as never,
    "2026-07-16",
  );
  assert.equal(groups.find((g) => g.key === "later")?.nodes.length ?? 0, 0);
  assert.equal(groups.find((g) => g.key === "late")?.nodes.length, 1);
});

test("editor counts: hidden excludes not going ahead", () => {
  const counts = planCounts([
    { hidden: true, audienceState: "cancelled" },
    { hidden: true, audienceState: "later" },
    { hidden: false, audienceState: "covered" },
  ] as never);
  assert.equal(counts.hidden, 1);
});

const finishedOpen: Item[] = [
  { id: "p1", title: "Kick-off", date: "2026-02-01", state: "covered" },
  { id: "p2", title: "Draft", date: "2026-03-01", state: "later" },
  { id: "p3", title: "Review", date: "2026-04-01", state: "later" },
  { id: "p4", title: "Sign-off", date: "2026-05-01", state: "next" },
  { id: "p5", title: "Launch", date: "2026-05-20", state: "now" },
];

test("after the final date with open milestones: never says done or complete", () => {
  const m = buildM4Model(dto(finishedOpen, "2026-07-16", { audienceKind: "module" }), { viewer: "owner" });
  assert.equal(m.after, true);
  assert.equal(m.counts.done, 1);
  assert.equal(m.counts.passed, 4);
  assert.notEqual(m.hero.big, "Done");
  assert.equal(m.hero.big, "Ended");
  assert.equal(m.hero.unit2, "20 May 2026");
  assert.doesNotMatch(m.completeLine, /complete/i);
  assert.equal(m.completeLine, "Ended 20 May · 1 of 5 done · 4 dates passed");
  assert.match(m.progress.text, /^1 of 5 /);
});

test("after the final date with everything ticked off: done and complete agree", () => {
  const m = buildM4Model(dto(finishedOpen.map((i) => ({ ...i, state: "covered" as const })), "2026-07-16", { audienceKind: "module" }), { viewer: "owner" });
  assert.equal(m.after, true);
  assert.equal(m.counts.done, 5);
  assert.equal(m.counts.passed, 0);
  assert.equal(m.hero.big, "Done");
  assert.equal(m.completeLine, "All 5 milestones are complete.");
  assert.match(m.progress.text, /^5 of 5 /);
});
