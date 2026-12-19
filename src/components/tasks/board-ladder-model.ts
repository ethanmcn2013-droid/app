/**
 * The board's ladder of moments, kept apart from React so it can be tested.
 *
 *   small   one card reaches a done column: it settles, its tick lands, the
 *           column count rolls up one.
 *   medium  a batch lands (a bulk complete, or several cards within a few
 *           seconds), or a working column empties as work moves out of it:
 *           one moment for the batch, never one per card.
 *   large   the last task in the project is done. That rung belongs to the
 *           header's completion moment and the "You've done it" bar, so the
 *           board stays quiet: a larger moment swallows a smaller one.
 */

/** Where every task is: task id to column key. */
export type Placement = ReadonlyMap<string, string>;

export type LadderSize = "none" | "small" | "medium";

export type LadderBatch = {
  /** When the current batch started, in ms. */
  at: number;
  /** The done column it is landing in. */
  column: string;
  /** Every card in the batch so far. */
  ids: readonly string[];
};

export type LadderStep = {
  size: LadderSize;
  /** The done column the cards landed in, for small and medium. */
  column: string | null;
  /** Cards that arrived in a done column in this step. */
  arrived: string[];
  /** How many have landed in the batch so far, this step included. */
  count: number;
  /** Working columns that held cards and now hold none, because they moved. */
  emptied: string[];
  /** Cards that left a done column in this step (an undo or untick). */
  left: string[];
  /** The batch to remember for the next step, or null to forget it. */
  batch: LadderBatch | null;
};

/** Cards landing within this window of the batch's first card join it. */
export const BATCH_WINDOW_MS = 3000;

const NONE: LadderStep = { size: "none", column: null, arrived: [], count: 0, emptied: [], left: [], batch: null };

export function ladderStep({
  before,
  after,
  doneKeys,
  batch,
  now,
  windowMs = BATCH_WINDOW_MS,
}: {
  before: Placement | null;
  after: Placement;
  doneKeys: ReadonlySet<string>;
  batch: LadderBatch | null;
  now: number;
  windowMs?: number;
}): LadderStep {
  if (!before) return NONE;
  const live = batch && now - batch.at <= windowMs ? batch : null;

  // The last task done: the large rung takes it.
  const all = [...after.values()];
  if (all.length > 0 && all.every((key) => doneKeys.has(key))) return { ...NONE, batch: null };

  const arrivedBy = new Map<string, string[]>();
  const left: string[] = [];
  for (const [id, key] of after) {
    const was = before.get(id);
    if (was === undefined) continue; // a new task is not a completion
    const nowDone = doneKeys.has(key);
    const wasDone = doneKeys.has(was);
    if (nowDone && !wasDone) arrivedBy.set(key, [...(arrivedBy.get(key) ?? []), id]);
    if (wasDone && !nowDone) left.push(id);
  }

  // A working column that emptied because its cards moved (not deleted).
  const countIn = (placement: Placement) => {
    const counts = new Map<string, number>();
    for (const key of placement.values()) counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  };
  const was = countIn(before);
  const is = countIn(after);
  const emptied = [...was.keys()].filter((key) => {
    if (doneKeys.has(key) || (is.get(key) ?? 0) > 0) return false;
    // Every card that was here still exists somewhere: they moved.
    return [...before].filter(([, k]) => k === key).every(([id]) => after.has(id));
  });

  if (arrivedBy.size === 0) {
    // An undo takes the batch back with it.
    const batchAfter = live && left.length ? { ...live, ids: live.ids.filter((id) => !left.includes(id)) } : live;
    const keep = batchAfter && batchAfter.ids.length ? batchAfter : null;
    return { ...NONE, emptied, left, batch: keep, size: emptied.length ? "medium" : "none" };
  }

  // The column most cards landed in carries the moment.
  const [column, arrived] = [...arrivedBy.entries()].sort((a, b) => b[1].length - a[1].length)[0];
  const joins = live && live.column === column;
  const ids = joins ? [...live.ids, ...arrived] : [...arrived];
  const next: LadderBatch = { at: joins ? live.at : now, column, ids };
  const size: LadderSize = ids.length > 1 || emptied.length ? "medium" : "small";
  return { size, column, arrived, count: ids.length, emptied, left, batch: next };
}

/** "6 done", the quiet line a medium moment shows. */
export const batchWords = (count: number) => `${count} done`;
