import assert from "node:assert/strict";
import { test } from "node:test";
import { isPaletteShortcut, type PaletteKeyEvent } from "./palette-shortcut";

const key = (over: Partial<PaletteKeyEvent>): PaletteKeyEvent => ({
  key: "",
  code: "",
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  target: null,
  ...over,
});
const field = { closest: (selector: string) => (selector.includes("input") ? {} : null) } as unknown as EventTarget;
const page = { closest: () => null } as unknown as EventTarget;

test("Cmd or Ctrl K opens the palette anywhere, Shift K does not", () => {
  assert.equal(isPaletteShortcut(key({ key: "k", metaKey: true })), true);
  assert.equal(isPaletteShortcut(key({ key: "K", ctrlKey: true, target: field })), true);
  assert.equal(isPaletteShortcut(key({ key: "k", ctrlKey: true, shiftKey: true })), false);
  assert.equal(isPaletteShortcut(key({ key: "k" })), false);
});

test("Ctrl Space opens it outside text fields only; Cmd Space is never bound", () => {
  assert.equal(isPaletteShortcut(key({ key: " ", code: "Space", ctrlKey: true, target: page })), true);
  assert.equal(isPaletteShortcut(key({ key: " ", code: "Space", ctrlKey: true, target: field })), false);
  assert.equal(isPaletteShortcut(key({ key: " ", code: "Space", metaKey: true, target: page })), false);
  assert.equal(isPaletteShortcut(key({ key: " ", code: "Space", target: page })), false);
});
