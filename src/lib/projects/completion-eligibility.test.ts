import assert from "node:assert/strict";
import { test } from "node:test";
import { completionEligibility, eligibilityFingerprint } from "./completion-eligibility";

test("an empty project is never complete", () => {
  const e = completionEligibility([]);
  assert.equal(e.eligible, false);
  assert.equal(e.reason, "empty");
});

test("a project with only archived tasks is empty", () => {
  assert.equal(completionEligibility([{ id: "a", done: true, archived: true }]).reason, "empty");
});

test("one open task keeps the project open", () => {
  const e = completionEligibility([{ id: "a", done: true }, { id: "b", done: false }]);
  assert.equal(e.eligible, false);
  assert.equal(e.reason, "open");
  assert.equal(e.openTasks, 1);
});

test("every task done makes the project ready", () => {
  const e = completionEligibility([{ id: "a", done: true }, { id: "b", done: true, milestone: true }]);
  assert.equal(e.eligible, true);
  assert.equal(e.tasks, 2);
  assert.equal(e.milestones, 1);
});

test("an open subtask keeps the project open", () => {
  const e = completionEligibility([{ id: "a", done: true }, { id: "a1", parentId: "a", done: false }]);
  assert.equal(e.eligible, false);
  assert.equal(e.openSubtasks, 1);
  assert.equal(e.tasks, 1);
  assert.equal(e.subtasks, 1);
});

test("subtasks alone do not make a project", () => {
  assert.equal(completionEligibility([{ id: "a1", parentId: "a", done: true }]).reason, "empty");
});

test("archived open tasks do not block completion", () => {
  assert.equal(completionEligibility([{ id: "a", done: true }, { id: "b", done: false, archived: true }]).eligible, true);
});

test("the fingerprint changes when any task changes and ignores order", () => {
  const one = eligibilityFingerprint([{ id: "a", done: true }, { id: "b", done: true }]);
  assert.equal(one, eligibilityFingerprint([{ id: "b", done: true }, { id: "a", done: true }]));
  assert.notEqual(one, eligibilityFingerprint([{ id: "a", done: true }, { id: "b", done: false }]));
  assert.notEqual(one, eligibilityFingerprint([{ id: "a", done: true }, { id: "b", done: true }, { id: "c", done: true }]));
});
