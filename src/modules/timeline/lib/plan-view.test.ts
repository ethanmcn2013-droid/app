/**
 * Earlier and Later: what a date can trade places with, and what is saved.
 *
 *   node --import tsx --test src/modules/timeline/lib/plan-view.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { applyRunOrder, displayOrder, moveRun, type PlanNode } from "./plan-view";

const node = (id: string, targetDate: string | null, sortOrder: number, audienceState: PlanNode["audienceState"] = "next"): PlanNode => ({ id, targetDate, sortOrder, audienceState });
const ids = (nodes: readonly PlanNode[]) => nodes.map((each) => each.id);

const plan = [
  node("later", "2026-09-12", 0, "later"),
  node("second", "2026-08-01", 2),
  node("first", "2026-08-01", 1),
  node("sooner", "2026-07-20", 5),
  node("ticked", "2026-08-01", 3, "covered"),
  node("undated-b", null, 7),
  node("undated-a", null, 6, "later"),
];

test("a date trades places only with the ones that share its day and state", () => {
  assert.deepEqual(ids(moveRun(plan, "second")), ["first", "second"]);
  assert.deepEqual(ids(moveRun(plan, "sooner")), ["sooner"]);
  assert.deepEqual(ids(moveRun(plan, "undated-b")), ["undated-a", "undated-b"]);
  assert.deepEqual(moveRun(plan, "gone"), []);
});

test("a move changes that run alone, and every date keeps a number", () => {
  assert.deepEqual(ids(displayOrder(plan)), ["sooner", "first", "second", "later", "undated-a", "undated-b", "ticked"]);
  const moved = applyRunOrder(plan, ["second", "first"]);
  assert.deepEqual(ids(moved), ["sooner", "second", "first", "later", "undated-a", "undated-b", "ticked"]);
  assert.deepEqual(moved.map((each) => each.sortOrder), [0, 1, 2, 3, 4, 5, 6]);
  // Read back from what was saved, it is the same order.
  assert.deepEqual(ids(displayOrder(moved)), ids(moved));
});
