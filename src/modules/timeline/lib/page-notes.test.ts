import test from "node:test";
import assert from "node:assert/strict";
import { mergePageDetails, pageAt, pageDay } from "./page-notes";
import { MARA_FINN_DEMO_DTO } from "./mara-finn-demo";

test("a note changes itself and nothing else that is saved", () => {
  const saved = { market: "wedding", place: "The hall", locationConsent: true, eyebrow: "Kept", afterNote: "Old", photosUrl: "https://example.com/a" } as const;
  assert.deepEqual(mergePageDetails(saved, { onDayNote: "  Wrap up warmly. " }), { ...saved, onDayNote: "Wrap up warmly." });
  assert.deepEqual(mergePageDetails(saved, { socialDetails: true }), { ...saved, socialDetails: true });
});

test("an emptied note is removed", () => {
  assert.deepEqual(mergePageDetails({ afterNote: "Old", eyebrow: "Kept" }, { afterNote: "  " }), { eyebrow: "Kept" });
  assert.deepEqual(mergePageDetails({ afterNote: "Old" }, { afterNote: null }), {});
});

test("nothing else can be written through it", () => {
  for (const patch of [{ place: "Home" }, { onDayNote: 4 }, { socialDetails: "true" }, null])
    assert.throws(() => mergePageDetails({}, patch as never), TypeError);
});

test("the preview can stand on the day and after it", () => {
  const day = pageDay(MARA_FINN_DEMO_DTO);
  assert.equal(day?.date, "2027-09-18");
  assert.equal(day?.named, true);
  assert.equal(pageAt(MARA_FINN_DEMO_DTO, "now"), MARA_FINN_DEMO_DTO);
  assert.equal(pageAt(MARA_FINN_DEMO_DTO, "day").today, "2027-09-18");
  assert.equal(pageAt(MARA_FINN_DEMO_DTO, "after").today, "2027-09-19");
});

test("a day that runs on is over before the page is shown afterwards, and an address is a place", () => {
  const presentation = { ...MARA_FINN_DEMO_DTO.presentation, during: { days: 14, word: "On now" } };
  assert.equal(pageAt({ ...MARA_FINN_DEMO_DTO, presentation }, "after").today, "2027-10-02");
  const bare = MARA_FINN_DEMO_DTO.sections.map((s) => ({ ...s, items: s.items.map(({ presentation: _p, ...i }) => i) }));
  assert.equal(pageDay({ ...MARA_FINN_DEMO_DTO, sections: bare, presentation: { address: "The lane", locationConsent: true } })?.hasPlace, true);
  assert.equal(pageDay({ ...MARA_FINN_DEMO_DTO, sections: bare, presentation: {} })?.hasPlace, false);
});

test("a page without its big day says so", () => {
  const { primaryDate: _hidden, ...rest } = MARA_FINN_DEMO_DTO;
  const sections = rest.sections.map((s) => ({ ...s, items: s.items.filter((i) => i.date !== "2027-09-18") }));
  assert.equal(pageDay({ ...rest, sections })?.named, false);
  assert.equal(pageDay({ ...rest, sections: [] }), null);
});
