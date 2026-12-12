/**
 * "Are we on track?", decided once.
 *
 * Home's chip and the Analytics answer both read this, so the same Project
 * cannot be "On track" on one screen and "no way to tell" on another. It reads
 * dates and the owner's own status, nothing else, and makes no forecast.
 *
 * Pure and client-safe.
 */

import { targetDatePassed, type ProjectStatus } from "@/lib/projects/project-hub";

export type TrackFacts = Readonly<{
  /** The status the owner set, if any. */
  status: ProjectStatus;
  /** `YYYY-MM-DD` target date, or null. */
  targetDate: string | null;
  /** `YYYY-MM-DD` today, in the reader's time zone. */
  today: string;
  /** Dates not done whose day has passed. */
  lateDates: number;
  /**
   * The Project's dates could not all be read. The late ones are then not
   * counted, and nothing calmer than what is known for sure is claimed.
   */
  datesPartial?: boolean;
  /** Open tasks past their due day. */
  lateTasks: number;
  openTasks: number;
  /** Open tasks that have a due date, late or not. */
  datedOpenTasks: number;
}>;

export type TrackKind = "complete" | "paused" | "not-on-track" | "at-risk" | "no-open-work" | "no-dates" | "dates-missing" | "on-track";

export type TrackStanding = Readonly<{
  kind: TrackKind;
  /** The full sentence, as Analytics opens with it. */
  sentence: string;
  /** The same verdict in a few words, for a chip. */
  short: string;
  tone?: "late" | "risk";
  /** The target date is behind today and the work is not declared complete. */
  targetPassed: boolean;
}>;

const WORDS: Readonly<Record<TrackKind, Readonly<{ sentence: string; short: string; tone?: "late" | "risk" }>>> = {
  complete: { sentence: "This project is marked complete.", short: "Complete" },
  paused: { sentence: "This project is paused.", short: "Paused" },
  "not-on-track": { sentence: "Not on track.", short: "Not on track", tone: "late" },
  "at-risk": { sentence: "At risk.", short: "At risk", tone: "risk" },
  "no-open-work": { sentence: "There is no open work to judge this by.", short: "No open work" },
  "no-dates": { sentence: "Nothing has a date yet, so there is no way to tell.", short: "No dates yet" },
  "dates-missing": { sentence: "Some dates couldn’t be loaded, so there is no way to tell.", short: "Some dates missing" },
  "on-track": { sentence: "On track so far.", short: "On track" },
};

function kindOf(f: TrackFacts, targetPassed: boolean): TrackKind {
  if (f.status === "complete") return "complete";
  if (f.status === "paused") return "paused";
  if ((f.lateDates > 0 && !f.datesPartial) || targetPassed) return "not-on-track";
  if (f.lateTasks > 0 || f.status === "at-risk") return "at-risk";
  if (f.datesPartial) return "dates-missing";
  if (f.openTasks <= 0) return "no-open-work";
  // A target date still ahead is a date to judge by, even with no dated task.
  const targetAhead = f.targetDate !== null && !targetPassed;
  if (f.datedOpenTasks <= 0 && !targetAhead) return "no-dates";
  return "on-track";
}

export function trackStanding(facts: TrackFacts): TrackStanding {
  const target = facts.targetDate ? facts.targetDate.slice(0, 10) : null;
  const targetPassed = targetDatePassed(target, facts.status, facts.today);
  const kind = kindOf({ ...facts, targetDate: target }, targetPassed);
  return { kind, ...WORDS[kind], targetPassed };
}
