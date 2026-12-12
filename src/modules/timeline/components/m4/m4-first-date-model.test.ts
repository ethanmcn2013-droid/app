import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { suggestDates } from "@/modules/timeline/lib/first-dates";
import { buildM4Model } from "./m4-model";
import { FIRST_DATE_COPY, bigDayName, countInEase, exampleDate, firstDateQuestion, isAskingFirstDate, readTypedDate, shouldAskFirstDate, suggestionsLeft, unreadableDateCopy, withSaidDates } from "./m4-first-date-model";

const TODAY = "2026-12-12";

function empty(extra: Partial<AudienceTimelineDto> = {}): AudienceTimelineDto {
  return { version: AUDIENCE_TIMELINE_DTO_VERSION, audienceKind: "couple", publicationId: "preview", label: "Rowan & Ivy", lastUpdatedAt: "2026-12-11T10:00:00.000Z", today: TODAY, sections: [], ...extra } as AudienceTimelineDto;
}

test("the question is worded by project type", () => {
  assert.equal(firstDateQuestion("wedding"), "When is the wedding?");
  assert.equal(firstDateQuestion("launch"), "When do you open?");
  assert.equal(firstDateQuestion("school"), "When is the last day of term?");
  assert.equal(firstDateQuestion("plain"), "When is the big day?");
});

test("copy is plain: sentence case, no exclamation marks, dates not milestones", () => {
  for (const text of Object.values(FIRST_DATE_COPY)) {
    assert.doesNotMatch(text, /!|milestone/i);
    assert.match(text, /^[A-Z]/);
  }
});

test("a typed answer is read the way people write dates", () => {
  assert.equal(readTypedDate("14 June 2027", TODAY), "2027-06-14");
  assert.equal(readTypedDate("  14 jun  ", TODAY), "2027-06-14");
  assert.equal(readTypedDate("20 Dec", TODAY), "2026-12-20");
  assert.equal(readTypedDate("2027-06-14", TODAY), "2027-06-14");
  assert.equal(readTypedDate("14/06/2027", TODAY), "2027-06-14");
  assert.equal(readTypedDate("tomorrow", TODAY), "2026-12-13");
  assert.equal(readTypedDate("1 March 2020", TODAY), "2020-03-01");
  for (const text of ["", "soon", "30 Feb 2027", "2027-02-30", "31/04/2027", "June"]) assert.equal(readTypedDate(text, TODAY), null, text);
});

test("month first, commas, dashes and short years are dates too", () => {
  for (const text of ["June 14 2027", "June 14, 2027", "Jun 14th, 2027", "14 June, 2027", "14/06/27", "14-06-2027", "14.06.27", "6/14/2027"]) {
    assert.equal(readTypedDate(text, TODAY), "2027-06-14", text);
  }
  assert.equal(readTypedDate("June 14", TODAY), "2027-06-14");
  // Numbers are day first; month first only when nothing else is a real date.
  assert.equal(readTypedDate("6/7/2027", TODAY), "2027-07-06");
  for (const text of ["13/13/2027", "June 31, 2027", "14 2027", "next 14"]) assert.equal(readTypedDate(text, TODAY), null, text);
});

test("an answer that cannot be read is met with what works, not blame", () => {
  const words = unreadableDateCopy(TODAY);
  assert.equal(words, "Try 10 June 2027, or pick from the calendar.");
  assert.doesNotMatch(words, /real|invalid|wrong|!/i);
  // The example it gives is one the field reads.
  assert.equal(readTypedDate("10 June 2027", TODAY), "2027-06-10");
});

test("the question is asked only when the day is known to be unset", () => {
  assert.equal(shouldAskFirstDate({ ownPlan: true, targetDate: null }), true);
  // Unreadable is not unset: an answer could replace a date we could not see.
  assert.equal(shouldAskFirstDate({ ownPlan: true, targetDate: undefined }), false);
  assert.equal(shouldAskFirstDate({ ownPlan: true, targetDate: "2027-06-14" }), false);
  assert.equal(shouldAskFirstDate({ ownPlan: false, targetDate: null }), false);

  const open = { allowed: true, canChange: true, said: false, hasPrimaryDate: false };
  assert.equal(isAskingFirstDate(open), true);
  for (const off of [{ allowed: false }, { canChange: false }, { said: true }, { hasPrimaryDate: true }]) {
    assert.equal(isAskingFirstDate({ ...open, ...off }), false, JSON.stringify(off));
  }
});

test("the plan page tells the owner view to ask, outside review mode too", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const page = read("../../app/plan/[projectSlug]/page.tsx");
  // Without these two props the question only ever appeared in review mode.
  assert.match(page, /askFirstDate=\{isDemoMode\(\) \? undefined : shouldAskFirstDate\(\{ ownPlan: bigDayProjectId !== null, targetDate \}\)\}/);
  assert.match(page, /planSlug=\{project\.slug\}/);
  const view = read("../../app/plan/[projectSlug]/_components/m4-owner-view.tsx");
  assert.match(view, /isAskingFirstDate\(\{ allowed: askFirstDate \?\? demo, canChange, said: said !== null, hasPrimaryDate: Boolean\(dto\.primaryDate\) \}\)/);
});

test("the example in the field is never in the past, and reads back as itself", () => {
  const example = exampleDate(TODAY);
  assert.equal(example, "10 June 2027");
  assert.equal(readTypedDate(example, TODAY), "2027-06-10");
});

test("the said day is drawn at once: a countdown, one mark, the final one", () => {
  const before = buildM4Model(empty(), { viewer: "owner" });
  assert.equal(before.empty, true);
  const dto = withSaidDates(empty(), { title: bigDayName("wedding"), date: "2027-06-14" }, []);
  const model = buildM4Model(dto, { viewer: "owner" });
  assert.equal(model.hero.big, "184");
  assert.equal(model.hero.sr, "184 days until the wedding day.");
  assert.equal(model.marks.length, 1);
  assert.equal(model.marks[0].isFinal, true);
  assert.equal(model.marks[0].title, "The wedding day");
});

test("drawn dates step aside when the plan carries them, so nothing shows twice", () => {
  const saved = empty({ sections: [{ state: "later", label: "Later", items: [
    { publicId: "big", title: "Our day", date: "2027-06-14", state: "later" },
    { publicId: "r", title: "Rehearsal", date: "2027-06-13", state: "next" },
  ] }] });
  const dto = withSaidDates(saved, { title: "The wedding day", date: "2027-06-14" }, [{ title: "Rehearsal", date: "2027-06-13" }, { title: "RSVPs due", date: "2027-05-03" }]);
  const titles = dto.sections.flatMap((s) => s.items.map((i) => i.title)).sort();
  assert.deepEqual(titles, ["Our day", "RSVPs due", "Rehearsal"]);
  assert.equal(dto.primaryDate?.date, "2027-06-14");
  // Nothing said, nothing changed.
  assert.equal(withSaidDates(saved, null, []), saved);
});

test("the big day's name matches what the server saves", () => {
  assert.equal(bigDayName("wedding"), "The wedding day");
  assert.equal(bigDayName("launch"), "Opening day");
  assert.equal(bigDayName("school"), "Last day of term");
  assert.equal(bigDayName("plain"), "The big day");
  // The two lists live apart (one is server only), so hold them to each other.
  const server = readFileSync(new URL("../../server/big-day.ts", import.meta.url), "utf8");
  const titles = server.slice(server.indexOf("export const bigDayTitle"), server.indexOf("export type EnsureBigDayResult"));
  for (const variant of ["wedding", "launch", "school", "plain"] as const) assert.ok(titles.includes(`return "${bigDayName(variant)}";`), variant);
});

test("the count reads as a sentence for every kind of project", () => {
  const read = (variant: "wedding" | "launch" | "school" | "plain", date: string) => {
    const base = empty(variant === "wedding" ? {} : { audienceKind: "module", ...(variant === "plain" ? {} : { presentation: { market: variant } }) });
    return buildM4Model(withSaidDates(base, { title: bigDayName(variant), date }, []), { viewer: "owner" });
  };
  assert.equal(read("wedding", "2027-06-14").hero.sr, "184 days until the wedding day.");
  assert.equal(read("launch", "2027-06-14").hero.sr, "184 days until opening day.");
  assert.equal(read("school", "2027-06-14").hero.sr, "184 days until the last day of term.");
  assert.equal(read("plain", "2027-06-14").hero.sr, "184 days until the big day.");
  assert.equal(read("plain", "2026-12-13").hero.sr, "1 day until the big day.");
  assert.equal(read("plain", TODAY).hero.sr, "Today is the big day.");
  // On its own line it keeps its capital, and the page calls it a date.
  const plain = read("plain", "2027-06-14");
  assert.equal(plain.panel.label, "The big day · Monday");
  assert.equal(plain.progress.text, "0 of 1 date done");
  assert.equal(plain.band.kind === "doneLine" && plain.band.line, "The big day is the only date.");
});

test("the owner's page says it is shared only once it is", () => {
  const eyebrow = (viewer: "owner" | "guest", shared: boolean, extra: Partial<AudienceTimelineDto> = {}) => buildM4Model(empty(extra), { viewer, shared }).eyebrow;
  const launch: Partial<AudienceTimelineDto> = { audienceKind: "module", presentation: { market: "launch" } };
  assert.equal(eyebrow("owner", false), "Your timeline");
  assert.equal(eyebrow("owner", false, launch), "Your timeline");
  assert.equal(eyebrow("owner", true), "A shared wedding timeline");
  assert.equal(eyebrow("owner", true, launch), "A shared opening timeline");
  // Guests never see "Your".
  assert.equal(eyebrow("guest", false), "A shared wedding timeline");
  assert.equal(eyebrow("guest", false, { audienceKind: "module" }), "A shared timeline");
});

test("suggestions leave the list once added, and none are left when all are", () => {
  const all = suggestDates("wedding", "2027-06-14", TODAY);
  assert.equal(all.length, 4);
  const one = suggestionsLeft(all, empty(), [all[0]]);
  assert.equal(one.length, 3);
  assert.equal(suggestionsLeft(all, empty(), all).length, 0);
  // A big day too close for any of them offers nothing.
  assert.equal(suggestDates("wedding", "2026-12-13", TODAY).length, 0);
});

test("the count-in eases from 0 to 1 and never runs backwards", () => {
  assert.equal(countInEase(0), 0);
  assert.equal(countInEase(1), 1);
  let last = 0;
  for (let x = 0.05; x < 1; x += 0.05) {
    const y = countInEase(x);
    assert.ok(y >= last && y <= 1, `${x}`);
    last = y;
  }
  assert.ok(countInEase(0.5) > 0.8, "most of the way there by halfway");
});
