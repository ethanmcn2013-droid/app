import assert from "node:assert/strict";
import { test } from "node:test";
import type { M4Mark } from "../m4/m4-model";
import { liftOf } from "../m4/m4-photo-model";
import { blocksOf, lineOf, openAtFirst } from "./glide-layout";
import { frameOf, spreadOf } from "./large-engine";
import { settle, startsOf } from "./line-engine";

const near = (a: number, b: number, about: string) => assert.ok(Math.abs(a - b) < 0.05, `${about}: ${a} and ${b}`);
const photo = { large: "/l", small: "/s", width: 1600, height: 1200 };
const plan = (...dates: readonly (readonly [id: string, days: number, photos: number])[]): M4Mark[] => dates.map(([id, daysUntil, photos], i) => ({
  id, title: id, daysUntil, isFinal: i === dates.length - 1, isNext: false, photos: Array(photos).fill(photo),
  date: new Date(Date.UTC(2026, 6, 16 + daysUntil)).toISOString().slice(0, 10),
}) as unknown as M4Mark);

test("the large photo and its words are inside every window", () => {
  for (const [w, h] of [[2133, 1014], [1920, 1080], [1366, 650], [1024, 768], [820, 1180], [390, 844], [360, 640], [844, 390]]) for (const alone of [false, true]) {
    const { W, H, x, y } = frameOf(w, h, alone);
    assert.ok(x >= 0 && x + W <= w + 0.01, `${w}x${h}: across`);
    assert.ok(y >= 0 && y + H < h - 60, `${w}x${h}: ${y + H} leaves room for the words`);
  }
});

test("the line under it is full, in order, and every date can be pressed", () => {
  for (const [n, width] of [[1, 900], [2, 350], [8, 900], [30, 900]]) for (let open = 0; open < n; open += 1) {
    const places = spreadOf(n, open, width);
    places.forEach(({ x, w }, i) => near(x, i === 0 ? 0 : places[i - 1].x + places[i - 1].w, `${n}: ${i} begins where the last one ends`));
    near(places[n - 1].x + places[n - 1].w, width, `${n}: its end`);
    assert.ok(places.every(({ w }) => w > 8));
  }
});

test("a photo is picked up from the part of it that shows", () => {
  const full = { left: 300, top: 40, width: 1200, height: 800 };
  const small = { left: 100, top: 200, width: 600, height: 400 };
  // A slim tile shows a strip from the middle of the open photo's box.
  for (const seen of [small, { left: 340, top: 200, width: 120, height: 400 }]) {
    const lift = liftOf(small, full, seen);
    const left = full.left + full.width / 2 + lift.x - (full.width * lift.scale) / 2;
    const top = full.top + full.height / 2 + lift.y - (full.height * lift.scale) / 2;
    near(left + lift.left * lift.scale, seen.left, "left"); near(top + lift.top * lift.scale, seen.top, "top");
    near(left + (full.width - lift.right) * lift.scale, seen.left + seen.width, "right"); near(top + (full.height - lift.bottom) * lift.scale, seen.top + seen.height, "bottom");
  }
});

test("a date that was added grows from where it belongs, and nothing starts outside the line", () => {
  const was = plan(["a", -200, 3], ["b", -90, 0], ["c", -20, 0], ["day", 400, 0]);
  const settled = (marks: M4Mark[]) => { const line = lineOf(blocksOf(marks), openAtFirst(marks, false)); return { line, tiles: settle(line, false, 1764, 1014, Math.max(0, line.open), 0).tiles }; };
  const before = settled(was);
  const end = Math.max(...before.tiles.map(({ x, w }) => x + w));
  for (const now of [
    plan(["a", -200, 3], ["b", -90, 1], ["c", -20, 0], ["day", 400, 0]),
    plan(["a", -200, 3], ["b", -90, 0], ["c", -20, 0], ["new", 30, 0], ["day", 400, 0]),
    plan(["new", -400, 0], ["a", -200, 3], ["b", -90, 0], ["c", -20, 0], ["day", 400, 0]),
  ]) {
    const starts = startsOf(before, settled(now).line);
    assert.ok(starts.size > 0);
    for (const [key, { x, w }] of starts) assert.ok(Number.isFinite(x) && w >= 0 && x >= 0 && x + w <= end + 20, `${key}: ${x}, ${w}`);
  }
});
