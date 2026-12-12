import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isBareClick, pointLandsIn } from "./submenu-pointer";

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

test("the F shortcut's click opens the Filter menu; a press is left to the menu itself", () => {
  // element.click(), which the shortcut and assistive tech use, reports detail 0.
  assert.equal(isBareClick({ detail: 0 }), true);
  assert.equal(isBareClick({ detail: 1 }), false);
  assert.equal(isBareClick({ detail: 2 }), false);
});

test("the Filter menu is wired for that click and opens by state", () => {
  const toolbar = readFileSync(new URL("./toolbar.tsx", import.meta.url), "utf8");
  const filter = toolbar.slice(toolbar.indexOf("export function FilterMenu"), toolbar.indexOf("function SavedViewRow"));
  assert.match(filter, /<MenuRoot\s+open=\{open\}/);
  assert.match(filter, /if \(isBareClick\(event\)\) setOpen\(true\)/);
});
