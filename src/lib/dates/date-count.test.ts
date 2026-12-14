import assert from "node:assert/strict";
import { test } from "node:test";
import { countDates, isCountedDate } from "@/lib/dates/date-count";

const TODAY = "2026-12-11";

test("undated, hidden, cancelled are out of M", () => {
  const counts = countDates(
    [
      { date: "2026-11-02", done: true },
      { date: "2026-12-01", done: false },
      { date: "2026-12-18", done: false },
      { date: null, done: false },
      { date: undefined, done: true },
      { date: "", done: false },
      { date: "soon", done: false },
      { date: "2026-12-20", done: false, hidden: true },
      { date: "2026-12-21", done: true, cancelled: true },
    ],
    TODAY,
  );
  assert.deepEqual(counts, { total: 3, done: 1, passed: 1, toCome: 1 });
  assert.equal(isCountedDate({ date: null, done: true }), false);
  assert.equal(isCountedDate({ date: "2026-12-20", done: false, hidden: true }), false);
  assert.equal(isCountedDate({ date: "2026-12-20", done: false, cancelled: true }), false);
});

test("today is still to come, and a done date is never passed", () => {
  const counts = countDates(
    [
      { date: TODAY, done: false },
      { date: "2026-10-01", done: true },
      { date: "2027-01-01", done: true },
    ],
    TODAY,
  );
  assert.deepEqual(counts, { total: 3, done: 2, passed: 0, toCome: 1 });
});

test("a full ISO timestamp counts by its day", () => {
  const counts = countDates(
    [
      { date: "2026-12-10T23:30:00.000Z", done: false },
      { date: "2026-12-11T00:00:00.000Z", done: false },
    ],
    `${TODAY}T09:00:00.000Z`,
  );
  assert.deepEqual(counts, { total: 2, done: 0, passed: 1, toCome: 1 });
});

test("school plans: passed is done", () => {
  const rows = [
    { date: "2026-09-01", done: false },
    { date: "2026-12-11", done: false },
    { date: "2027-03-01", done: false },
  ];
  assert.deepEqual(countDates(rows, TODAY, { passedIsDone: true }), { total: 3, done: 1, passed: 0, toCome: 2 });
  assert.deepEqual(countDates(rows, TODAY), { total: 3, done: 0, passed: 1, toCome: 2 });
});

test("the parts always add up to the total", () => {
  const rows = Array.from({ length: 40 }, (_, i) => ({
    date: i % 7 === 0 ? null : `2026-${String((i % 12) + 1).padStart(2, "0")}-15`,
    done: i % 3 === 0,
    hidden: i % 11 === 0,
    cancelled: i % 13 === 0,
  }));
  for (const passedIsDone of [false, true]) {
    const c = countDates(rows, TODAY, { passedIsDone });
    assert.equal(c.done + c.passed + c.toCome, c.total);
    assert.ok(c.total <= rows.length);
  }
  assert.deepEqual(countDates([], TODAY), { total: 0, done: 0, passed: 0, toCome: 0 });
});
