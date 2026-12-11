/**
 * One Project's page (11 Dec 2026): the pure half.
 *
 * Everything the page says about where a Project stands comes from here, so
 * the header, the counts, the milestone rail and the wrap prompt can never
 * disagree with each other.
 *
 * ── The milestone rail and Master 4 ─────────────────────────────────────
 *
 * The brief asked for the next milestone "from the M4 model". That model
 * lives in `src/modules/timeline`, and the module boundary gate
 * (`scripts/check-module-boundaries.mjs`, rule 2) lets only the Timeline's
 * own route import it. So this module applies Master 4's mark rules
 * (`buildM4Model` in `m4-model.ts`) to the same source the Timeline is built
 * from, the Project's dated milestone tasks:
 *
 *   - milestones sort by date;
 *   - a milestone marked done is `done`;
 *   - the first one not done, dated today or later, is `next` (`today` on
 *     its day);
 *   - one dated before today and not done has `passed`;
 *   - everything after is `upcoming`;
 *   - the last dated milestone is the final one.
 *
 * `project-page.test.ts` pins each rule. If Master 4's rules change, change
 * both.
 *
 * Pure module: no I/O, no clock. `today` is always passed in.
 */

import type { ProjectRole } from "@/lib/projects/project-ref";
import type { ConsoleFacts } from "@/lib/projects/project-console";

// ── Dates ──────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayNumber(iso: string): number {
  return Math.round(Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) / DAY_MS);
}

function daysBetween(from: string, to: string): number {
  return dayNumber(to) - dayNumber(from);
}

/** "18 Oct", with the year when it is not this year's. */
export function shortDate(iso: string, today: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  const label = `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
  return iso.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${d.getUTCFullYear()}`;
}

/** "Sat 18 Oct", with the year when it is not this year's. */
export function longDate(iso: string, today: string): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return `${WEEKDAYS[d.getUTCDay()]} ${shortDate(iso, today)}`;
}

/** "in 12 days", "Tomorrow", "Today", "3 days late". */
export function countdownWords(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "1 day late";
  return days > 0 ? `in ${days} days` : `${-days} days late`;
}

// ── Milestones ─────────────────────────────────────────────────────────────

export type PlanMarkState = "done" | "passed" | "next" | "today" | "upcoming";

export type PlanMark = Readonly<{
  id: string;
  title: string;
  date: string;
  /** "18 Oct" */
  dateLabel: string;
  state: PlanMarkState;
  isFinal: boolean;
}>;

export type ProjectPlan = Readonly<{
  /** Every dated milestone, in date order, with its Master 4 state. */
  marks: readonly PlanMark[];
  /** Index into `marks` of the next milestone; -1 when nothing is ahead. */
  nextIndex: number;
  next: Readonly<{
    id: string;
    title: string;
    date: string;
    /** "Sat 18 Oct" */
    dateLabel: string;
    days: number;
    /** "in 12 days" */
    countdown: string;
    isFinal: boolean;
  }> | null;
  counts: Readonly<{ total: number; done: number; passed: number; toCome: number }>;
  /** True when the read stopped at its limit, so the rail is not the whole plan. */
  truncated: boolean;
  /** False when the milestone read failed: say so rather than show an empty plan. */
  known: boolean;
}>;

type Milestone = NonNullable<ConsoleFacts["timeline"]>[number];

export function projectPlan(
  timeline: readonly Milestone[] | undefined,
  today: string,
  truncated = false,
): ProjectPlan {
  if (timeline === undefined) {
    return { marks: [], nextIndex: -1, next: null, counts: { total: 0, done: 0, passed: 0, toCome: 0 }, truncated, known: false };
  }
  const dated = timeline
    .filter((item) => /^\d{4}-\d{2}-\d{2}/.test(item.date))
    .map((item, order) => ({ ...item, date: item.date.slice(0, 10), order }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  const T = dayNumber(today);
  const nextIndex = dated.findIndex((item) => !item.done && dayNumber(item.date) >= T);
  const finalIndex = dated.length - 1;
  const marks: PlanMark[] = dated.map((item, index) => {
    const t = dayNumber(item.date);
    const state: PlanMarkState = item.done
      ? "done"
      : t < T
        ? "passed"
        : index === nextIndex
          ? t === T ? "today" : "next"
          : "upcoming";
    return {
      id: item.id,
      title: item.title,
      date: item.date,
      dateLabel: shortDate(item.date, today),
      state,
      isFinal: index === finalIndex,
    };
  });
  const nextMark = nextIndex >= 0 ? marks[nextIndex]! : null;
  const days = nextMark ? daysBetween(today, nextMark.date) : 0;
  return {
    marks,
    nextIndex,
    next: nextMark
      ? {
          id: nextMark.id,
          title: nextMark.title,
          date: nextMark.date,
          dateLabel: longDate(nextMark.date, today),
          days,
          countdown: countdownWords(days),
          isFinal: nextMark.isFinal,
        }
      : null,
    counts: {
      total: marks.length,
      done: marks.filter((mark) => mark.state === "done").length,
      passed: marks.filter((mark) => mark.state === "passed").length,
      toCome: marks.filter((mark) => mark.state === "next" || mark.state === "today" || mark.state === "upcoming").length,
    },
    truncated,
    known: true,
  };
}

/**
 * The marks a compact rail shows: at most `limit`, keeping the next one in
 * view with a little of what came before it. Returns how many were left off
 * on each side so the rail can say so.
 */
export function railWindow(
  plan: Pick<ProjectPlan, "marks" | "nextIndex">,
  limit = 6,
): Readonly<{ marks: readonly PlanMark[]; before: number; after: number }> {
  const { marks } = plan;
  if (marks.length <= limit) return { marks, before: 0, after: 0 };
  // Everything done or passed: show the last stretch.
  const anchor = plan.nextIndex >= 0 ? plan.nextIndex : marks.length - 1;
  const lead = Math.min(2, limit - 1);
  const start = Math.max(0, Math.min(anchor - lead, marks.length - limit));
  return { marks: marks.slice(start, start + limit), before: start, after: marks.length - (start + limit) };
}

// ── Where the Project stands ───────────────────────────────────────────────

/**
 * - `empty`: a new Project, nothing in it yet.
 * - `active`: work is open.
 * - `ready-to-wrap`: every task is done and nobody has marked it complete.
 * - `wrapped`: the owner declared it complete.
 */
export type ProjectPhase = "empty" | "active" | "ready-to-wrap" | "wrapped";

export function projectPhase(input: Readonly<{
  total: number;
  complete: number;
  status: string | null;
  milestones: number;
}>): ProjectPhase {
  if (input.status === "complete") return "wrapped";
  if (input.total === 0) return input.milestones === 0 ? "empty" : "active";
  return input.complete >= input.total ? "ready-to-wrap" : "active";
}

/** The viewer's relationship to the Project, said once. */
export function projectRoleLabel(role: ProjectRole | null): string | null {
  if (role === "primary-owner") return "You own this";
  if (role === "owner") return "You co-own this";
  if (role === "member") return "You’re a member";
  return null;
}

export type ProjectCounts = Readonly<{
  open: number;
  late: number;
  done: number;
  total: number;
}>;

export function projectCounts(stats: Readonly<{ total: number; complete: number; overdue: number }>): ProjectCounts {
  const total = Math.max(0, stats.total);
  const done = Math.max(0, Math.min(total, stats.complete));
  return { open: total - done, late: Math.max(0, Math.min(total - done, stats.overdue)), done, total };
}

/** "2 of 5 done", "Nothing yet", "All 5 done". */
export function doneLine(counts: ProjectCounts): string {
  if (counts.total === 0) return "No tasks yet";
  if (counts.done === counts.total) return counts.total === 1 ? "The one task is done" : `All ${counts.total} done`;
  return `${counts.done} of ${counts.total} done`;
}
