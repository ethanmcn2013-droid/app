/**
 * The one "N of M" rule for dates. The Timeline, the Project page and Home
 * all count through here, so the figures cannot drift apart.
 *
 * M = shown, not cancelled, dated. N = rows in M that are done.
 * Pure: no clock read, `today` is the reader's calendar day.
 */

export type DateCountRow = Readonly<{
  /** Calendar day, "YYYY-MM-DD" (a longer ISO string is cut to its day). */
  date: string | null | undefined;
  done: boolean;
  hidden?: boolean;
  cancelled?: boolean;
}>;

export type DateCounts = Readonly<{
  /** M: shown, not cancelled, dated. */
  total: number;
  /** N: rows in M that are done. */
  done: number;
  /** Dated before today and not done. */
  passed: number;
  /** Still to come, today included. */
  toCome: number;
}>;

export type DateCountOptions = Readonly<{
  /** School plans: a date behind us has passed, and that is what done means. */
  passedIsDone?: boolean;
}>;

const DAY = /^\d{4}-\d{2}-\d{2}/;

/** True when the row belongs in M. */
export function isCountedDate(row: DateCountRow): boolean {
  return !row.hidden && !row.cancelled && typeof row.date === "string" && DAY.test(row.date);
}

export function countDates(
  rows: readonly DateCountRow[],
  today: string,
  options: DateCountOptions = {},
): DateCounts {
  const todayDay = today.slice(0, 10);
  let total = 0;
  let done = 0;
  let passed = 0;
  for (const row of rows) {
    if (!isCountedDate(row)) continue;
    total += 1;
    // Same-length ISO days compare correctly as text.
    const before = row.date!.slice(0, 10) < todayDay;
    if (row.done || (options.passedIsDone && before)) done += 1;
    else if (before) passed += 1;
  }
  return { total, done, passed, toCome: total - done - passed };
}
