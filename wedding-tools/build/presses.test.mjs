import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../engine.mjs";

/* Whoever answers for one family after the other presses on one spot. Every press there is an answer, and only a double-click is one press.
   The rule is a line of its own in guests/tabs.js: it is given how long ago the last press was, and says how many presses count now. */
const line = part("guests/tabs.js").split("\n").find((l) => l.startsWith("const inRun = "));
const inRun = new Function(`${line} return inRun;`)();
const counted = (gaps) => {
  const run = { n: 1, owed: false };
  return [Number.POSITIVE_INFINITY, ...gaps].reduce((sum, gap) => sum + inRun(run, gap), 0);
};
const every = (ms, times) => counted(Array(times - 1).fill(ms));

test("six presses in a row are six answers, and so are ten, however quick they are", () => {
  for (const ms of [40, 70, 120, 180, 229, 230, 250, 340, 600]) for (const times of [3, 6, 10]) assert.equal(every(ms, times), times, `${times} presses, ${ms} ms apart`);
});

test("a double-click is one answer", () => {
  for (const ms of [40, 90, 150, 229]) assert.equal(every(ms, 2), 1, `${ms} ms`);
  assert.equal(every(260, 2), 2, "two presses that are no double-click are two");
});

test("a hand is not a clock: a run that slows down and hurries loses none, and counts none twice", () => {
  assert.equal(counted([120, 180, 260, 90, 240, 70]), 7);
  assert.equal(counted([240, 90, 240, 90]), 5);
  for (let i = 0; i < 400; i++) {
    const gaps = Array.from({ length: 2 + (i % 9) }, (_, j) => 60 + ((i * 37 + j * 71) % 280));
    assert.equal(counted(gaps), gaps.length + 1, gaps.join(" "));
  }
});

test("after a pause it begins again", () => {
  assert.equal(counted([100, 100, 2000, 100]), 4, "three, and then a double-click");
});
