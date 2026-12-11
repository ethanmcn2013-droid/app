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

// ── Optional milestone details: time, place and a note for guests ─────────

type Presentation = { final?: boolean; forYou?: boolean; note?: string; time?: string; place?: string };

function withDetails(details: Record<string, Presentation>, today = "2026-07-16", extra: Partial<AudienceTimelineDto> = {}): AudienceTimelineDto {
  const base = dto(plan, today, extra);
  return {
    ...base,
    sections: base.sections.map((s) => ({
      ...s,
      items: s.items.map((i) => (details[i.publicId] ? { ...i, presentation: details[i.publicId] } : i)),
    })),
  } as AudienceTimelineDto;
}

test("plans without details are unchanged: no time, no place, no detail line", () => {
  const m = buildM4Model(dto(plan), { viewer: "guest" });
  assert.equal(m.panel.time, null);
  assert.equal(m.panel.place, null);
  assert.ok(m.marks.every((x) => x.time === null && x.place === null && x.detail === null));
  if (m.band.kind === "rows") assert.ok(m.band.rows.every((r) => r.detail === null));
});

test("the day panel takes the final milestone's time and place", () => {
  const m = buildM4Model(withDetails({ e: { time: "14:00", place: "The Orchard · Ballinvale" } }), { viewer: "guest" });
  assert.equal(m.panel.time, "Ceremony at 2pm");
  assert.equal(m.panel.place, "The Orchard · Ballinvale");
  assert.match(m.panel.mapsHref ?? "", /query=The%20Orchard/);
  assert.match(m.hero.heroDate, /· 2pm$/);
  assert.match(m.calendar?.copyText ?? "", /2pm, The Orchard · Ballinvale$/);
  assert.match(m.marks[m.finalIndex]!.sr, /ceremony at 2pm, at The Orchard · Ballinvale/);
});

test("the final milestone's place wins over the old plan-wide place, which stays the fallback", () => {
  const old = { presentation: { place: "Old Mill · Kilbride", address: "Old Mill, Kilbride", locationConsent: true } } as Partial<AudienceTimelineDto>;
  const fallback = buildM4Model(withDetails({}, "2026-07-16", old), { viewer: "guest" });
  assert.equal(fallback.panel.place, "Old Mill · Kilbride");
  assert.match(fallback.panel.mapsHref ?? "", /Old%20Mill%2C%20Kilbride/);
  const own = buildM4Model(withDetails({ e: { place: "The Orchard · Ballinvale" } }, "2026-07-16", old), { viewer: "guest" });
  assert.equal(own.panel.place, "The Orchard · Ballinvale");
  assert.match(own.panel.mapsHref ?? "", /The%20Orchard/);
});

test("a flagged final milestone, not the last dated one, leads the panel", () => {
  const m = buildM4Model(withDetails({ d: { final: true, time: "18:30", place: "Town hall" }, e: { time: "09:00", place: "Elsewhere" } }), { viewer: "guest" });
  assert.equal(m.marks[m.finalIndex]?.id, "d");
  assert.equal(m.panel.time, "Ceremony at 6:30pm");
  assert.equal(m.panel.place, "Town hall");
});

test("other milestones carry their time and place on their row, before the note", () => {
  const m = buildM4Model(withDetails({ c: { time: "12:30", place: "The kitchen", note: "Bring your appetite." } }), { viewer: "guest" });
  const mark = m.marks.find((x) => x.id === "c")!;
  assert.equal(mark.time, "12:30pm");
  assert.equal(mark.detail, "12:30pm · The kitchen");
  assert.equal(m.band.kind, "rows");
  if (m.band.kind !== "rows") return;
  const row = m.band.rows.find((r) => r.id === "c")!;
  assert.equal(row.detail, "12:30pm · The kitchen");
  assert.equal(row.note, "Bring your appetite.");
  assert.match(row.sr, /12:30pm · The kitchen\. Bring your appetite\.$/);
  const phone = phoneRows(m, false, false).find((r) => r.kind === "row" && r.mark.id === "c");
  assert.ok(phone && phone.kind === "row" && phone.sub?.includes("12:30pm · The kitchen · Bring your appetite."));
});

test("a For you note shows where Master 4 shows it, to guests and the owner alike", () => {
  const details = { d: { forYou: true, note: "Reply using the card in your invitation." } };
  const guest = buildM4Model(withDetails(details), { viewer: "guest" });
  const owner = buildM4Model(withDetails(details), { viewer: "owner" });
  for (const m of [guest, owner]) {
    assert.equal(m.forYou[0]?.note, "Reply using the card in your invitation.");
    assert.equal(m.band.kind, "rows");
    if (m.band.kind === "rows") assert.equal(m.band.rows.find((r) => r.id === "d")?.note, "Reply using the card in your invitation.");
  }
  assert.equal(guest.fyWord, "For you");
  assert.equal(owner.fyWord, "For guests");
  // A done milestone's note is not repeated in its spoken line.
  const done = buildM4Model(withDetails({ a: { note: "Old news." } }), { viewer: "guest" });
  assert.doesNotMatch(done.marks.find((x) => x.id === "a")!.sr, /Old news/);
});

test("a custom follow pitch from the old settings is kept", () => {
  const m = buildM4Model(withDetails({}, "2026-07-16", { presentation: { pitch: "Hear when the photos are up." } } as Partial<AudienceTimelineDto>), { viewer: "guest" });
  assert.equal(m.follow.pitch, "Hear when the photos are up.");
});
