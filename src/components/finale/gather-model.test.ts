import assert from "node:assert/strict";
import { test } from "node:test";
import { gatherOrigins, sampleEvenly, MAX_GATHER_DOTS, type Box } from "./gather-model";

const vp = { width: 1920, height: 1080 };
const row = (i: number): Box => ({ left: 1500, top: 200 + i * 40, width: 300, height: 32 });
const lane: Box = { left: 1490, top: 160, width: 320, height: 880 };

test("each shown done task gives one dot from its own centre", () => {
  const dots = gatherOrigins({ shown: [row(0), row(1), row(2)], total: 3, doneLane: lane, viewport: vp });
  assert.equal(dots.length, 3);
  assert.deepEqual(dots[0], { x: 1650, y: 216 });
});

test("tasks folded below the compact Done list rise from inside the Done column", () => {
  const shown = [0, 1, 2, 3, 4].map(row);
  const dots = gatherOrigins({ shown, total: 40, doneLane: lane, viewport: vp });
  assert.equal(dots.length, 40);
  const folded = dots.slice(5);
  assert.ok(folded.every((p) => p.x >= lane.left && p.x <= lane.left + lane.width));
  assert.ok(folded.every((p) => p.y > 200 + 4 * 40 + 16 && p.y <= lane.top + lane.height));
});

test("a big project is sampled to at most 120 dots, shared in proportion", () => {
  const shown = [0, 1, 2, 3, 4].map(row);
  const dots = gatherOrigins({ shown, total: 400, doneLane: lane, viewport: vp });
  assert.equal(dots.length, MAX_GATHER_DOTS);
  // 5 of 400 shown: they still get at least one dot.
  assert.ok(dots.some((p) => p.y === 216));
});

test("with no Done column on screen the unseen work rises from the foot of the page", () => {
  const dots = gatherOrigins({ shown: [], total: 12, doneLane: null, viewport: vp });
  assert.equal(dots.length, 12);
  assert.ok(dots.every((p) => p.y >= vp.height * 0.82));
});

test("off-screen and zero-size boxes do not count as shown", () => {
  const dots = gatherOrigins({ shown: [{ left: 10, top: 2000, width: 50, height: 20 }, { left: 0, top: 0, width: 0, height: 0 }], total: 2, doneLane: lane, viewport: vp });
  assert.equal(dots.length, 2);
  assert.ok(dots.every((p) => p.x >= lane.left));
});

test("nothing done means no dots", () => {
  assert.deepEqual(gatherOrigins({ shown: [], total: 0, doneLane: lane, viewport: vp }), []);
});

test("sampleEvenly keeps the first and spreads the rest", () => {
  assert.deepEqual(sampleEvenly([1, 2, 3, 4, 5, 6], 3), [1, 3, 5]);
  assert.deepEqual(sampleEvenly([1, 2], 5), [1, 2]);
});
