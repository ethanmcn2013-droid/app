/**
 * The few dates offered once the big day is said. Nothing here is added to a
 * plan; each one is only ever written by the owner's own tap.
 */

export type FirstDatesVariant = "wedding" | "launch" | "school" | "plain";

export type SuggestedDate = Readonly<{ title: string; date: string }>;

/** Days before the big day, or "halfway" between today and it. */
type Rule = Readonly<{ title: string; at: number | "halfway" }>;

const RULES: Record<FirstDatesVariant, readonly Rule[]> = {
  wedding: [
    { title: "Invitations sent", at: -84 },
    { title: "RSVPs due", at: -42 },
    { title: "Final numbers", at: -14 },
    { title: "Rehearsal", at: -1 },
  ],
  launch: [
    { title: "Announce the date", at: -28 },
    { title: "Soft opening", at: -7 },
    { title: "Friends night", at: -2 },
  ],
  school: [
    { title: "Halfway point", at: "halfway" },
    { title: "Revision starts", at: -21 },
    { title: "Last class", at: -7 },
  ],
  plain: [
    { title: "Halfway point", at: "halfway" },
    { title: "Final check", at: -1 },
  ],
};

export const MAX_SUGGESTED_DATES = 5;

const DAY_MS = 86_400_000;

function toOrdinal(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const ms = Date.parse(`${iso}T00:00:00.000Z`);
  if (!Number.isFinite(ms)) return null;
  // Rejects days that do not exist, such as 30 February.
  return new Date(ms).toISOString().slice(0, 10) === iso ? ms / DAY_MS : null;
}

function toIso(ordinal: number): string {
  return new Date(ordinal * DAY_MS).toISOString().slice(0, 10);
}

/**
 * At most five dates, in date order, each after today and before the big day.
 * A big day that is today, past or unreadable suggests nothing.
 */
export function suggestDates(
  variant: FirstDatesVariant,
  bigDay: string | null,
  today: string,
): SuggestedDate[] {
  const end = bigDay ? toOrdinal(bigDay) : null;
  const start = toOrdinal(today);
  if (end === null || start === null || end <= start) return [];

  const taken = new Set<number>();
  const picked: { title: string; day: number }[] = [];
  for (const rule of RULES[variant] ?? RULES.plain) {
    const day =
      rule.at === "halfway" ? start + Math.floor((end - start) / 2) : end + rule.at;
    // Two suggestions on one day would read as a mistake; the first one wins.
    if (day <= start || day >= end || taken.has(day)) continue;
    taken.add(day);
    picked.push({ title: rule.title, day });
  }
  return picked
    .sort((a, b) => a.day - b.day)
    .slice(0, MAX_SUGGESTED_DATES)
    .map(({ title, day }) => ({ title, date: toIso(day) }));
}
