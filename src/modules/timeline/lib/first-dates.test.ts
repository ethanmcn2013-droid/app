import assert from "node:assert/strict";
import { test } from "node:test";
import { MAX_SUGGESTED_DATES, suggestDates } from "./first-dates";

const TODAY = "2027-01-10";

test("wedding: four dates counted back from the day, in date order", () => {
  assert.deepEqual(suggestDates("wedding", "2027-06-12", TODAY), [
    { title: "Invitations sent", date: "2027-03-20" },
    { title: "RSVPs due", date: "2027-05-01" },
    { title: "Final numbers", date: "2027-05-29" },
    { title: "Rehearsal", date: "2027-06-11" },
  ]);
});

test("launch: announce, soft opening, friends night", () => {
  assert.deepEqual(suggestDates("launch", "2027-03-01", TODAY), [
    { title: "Announce the date", date: "2027-02-01" },
    { title: "Soft opening", date: "2027-02-22" },
    { title: "Friends night", date: "2027-02-27" },
  ]);
});

test("school: halfway point sits between today and the last day", () => {
  assert.deepEqual(suggestDates("school", "2027-05-10", TODAY), [
    { title: "Halfway point", date: "2027-03-11" },
    { title: "Revision starts", date: "2027-04-19" },
    { title: "Last class", date: "2027-05-03" },
  ]);
});

test("other: halfway point and a final check", () => {
  assert.deepEqual(suggestDates("plain", "2027-01-30", TODAY), [
    { title: "Halfway point", date: "2027-01-20" },
    { title: "Final check", date: "2027-01-29" },
  ]);
});

test("never on or before today", () => {
  // Three weeks out: invitations and RSVPs would already have passed.
  assert.deepEqual(suggestDates("wedding", "2027-01-31", TODAY), [
    { title: "Final numbers", date: "2027-01-17" },
    { title: "Rehearsal", date: "2027-01-30" },
  ]);
  // Fourteen days out: "Final numbers" would land on today, so it is left out.
  assert.deepEqual(suggestDates("wedding", "2027-01-24", TODAY), [
    { title: "Rehearsal", date: "2027-01-23" },
  ]);
  for (const variant of ["wedding", "launch", "school", "plain"] as const) {
    for (let days = -5; days <= 120; days += 1) {
      const bigDay = new Date(Date.parse(`${TODAY}T00:00:00Z`) + days * 86_400_000)
        .toISOString()
        .slice(0, 10);
      const dates = suggestDates(variant, bigDay, TODAY);
      assert.ok(dates.length <= MAX_SUGGESTED_DATES);
      for (const { date } of dates) {
        assert.ok(date > TODAY, `${variant} ${bigDay}: ${date} is not after today`);
        assert.ok(date < bigDay, `${variant} ${bigDay}: ${date} is not before the day`);
      }
      assert.equal(new Set(dates.map((d) => d.date)).size, dates.length, "no two on one day");
    }
  }
});

test("a big day tomorrow, today, past, missing or unreadable suggests nothing", () => {
  assert.deepEqual(suggestDates("wedding", "2027-01-11", TODAY), []);
  assert.deepEqual(suggestDates("plain", TODAY, TODAY), []);
  assert.deepEqual(suggestDates("launch", "2026-12-25", TODAY), []);
  assert.deepEqual(suggestDates("school", null, TODAY), []);
  assert.deepEqual(suggestDates("plain", "2027-02-30", TODAY), []);
  assert.deepEqual(suggestDates("plain", "soon", TODAY), []);
});

test("two days out: the halfway point and the final check share a day, one is offered", () => {
  assert.deepEqual(suggestDates("plain", "2027-01-12", TODAY), [
    { title: "Halfway point", date: "2027-01-11" },
  ]);
});

test("an unknown variant gets the plain set", () => {
  assert.deepEqual(
    suggestDates("mystery" as never, "2027-01-30", TODAY),
    suggestDates("plain", "2027-01-30", TODAY),
  );
});
