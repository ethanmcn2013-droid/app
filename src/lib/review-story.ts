import { getAccessMode, type AccessMode } from "@/lib/access-mode";

/**
 * Which review story the sample data tells, and what day it is in that story.
 *
 * Review and demo mode never read a database; every surface renders from
 * in-memory sample data on one pinned clock. This module is the single place
 * that decides which sample and which day, so the Tasks calendar frame, Home,
 * Timeline, the guest list and the shared page cannot disagree.
 *
 *   NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple
 *     Selects the couple's own wedding plan (Mara & Finn). Exactly "couple":
 *     unset, or any other value ("Couple" and " couple " included), is the
 *     default venue-team story, unchanged.
 *
 *   NEXT_PUBLIC_SIGNAL_REVIEW_TODAY=YYYY-MM-DD
 *     Moves the couple story's "today". Read only together with the couple
 *     story, and only inside its range. Anything else throws: a sample that
 *     quietly fell back to another day would put a wrong countdown on screen.
 *
 * Both are NEXT_PUBLIC so the server render and the browser bundle resolve the
 * same story and day during hydration. They are written as literal
 * `process.env.NAME` reads below because that is the only form the bundler
 * inlines. The access mode gates both, and the browser only sees it through
 * NEXT_PUBLIC_SIGNAL_ACCESS_MODE (src/lib/access-mode.ts). Set that one too:
 * with only the server's SIGNAL_ACCESS_MODE, the server resolves the couple
 * story while the browser resolves the default one.
 *
 * Fail closed: outside demo and review access mode both variables are ignored
 * entirely, valid or not. Production resolves the default story and never
 * throws on them.
 */

export type ReviewStory = "default" | "couple";

/** A calendar date, `YYYY-MM-DD`. Same shape as `CalendarDate` in planning/dates. */
export type ReviewDay = `${number}-${number}-${number}`;

export type ReviewStorySelection = Readonly<{ story: ReviewStory; today: ReviewDay }>;

/** The default story's pinned day, and the first day of the couple story. */
export const DEFAULT_REVIEW_TODAY: ReviewDay = "2026-07-16";
/** The couple story runs from 79 days out to the wedding day itself. */
export const COUPLE_STORY_FIRST_DAY: ReviewDay = "2026-07-16";
export const COUPLE_STORY_LAST_DAY: ReviewDay = "2026-10-03";

export const REVIEW_STORY_ENV = "NEXT_PUBLIC_SIGNAL_REVIEW_STORY";
export const REVIEW_TODAY_ENV = "NEXT_PUBLIC_SIGNAL_REVIEW_TODAY";

const DEFAULT_SELECTION: ReviewStorySelection = Object.freeze({
  story: "default",
  today: DEFAULT_REVIEW_TODAY,
});

function isRealCalendarDay(value: string): value is ReviewDay {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00.000Z`);
  // Date.parse rolls 2026-02-31 into March. Reject the roll.
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}

/**
 * Pure resolution, so every rule is testable without touching the process
 * environment. `accessMode` is the resolved mode from `getAccessMode()`.
 */
export function resolveReviewStory(input: Readonly<{
  story: string | undefined;
  today: string | undefined;
  accessMode: AccessMode;
}>): ReviewStorySelection {
  // Production and plain development never read either variable.
  if (input.accessMode !== "demo" && input.accessMode !== "review") return DEFAULT_SELECTION;
  // The day only means something inside the couple story, and only the exact
  // value selects it: any other value is the default story, unchanged.
  if (input.story !== "couple") return DEFAULT_SELECTION;

  const raw = (input.today ?? "").trim();
  if (raw === "") return Object.freeze({ story: "couple", today: COUPLE_STORY_FIRST_DAY });
  if (!isRealCalendarDay(raw) || raw < COUPLE_STORY_FIRST_DAY || raw > COUPLE_STORY_LAST_DAY) {
    throw new Error(
      `${REVIEW_TODAY_ENV} must be a calendar date (YYYY-MM-DD) from ${COUPLE_STORY_FIRST_DAY} to ${COUPLE_STORY_LAST_DAY} for the couple review story. Received "${raw}".`,
    );
  }
  return Object.freeze({ story: "couple", today: raw });
}

/**
 * The story and day for this process, resolved once at module load. Every
 * review fixture derives from this value and from nothing else.
 */
export const REVIEW_STORY: ReviewStorySelection = resolveReviewStory({
  story: process.env.NEXT_PUBLIC_SIGNAL_REVIEW_STORY,
  today: process.env.NEXT_PUBLIC_SIGNAL_REVIEW_TODAY,
  accessMode: getAccessMode(),
});

export function isCoupleReviewStory(): boolean {
  return REVIEW_STORY.story === "couple";
}

// ── Day arithmetic the story fixtures share ────────────────────────────────

const DAY_MS = 86_400_000;

/** `day` moved by whole days. */
export function shiftReviewDay(day: string, days: number): ReviewDay {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10) as ReviewDay;
}

/** True once `today` has reached `day`. An absent day is never reached. */
export function reviewDayReached(today: string, day: string | null | undefined): boolean {
  return typeof day === "string" && today >= day;
}
