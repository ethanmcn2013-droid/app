/**
 * The app's one locale. Signal Studio's users are in Ireland, so dates
 * read "11 Dec 2026", never "Dec 11". Pinning it (rather than passing
 * `undefined`) also keeps the server render, which runs in en-US, and the
 * client hydration in agreement.
 */
export const APP_LOCALE = "en-IE";

/** "11 Dec 2026". */
export function formatShortDate(value: Date | string | number): string {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleDateString(APP_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** A stored due value ("2026-10-23" or "2026-10-23 11:00") as "23 Oct 2026".
 *  Reads the calendar day only, so no time zone can move it. */
export function formatDueDay(due: string): string {
  const day = due.slice(0, 10);
  const d = new Date(`${day}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(d.getTime())) return due;
  return d.toLocaleDateString(APP_LOCALE, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
