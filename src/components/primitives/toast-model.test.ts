import { test } from "node:test";
import assert from "node:assert/strict";
import { HOLD, announcement, kindForTone, maxToasts, overflowing, stackBottom } from "./toast-model";

test("holds by kind; a failure stays until dealt with", () => {
  assert.equal(HOLD.saved, 6000);
  assert.equal(HOLD.copied, 3000);
  assert.equal(HOLD.failed, 0);
  assert.equal(kindForTone("error"), "failed");
  assert.equal(kindForTone("success"), "saved");
  assert.equal(kindForTone(undefined), "info");
});

test("three at most on a wide screen, two on a phone", () => {
  assert.equal(maxToasts(1920), 3);
  assert.equal(maxToasts(390), 2);
});

test("the oldest that is not waiting on you leaves first; a failure is never pushed out", () => {
  const stack = [
    { id: "fail", hold: 0 },
    { id: "a", hold: 6000 },
    { id: "b", hold: 4000 },
    { id: "c", hold: 3000 },
  ];
  assert.deepEqual(overflowing(stack, 3).map((x) => x.id), ["a"]);
  assert.deepEqual(overflowing(stack, 2).map((x) => x.id), ["a", "b"]);
  assert.deepEqual(overflowing([{ id: "f1", hold: 0 }, { id: "f2", hold: 0 }, { id: "f3", hold: 0 }], 2), []);
});

test("the stack climbs above the In development pill when they share columns", () => {
  // 1440x900: work panel from 256, stack 280 to 680; pill centred, 570 to 870, bottom 18, 32 tall.
  const pill = { left: 570, right: 870, top: 850, bottom: 882 };
  const bottom = stackBottom({ viewportHeight: 900, panelBottom: 892, inset: 24, left: 280, width: 400, obstacles: [pill] });
  assert.equal(bottom, 900 - 850 + 8);
  const stackEdge = 900 - bottom;
  assert.ok(stackEdge <= pill.top, "the stack's foot sits above the pill's top");
});

test("the stack stays put when the pill is clear of its columns", () => {
  // 1920x1080: stack 280 to 680; pill 810 to 1110.
  const pill = { left: 810, right: 1110, top: 1030, bottom: 1062 };
  assert.equal(stackBottom({ viewportHeight: 1080, panelBottom: 1072, inset: 24, left: 280, width: 400, obstacles: [pill] }), 8 + 24);
});

test("stacked obstacles: climbs above a pill that is itself above a bottom nav", () => {
  const nav = { left: 0, right: 390, top: 788, bottom: 844 };
  const pill = { left: 60, right: 330, top: 740, bottom: 772 };
  const bottom = stackBottom({ viewportHeight: 844, panelBottom: 844, inset: 16, left: 16, width: 358, obstacles: [pill, nav] });
  assert.equal(bottom, 844 - 740 + 8);
});

test("announcements carry the way out", () => {
  assert.equal(announcement("Due date moved to 14 Aug", { undo: true, act: "Undo" }), "Due date moved to 14 Aug. Undo with Control Z.");
  assert.equal(announcement("Couldn’t save the new due date.", { act: "Try again" }), "Couldn’t save the new due date. Try again with Alt T.");
  assert.equal(announcement("Link to the task copied", {}), "Link to the task copied.");
});
