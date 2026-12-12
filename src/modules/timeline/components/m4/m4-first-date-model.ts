/**
 * The first ten seconds, the pure half: the question's words, reading a typed
 * date, and drawing the dates the owner has just said before the server's
 * copy of them arrives. No clock, no DOM, no actions.
 */

import type { AudienceTimelineDto, AudienceTimelineItemDto } from "@/modules/timeline/lib/audience-timeline";
import { parseQuickDate } from "@/modules/timeline/lib/quick-date";
import { fDMY, parseDay, type M4Variant } from "./m4-model";

export const FIRST_DATE_COPY = {
  sub: "Pick the date and your countdown starts.",
  go: "Start the countdown",
  saving: "Starting…",
  skip: "Not sure yet",
  setTheDay: "Set the day",
  pastAsk: "That day has passed. Use it anyway?",
  pastUse: "Use it",
  pastChange: "Change the date",
  failed: "That didn’t save. Your date is still here. Try again.",
  rateLimited: "Too many tries. Wait a minute and try again.",
  pick: "Pick from a calendar",
  chipsHeading: "A few dates you might want.",
  chipsDismiss: "No thanks",
  chipFailed: "That didn’t add. Try again.",
} as const;

/**
 * Whether the plan page may ask for the day. Only on the Project's own plan,
 * and only when the target date was read and is unset: `undefined` means the
 * read failed, and an answer then could replace a date we could not see.
 */
export function shouldAskFirstDate(input: { ownPlan: boolean; targetDate: string | null | undefined }): boolean {
  return input.ownPlan && input.targetDate === null;
}

/** The owner view's last word: the page allows it, the reader may change the plan, and no day is set or just said. */
export function isAskingFirstDate(input: { allowed: boolean; canChange: boolean; said: boolean; hasPrimaryDate: boolean }): boolean {
  return input.allowed && input.canChange && !input.said && !input.hasPrimaryDate;
}

export function firstDateQuestion(variant: M4Variant): string {
  if (variant === "wedding") return "When is the wedding?";
  if (variant === "launch") return "When do you open?";
  if (variant === "school") return "When is the last day of term?";
  return "When is the big day?";
}

/** What the big day is called until the saved row arrives. Mirrors the server's names. */
export function bigDayName(variant: M4Variant, planName: string): string {
  if (variant === "wedding") return "The wedding day";
  if (variant === "launch") return "Opening day";
  if (variant === "school") return "Last day of term";
  return planName.trim().slice(0, 80) || "The big day";
}

function realDay(y: number, m: number, d: number): string | null {
  const t = Date.UTC(y, m - 1, d);
  const back = new Date(t);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return back.toISOString().slice(0, 10);
}

const MONTH_FIRST = /^([a-z]{3,9})\.? (\d{1,2})(?:st|nd|rd|th)?( \d{4})?$/i;

/**
 * The day a typed answer names, or null when it names none. Understands what
 * `parseQuickDate` does ("14 June", "14 Jun 2027", "tomorrow", "Friday"), the
 * month first ("June 14, 2027"), 2027-06-14, and numbers with slashes, dots or
 * dashes and a two or four digit year (14/06/27). Numbers are read day first,
 * unless only month first makes a real date (6/14/2027).
 */
export function readTypedDate(text: string, today: string): string | null {
  const input = text.replace(/,/g, " ").replace(/\s+/g, " ").trim();
  if (!input) return null;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input);
  if (iso) return realDay(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const dmy = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/.exec(input);
  if (dmy) {
    const year = dmy[3].length === 2 ? 2000 + Number(dmy[3]) : Number(dmy[3]);
    const first = Number(dmy[1]);
    const second = Number(dmy[2]);
    return realDay(year, second, first) ?? (second > 12 ? realDay(year, first, second) : null);
  }
  const monthFirst = MONTH_FIRST.exec(input);
  const words = monthFirst ? `${monthFirst[2]} ${monthFirst[1]}${monthFirst[3] ?? ""}` : input;
  // The parser reads a date off the end of a title, so give it one.
  return parseQuickDate(`day ${words}`, today).date;
}

/** An example answer for the field, about half a year out, so it is never in the past. */
export function exampleDate(today: string): string {
  return fDMY(parseDay(today) + 180 * 86_400_000);
}

/** The answer could not be read: say what works, not that the reader was wrong. */
export function unreadableDateCopy(today: string): string {
  return `Try ${exampleDate(today)}, or pick from the calendar.`;
}

export type SaidDate = Readonly<{ title: string; date: string }>;

/**
 * The plan with the dates the owner has just said drawn in. Each one steps
 * aside as soon as the plan itself carries it, so nothing shows twice.
 */
export function withSaidDates(
  dto: AudienceTimelineDto,
  bigDay: SaidDate | null,
  added: readonly SaidDate[],
): AudienceTimelineDto {
  if (!bigDay && added.length === 0) return dto;
  const items = dto.sections.flatMap((section) => section.items);
  const onDay = (date: string) => items.some((item) => item.date === date && item.state !== "cancelled");
  const has = (said: SaidDate) => items.some((item) => item.date === said.date && item.title === said.title);
  const extra: AudienceTimelineItemDto[] = [];
  if (bigDay && !onDay(bigDay.date)) extra.push({ publicId: "said-big-day", title: bigDay.title, date: bigDay.date, state: "later" });
  added.forEach((said, index) => {
    if (!has(said)) extra.push({ publicId: `said-${index}-${said.date}`, title: said.title, date: said.date, state: "next" });
  });
  const primaryDate = bigDay ? { label: bigDay.title, date: bigDay.date } : dto.primaryDate;
  return {
    ...dto,
    ...(primaryDate ? { primaryDate } : {}),
    sections: extra.length > 0 ? [...dto.sections, { state: "later", label: "Later", items: extra }] : dto.sections,
  };
}

/** Suggestions the plan does not already carry, by title and day. */
export function suggestionsLeft<T extends SaidDate>(
  suggestions: readonly T[],
  dto: AudienceTimelineDto,
  added: readonly SaidDate[],
): T[] {
  const taken = new Set([
    ...dto.sections.flatMap((section) => section.items.map((item) => `${item.date ?? ""}|${item.title}`)),
    ...added.map((said) => `${said.date}|${said.title}`),
  ]);
  return suggestions.filter((said) => !taken.has(`${said.date}|${said.title}`));
}

/** cubic-bezier(0.2, 0.8, 0.2, 1) as a function of time, for the count-in. */
export function countInEase(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bez = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (lo + hi) / 2;
    if (bez(mid, 0.2, 0.2) < x) lo = mid;
    else hi = mid;
  }
  return bez((lo + hi) / 2, 0.8, 1);
}
