import assert from "node:assert/strict";
import { test } from "node:test";
import {
  BURST_PIECES,
  MAX_PIECES,
  MIN_PIECES,
  TONE_SHARES,
  burstFrom,
  landAll,
  look,
  pickTone,
  pieceCount,
  spawn,
  step,
  stillScatter,
  variantFrom,
  type Piece,
} from "./confetti-model";

const desk = { width: 1920, height: 1080 };
const phone = { width: 390, height: 844 };
const run = (pieces: Piece[], seconds: number, dt = 1 / 60) => {
  let live = pieces.length;
  for (let t = 0; t < seconds && live; t += dt) live = step(pieces, dt);
  return live;
};

test("piece count: 120 on a desktop, fewer on a phone, never under the floor", () => {
  assert.equal(pieceCount(desk), MAX_PIECES);
  const p = pieceCount(phone);
  assert.ok(p < MAX_PIECES && p >= MIN_PIECES, String(p));
  assert.equal(pieceCount({ width: 100, height: 100 }), MIN_PIECES);
  assert.equal(pieceCount({ width: 4000, height: 3000 }), MAX_PIECES);
});

test("only the mark's two parts fly: rings and dots", () => {
  const pieces = spawn("release", { viewport: desk });
  assert.ok(pieces.every((p) => p.shape === "ring" || p.shape === "dot"));
  assert.ok(pieces.some((p) => p.shape === "ring") && pieces.some((p) => p.shape === "dot"));
});

test("the palette is mostly indigo", () => {
  assert.equal(TONE_SHARES.reduce((a, b) => a + b, 0).toFixed(6), "1.000000");
  const tones = spawn("release", { viewport: desk }).map((p) => p.tone);
  const indigo = tones.filter((t) => t === 0 || t === 1).length / tones.length;
  assert.ok(indigo > 0.65, String(indigo));
  assert.equal(pickTone(0), 0);
  assert.equal(pickTone(0.99), 3);
});

test("seeded: the same throw twice is the same throw", () => {
  const a = spawn("release", { viewport: desk, seed: 3 });
  const b = spawn("release", { viewport: desk, seed: 3 });
  run(a, 1);
  run(b, 1);
  assert.deepEqual(a, b);
});

test("release: bursts out, hangs, then falls, and is gone inside four seconds", () => {
  const origin = { x: 960, y: 420 };
  const pieces = spawn("release", { viewport: desk, origin });
  run(pieces, 0.6);
  const up = pieces.filter((p) => p.y < origin.y).length;
  assert.ok(up > pieces.length * 0.5, `${up} of ${pieces.length} above the mark at 0.6 s`);
  // At the top of the arc they hang: vertical speed is small.
  const slow = pieces.filter((p) => Math.abs(p.vy) < 260).length;
  assert.ok(slow > pieces.length * 0.5, `${slow} hanging`);
  run(pieces, 1.2);
  assert.ok(pieces.filter((p) => p.age < p.life).every((p) => p.vy > 0), "falling by 1.8 s");
  assert.equal(run(pieces, 2.2), 0, "all gone by 4 s");
});

test("burst: small, upward, and gone inside 1.7 seconds", () => {
  const origin = { x: 300, y: 600 };
  const pieces = spawn("burst", { viewport: desk, origin });
  assert.equal(pieces.length, BURST_PIECES);
  assert.ok(pieces.every((p) => p.vy < 0), "all launch upward");
  assert.equal(run(pieces, 1.7), 0);
});

test("a phone throw stays roughly on the phone", () => {
  const origin = { x: 195, y: 300 };
  const pieces = spawn("release", { viewport: phone, origin });
  run(pieces, 0.8);
  const inside = pieces.filter((p) => p.x > -40 && p.x < phone.width + 40).length;
  assert.ok(inside > pieces.length * 0.75, `${inside} of ${pieces.length}`);
});

test("variants all end", () => {
  for (const kind of ["drift", "corners"] as const) {
    const pieces = spawn(kind, { viewport: desk });
    assert.equal(run(pieces, 6), 0, kind);
  }
});

test("look: blooms in, holds, fades out; a ring flattens but never to a line", () => {
  const [p] = spawn("release", { viewport: desk, count: 1 });
  p.delay = 0;
  p.age = 0;
  assert.ok(look(p).scale < 0.5);
  p.age = 0.5;
  assert.equal(look(p).alpha, 1);
  p.age = p.life - 0.35;
  assert.ok(Math.abs(look(p).alpha - 0.5) < 0.01);
  const ring = { ...p, shape: "ring" as const, tumble: Math.PI / 2, age: 0.5 };
  assert.ok(look(ring).flat >= 0.18);
});

test("landing fades every piece out quickly instead of freezing it", () => {
  const pieces = spawn("release", { viewport: desk });
  run(pieces, 0.3);
  landAll(pieces);
  assert.equal(run(pieces, 0.25), 0);
});

test("reduced motion: a still scatter round the mark that does not move", () => {
  const origin = { x: 960, y: 400 };
  const pieces = stillScatter(origin, desk);
  assert.equal(pieces.length, 18);
  const before = pieces.map((p) => [p.x, p.y]);
  step(pieces, 1);
  assert.deepEqual(pieces.map((p) => [p.x, p.y]), before);
  assert.ok(pieces.every((p) => look(p).alpha === 1));
  assert.ok(pieces.every((p) => Math.hypot(p.x - origin.x, p.y - origin.y) > 60), "clear of the mark");
});

test("review toggles read from the address", () => {
  assert.equal(variantFrom(""), "release");
  assert.equal(variantFrom("?confetti=drift"), "drift");
  assert.equal(variantFrom("?confetti=corners&slow=4"), "corners");
  assert.equal(variantFrom("?confetti=off"), "off");
  assert.equal(variantFrom("?confetti=party"), "release");
  assert.equal(burstFrom(""), true);
  assert.equal(burstFrom("?burst=off"), false);
});

test("quiet boxes: a piece behind the words is a ghost, one well clear is untouched", async () => {
  const { quietAlpha } = await import("./confetti-model");
  const box = { left: 100, top: 100, right: 300, bottom: 160 };
  assert.ok(quietAlpha(200, 130, [box]) < 0.2);
  assert.equal(quietAlpha(200, 260, [box]), 1);
  const edge = quietAlpha(200, 174, [box]);
  assert.ok(edge > 0.2 && edge < 1, String(edge));
});

test("paper: no piece ever leaves the numbers (a floater once did, and drew in the corner)", () => {
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 390, height: 844 }]) {
    const pieces = spawn("release", { origin: { x: viewport.width / 2, y: 240 }, viewport, style: "paper" });
    for (let i = 0; i < 600; i++) {
      step(pieces, 1 / 60);
      for (const p of pieces) assert.ok(Number.isFinite(p.x + p.y + p.tumble), `frame ${i}`);
    }
  }
});
