import assert from "node:assert/strict";
import test from "node:test";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { countDates } from "@/lib/dates/date-count";
import { LOOKING_BACK_LINE, buildM4Model, phoneRows, railFluidPlaces, railLayout, railPlaces, subLine, withNotesDue } from "./m4-model";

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
    // The last of these is the wedding itself. A page that shows its big day always names it like this.
    ...(items.some((i) => i.date) ? { primaryDate: { label: "Wedding day", date: items.flatMap((i) => i.date ?? []).sort().at(-1)! } } : {}),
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
  assert.ok(folded[0]?.kind === "done");
  assert.match(folded[0].text, /^\d+ earlier /); assert.doesNotMatch(folded[0].text, /done|passed/);
  const open = phoneRows(m, true, false);
  assert.ok(open.filter((r) => r.kind === "row").length >= folded.filter((r) => r.kind === "row").length);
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
  assert.equal(m.completeLine, "All 5 dates are complete.");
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
const launchDto = (today: string) => plain(launchItems, today, { primaryDate: { label: "Opening day", date: "2026-09-12" }, presentation: { market: "launch" } } as Partial<AudienceTimelineDto>);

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
  assert.equal(owner.owner.line2, "People who follow get reminders before opening day. When a date moves, you choose when to tell them.");
});

test("the owner is never told that news goes out by itself", () => {
  for (const made of [launchDto("2026-07-16"), schoolDto("2026-10-12"), dto(plan, "2026-07-16")]) {
    const { line1, line2 } = buildM4Model(made, { viewer: "owner", shared: true, followers: 38 }).owner;
    assert.match(line2 ?? "", /When a date moves, you choose when to tell them\.$/);
    assert.doesNotMatch(`${line1} ${line2}`, /\bnews\b|automatic/i);
  }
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
  // A guest is told the day; the count is the owner's.
  assert.equal(later.completeLine, "The last date was Wednesday 9 June 2027.");
  assert.equal(buildM4Model(schoolDto("2027-07-20", { next }), { viewer: "owner" }).completeLine, "All 13 dates have passed.");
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

// ── The big day, hidden or taken off ──────────────────────────────────────

/** The same page with its big day gone, as a guest is sent it: no main date and no row for it. */
const withoutTheDay = (value: AudienceTimelineDto, id: string): AudienceTimelineDto => {
  const { primaryDate: _gone, ...rest } = value;
  void _gone;
  return { ...rest, sections: value.sections.map((s) => ({ ...s, items: s.items.filter((i) => i.publicId !== id) })).filter((s) => s.items.length > 0) } as AudienceTimelineDto;
};
const everyWord = (m: ReturnType<typeof buildM4Model>) => JSON.stringify(m);

test("a wedding whose big day is hidden never calls another date the wedding day", () => {
  const settings = { presentation: { place: "Old Mill · Kilbride", address: "Old Mill, Kilbride", locationConsent: true, eventTitle: "Rowan & Ivy’s wedding", panelLabel: "The wedding day", unitNoun: "the wedding day", afterNote: "Thank you for coming." } } as Partial<AudienceTimelineDto>;
  for (const extra of [{}, settings]) for (const today of ["2026-07-16", "2026-09-04", "2026-09-05", "2026-09-20"]) {
    const m = buildM4Model(withoutTheDay(dto(plan, today, extra), "e"), { viewer: "guest" });
    assert.equal(m.marks[m.finalIndex]?.title, "Final numbers");
    assert.doesNotMatch(everyWord(m), /wedding day|’s wedding|Ceremony|Married|Old Mill|Thank you for coming|month to go|week to go/i, today);
  }
  const m = buildM4Model(withoutTheDay(dto(plan), "e"), { viewer: "guest" });
  assert.deepEqual([m.hero.big, m.hero.unit1, m.hero.unit2], ["51", "days until", "Final numbers"]);
  assert.equal(m.panel.label, "Final numbers · Saturday");
  assert.equal(m.calendar?.eventTitle, "Final numbers");
  assert.match(m.calendar?.icsText ?? "", /SUMMARY:Final numbers/);
  assert.equal(m.follow.nextEmail, null);
  // With the day back, its words are back.
  assert.equal(buildM4Model(dto(plan), { viewer: "guest" }).hero.unit2, "the wedding day");
});

test("a launch whose opening day is hidden never opens its doors on another date", () => {
  for (const today of ["2026-07-16", "2026-08-20"]) {
    const m = buildM4Model(withoutTheDay(launchDto(today), "open"), { viewer: "guest" });
    assert.equal(m.openAfter, false);
    assert.doesNotMatch(everyWord(m), /opening day"|Opening day|Doors open|"Open"/);
  }
});

test("the owner is told when the big day is not on the timeline, and when guests cannot see it", () => {
  // Taken off: the Project still has its date, and no row is on it.
  const taken = { ...withoutTheDay(dto(plan), "e"), primaryDate: { label: "Wedding day", date: "2026-10-03" } };
  const off = buildM4Model(taken, { viewer: "owner" });
  assert.equal(off.hero.unit2, "Final numbers");
  assert.ok(off.owner.notes.includes("The wedding day is not on your timeline, so this counts to Final numbers."));
  // Just for the owner: their count stays, and they read what guests count to.
  const own = buildM4Model(dto(plan), { viewer: "owner", shared: true, followers: 4, bigDayPrivate: { instead: "Final numbers" } });
  assert.equal(own.hero.unit2, "the wedding day");
  assert.ok(own.owner.notes.includes("The wedding day is just for you. Guests count to Final numbers instead."));
  assert.doesNotMatch(`${own.owner.line1} ${own.owner.line2}`, /to go|reminders before the wedding day/);
  // A plan that never said its big day counts to its last date, by name, and is not told one is missing.
  const never = buildM4Model(dto(plan), { viewer: "owner", noBigDay: true });
  assert.equal(never.hero.unit2, "the day");
  assert.equal(never.panel.label, "The day · Saturday");
  assert.ok(never.owner.notes.every((note) => !/not on your timeline/.test(note)));
});

test("a school that hides its big day still lists the emails its guests get", () => {
  const school: AudienceTimelineDto = { ...dto(plan), audienceKind: "module", presentation: { market: "school" }, primaryDate: undefined };
  const own = buildM4Model(school, { viewer: "owner", shared: true, followers: 4, bigDayPrivate: { instead: "Final numbers" } });
  assert.match(own.owner.line1, /^Next email: One (month|week|day) to go/);
});

test("following promises reminders and the news that is sent, never news by itself", () => {
  const pitch = (value: AudienceTimelineDto) => buildM4Model(value, { viewer: "guest" }).follow.pitch;
  assert.equal(pitch(dto(plan)), "Get reminders before the wedding day, and any news from Rowan & Ivy. This page always has the latest dates.");
  assert.equal(pitch(dto(plan, "2026-07-16", { label: "Our wedding" })), "Get reminders before the wedding day, and any news from the couple. This page always has the latest dates.");
  assert.equal(pitch(launchDto("2026-07-16")), "Get reminders before opening day, and any news from Hart & Co. This page always has the latest dates.");
  assert.equal(pitch(withoutTheDay(dto(plan), "e")), "Get any news from Rowan & Ivy. This page always has the latest dates.");
  for (const value of [dto(plan), launchDto("2026-07-16"), schoolDto("2026-10-12")]) assert.doesNotMatch(pitch(value), /as it happens|automatic|!/);
});

// ── The line, before and after it is measured ─────────────────────────────

/** The CSS lengths the server writes, worked out for one page width. */
function worked(value: number | string, page: number): number {
  if (typeof value === "number") return value;
  const sum = value.replace(/100cqw/g, String(page)).replace(/50cqw/g, String(page / 2)).replace(/calc/g, "").replace(/px/g, "").replace(/max/g, "Math.max").replace(/min/g, "Math.min");
  assert.match(sum, /^[\d\s.+\-*/(),]*$|Math\.(max|min)/);
  return Number(new Function(`return (${sum});`)());
}

test("the server draws the line where the browser will find it, at every width", () => {
  const photo = { large: "/l", small: "/s", width: 4, height: 3 };
  const titles = ["We got engaged", "Venue booked", "Save the dates posted", "The dress", "Invitations sent", "Cake tasting", "Rehearsal dinner", "The wedding day", "Thank-you notes", "Photos"];
  for (const size of [1, 2, 3, 5, 8, 10]) for (const photos of [false, true]) for (const today of ["2026-05-20", "2025-01-01", "2030-01-01"]) {
    const rows: Item[] = titles.slice(0, size).map((title, i) => ({ id: `d${i}`, title, date: new Date(Date.UTC(2026, i * 2, 3 + i)).toISOString().slice(0, 10), state: "later" }));
    const model = buildM4Model(dto(rows, today), { viewer: "guest", ...(photos ? { photos: { d0: [photo] } } : {}) });
    for (const width of [964, 1012, 1086, 1240, 1600]) {
      const layout = railLayout(model, width, today);
      const px = railPlaces(layout);
      const css = railFluidPlaces(model, layout);
      const near = (a: number | string, b: number | string, what: string) => assert.ok(Math.abs(worked(a, width) - worked(b, width)) <= 1.5, `${what}, ${size} dates at ${width}: ${worked(a, width)} and ${worked(b, width)}`);
      px.nodes.forEach((node, i) => { near(css.nodes[i]!.left, node.left, "mark"); near(css.nodes[i]!.labelLeft, node.labelLeft, "words"); near(css.nodes[i]!.labelWidth, node.labelWidth, "words’ width"); });
      near(css.rail.left, px.rail.left, "line"); near(css.rail.width, px.rail.width, "line’s length");
      near(css.doneWidth ?? 0, Math.max(0, worked(px.doneWidth ?? 0, width)), "travelled line");
      px.months.forEach((m, i) => near(css.months[i]!.left, m.left, "month"));
      assert.equal(css.monthBreaks.length, px.monthBreaks.length);
      px.monthBreaks.forEach((b, i) => near(css.monthBreaks[i]!, b, "break"));
    }
  }
});

test("larger photo marks: eight dates clear each other from the narrowest line to the widest", () => {
  const photo = { large: "/l", small: "/s", width: 4, height: 3 };
  const rows: Item[] = Array.from({ length: 8 }, (_, i) => ({ id: `d${i}`, title: `Date number ${i}`, date: `2026-${String(i + 2).padStart(2, "0")}-10`, state: "later" as const }));
  const model = buildM4Model(dto(rows), { viewer: "guest", photos: Object.fromEntries(rows.map((row) => [row.id, [photo]])) });
  for (const width of [964, 1086, 1344]) {
    const { nodes } = railLayout(model, width, "2026-07-16");
    for (let i = 1; i < nodes.length; i += 1) {
      const [a, b] = [nodes[i - 1]!, nodes[i]!];
      assert.ok(b.x - a.x >= 60, "marks");
      assert.ok(a.x - 14 + a.labelOffset + a.labelWidth <= b.x - 14 + b.labelOffset + 34, `words at ${width}`);
    }
    // The first and last marks stand wholly on the line.
    assert.ok(nodes[0]!.x >= 24 && nodes.at(-1)!.x <= width - 24);
  }
  // Without photos the line is as it was.
  const { nodes } = railLayout(buildM4Model(dto(rows), { viewer: "guest" }), 1086, "2026-07-16");
  assert.deepEqual([nodes[0]!.x, nodes.at(-1)!.x], [14, 1072]);
});

test("dates that went by unticked are never called done", () => {
  const line = (done: boolean) => {
    const m = buildM4Model(dto([
      { id: "a", title: "Venue booked", date: "2026-03-14", state: done ? "covered" : "next" },
      { id: "z", title: "The big day", date: "2026-09-18", state: "later" },
    ]), { viewer: "owner" });
    return m.band.kind === "doneLine" ? m.band.line : "";
  };
  assert.match(line(false), /has passed\.$/);
  assert.match(line(true), /is done\.$/);
});

test("a guest is sent each page note only while the page shows it", () => {
  const notes = { onDayNote: "Wrap up warmly.", venueNote: "Park on the left.", afterNote: "Thank you for coming." };
  const base = { market: "wedding", place: "Beech Avenue House", socialDetails: true } as const;
  const sent = (today: string, more: object = {}, extra: object = {}) =>
    withNotesDue(dto(plan, today, { presentation: { ...base, ...notes, ...more }, ...extra } as Partial<AudienceTimelineDto>)).presentation;
  assert.deepEqual(sent("2026-07-16"), base, "long before");
  assert.deepEqual(sent("2026-10-01"), base, "two days before");
  const { afterNote, ...day } = notes;
  assert.deepEqual(sent("2026-10-02"), { ...base, ...day }, "the day before");
  assert.deepEqual(sent("2026-10-03"), { ...base, ...day }, "the day");
  assert.deepEqual(sent("2026-10-04"), { ...base, afterNote }, "the day after");
  const during = { during: { days: 3, word: "On now" } };
  assert.deepEqual(sent("2026-10-05", during), { ...base, ...during }, "still running");
  assert.deepEqual(sent("2026-10-06", during), { ...base, ...during, afterNote }, "over");
  // With the big day kept private, none of its words belong on the page.
  for (const today of ["2026-10-02", "2026-10-03", "2026-10-04"]) assert.deepEqual(sent(today, {}, { primaryDate: undefined }), base);
});

test("leaving a note out never changes what a guest sees", () => {
  const presentation = { market: "wedding", place: "Beech Avenue House", onDayNote: "Wrap up.", venueNote: "Park left.", afterNote: "Thank you." };
  for (const today of ["2026-01-01", "2026-07-16", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04", "2027-02-01"]) {
    const full = dto(plan, today, { presentation } as Partial<AudienceTimelineDto>);
    assert.deepEqual(buildM4Model(withNotesDue(full), { viewer: "guest" }), buildM4Model(full, { viewer: "guest" }), today);
  }
});

// ── Photo sets, looking back, and the words Play all ends on ───────────────

const shot = (name: string) => ({ large: `/${name}-large`, small: `/${name}-small`, width: 1536, height: 1024 });

test("a date's photos: the cover is the first, and more than one is said in words", () => {
  const photos = { a: [shot("a0")], c: [shot("c0"), shot("c1"), shot("c2")], d: [shot("d0"), shot("d1")], zz: [shot("zz")] };
  const m = buildM4Model(dto(plan), { viewer: "guest", photos });
  for (const mark of m.marks) assert.equal(mark.photo, mark.photos[0] ?? null, mark.id);
  assert.deepEqual(m.marks.map((mark) => mark.photos.length), [1, 0, 3, 2, 0]);
  assert.equal(m.marks[2].photo?.large, "/c0-large");
  // Coming up carries the count; the page says it only past one.
  assert.ok(m.band.kind === "rows");
  assert.deepEqual(m.band.rows.map((row) => [row.id, row.photoCount]), [["c", 3], ["d", 2]]);
  const subs = Object.fromEntries(phoneRows(m, true, true).flatMap((row) => (row.kind === "row" ? [[row.mark.id, row.sub]] : [])));
  assert.match(subs.c ?? "", /(^| · )3 photos$/);
  assert.match(subs.d ?? "", /(^| · )2 photos$/);
  assert.doesNotMatch(`${subs.a} ${subs.b} ${subs.e}`, /photos?/);
  // Without photos nothing about them is said.
  assert.ok(buildM4Model(dto(plan), { viewer: "guest" }).marks.every((mark) => mark.photo === null && mark.photos.length === 0));
});

test("looking back: only a wedding, after its day, with a photo of the day this viewer may see", () => {
  const place = { e: { time: "14:00", place: "Beech Avenue House · Ballinvale" } };
  const photos = { a: [shot("a0")], e: [shot("e0"), shot("e1")] };
  const before = buildM4Model(withDetails(place, "2026-10-02"), { viewer: "guest", photos });
  const onDay = buildM4Model(withDetails(place, "2026-10-03"), { viewer: "guest", photos });
  assert.deepEqual([before.lookingBack, onDay.lookingBack], [null, null]);
  for (const today of ["2026-10-04", "2027-10-03"]) for (const viewer of ["guest", "owner"] as const) {
    const m = buildM4Model(withDetails(place, today), { viewer, photos });
    assert.deepEqual(m.lookingBack, { names: "Rowan & Ivy", line: "Married at Beech Avenue House", date: "Saturday 3 October 2026", photo: photos.e[0], dateId: "e" }, `${viewer} ${today}`);
    assert.equal(m.closing.words, "Married at Beech Avenue House, 3 October 2026");
    // The count's own words are untouched.
    assert.deepEqual([m.hero.big, m.hero.unit1, m.hero.unit2], ["Married", "at Beech Avenue House", "3 October 2026"]);
  }
  // No photo of the day this viewer may see: today's hero, exactly.
  const bare = buildM4Model(withDetails(place, "2026-10-04"), { viewer: "guest", photos: { a: photos.a } });
  assert.equal(bare.lookingBack, null);
  assert.deepEqual(bare.hero, buildM4Model(withDetails(place, "2026-10-04"), { viewer: "guest" }).hero);
  // No place: the count's own after-words.
  const nowhere = buildM4Model(withDetails({}, "2026-10-04"), { viewer: "guest", photos });
  assert.equal(nowhere.lookingBack?.line, "Married on 3 October 2026");
  assert.equal(nowhere.closing.words, "Married on 3 October 2026");
});

test("looking back, a guest's band does not say the day again; without it, nothing changes", () => {
  const place = { e: { time: "14:00", place: "Beech Avenue House · Ballinvale" } };
  const photos = { a: [shot("a0")], e: [shot("e0")] };
  const band = (viewer: "guest" | "owner", given: typeof photos | { a: typeof photos.a }, extra: Partial<AudienceTimelineDto> = {}) => {
    const m = buildM4Model({ ...withDetails(place, "2026-10-04"), ...extra }, { viewer, photos: given });
    assert.ok(m.band.kind === "note");
    return { looking: m.lookingBack !== null, heading: m.band.heading, text: m.band.text, complete: m.completeLine };
  };
  // The names stand over "Saturday 3 October 2026" already, so the band adds something else.
  const back = band("guest", photos);
  assert.deepEqual([back.looking, back.heading, back.text], [true, "Thank you for following", LOOKING_BACK_LINE]);
  assert.equal(LOOKING_BACK_LINE, "The dates and photos are here to look back on.");
  assert.doesNotMatch(back.text, /\d|October|Saturday|!/);
  // The line itself is unchanged for whoever else reads it.
  assert.match(back.complete, /was Saturday 3 October 2026\.$/);
  // No photo of the day: today's page, with the day in the band as before.
  const bare = band("guest", { a: photos.a });
  assert.deepEqual([bare.looking, bare.heading, bare.text], [false, "Thank you for following", bare.complete]);
  assert.match(bare.text, /was Saturday 3 October 2026\.$/);
  // The owner's band never said the day, and is as it was.
  const owner = band("owner", photos);
  assert.deepEqual([owner.looking, owner.heading, owner.text], [true, "Afterwards", owner.complete]);
  assert.doesNotMatch(owner.text, /October/);
});

test("a row's small line: a note loses one closing full stop only when something follows it", () => {
  assert.equal(subLine(["Keep an eye on your post.", "3 photos"]), "Keep an eye on your post · 3 photos");
  assert.equal(subLine(["2pm · The kitchen", "Bring your appetite.", null]), "2pm · The kitchen · Bring your appetite.");
  assert.equal(subLine(["In 3 days", null, "Keep an eye on your post.", "2 photos"]), "In 3 days · Keep an eye on your post · 2 photos");
  // An ellipsis, a question and a stop inside the words are left alone.
  assert.equal(subLine(["More soon...", "Is it on?", "St. Anne’s", "2 photos"]), "More soon... · Is it on? · St. Anne’s · 2 photos");
  assert.equal(subLine([null, "", false, undefined]), null);
  // On the page: a note before the count, in the phone's list.
  const noted = withDetails({ c: { note: "Keep an eye on your post." } });
  const rows = phoneRows(buildM4Model(noted, { viewer: "guest", photos: { c: [shot("c0"), shot("c1"), shot("c2")] } }), true, true);
  const c = rows.find((row) => row.kind === "row" && row.mark.id === "c");
  assert.ok(c && c.kind === "row" && c.sub?.endsWith("Keep an eye on your post · 3 photos"), JSON.stringify(c));
  const alone = phoneRows(buildM4Model(noted, { viewer: "guest" }), true, true).find((row) => row.kind === "row" && row.mark.id === "c");
  assert.ok(alone && alone.kind === "row" && alone.sub?.endsWith("Keep an eye on your post."), JSON.stringify(alone));
});

test("looking back is a wedding's alone: a launch, a school year and a plain plan are as they were", () => {
  const photos = { a: [shot("a0")], e: [shot("e0")] };
  const kinds: Partial<AudienceTimelineDto>[] = [
    { audienceKind: "module", presentation: { market: "launch", place: "Mill Lane" } },
    { audienceKind: "class" },
    { audienceKind: "module" },
    // A wedding whose big day is not on the page counts to its last date, and has nothing to look back on.
    { primaryDate: { label: "Wedding day", date: "2026-12-12" } },
  ] as Partial<AudienceTimelineDto>[];
  for (const extra of kinds) {
    const m = buildM4Model(dto(plan, "2026-10-10", extra), { viewer: "guest", photos });
    assert.equal(m.after, true);
    assert.equal(m.lookingBack, null, JSON.stringify(extra));
    assert.equal(m.closing.words, [m.hero.big, m.hero.unit1, m.hero.unit2].filter(Boolean).join(" "));
    assert.doesNotMatch(m.closing.words, /Married/);
  }
});

test("the words Play all ends on, before the day: the names and the count", () => {
  const m = buildM4Model(dto(plan), { viewer: "guest" });
  assert.deepEqual(m.closing, { names: "Rowan & Ivy", words: "79 days until the wedding day" });
  assert.equal(buildM4Model(dto(plan, "2026-10-03"), { viewer: "guest" }).closing.words, "Today is the wedding day");
});
