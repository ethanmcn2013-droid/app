import assert from "node:assert/strict";
import { test } from "node:test";
import type { M4Mark } from "../m4/m4-model";
import { CSS_OPS, GAP, NUM_OPS, ROWS, blocksOf, lengthOf, lineOf, openAtFirst, overOf, placesOf, restOf, shiftOf, sizesOf, spotOf, type Line, type SizeName } from "./glide-layout";
import { keptOf } from "./glide-words";
import { settle } from "./line-engine";
import { partAt, placeAt, sideBySide } from "./reel";

const photo = { large: "/l", small: "/s", width: 1600, height: 1200 };
/** `days` until each date; `photos` on it. The last one is the wedding. */
const plan = (...dates: readonly (readonly [days: number, photos: number])[]): M4Mark[] => {
  const next = dates.findIndex(([days]) => days >= 0);
  return dates.map(([daysUntil, photos], i) => ({
    id: `d${i}`, title: `Date ${i}`, daysUntil, isFinal: i === dates.length - 1, isNext: i === next, photos: Array(photos).fill(photo),
    date: new Date(Date.UTC(2026, 6, 16 + daysUntil)).toISOString().slice(0, 10),
  }) as unknown as M4Mark);
};
const dayIn = (marks: readonly M4Mark[]) => marks.find((mark) => mark.isFinal)!;
const run = (count: number, from: number, step: number, photos = 0) => Array.from({ length: count }, (_, i) => [from + i * step, photos] as const);

const PLANS: Record<string, M4Mark[]> = {
  "photos on all": plan([-200, 3], [-120, 1], [-12, 3], [100, 1], [290, 3], [331, 1], [428, 1], [429, 3]),
  "photos on what has been": plan([-200, 3], [-120, 1], [-12, 3], [100, 0], [290, 0], [331, 0], [429, 0]),
  "no photos": plan([-200, 0], [-120, 0], [100, 0], [290, 0], [429, 0]),
  "one date": plan([429, 0]),
  "one date, three photos": plan([429, 3]),
  "one date, one photo": plan([429, 1]),
  "engaged and the day": plan([-20, 3], [429, 0]),
  "thirty, no photos": plan(...run(15, -300, 19), ...run(14, 10, 20), [429, 0]),
  "thirty, photos here and there": plan(...run(8, -300, 30, 0), [-40, 3], [-20, 0], ...run(10, 10, 20), [250, 2], ...run(8, 260, 10), [429, 0]),
  "twenty, all with photos": plan(...run(19, -200, 20, 2), [429, 3]),
  "a photo every few dates, thirty of them": plan(...Array.from({ length: 29 }, (_, i) => [-190 + i * 20 + 3, i % 4 === 0 ? 2 : 0] as const), [429, 3]),
  "brunch the day after": plan(...run(12, -200, 20, 1), ...run(6, 45, 20), [420, 1]).concat(plan([421, 0]).map((mark) => ({ ...mark, id: "after", isFinal: false, isNext: false }))),
  "all behind us": plan([-500, 3], [-300, 0], [-200, 0], [-3, 3]),
};
const PAGES = [[2037, 1014], [1824, 1080], [1764, 1014], [1255, 650], [997, 650], [880, 700]] as const;

/** What a browser makes of the CSS, with the same numbers. */
function read(css: string, T: number, V: number, vars: Record<string, string> = {}): number {
  let text = css;
  while (/var\(--g-(\w)\)/.test(text)) text = text.replace(/var\(--g-(\w)\)/g, (_, name: string) => `(${vars[name]})`);
  const js = text.replace(/100cqw/g, String(T)).replace(/100vh/g, String(V)).replace(/px/g, "").replace(/calc\(/g, "(").replace(/\bmin\(/g, "Math.min(").replace(/\bmax\(/g, "Math.max(");
  return new Function(`return ${js}`)() as number;
}
const near = (a: number, b: number, about: string) => assert.ok(Math.abs(a - b) < 0.05, `${about}: ${a} and ${b}`);

test("the server's styles and the engine's numbers are the same line, for every plan, width and open date", () => {
  for (const [name, marks] of Object.entries(PLANS)) for (const [T, V] of PAGES) {
    const after = dayIn(marks).daysUntil < 0;
    const blocks = blocksOf(marks);
    for (const open of [null, ...marks.filter((mark) => mark.photos.length > 0).map((mark) => mark.id)]) {
      const line = lineOf(blocks, open ?? openAtFirst(marks, after));
      const sight = Math.max(0, line.open);
      const vars = sizesOf(CSS_OPS, line, "100cqw", "100vh") as unknown as Record<string, string>;
      const inCss = (size: SizeName) => (size === "T" ? "100cqw" : `var(--g-${size})`);
      const places = placesOf(line, after);
      const next = settle(line, after, T, V, sight, 0);
      const shift = read(shiftOf(CSS_OPS, places, sight, "0px", inCss), T, V, vars);
      near(shift, next.shift, `${name} ${T}: moved along`);
      const over = read(overOf(CSS_OPS, places, inCss), T, V, vars);
      next.tiles.forEach(({ x, w }, i) => {
        near(read(lengthOf(CSS_OPS, places.tiles[i].x, inCss), T, V, vars) - (line.pin >= 0 && i >= line.pin ? over : shift), x, `${name} ${T}: where ${i} is`);
        near(read(lengthOf(CSS_OPS, places.tiles[i].w, inCss), T, V, vars), w, `${name} ${T}: how wide ${i} is`);
      });
    }
  }
});

test("the line fills the page: nothing overlaps, nothing is thinner than it can be, and the open date is all in sight", () => {
  for (const [name, marks] of Object.entries(PLANS)) for (const [T, V] of PAGES) {
    const after = dayIn(marks).daysUntil < 0;
    const blocks = blocksOf(marks);
    const line = lineOf(blocks, openAtFirst(marks, after));
    const { tiles, sizes, places } = settle(line, after, T, V, Math.max(0, line.open), 0);
    const about = `${name} at ${T}`;
    tiles.forEach(({ x, w }, i) => {
      assert.ok(w >= 65.9, `${about}: ${i} is ${w}`);
      // The rest goes on under what is held at the far edge.
      const beside = i > 0 ? tiles[i - 1].x + tiles[i - 1].w + GAP : 0;
      if (i > 0 && i === line.pin) assert.ok(x <= beside + 0.05, `${about}: the wedding day is held`);
      else if (i > 0) near(x, beside, `${about}: beside each other`);
    });
    const { x, w } = tiles[Math.max(0, line.open)];
    assert.ok(x > -0.1 && x + w < T + 0.1, `${about}: the open one from ${x} to ${x + w}`);
    assert.ok(sizes.H >= 180 && sizes.H <= 560.1, `${about}: ${sizes.H} high`);
    // Words and photos in one row reach the far side, whatever there is of them.
    if (blocks.some((block) => block.kind === "ahead" || block.kind === "day")) assert.ok(tiles.at(-1)!.x + tiles.at(-1)!.w > T - 0.1, about);
    // The wedding day is in sight, all of it, however long the plan is.
    const day = tiles[blocks.findIndex((block) => block.marks.some((mark) => mark.isFinal))];
    assert.ok(day.x > -0.1 && day.x + day.w < T + 0.1, `${about}: the wedding day from ${day.x} to ${day.x + day.w}`);
    // The dots go along with the dates.
    const at = marks.map((mark) => lengthOf(NUM_OPS, spotOf(places, places.dots[mark.id]), (size) => sizes[size]));
    at.forEach((dot, i) => assert.ok(i === 0 || dot >= at[i - 1] - 0.01, `${about}: dot ${i}`));
    const ring = lengthOf(NUM_OPS, spotOf(places, places.ring), (size) => sizes[size]);
    if (!after) marks.forEach((mark, i) => assert.ok(mark.daysUntil < 0 ? at[i] < ring : mark.daysUntil === 0 ? at[i] === ring : at[i] > ring, `${about}: today against dot ${i}`));
  }
});

test("dates without photos share a list, in order, and no date is ever lost", () => {
  for (const [name, marks] of Object.entries(PLANS)) {
    const blocks = blocksOf(marks);
    assert.deepEqual(blocks.flatMap((block) => block.marks), marks, name);
    assert.deepEqual(blocks.flatMap((block) => block.rows.flatMap((row) => ("mark" in row ? [row.mark] : row.more))), marks, name);
    for (const block of blocks) assert.ok(block.rows.length <= ROWS, name);
    // Never two lists of the same kind beside each other.
    blocks.forEach((block, i) => assert.ok(i === 0 || block.kind === "photo" || block.kind !== blocks[i - 1].kind, name));
  }
  assert.deepEqual(blocksOf(PLANS["photos on what has been"]).map((block) => block.kind), ["photo", "photo", "photo", "ahead", "day"]);
  assert.deepEqual(blocksOf(plan([-9, 0], [-5, 3], [40, 0])).map((block) => block.kind), ["quiet", "photo", "day"]);
});

test("a list keeps the dates nearest today, and one just added", () => {
  const marks = PLANS["thirty, no photos"];
  const [past, ahead] = blocksOf(marks);
  assert.ok("more" in past.rows[0] && past.rows[0].more[0] === marks[0]);
  assert.ok("mark" in ahead.rows[0] && ahead.rows[0].mark.isNext);
  const added = marks[27];
  assert.ok(!ahead.rows.some((row) => "mark" in row && row.mark === added));
  const [, kept] = blocksOf(marks, (mark) => mark === added);
  assert.ok(kept.rows.some((row) => "mark" in row && row.mark === added));
  assert.equal(kept.rows.length, ROWS);
});

test("what is next can be read when the page opens, on a long plan too", () => {
  for (const [name, marks] of Object.entries(PLANS)) for (const [T, V] of PAGES) {
    const after = dayIn(marks).daysUntil < 0;
    if (after) continue;
    const line = lineOf(blocksOf(marks), openAtFirst(marks, after));
    const next = line.blocks.findIndex((block) => block.marks.some((mark) => mark.isNext));
    const row = line.blocks[next].rows.find((each) => "mark" in each && each.mark.isNext);
    assert.ok(row, `${name}: next is said by name`);
    const { tiles } = settle(line, after, T, V, Math.max(0, line.open), 0, Math.max(line.open, next));
    const edge = line.pin > next ? tiles[line.pin].x - GAP : T;
    // The page can be too narrow for the open photo and a whole list beside it. Its days and names still are.
    assert.ok(tiles[next].x > -0.1 && Math.min(edge, tiles[next].x + tiles[next].w) - tiles[next].x > Math.min(200, tiles[next].w - 0.1), `${name} at ${T}: from ${tiles[next].x}, ${tiles[next].w} wide, before ${edge}`);
  }
});

test("a long plan keeps one list, and folds the other dates without photos where they stand", () => {
  const blocks = blocksOf(PLANS["a photo every few dates, thirty of them"]);
  assert.equal(blocks.filter((block) => block.kind === "ahead").length, 1);
  assert.equal(blocks.filter((block) => block.kind === "past").length, 0);
  assert.ok(blocks.some((block) => block.kind === "fold" && block.coming) && blocks.some((block) => block.kind === "fold" && !block.coming));
  // A date just added opens the fold it falls in.
  const fold = blocks.findLast((block) => block.kind === "fold")!;
  const [added] = fold.marks;
  assert.ok(blocksOf(PLANS["a photo every few dates, thirty of them"], (mark) => mark === added).some((block) => block.rows.some((row) => "mark" in row && row.mark === added)));
});

test("a date that was added stays said after it has popped in", () => {
  const marks = PLANS["thirty, no photos"];
  const added = marks[27];
  const none: ReadonlySet<string> = new Set();
  const kept = keptOf(none, marks, (mark) => mark === added);
  // Two seconds on nothing is fresh, and it is still kept.
  const later = keptOf(kept, marks, () => false);
  assert.equal(later, kept);
  assert.ok(blocksOf(marks, (mark) => later.has(mark.id)).some((block) => block.rows.some((row) => "mark" in row && row.mark === added)));
  assert.equal(keptOf(none, marks, () => false), none);
});

test("what stands open: next if it has photos, else the latest, and the wedding once it has been", () => {
  assert.equal(openAtFirst(PLANS["photos on all"], false), "d3");
  assert.equal(openAtFirst(PLANS["photos on what has been"], false), "d2");
  assert.equal(openAtFirst(PLANS["all behind us"], true), "d3");
  assert.equal(openAtFirst(PLANS["no photos"], false), null);
  // Only a date a long way off has any.
  assert.equal(openAtFirst(plan([10, 0], [20, 3], [429, 0]), false), "d1");
  // The guests' photos of a wedding without its own: the latest still opens.
  assert.equal(openAtFirst(plan([-50, 2], [-3, 0]), true), "d0");
  assert.deepEqual([1, 2, 3].map(restOf), [0, 0, 1]);
});

test("the hand: each part of a photo is one of its photos, a tremble changes nothing, and it never goes past the ends", () => {
  for (const n of [2, 3]) {
    let was = -1;
    for (let f = 0; f <= 1.0001; f += 0.01) {
      const at = placeAt(f, n);
      assert.ok(at >= was && at >= 0 && at <= n - 1);
      was = at;
    }
    for (let k = 0; k < n; k++) assert.equal(Math.round(placeAt((k + 0.5) / n, n)), k);
    assert.equal(partAt(-1, n, 0), 0);
    assert.equal(partAt(2, n, 0), n - 1);
  }
  assert.equal(partAt(0.345, 3, 0), 0);
  assert.equal(partAt(0.345, 3, 1), 1);
  assert.equal(partAt(0.5, 3, 0), 1);
  assert.equal(partAt(0.9, 1, 0), 0);
});

test("side by side: the same width in all, wherever it is on the way", () => {
  const wide = (at: number) => { const [x, w] = sideBySide(at, 3, 600, 300).at(-1)!; return x + w; };
  for (const at of [0, 0.3, 1, 1.5, 2]) near(wide(at), 600 + 300 * 2 + 4, `at ${at}`);
});

test("one photo date alone lies open, all of it, only when no list needs the room", () => {
  const laid = (marks: M4Mark[]): Line => lineOf(blocksOf(marks), openAtFirst(marks, false));
  assert.equal(laid(PLANS["engaged and the day"]).laid, true);
  assert.equal(laid(PLANS["one date, three photos"]).laid, true);
  assert.equal(laid(PLANS["one date, one photo"]).laid, false);
  assert.equal(laid(plan([-5, 3], [40, 0], [429, 0])).laid, false);
});
