/**
 * The line on a wide page, the pure half: which dates stand as photos and
 * which as words, and how wide each is.
 *
 * Every size is written once, over `Ops`, and read twice: as CSS, so the
 * server's first paint is already the settled page at any width, and as
 * numbers, so a movement starts and ends exactly there. No DOM, no clock.
 */

import type { M4Mark } from "../m4/m4-model";

export const GAP = 8;
/** Between the photos of one date, when they lie side by side. */
export const PANE = 2;
/** The narrowest a photo gets. Below this the line runs on past the edge instead. */
const SLIM = 66;
const QUIET = 124;
/** A list on the line holds this many rows. What is over goes to All dates. */
export const ROWS = 6;
/** What stands above and below the photos on a laptop, so the names and the day are in sight without scrolling. */
const AROUND = 516;

export type BlockKind =
  /** A date with photos. */
  | "photo"
  /** One date behind us with no photo. */
  | "quiet"
  /** Dates behind us with no photo, as rows. */
  | "past"
  /** Dates to come with no photo, as rows. */
  | "ahead"
  /** The day itself, while it has no photo. */
  | "day";

export type GlideRow = Readonly<{ mark: M4Mark } | { more: readonly M4Mark[] }>;
export type GlideBlock = Readonly<{ key: string; kind: BlockKind; marks: readonly M4Mark[]; rows: readonly GlideRow[]; photos: number }>;

/** The photo a closed date shows: the middle of three, else its cover. */
export const restOf = (photos: number) => (photos > 2 ? 1 : 0);

function rowsOf(kind: BlockKind, marks: readonly M4Mark[], keep: (mark: M4Mark) => boolean): GlideRow[] {
  if (marks.length <= ROWS) return marks.map((mark) => ({ mark }));
  // The nearest to today stay: the first to come, the last gone by. So does a date just added.
  const near = kind === "ahead" ? marks.slice(0, ROWS - 1) : marks.slice(1 - ROWS);
  const shown = new Set(near);
  for (const mark of marks) {
    if (!keep(mark) || shown.has(mark)) continue;
    const give = [...shown].reverse().find((other) => !keep(other));
    if (give) shown.delete(give);
    shown.add(mark);
  }
  const rows: GlideRow[] = marks.filter((mark) => shown.has(mark)).map((mark) => ({ mark }));
  const more = { more: marks.filter((mark) => !shown.has(mark)) };
  return kind === "ahead" ? [...rows, more] : [more, ...rows];
}

/** The line, left to right. Neighbours without photos share one list, so the row never has holes in it. */
export function blocksOf(marks: readonly M4Mark[], keep: (mark: M4Mark) => boolean = () => false): GlideBlock[] {
  const blocks: GlideBlock[] = [];
  let run: M4Mark[] = [];
  let runKind: BlockKind = "ahead";
  const close = () => {
    if (run.length === 0) return;
    const kind = runKind === "past" && run.length === 1 ? "quiet" : runKind;
    blocks.push({ key: `${kind}:${run[0].id}`, kind, marks: run, rows: kind === "quiet" ? [{ mark: run[0] }] : rowsOf(kind, run, keep), photos: 0 });
    run = [];
  };
  for (const mark of marks) {
    if (mark.photos.length > 0 || mark.isFinal) {
      close();
      blocks.push({ key: mark.id, kind: mark.photos.length > 0 ? "photo" : "day", marks: [mark], rows: [{ mark }], photos: mark.photos.length });
      continue;
    }
    const kind = mark.daysUntil < 0 ? "past" : "ahead";
    if (kind !== runKind) close();
    runKind = kind;
    run.push(mark);
  }
  close();
  return blocks;
}

/** The photo that stands open when the page opens: what is next if it has one, else the latest. Never null while there is a photo. */
export function openAtFirst(marks: readonly M4Mark[], after: boolean): string | null {
  const shot = marks.filter((mark) => mark.photos.length > 0);
  if (shot.length === 0) return null;
  const last = shot.filter((mark) => mark.daysUntil <= 0).at(-1);
  return (after ? shot.find((mark) => mark.isFinal) ?? last : shot.find((mark) => mark.isNext) ?? last ?? shot[0])?.id ?? shot[0].id;
}

// ── Sizes, once ────────────────────────────────────────────────────────────

/** The arithmetic of a length, whatever a length is. */
export type Ops<L> = Readonly<{
  px(n: number): L;
  add(...parts: readonly L[]): L;
  mul(a: L, by: number): L;
  min(...of: readonly L[]): L;
  max(...of: readonly L[]): L;
}>;
const fix = (n: number) => String(Math.round(n * 1e7) / 1e7);
export const CSS_OPS: Ops<string> = {
  px: (n) => `${fix(n)}px`,
  add: (...parts) => `calc(${parts.join(" + ")})`,
  mul: (a, by) => `calc(${a} * ${fix(by)})`,
  min: (...of) => `min(${of.join(", ")})`,
  max: (...of) => `max(${of.join(", ")})`,
};
export const NUM_OPS: Ops<number> = {
  px: (n) => n,
  add: (...parts) => parts.reduce((a, b) => a + b, 0),
  mul: (a, by) => a * by,
  min: (...of) => Math.min(...of),
  max: (...of) => Math.max(...of),
};

/** The lengths everything on the line is made of. */
export type Sizes<L> = Readonly<{
  /** The whole line. */
  T: L;
  /** How high the row is. */
  H: L;
  /** The open photo. */
  W: L;
  /** A closed one. */
  n: L;
  /** One of the photos beside the open one, while a date's photos lie side by side. */
  s: L;
  /** A list. */
  t: L;
  /** The day without a photo. */
  f: L;
  /** What is left over, shared out by weight. */
  e: L;
}>;
export type SizeName = keyof Sizes<unknown>;
/** A length as so many of each size: exact in CSS, and in numbers. */
export type Combo = Readonly<{ px?: number } & Partial<Record<SizeName, number>>>;

const plus = (...all: readonly Combo[]): Combo => {
  const sum: Record<string, number> = {};
  for (const one of all) for (const [name, n] of Object.entries(one)) sum[name] = (sum[name] ?? 0) + n;
  return sum;
};
const times = (one: Combo, by: number): Combo => Object.fromEntries(Object.entries(one).map(([name, n]) => [name, n * by]));

/** A combo as a length. `size` names each size: a CSS variable, or its number. */
export function lengthOf<L>(ops: Ops<L>, combo: Combo, size: (name: SizeName) => L): L {
  const parts = Object.entries(combo).flatMap(([name, n]) => (n === 0 ? [] : [name === "px" ? ops.px(n) : n === 1 ? size(name as SizeName) : ops.mul(size(name as SizeName), n)]));
  return parts.length === 0 ? ops.px(0) : parts.length === 1 ? parts[0] : ops.add(...parts);
}

export type Line = Readonly<{
  blocks: readonly GlideBlock[];
  /** The open photo's place among the blocks; -1 when nothing here has a photo. */
  open: number;
  /** All of its photos lie side by side: it is the only date with any, and there is room. */
  laid: boolean;
}>;

export function lineOf(blocks: readonly GlideBlock[], openId: string | null): Line {
  const shots = blocks.filter((block) => block.kind === "photo");
  const at = blocks.findIndex((block) => block.kind === "photo" && block.key === openId);
  const open = at >= 0 ? at : blocks.findIndex((block) => block.kind === "photo");
  const lists = blocks.some((block) => block.kind === "ahead" || block.kind === "past");
  return { blocks, open, laid: shots.length === 1 && shots[0].photos > 1 && !lists };
}

/** Who takes what is left over, and how much of it each. */
function shares({ blocks }: Line): readonly number[] {
  const has = (kind: BlockKind) => blocks.some((block) => block.kind === kind);
  const bare = !has("photo");
  return blocks.map(({ kind }) => {
    if (has("ahead")) return kind === "ahead" ? 3 : kind === "past" && bare ? 2 : 0;
    if (has("past")) return kind === "past" || kind === "day" ? 1 : 0;
    return kind === "day" ? 1 : 0;
  });
}
/** The day's photo is a little wider than the others while it waits, once there are enough of them. */
const dayExtra = ({ blocks, open }: Line) => (blocks.filter((block) => block.kind === "photo").length > 4 && blocks.some((block, i) => i !== open && block.kind === "photo" && block.marks[0].isFinal) ? 0.5 : 0);

export function sizesOf<L>(ops: Ops<L>, line: Line, T: L, V: L): Sizes<L> {
  const { px, add, mul, min, max } = ops;
  const less = (a: L, b: L) => add(a, mul(b, -1));
  const { blocks, laid } = line;
  const count = (kind: BlockKind) => blocks.filter((block) => block.kind === kind).length;
  const P = count("photo");
  const lists = count("ahead") + count("past");
  const rows = Math.max(0, ...blocks.filter((block) => block.kind === "ahead" || block.kind === "past").map((block) => block.rows.length));
  const weight = shares(line).reduce((a, b) => a + b, 0);

  // Wide enough for "Rehearsal dinner" on one line on a small laptop, so its time and place fit under it.
  const t = max(px(236), min(mul(T, 0.17), px(340)));
  const f = max(px(132), min(mul(T, 0.094), px(190)));
  // The row's height, by the window's: enough to look at, with the names still in sight.
  const base = max(px(200), min(max(mul(V, 0.36), min(mul(V, 0.46), px(350)), less(V, px(AROUND))), px(560), mul(T, P > 6 ? 0.245 : 0.26)));
  const taken = add(px(GAP * (blocks.length - 1) + QUIET * count("quiet")), mul(t, lists), mul(f, count("day")));
  const room = less(T, taken);
  const floor = px(rows * 52);

  if (P === 0) {
    const H = max(floor, min(base, px(Math.max(260, rows * 92))));
    return { T, H, W: px(0), n: px(0), s: px(0), t, f, e: weight ? mul(max(px(0), room), 1 / weight) : px(0) };
  }
  if (laid) {
    const m = blocks[line.open].photos;
    const panes = less(room, px(PANE * (m - 1)));
    const W = min(mul(base, 1.5), mul(panes, 1 / (1 + (m - 1) * 0.62)));
    const s = min(W, mul(less(panes, W), 1 / (m - 1)));
    return { T, H: mul(W, 1 / 1.5), W, n: W, s, t, f, e: mul(max(px(0), less(panes, add(W, mul(s, m - 1)))), weight ? 1 / weight : 0) };
  }
  if (P === 1) {
    const W = max(px(300), min(room, mul(base, lists ? 1.7 : 2)));
    return { T, H: max(floor, min(base, mul(W, 1 / 1.5))), W, n: W, s: px(0), t, f, e: weight ? mul(max(px(0), less(room, W)), 1 / weight) : px(0) };
  }
  // The open photo is whole, and the others share what it leaves.
  const whole = mul(base, 1.5);
  const own = max(min(whole, less(room, px((P - 1) * 100))), min(whole, px(400)));
  const W = weight ? own : max(own, mul(room, 1 / P));
  const n = max(px(SLIM), min(W, mul(less(room, W), 1 / (P - 1 + dayExtra(line)))));
  const H = max(floor, mul(own, 1 / 1.5));
  return { T, H, W, n, s: px(0), t, f, e: weight ? mul(max(px(0), less(less(room, W), mul(n, P - 1 + dayExtra(line)))), 1 / weight) : px(0) };
}

// ── Places, once ───────────────────────────────────────────────────────────

/** A point on a block: `at` of its width, and so many pixels on. */
export type Spot = Readonly<{ block: number; at: number; px: number }>;

export type Places = Readonly<{
  /** Where each block starts and how wide it is, before the line is moved along. */
  tiles: readonly Readonly<{ x: Combo; w: Combo }>[];
  /** From the first block's start to the last one's end. */
  all: Combo;
  /** Where each date's dot is, by its id. */
  dots: Readonly<Record<string, Spot>>;
  /** Today, or the day itself once it has been. */
  ring: Spot;
  /** Which side of the ring the word stands on. Null once the day has been. */
  today: "left" | "right" | null;
}>;

export function placesOf(line: Line, after: boolean): Places {
  const { blocks, open, laid } = line;
  const share = shares(line);
  const extra = dayExtra(line);
  let x: Combo = {};
  const tiles = blocks.map((block, i) => {
    const w: Combo =
      block.kind === "photo"
        ? i === open ? (laid ? { W: 1, s: block.photos - 1, px: PANE * (block.photos - 1) } : { W: 1 }) : { n: 1 + (block.marks[0].isFinal ? extra : 0) }
        : block.kind === "quiet" ? { px: QUIET }
          : block.kind === "day" ? { f: 1, e: share[i] }
            : { t: 1, e: share[i] };
    const tile = { x, w };
    x = plus(x, w, { px: GAP });
    return tile;
  });
  const first = blocks.findIndex((block) => block.marks.some((mark) => mark.daysUntil >= 0));
  const dots: Record<string, Spot> = {};
  blocks.forEach((block, i) => {
    const many = block.rows.length;
    // Past the word beside the ring.
    const from = block.kind === "ahead" && i === first ? 64 : 0;
    block.rows.forEach((row, r) => {
      const part = (r + 0.5) / many;
      const spot = { block: i, at: part, px: from * (1 - part) };
      for (const mark of "mark" in row ? [row.mark] : row.more) dots[mark.id] = spot;
    });
  });
  const final = blocks.flatMap((block) => block.marks).find((mark) => mark.isFinal);
  const now = blocks.flatMap((block) => block.marks).find((mark) => mark.daysUntil === 0);
  const ring: Spot =
    after && final ? dots[final.id]
      : now ? dots[now.id]
        : first > 0 ? { block: first, at: 0, px: -GAP / 2 }
          : first === 0 ? { block: 0, at: 0, px: 10 }
            : { block: blocks.length - 1, at: 1, px: -10 };
  // Always the same side, whatever is open, so the word never jumps across the ring.
  const today = after || now ? null : first < 0 ? "left" : "right";
  return { tiles, all: plus(x, { px: -GAP }), dots, ring, today };
}

export const spotOf = (places: Places, spot: Spot): Combo => plus(places.tiles[spot.block].x, times(places.tiles[spot.block].w, spot.at), { px: spot.px });

/**
 * How far the line is moved along, when it is longer than the page: only as
 * far as it must to show `block` and a little of the one beside it, starting
 * from where it is.
 */
export function shiftOf<L>(ops: Ops<L>, places: Places, block: number, from: L, size: (name: SizeName) => L): L {
  const { tiles, all } = places;
  const of = (combo: Combo) => lengthOf(ops, combo, size);
  const at = tiles[block];
  const peek = 58;
  const least = of(plus(at.x, at.w, { px: block < tiles.length - 1 ? peek : 0, T: -1 }));
  const most = of(plus(at.x, { px: block > 0 ? -peek : 0 }));
  const over = ops.max(ops.px(0), of(plus(all, { T: -1 })));
  // A block wider than the page keeps its start in sight.
  return ops.max(ops.px(0), ops.min(over, most, ops.max(from, least)));
}
