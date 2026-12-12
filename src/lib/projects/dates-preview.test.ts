/**
 * The hover preview of a Project's dates: twelve at most, an honest line for
 * the rest, and never a count when the list is not the whole list.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { DATES_PARTIAL_NOTE, DATES_PREVIEW_LIMIT, datesPreview } from "./project-console";

/** Invented data. */
const dates = (count: number, doneUpTo = 0) =>
  Array.from({ length: count }, (_, i) => ({
    id: `d-${i}`,
    title: `Date ${i + 1}`,
    date: `2027-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`,
    done: i < doneUpTo,
  }));

test("a short list is shown whole, with no line under it", () => {
  const preview = datesPreview({ timeline: dates(5) });
  assert.equal(preview.rows.length, 5);
  assert.equal(preview.empty, null);
  assert.equal(preview.note, null);
});

test("twelve rows at most, and the rest are counted", () => {
  assert.equal(DATES_PREVIEW_LIMIT, 12);
  const exact = datesPreview({ timeline: dates(12) });
  assert.equal(exact.rows.length, 12);
  assert.equal(exact.note, null);
  const preview = datesPreview({ timeline: dates(200) });
  assert.equal(preview.rows.length, 12);
  assert.equal(preview.note, "and 188 more");
  assert.equal(datesPreview({ timeline: dates(13) }).note, "and 1 more");
});

test("the twelve keep the next open date in view", () => {
  // Twenty done, then ten to come: the list starts just before the first open one.
  const preview = datesPreview({ timeline: dates(30, 20) });
  assert.deepEqual(preview.rows.map((row) => row.id).slice(0, 3), ["d-18", "d-19", "d-20"]);
  assert.equal(preview.rows.length, 12);
  assert.equal(preview.note, "and 18 more");
  // Everything done: the last twelve.
  assert.equal(datesPreview({ timeline: dates(30, 30) }).rows[0]!.id, "d-18");
  // Nothing done: the first twelve.
  assert.equal(datesPreview({ timeline: dates(30) }).rows[0]!.id, "d-0");
});

test("a partly read list says so where the count would be, and never counts", () => {
  const preview = datesPreview({ timeline: dates(20), timelineTruncated: true, timelinePartial: true });
  assert.equal(preview.rows.length, 12);
  assert.equal(preview.note, "Some dates couldn’t be loaded. Try again.");
  assert.equal(preview.note, DATES_PARTIAL_NOTE);
  // Even a short one: the missing dates are unknown.
  assert.equal(datesPreview({ timeline: dates(2), timelineTruncated: true, timelinePartial: true }).note, DATES_PARTIAL_NOTE);
  assert.equal(datesPreview({ timeline: [], timelineTruncated: true, timelinePartial: true }).empty, DATES_PARTIAL_NOTE);
});

test("a list over its limit says there are more, without a number", () => {
  const preview = datesPreview({ timeline: dates(200), timelineTruncated: true });
  assert.equal(preview.rows.length, 12);
  assert.equal(preview.note, "There are more dates. Open the timeline to see them all.");
  assert.doesNotMatch(preview.note!, /\d/);
});

test("no dates, and an unread list, each say what happened", () => {
  assert.equal(datesPreview({ timeline: [] }).empty, "No dates yet. Add one on the timeline.");
  assert.equal(datesPreview({}).empty, "Dates couldn’t be loaded. Try again.");
});

test("the preview says dates, in plain words", () => {
  const source = readFileSync(fileURLToPath(new URL("../../components/app/project/project-timeline-preview.tsx", import.meta.url)), "utf8");
  assert.match(source, /datesPreview\(row\)/);
  assert.match(source, />Project dates</);
  assert.doesNotMatch(source, /milestone/i);
  for (const text of [datesPreview({}).empty, datesPreview({ timeline: [] }).empty, DATES_PARTIAL_NOTE]) {
    assert.doesNotMatch(text!, /milestone|!/i);
  }
});
