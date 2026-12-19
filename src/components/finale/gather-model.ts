/**
 * Where the finale's gathering dots start. Pure, so it is tested without a DOM.
 *
 * One dot per finished task, at most `max`. Tasks the page shows (board cards,
 * rows of the compact Done list, ticked list rows) rise from where they sit.
 * Finished tasks the page does not show, such as those folded below the
 * compact Done list, rise from inside the Done column itself, spread down it,
 * so a project of 300 tasks still reads as 300 tasks finished, sampled.
 */

export type Box = Readonly<{ left: number; top: number; width: number; height: number }>;
export type Point = Readonly<{ x: number; y: number }>;

export const MAX_GATHER_DOTS = 120;

const centre = (b: Box): Point => ({ x: b.left + b.width / 2, y: b.top + b.height / 2 });

/** An even sample of `n` items, keeping the first and spreading the rest. */
export function sampleEvenly<T>(items: readonly T[], n: number): T[] {
  if (n <= 0) return [];
  if (items.length <= n) return [...items];
  const step = items.length / n;
  return Array.from({ length: n }, (_, i) => items[Math.floor(i * step)]);
}

/**
 * A deterministic scatter inside a box, so a frame strip is repeatable: rows
 * fill top to bottom with a golden-ratio offset across the width.
 */
export function scatterIn(box: Box, n: number, inset = 12): Point[] {
  const w = Math.max(0, box.width - inset * 2);
  const h = Math.max(0, box.height - inset * 2);
  return Array.from({ length: n }, (_, i) => ({
    x: box.left + inset + ((i * 0.618034) % 1) * w,
    y: box.top + inset + (n === 1 ? h / 2 : (i / (n - 1)) * h),
  }));
}

export function gatherOrigins(input: {
  /** Boxes of finished tasks the page shows, in reading order. */
  shown: readonly Box[];
  /** Every finished task in the project, shown or not. */
  total: number;
  /** The Done column, for the tasks it holds but does not show. */
  doneLane: Box | null;
  viewport: { width: number; height: number };
  max?: number;
}): Point[] {
  const max = input.max ?? MAX_GATHER_DOTS;
  const { width: vw, height: vh } = input.viewport;
  const onScreen = (p: Point) => p.x >= 0 && p.x <= vw && p.y >= 0 && p.y <= vh;
  const shown = input.shown.filter((b) => b.width > 0 && b.height > 0).map(centre).filter(onScreen);
  const hidden = Math.max(0, input.total - shown.length);
  if (shown.length + hidden === 0) return [];

  // Share the budget in proportion, so a mostly folded list still rises
  // mostly from the fold.
  const all = shown.length + hidden;
  const budget = Math.min(max, all);
  let fromShown = Math.round((shown.length / all) * budget);
  if (shown.length > 0 && fromShown === 0) fromShown = 1;
  const fromHidden = budget - fromShown;

  const lane = input.doneLane;
  const laneOnScreen = lane && lane.width > 0 && lane.height > 0 && lane.top < vh && lane.top + lane.height > 0;
  // The part of the lane below the rows it shows, clipped to the viewport.
  const lastShown = shown.length ? Math.max(...shown.map((p) => p.y)) : null;
  let fold: Box;
  if (laneOnScreen && lane) {
    const top = Math.max(0, lastShown !== null && lastShown < lane.top + lane.height - 48 ? lastShown + 24 : lane.top);
    const bottom = Math.min(vh, lane.top + lane.height);
    fold = { left: lane.left, top, width: lane.width, height: Math.max(24, bottom - top) };
  } else {
    // No Done column on screen (List, Calendar, or a phone scrolled away):
    // the unseen work rises from the foot of the page.
    fold = { left: vw * 0.1, top: vh * 0.82, width: vw * 0.8, height: vh * 0.14 };
  }
  return [...sampleEvenly(shown, fromShown), ...scatterIn(fold, fromHidden)];
}
