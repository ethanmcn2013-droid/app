import { test } from "node:test";
import assert from "node:assert/strict";
import { ASK_MESSAGE, askHint, homeFlight } from "./link-ended-model";

const BANNED = /\b(AI|smart|intelligent|recommends|seamless|delight|knows|kanban|sprint|stakeholder)\b|!|\u2014/i;

test("the hint says what happened, and nothing before the press", () => {
  assert.equal(askHint(null), "");
  assert.match(askHint("copied"), /^A message asking for a new link is copied\./);
  assert.match(askHint("manual"), /^Ask whoever shared this with you to send a new link\./);
});

test("the copy is plain: no banned words, exclamation marks or em dashes", () => {
  for (const words of [ASK_MESSAGE, askHint("copied"), askHint("manual")]) assert.doesNotMatch(words, BANNED, words);
});

test("the flight ends exactly on the lockup, at its size", () => {
  const frames = homeFlight({ left: 1500, top: 280, width: 330, height: 330 }, { left: 20, top: 20, width: 24, height: 24 });
  assert.equal(frames[0].transform, "translate(0px, 0px) scale(1)");
  assert.equal(frames[2].transform, "translate(-1480px, -260px) scale(0.073)");
});

test("the flight lifts above the straight line, but never more than 120 px", () => {
  const frames = homeFlight({ left: 1500, top: 280, width: 330, height: 330 }, { left: 20, top: 20, width: 24, height: 24 });
  const mid = String(frames[1].transform).match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/)!;
  assert.equal(Number(mid[1]), -740);
  assert.equal(Number(mid[2]), -130 - 120);
  assert.equal(frames[1].offset, 0.5);
});

test("a short hop lifts a little, and a zero-width start does not divide by zero", () => {
  const frames = homeFlight({ left: 100, top: 100, width: 0, height: 0 }, { left: 0, top: 100, width: 24, height: 24 });
  assert.equal(frames[2].transform, "translate(-100px, 0px) scale(1)");
  assert.match(String(frames[1].transform), /translate\(-50px, -12px\)/);
});
