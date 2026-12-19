/**
 * Project Finale: the Summary page's words, kept pure so they are tested.
 * Plain English, sentence case, numerals, dates with non-breaking spaces.
 */

import { completionHistoryLine, longDate } from "./completion-metrics";

export type SummaryRecordLike = Readonly<{ sequence: number; completedAt: string; reopenedAt: string | null }>;

/** The line under the project's name. Newest record first. */
export function summaryStanding(records: readonly SummaryRecordLike[], completed: boolean): string {
  const latest = records[0];
  if (!latest) return "Not completed yet.";
  if (completed && !latest.reopenedAt) return completionHistoryLine(records.length, latest.completedAt);
  const times = records.length === 1 ? "once" : records.length === 2 ? "twice" : `${records.length} times`;
  return `Reopened, and open again. Completed ${times} before, latest ${longDate(latest.completedAt)}.`;
}

/** One row of the completion history. */
export function completionRowWords(record: SummaryRecordLike, completedByName: string | null): Readonly<{ title: string; detail: string }> {
  const by = completedByName ? ` by ${completedByName}` : "";
  const detail = record.reopenedAt ? `Reopened on ${longDate(record.reopenedAt)}` : "Standing";
  return { title: `Completed on ${longDate(record.completedAt)}${by}`, detail };
}

/** A milestone's date line: its planned date, and when it was reached. */
export function milestoneWords(m: Readonly<{ date: string | null; doneAt: string | null }>): string {
  const planned = m.date ? longDate(m.date) : "No date set";
  return m.doneAt ? `${planned}. Reached ${longDate(m.doneAt)}.` : `${planned}.`;
}

/** "Started 1 January 2026. Completed 19 December 2026." */
export function spanWords(startedAt: string, completedAt: string): string {
  return `Started ${longDate(startedAt)}. Completed ${longDate(completedAt)}.`;
}
