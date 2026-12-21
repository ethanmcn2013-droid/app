/**
 * The List view's Done fold: when the Done group is folded it reads as one
 * line, "8 tasks done · Show them", and opening it lets the rows rise in.
 * Pure, so the words and the stagger are tested without a browser.
 */

/** The words on the fold. The count is the real one; one task is singular. */
export function doneFoldCopy(count: number): { count: string; action: string; label: string } {
  const n = Math.max(0, Math.floor(count));
  const noun = n === 1 ? "task" : "tasks";
  const action = n === 1 ? "Show it" : "Show them";
  return { count: `${n} ${noun} done`, action, label: `${action}, ${n} ${noun} done` };
}

/** Each row rises 40 ms after the one above it; past the eighth they all wait the same. */
export const FOLD_RISE_STEP_MS = 40;
export const FOLD_RISE_MAX_STEPS = 8;

export function foldRiseDelay(index: number): number {
  return Math.min(Math.max(0, index), FOLD_RISE_MAX_STEPS) * FOLD_RISE_STEP_MS;
}
