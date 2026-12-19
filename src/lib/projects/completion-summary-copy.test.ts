import assert from "node:assert/strict";
import { test } from "node:test";
import { completionRowWords, milestoneWords, summaryStanding } from "./completion-summary-copy";

const rec = (sequence: number, completedAt: string, reopenedAt: string | null = null) => ({ sequence, completedAt, reopenedAt });

test("no record yet says so", () => {
  assert.equal(summaryStanding([], false), "Not completed yet.");
});

test("one standing completion", () => {
  assert.equal(summaryStanding([rec(1, "2027-06-03T12:00:00Z")], true), "Completed 3\u00a0June\u00a02027.");
});

test("completed twice reads as the brief asks", () => {
  const list = [rec(2, "2027-06-03T12:00:00Z"), rec(1, "2027-05-01T12:00:00Z", "2027-05-02T12:00:00Z")];
  assert.equal(summaryStanding(list, true), "Completed twice. Latest 3\u00a0June\u00a02027.");
});

test("reopened says the project is open again and keeps the history", () => {
  const list = [rec(1, "2027-05-01T12:00:00Z", "2027-05-02T12:00:00Z")];
  assert.equal(summaryStanding(list, false), "Reopened, and open again. Completed once before, latest 1\u00a0May\u00a02027.");
});

test("history rows name who completed it and whether it stands", () => {
  assert.deepEqual(completionRowWords(rec(1, "2027-05-01T12:00:00Z", "2027-05-02T12:00:00Z"), "Orla"), {
    title: "Completed on 1\u00a0May\u00a02027 by Orla",
    detail: "Reopened on 2\u00a0May\u00a02027",
  });
  assert.equal(completionRowWords(rec(2, "2027-06-03T12:00:00Z"), null).detail, "Standing");
});

test("milestones show their date, and when they were reached", () => {
  assert.equal(milestoneWords({ date: "2026-08-01T09:00:00Z", doneAt: null }), "1\u00a0August\u00a02026.");
  assert.equal(milestoneWords({ date: null, doneAt: "2026-12-19T12:00:00Z" }), "No date set. Reached 19\u00a0December\u00a02026.");
});
