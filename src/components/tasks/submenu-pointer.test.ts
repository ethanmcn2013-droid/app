import { test } from "node:test";
import assert from "node:assert/strict";
import { pointLandsIn } from "./submenu-pointer";

const submenu = { left: 256, top: 242, right: 476, bottom: 412 };

test("a pointer that jumps from the trigger onto the submenu has landed in it", () => {
  assert.equal(pointLandsIn({ x: 300, y: 290 }, submenu), true);
});

test("the shared edge with the parent menu counts as inside", () => {
  assert.equal(pointLandsIn({ x: 476, y: 258 }, submenu), true);
});

test("leaving the trigger anywhere else lets the submenu close", () => {
  assert.equal(pointLandsIn({ x: 540, y: 290 }, submenu), false);
  assert.equal(pointLandsIn({ x: 300, y: 420 }, submenu), false);
});
