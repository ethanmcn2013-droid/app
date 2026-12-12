import assert from "node:assert/strict";
import test from "node:test";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { groupPlanNodes, planGroupKey, planCounts } from "@/modules/timeline/lib/plan-view";
import { countDates } from "@/lib/dates/date-count";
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

test("counts equal countDates for one fixture", () => {
  const rows = plan.map((item) => ({ date: item.date, done: item.state === "covered" }));
  const m = buildM4Model(dto(plan), { viewer: "owner", undatedCount: 1 });
  const { total, done, passed, toCome } = m.counts;
  assert.deepEqual({ total, done, passed, toCome }, countDates(rows, "2026-07-16"));
  // A school year: a date behind us has passed, and that counts as done.
  const school = buildM4Model(dto(plan, "2026-07-16", { audienceKind: "module", presentation: { calAll: true } } as never), { viewer: "guest" });
  assert.deepEqual(
    { total: school.counts.total, done: school.counts.done, passed: school.counts.passed, toCome: school.counts.toCome },
    countDates(rows, "2026-07-16", { passedIsDone: true }),
  );
  assert.equal(school.counts.done, 2);
});

test("editor counts: a date with no day yet is not in N of M", () => {
  const counts = planCounts([
    { hidden: false, audienceState: "covered", targetDate: "2026-01-10" },
    { hidden: false, audienceState: "later", targetDate: "2026-10-03" },
    { hidden: false, audienceState: "covered", targetDate: null },
    { hidden: false, audienceState: "later", targetDate: null },
    { hidden: true, audienceState: "later", targetDate: "2026-09-01" },
    { hidden: false, audienceState: "cancelled", targetDate: "2026-09-02" },
  ] as never);
  assert.equal(counts.active, 2);
  assert.equal(counts.done, 1);
  assert.equal(counts.shown, 5);
  assert.equal(counts.total, 6);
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

// ── Master 4 presets: Launch, Launch open and School ──────────────────────

type Dated = { id: string; title: string; date: string; state?: Item["state"]; presentation?: Presentation & { key?: boolean } };

function plain(items: Dated[], today: string, extra: Partial<AudienceTimelineDto>): AudienceTimelineDto {
  return {
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "module",
    publicationId: "preview",
    label: "Hart & Co.",
    lastUpdatedAt: `${today}T09:00:00.000Z`,
    today,
    sections: [{ state: "later", label: "later", items: items.map((i) => ({ publicId: i.id, title: i.title, date: i.date, state: i.state ?? "later", ...(i.presentation ? { presentation: i.presentation } : {}) })) }],
    ...extra,
  } as AudienceTimelineDto;
}

const launchItems: Dated[] = [
  { id: "lease", title: "Lease signed", date: "2026-06-20", state: "covered" },
  { id: "fit", title: "Shop fit-out finished", date: "2026-08-14", presentation: { note: "The shop stays closed until opening day." } },
  { id: "open", title: "Opening day", date: "2026-09-12", presentation: { time: "10:00", place: "12 Main Street · Ballinvale" } },
];
const launchDto = (today: string) => plain(launchItems, today, { presentation: { market: "launch" } } as Partial<AudienceTimelineDto>);

test("variant: picked from the market setting, then the audience kind", async () => {
  const { m4VariantOf } = await import("./m4-model");
  assert.equal(m4VariantOf({ audienceKind: "couple" }), "wedding");
  assert.equal(m4VariantOf({ audienceKind: "module", presentation: { market: "launch" } }), "launch");
  assert.equal(m4VariantOf({ audienceKind: "module", presentation: { market: "school" } }), "school");
  assert.equal(m4VariantOf({ audienceKind: "class" }), "school");
  assert.equal(m4VariantOf({ audienceKind: "class", presentation: { market: "event" } }), "plain");
  assert.equal(m4VariantOf({ audienceKind: "module" }), "plain");
  // Weddings stay as they are.
  assert.equal(buildM4Model(dto(plan), { viewer: "guest" }).variant, "wedding");
});

test("Launch: counts to opening day, doors open, people follow along", () => {
  const m = buildM4Model(launchDto("2026-07-16"), { viewer: "guest" });
  assert.equal(m.variant, "launch");
  assert.equal(m.eyebrow, "A shared opening timeline");
  assert.equal(m.hero.big, "58");
  assert.equal(m.hero.unit2, "opening day");
  assert.equal(m.panel.label, "Opening day · Saturday");
  assert.equal(m.panel.date, "12 September 2026");
  assert.equal(m.panel.time, "Doors open at 10am");
  assert.equal(m.panel.place, "12 Main Street · Ballinvale");
  assert.equal(m.panel.showCal, true);
  assert.equal(m.calendar?.label, "Add to my calendar");
  assert.equal(m.heroPlace, true);
  assert.equal(m.openAfter, false);
  assert.match(m.follow.pitch, /reminders before opening day/);
  const owner = buildM4Model(launchDto("2026-07-16"), { viewer: "owner", shared: true, followers: 38 });
  assert.equal(owner.owner.heading, "Updates");
  assert.equal(owner.owner.followersText, "people get email updates");
  assert.match(owner.owner.line2 ?? "", /news as you get ready/);
});

test("Launch open: after opening day the page says where, with directions", () => {
  const m = buildM4Model(launchDto("2026-09-20"), { viewer: "guest" });
  assert.equal(m.after, true);
  assert.equal(m.openAfter, true);
  assert.equal(m.hero.big, "Open");
  assert.equal(m.hero.unit1, "now at");
  assert.equal(m.hero.unit2, "12 Main Street");
  assert.equal(m.panel.label, "Opened · Saturday");
  assert.equal(m.panel.place, "12 Main Street · Ballinvale");
  assert.equal(m.panel.showDirSolid, true);
  assert.equal(m.panel.showCal, false);
  assert.equal(m.panel.time, null);
  assert.equal(m.heroPlace, true);
  assert.equal(m.band.kind, "note");
  // A wedding after its day is still closed, never "open".
  const wed = buildM4Model(dto(plan, "2026-10-10"), { viewer: "guest" });
  assert.equal(wed.openAfter, false);
  assert.equal(wed.hero.big, "Married");
});

const schoolItems: Dated[] = [
  { id: "back", title: "Back to school", date: "2026-08-27" },
  { id: "open-day", title: "College open day", date: "2026-09-24" },
  { id: "ptm", title: "Parent–teacher meeting", date: "2026-10-08", presentation: { key: true } },
  { id: "midterm", title: "Midterm break", date: "2026-10-26" },
  { id: "info", title: "Information evening", date: "2026-11-12" },
  { id: "xmas-exams", title: "Christmas exams", date: "2026-12-07", presentation: { key: true } },
  { id: "xmas", title: "Christmas holidays", date: "2026-12-18" },
  { id: "jan", title: "Back after Christmas", date: "2027-01-07" },
  { id: "cao", title: "CAO closing date", date: "2027-02-01", presentation: { forYou: true, note: "Apply on cao.ie by 5pm." } },
  { id: "mocks", title: "Mock exams begin", date: "2027-02-09", presentation: { key: true } },
  { id: "orals", title: "Oral exams", date: "2027-03-15", presentation: { key: true } },
  { id: "grad", title: "Graduation", date: "2027-05-28", presentation: { key: true } },
  { id: "exams", title: "Leaving Cert begins", date: "2027-06-09", presentation: { final: true } },
];
const schoolDto = (today: string, presentation: Record<string, unknown> = {}) =>
  plain(schoolItems, today, { audienceKind: "class", label: "Sixth Year · Class of 2027", presentation } as Partial<AudienceTimelineDto>);

test("School: counts to the next date, dates pass on their own, parents follow", () => {
  const m = buildM4Model(schoolDto("2026-10-12"), { viewer: "guest" });
  assert.equal(m.variant, "school");
  assert.equal(m.eyebrow, "School year 2026–27");
  assert.equal(m.hero.big, "14");
  assert.equal(m.hero.unit2, "Midterm break");
  assert.equal(m.panel.label, "The school year");
  assert.equal(m.panel.date, "Aug 2026 – Jun 2027");
  assert.equal(m.panel.time, null);
  assert.equal(m.heroPlace, false);
  assert.equal(m.listHeading, "Dates");
  assert.equal(m.counts.done, 3);
  assert.equal(m.counts.passed, 0);
  assert.equal(m.progress.text, "3 of 13 dates passed");
  assert.equal(m.progress.label, "Dates passed");
  assert.equal(m.doneWord, "Passed");
  assert.equal(m.many, true);
  assert.equal(m.band.kind, "rows");
  if (m.band.kind === "rows") assert.equal(m.band.heading, "After that");
  assert.match(m.marks.find((x) => x.id === "back")!.sr, /^Passed:/);
  assert.equal(m.calendar?.label, "Add the 10 dates to come");
  assert.equal(m.calendar?.subscribe, false);
  assert.equal(m.calendar?.icsText.match(/BEGIN:VEVENT/g)?.length, 10);
  const owner = buildM4Model(schoolDto("2026-10-12"), { viewer: "owner", shared: true, followers: 112 });
  assert.equal(owner.owner.heading, "Parent updates");
  assert.equal(owner.owner.followersText, "parents get email updates");
  assert.equal(owner.fyWord, "For parents");
  assert.equal(owner.owner.notes.length, 0);
});

test("School: with the shared page's feed, Add subscribes to every date", () => {
  const feedUrl = "webcal://example.test/api/timeline/share/token/feed.ics";
  const m = buildM4Model(schoolDto("2026-10-12"), { viewer: "guest", feedUrl });
  assert.equal(m.calendar?.subscribe, true);
  assert.equal(m.calendar?.subscribeHref, feedUrl);
  assert.equal(m.calendar?.googleHref, `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feedUrl)}`);
  assert.equal(m.calendar?.items[1]?.sub, "Subscribes, so changes reach you");
  assert.match(m.calendar?.note ?? "", /^Subscribes to the 10 dates to come/);
});

test("School: exams under way, then next year's timeline", () => {
  const next = { label: "Sixth Year · Class of 2028", url: "https://school.example/next" };
  const duringM = buildM4Model(schoolDto("2027-06-12", { during: { days: 21, word: "Good luck", l1: "Exams", l2: "under way" }, next }), { viewer: "guest" });
  assert.equal(duringM.during, true);
  assert.equal(duringM.hero.big, "Good luck");
  assert.equal(duringM.renew, null);
  assert.doesNotMatch(JSON.stringify(duringM.band), /complete/);
  const later = buildM4Model(schoolDto("2027-07-20", { next }), { viewer: "guest" });
  assert.equal(later.during, false);
  assert.equal(later.renew?.href, "https://school.example/next");
  assert.equal(later.renew?.title, "Sixth Year · Class of 2028");
  assert.equal(later.completeLine, "All 13 dates have passed.");
  // The owner never sees the guest's next-year link in their own column.
  assert.equal(buildM4Model(schoolDto("2027-07-20", { next }), { viewer: "owner" }).renew, null);
});

test("owner no-date copy: Soon, date to follow, and the panel says no date yet", () => {
  const owner = buildM4Model(dto([]), { viewer: "owner", undatedCount: 0 });
  assert.equal(owner.empty, true);
  assert.deepEqual([owner.hero.big, owner.hero.unit1, owner.hero.unit2], ["Soon", "date", "to follow"]);
  assert.equal(owner.hero.sr, "Soon date to follow.");
  assert.equal(owner.panel.date, "No date yet");
  // Dates without a day yet are still to follow, in the plural.
  const undated = buildM4Model(dto([{ id: "a", title: "Book the venue", state: "later" }]), { viewer: "owner", undatedCount: 1 });
  assert.deepEqual([undated.hero.unit1, undated.hero.unit2], ["dates", "to follow"]);
  // The guest's words do not move.
  const guest = buildM4Model(dto([]), { viewer: "guest" });
  assert.deepEqual([guest.hero.big, guest.hero.unit1, guest.hero.unit2], ["Soon", "nothing", "on the line yet"]);
  assert.equal(guest.panel.date, "No dates yet");
});
