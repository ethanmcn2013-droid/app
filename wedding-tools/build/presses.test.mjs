import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../engine.mjs";

/* Whoever goes down the list answers for one family after the other. A line that has been answered stays where it is until the pointer has left the list, so the next press is always for the family they are looking at.
   Before, a line went after a third of a second and the next one came up under the pointer: whoever moved down one line at a time skipped families without noticing. */
const src = part("guests/tabs.js");

test("no answered line goes while the pointer is in the list", () => {
  const calls = src.split("\n").filter((l) => /\bfoldNow\(/.test(l));
  assert.equal(calls.length, 3, "one for the pointer that has left, one for a finger, and one for the very last answer: then there is no next family that could come up under the pointer");
  for (const l of calls) assert.match(l, /if \(over \|\||if \(finger\)|!facts\(Store\.S\)\.waiting && tabNow/);
});

test("a second press on a tick that has just been given is swallowed", () => {
  assert.match(src, /closest\?\.\("\.ans\[data-did\]"\) && e\.timeStamp - Math\.max\(last\.at, tickAt\) < 700/);
});
