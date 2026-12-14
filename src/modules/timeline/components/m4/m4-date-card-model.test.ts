import assert from "node:assert/strict";
import test from "node:test";
import { bigDayCarrierId, withBigDayRow } from "@/modules/timeline/lib/big-day-rows";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import { buildM4Model, railLayout } from "./m4-model";
import {
  CARD_COPY,
  daysAway,
  guestTimelineDto,
  movedCopy,
  offTheLine,
  ownerTimelineDto,
  placeCard,
  reviewTasksChanged,
  reviewWriteFor,
  tasksDateNote,
} from "./m4-date-card-model";

const TODAY = "2026-07-16";
const NOW = new Date("2026-07-16T08:00:00.000Z");
const BIG = "manual:plan:big-day";

const node = (id: string, title: string, date: string | null, over: Partial<EffectiveNode> = {}): EffectiveNode => ({
  id, title, projectSlug: "plan", workspaceSlug: "ws", status: "next", targetDate: date, sourceTargetDate: date, sortOrder: 1, lane: "Next",
  audienceState: "next", sourceAudienceState: "next", audienceStateOverride: null, hidden: false, laneOverride: null, labelOverride: null,
  dateOverride: null, dateOverrideMode: "inherit", source: "manual", driftDetected: false, updatedAt: NOW, ...over,
});

const cake = node("cake", "Cake tasting", "2026-08-12", { sortOrder: 2 });
const deposit = node("deposit", "Pay the deposit", "2026-06-01", { sortOrder: 1, audienceState: "covered" });
const notes = node("notes", "Thank-you notes", "2026-12-01", { sortOrder: 9 });

/** The server's page, and the same plan as the browser redraws it. */
function both(saved: EffectiveNode[], target: string | null, items: Record<string, { note?: string; time?: string }> = {}) {
  const serverDto = (nodes: EffectiveNode[], settings = {}) => ownerProjectToTimelineDto({
    project: { slug: "plan", name: "The plan" },
    workspace: { ownerName: null, templateId: null },
    nodes,
    now: NOW,
    settings: { ownerDisplayLabel: null, readerTimeZone: "UTC", ...(target ? { primaryDate: target, bigDay: { nodeId: BIG, title: "The big day" } } : {}), ...settings },
    presentationSettings: { items },
  });
  const base = serverDto(saved);
  const rows = target ? withBigDayRow(saved, { nodeId: BIG, title: "The big day", targetDate: target, workspaceSlug: "ws", planSlug: "plan" }) : saved;
  const bigDay = target ? { rowId: bigDayCarrierId(rows, BIG, target), targetDate: target } : null;
  return { base, rows, bigDay, server: base, browser: ownerTimelineDto(base, rows, items, bigDay) };
}

/** What a reader sees, without the ids, which differ on purpose. */
function seen(dto: Parameters<typeof buildM4Model>[0]) {
  const model = buildM4Model(dto, { viewer: "owner" });
  return {
    marks: model.marks.map((mark) => [mark.title, mark.date, mark.state, mark.isFinal, mark.isNext, mark.sr]),
    counts: model.counts,
    hero: model.hero,
    panel: model.panel,
    band: model.band.kind === "rows" ? model.band.rows.map((row) => [row.title, row.date, row.num]) : model.band,
  };
}

test("the plan redrawn in the browser is the server's plan", () => {
  const cases: Array<[string, EffectiveNode[], string | null]> = [
    ["no target date: the last day leads", [deposit, cake, notes], null],
    ["a target date with no row yet", [deposit, cake, notes], "2026-10-03"],
    ["the big day's own row, with a later date after it", [cake, node(BIG, "The big day", "2026-10-03"), notes], "2026-10-03"],
    ["an ordinary date on the day", [cake, node("w", "Wedding", "2026-10-03"), notes], "2026-10-03"],
    ["two dates on the day", [node("w", "Wedding", "2026-10-03"), node("x", "Party", "2026-10-03", { sortOrder: 3 })], "2026-10-03"],
    ["the big day moved here", [cake, node(BIG, "The big day", "2026-10-10", { sourceTargetDate: "2026-10-03", dateOverride: "2026-10-10", dateOverrideMode: "date" }), notes], "2026-10-03"],
    ["the big day removed", [cake, node(BIG, "The big day", "2026-10-03", { hidden: true }), notes], "2026-10-03"],
    ["hidden, cancelled and undated rows", [cake, node("h", "Hidden", "2026-09-01", { hidden: true }), node("c", "Off", "2026-09-02", { audienceState: "cancelled" }), node("u", "Photographer", null, { audienceState: "later" })], null],
    ["nothing at all", [], null],
  ];
  for (const [name, nodes, target] of cases) {
    const { server, browser } = both(nodes, target, { cake: { note: "Bring a friend", time: "14:00" } });
    assert.deepEqual(seen(browser), seen(server), name);
    assert.deepEqual(browser.primaryDate?.date, server.primaryDate?.date, name);
  }
});

test("moving a date moves its mark, and the countdown follows the big day", () => {
  const { base, rows, bigDay } = both([cake, node(BIG, "The big day", "2026-10-03"), notes], "2026-10-03");
  const moved = rows.map((row) => (row.id === BIG ? { ...row, targetDate: "2026-10-10" } : row));
  const model = buildM4Model(ownerTimelineDto(base, moved, {}, bigDay), { viewer: "owner" });
  assert.equal(model.hero.big, "86");
  assert.equal(model.marks.find((mark) => mark.isFinal)?.id, BIG);
  // Another date moving leaves the countdown where it is.
  const other = rows.map((row) => (row.id === "notes" ? { ...row, targetDate: "2027-01-10" } : row));
  assert.equal(buildM4Model(ownerTimelineDto(base, other, {}, bigDay), { viewer: "owner" }).hero.big, "79");
});

test("every mark is the date it opens", () => {
  const { browser } = both([deposit, cake, notes], null);
  assert.deepEqual(buildM4Model(browser, { viewer: "owner" }).marks.map((mark) => mark.id), ["deposit", "cake", "notes"]);
});

test("Preview as a guest holds only the dates a guest is shown", () => {
  const { browser } = both([deposit, cake, node(BIG, "The big day", "2026-10-03")], "2026-10-03", { cake: { note: "A surprise for Sam" } });
  const guest = guestTimelineDto(browser, new Set(["deposit", BIG]));
  assert.deepEqual(guest.sections.flatMap((section) => section.items.map((item) => item.publicId)).sort(), ["deposit", BIG].sort());
  assert.doesNotMatch(JSON.stringify(guest), /cake|A surprise for Sam/i);
  assert.equal(guest.primaryDate?.date, "2026-10-03");
  // A big day that is just for the owner gives guests no count to it.
  const without = guestTimelineDto(browser, new Set(["deposit"]));
  assert.equal(without.primaryDate, undefined);
  assert.doesNotMatch(JSON.stringify(without), /2026-10-03|The big day/);
  assert.deepEqual(guestTimelineDto(browser, new Set()).sections, []);
});

test("dates off the line: no day yet, and removed in date order", () => {
  const off = offTheLine([
    cake,
    node("u", "Photographer", null),
    node("late", "Late", "2026-11-01", { hidden: true }),
    node("early", "Early", "2026-08-01", { audienceState: "cancelled" }),
    node("none", "No day", null, { hidden: true }),
  ]);
  assert.deepEqual(off.undated.map((date) => date.id), ["u"]);
  assert.deepEqual(off.removed.map((date) => date.id), ["early", "late", "none"]);
});

test("how far off a day is", () => {
  assert.deepEqual(daysAway("2026-08-12", TODAY), { num: "27", words: "days to go" });
  assert.deepEqual(daysAway("2026-07-17", TODAY), { num: "1", words: "day to go" });
  assert.deepEqual(daysAway(TODAY, TODAY), { num: "Today", words: "" });
  assert.deepEqual(daysAway("2026-07-15", TODAY), { num: "1", words: "day ago" });
  assert.deepEqual(daysAway(null, TODAY), { num: "", words: "No day yet" });
});

test("the moved message names the year only when it is not this one", () => {
  assert.equal(movedCopy("2026-08-13", TODAY), "Moved to 13 August.");
  assert.equal(movedCopy("2027-08-13", TODAY), "Moved to 13 August 2027.");
});

test("Tasks' date is offered only where Tasks has another one", () => {
  const synced = (over: Partial<EffectiveNode>) => node("t", "Tasting", "2026-08-12", { source: "synced", sourceTargetDate: "2026-08-19", dateOverride: "2026-08-12", dateOverrideMode: "date", ...over });
  assert.deepEqual(tasksDateNote(synced({ driftDetected: true }), TODAY), { text: "Tasks moved this to 19 August.", choose: true });
  assert.deepEqual(tasksDateNote(synced({}), TODAY), { text: "Tasks has 19 August.", choose: false });
  assert.equal(tasksDateNote(synced({ source: "manual" }), TODAY), null);
  assert.equal(tasksDateNote(synced({ sourceTargetDate: "2026-08-12" }), TODAY), null);
  assert.equal(tasksDateNote(synced({ sourceTargetDate: null }), TODAY), null);
  assert.equal(tasksDateNote(synced({ dateOverrideMode: "inherit", dateOverride: null }), TODAY), null);
});

test("the card hangs from its mark, inside the page, and above only when it must", () => {
  const card = { width: 376, height: 400 };
  const at = (x: number, top: number, view = { top: 0, bottom: 900 }) => placeCard({ anchor: { x, top, bottom: top + 28 }, card, pageWidth: 1200, view });
  assert.deepEqual(at(600, 300), { left: 412, top: 340, notch: 188, above: false, right: false });
  // At each end it stops at the margin and the notch goes to the mark.
  assert.deepEqual(at(62, 300), { left: 48, top: 340, notch: 26, above: false, right: false });
  assert.deepEqual(at(1138, 300), { left: 776, top: 340, notch: 350, above: false, right: true });
  // No room below and room above: above. No room either way: below, where the page can scroll.
  assert.deepEqual(at(600, 700), { left: 412, top: 288, notch: 188, above: true, right: false });
  assert.equal(at(600, 200, { top: 0, bottom: 500 }).above, false);
});

test("the first and last labels give way to the ones beside them", () => {
  const titled = (titles: string[]) => {
    const { browser } = both(titles.map((title, index) => node(`n${index}`, title, `2026-${String(8 + (index >> 2)).padStart(2, "0")}-${String(1 + (index % 4) * 6).padStart(2, "0")}`, { sortOrder: index })), null);
    return buildM4Model(browser, { viewer: "owner" });
  };
  const titles = ["We got engaged", "Venue booked", "Save the dates", "The dress", "Final fitting", "Invitations sent", "Cake tasting", "Rehearsal dinner", "The wedding day"];
  for (let count = 3; count <= titles.length; count += 1) {
    const model = titled([...titles.slice(0, count - 1), titles.at(-1)!]);
    const { nodes } = railLayout(model, 1112, TODAY);
    const box = (index: number) => {
      const left = nodes[index].x - 14 + nodes[index].labelOffset;
      const width = nodes[index].labelWidth;
      const words = Math.min(width, model.marks[index].title.length * 6.6);
      const align = nodes[index].label;
      return align === "left" ? [left, left + width] : align === "right" ? [left, left + width] : [left + (width - words) / 2, left + (width + words) / 2];
    };
    assert.ok(box(0)[1] <= box(1)[0], `${count} dates: the first label`);
    assert.ok(box(count - 2)[1] <= box(count - 1)[0], `${count} dates: the last label`);
    assert.equal(nodes[0].labelOffset, 0);
    assert.equal(nodes.at(-1)!.labelOffset + nodes.at(-1)!.labelWidth, 28);
  }
});

test("review: each failure is asked for by name, and nothing else changes a save", () => {
  assert.equal(reviewWriteFor("save-failed", "save"), "fail");
  assert.equal(reviewWriteFor("page-stale", "save"), "stale");
  assert.equal(reviewWriteFor("saving", "save"), "slow");
  assert.equal(reviewWriteFor("add-failed", "add"), "fail");
  assert.equal(reviewWriteFor("saving", "add"), "slow");
  assert.equal(reviewWriteFor("add-failed", "save"), null);
  assert.equal(reviewWriteFor("save-failed", "add"), null);
  assert.equal(reviewWriteFor(null, "save"), null);
  const changed = reviewTasksChanged([deposit, cake, notes], TODAY);
  assert.deepEqual(changed.map((row) => Boolean(tasksDateNote(row, TODAY)?.choose)), [false, true, false]);
});

test("the card's words: plain, no exclamation marks, dates not milestones", () => {
  for (const words of Object.values(CARD_COPY)) assert.doesNotMatch(words, /!|milestone/i, words);
  // A change that went back says so; it never claims the change is still there.
  for (const words of [CARD_COPY.notSaved, CARD_COPY.stillOn, CARD_COPY.stillShown, CARD_COPY.stillHidden]) {
    assert.match(words, /^That did not save\./);
    assert.doesNotMatch(words, /still here/);
  }
});
