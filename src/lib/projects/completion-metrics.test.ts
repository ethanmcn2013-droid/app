import assert from "node:assert/strict";
import { test } from "node:test";
import { buildCompletionMetrics, completionHistoryLine, metricTiles, parseCompletionMetrics } from "./completion-metrics";

const base = { projectName: "Mara and Finn", contextType: "wedding", createdAt: new Date("2027-01-01T10:00:00Z"), completedAt: new Date("2027-06-03T16:42:00Z") };

test("only proven values are kept; missing ones are left out, never zero", () => {
  const m = buildCompletionMetrics({ ...base, tasks: [{ id: "a", done: true }, { id: "b", done: true }], contributorIds: ["u1"] });
  assert.equal(m.tasks, 2);
  assert.equal(m.days, 154);
  assert.equal("subtasks" in m, false);
  assert.equal("milestones" in m, false);
  assert.equal("contributors" in m, false);
  assert.deepEqual(metricTiles(m).map((t) => t.key), ["tasks", "days"]);
});

test("subtasks, milestones and two or more people appear when real", () => {
  const m = buildCompletionMetrics({
    ...base,
    tasks: [{ id: "a", done: true, milestone: true }, { id: "a1", parentId: "a", done: true }],
    contributorIds: ["u1", "u2", "u2", ""],
  });
  assert.equal(m.subtasks, 1);
  assert.equal(m.milestones, 1);
  assert.equal(m.contributors, 2);
  assert.deepEqual(metricTiles(m).map((t) => t.label), ["task completed", "subtask", "milestone reached", "days, start to finish", "people involved"]);
});

test("a project finished the day it began took one day", () => {
  const m = buildCompletionMetrics({ ...base, createdAt: base.completedAt, tasks: [{ id: "a", done: true }], contributorIds: [] });
  assert.equal(m.days, 1);
});

test("a stored snapshot round-trips and rejects anything unproven", () => {
  const m = buildCompletionMetrics({ ...base, tasks: [{ id: "a", done: true }], contributorIds: [] });
  assert.deepEqual(parseCompletionMetrics(JSON.stringify(m)), m);
  assert.equal(parseCompletionMetrics("{}"), null);
  assert.equal(parseCompletionMetrics("not json"), null);
  const forged = parseCompletionMetrics(JSON.stringify({ ...m, subtasks: 0, contributors: 1 }));
  assert.equal(forged && "subtasks" in forged, false);
  assert.equal(forged && "contributors" in forged, false);
});

test("the history line counts completions", () => {
  assert.match(completionHistoryLine(2, "2027-06-03T12:00:00Z"), /^Completed twice\. Latest 3\u00a0June\u00a02027\.$/);
  assert.match(completionHistoryLine(1, "2027-06-03T12:00:00Z"), /^Completed 3\u00a0June\u00a02027\.$/);
});
