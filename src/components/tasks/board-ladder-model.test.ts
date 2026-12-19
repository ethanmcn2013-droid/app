import assert from "node:assert/strict";
import { test } from "node:test";
import { batchWords, ladderStep, type Placement } from "./board-ladder-model";

const done = new Set(["done"]);
const at = (entries: Record<string, string>): Placement => new Map(Object.entries(entries));

test("first sight of a board is never a moment", () => {
  const step = ladderStep({ before: null, after: at({ a: "done" }), doneKeys: done, batch: null, now: 0 });
  assert.equal(step.size, "none");
});

test("one card reaching done is the small moment", () => {
  const step = ladderStep({ before: at({ a: "todo", b: "todo", c: "doing" }), after: at({ a: "done", b: "todo", c: "doing" }), doneKeys: done, batch: null, now: 100 });
  assert.equal(step.size, "small");
  assert.deepEqual(step.arrived, ["a"]);
  assert.equal(step.column, "done");
  assert.equal(step.count, 1);
});

test("a bulk complete is one medium moment for the batch", () => {
  const step = ladderStep({ before: at({ a: "todo", b: "todo", c: "doing", d: "doing" }), after: at({ a: "done", b: "done", c: "done", d: "doing" }), doneKeys: done, batch: null, now: 0 });
  assert.equal(step.size, "medium");
  assert.equal(step.count, 3);
  assert.equal(batchWords(step.count), "3 done");
});

test("cards landing within the window join the batch", () => {
  const first = ladderStep({ before: at({ a: "todo", b: "todo", c: "todo" }), after: at({ a: "done", b: "todo", c: "todo" }), doneKeys: done, batch: null, now: 0 });
  const second = ladderStep({ before: at({ a: "done", b: "todo", c: "todo" }), after: at({ a: "done", b: "done", c: "todo" }), doneKeys: done, batch: first.batch, now: 1200 });
  assert.equal(second.size, "medium");
  assert.equal(second.count, 2);
  const late = ladderStep({ before: at({ a: "done", b: "done", c: "todo", d: "todo" }), after: at({ a: "done", b: "done", c: "done", d: "todo" }), doneKeys: done, batch: second.batch, now: 9000 });
  assert.equal(late.size, "small");
});

test("a working column emptied by moves closes its ring once", () => {
  const step = ladderStep({ before: at({ a: "doing", b: "todo" }), after: at({ a: "review", b: "todo" }), doneKeys: done, batch: null, now: 0 });
  assert.deepEqual(step.emptied, ["doing"]);
  assert.equal(step.size, "medium");
});

test("deleting a column's last card is not an emptying", () => {
  const step = ladderStep({ before: at({ a: "doing", b: "todo" }), after: at({ b: "todo" }), doneKeys: done, batch: null, now: 0 });
  assert.deepEqual(step.emptied, []);
  assert.equal(step.size, "none");
});

test("the last task done is the large rung, so the board stays quiet", () => {
  const step = ladderStep({ before: at({ a: "done", b: "todo" }), after: at({ a: "done", b: "done" }), doneKeys: done, batch: null, now: 0 });
  assert.equal(step.size, "none");
  assert.equal(step.batch, null);
});

test("undo takes a card back out of the batch", () => {
  const batch = { at: 0, column: "done", ids: ["a", "b"] };
  const step = ladderStep({ before: at({ a: "done", b: "done", c: "todo" }), after: at({ a: "done", b: "todo", c: "todo" }), doneKeys: done, batch, now: 500 });
  assert.deepEqual(step.left, ["b"]);
  assert.deepEqual(step.batch?.ids, ["a"]);
  assert.equal(step.size, "none");
});

test("a new task added straight into done is not a completion", () => {
  const step = ladderStep({ before: at({ a: "todo" }), after: at({ a: "todo", b: "done" }), doneKeys: done, batch: null, now: 0 });
  assert.equal(step.size, "none");
});

test("several done columns each count as done", () => {
  const keys = new Set(["done", "shipped"]);
  const step = ladderStep({ before: at({ a: "todo", b: "todo" }), after: at({ a: "shipped", b: "todo" }), doneKeys: keys, batch: null, now: 0 });
  assert.equal(step.size, "small");
  assert.equal(step.column, "shipped");
});
