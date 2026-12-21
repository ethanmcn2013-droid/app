import { test } from "node:test";
import assert from "node:assert/strict";
import { doneFoldCopy, foldRiseDelay } from "./done-fold-model";

test("the fold counts the real number of done tasks", () => {
  assert.deepEqual(doneFoldCopy(8), { count: "8 tasks done", action: "Show them", label: "Show them, 8 tasks done" });
  assert.equal(doneFoldCopy(23).count, "23 tasks done");
});

test("one task is singular", () => {
  assert.deepEqual(doneFoldCopy(1), { count: "1 task done", action: "Show it", label: "Show it, 1 task done" });
});

test("odd counts never read as a fraction or a negative", () => {
  assert.equal(doneFoldCopy(2.7).count, "2 tasks done");
  assert.equal(doneFoldCopy(-3).count, "0 tasks done");
});

test("rows rise 40 ms apart and stop stepping after the eighth", () => {
  assert.deepEqual([0, 1, 2, 7, 8, 9, 40].map(foldRiseDelay), [0, 40, 80, 280, 320, 320, 320]);
  assert.equal(foldRiseDelay(-1), 0);
});
