/**
 * The completion moment's rules, kept apart from React so they can be tested.
 *
 * A scope is any set of tasks a surface shows as one thing: a whole project,
 * a filtered view, or (next) a board column. The moment plays when the last
 * open task in the scope is ticked, reopens when one is unticked, and is
 * already settled when the scope was done before you arrived.
 */

export type MomentTask = { id: string; done: boolean };
export type MomentSnapshot = { scopeKey: string; tasks: readonly MomentTask[] };

/**
 * complete  the last open task in the scope was just ticked: play the moment.
 * reopen    the scope was done and now is not: take it back.
 * progress  the done count moved but the scope is still open: draw the ring.
 * settled   arrived at (or switched to) a scope that is already done: no flight.
 * none      nothing the mark needs to show.
 */
export type MomentStep = "complete" | "reopen" | "progress" | "settled" | "none";

export const allDone = (tasks: readonly MomentTask[]) => tasks.length > 0 && tasks.every((t) => t.done);
export const doneCount = (tasks: readonly MomentTask[]) => tasks.reduce((n, t) => n + (t.done ? 1 : 0), 0);
export const fractionDone = (tasks: readonly MomentTask[]) => (tasks.length ? doneCount(tasks) / tasks.length : 0);

/**
 * Loading a done scope, switching scopes, or deleting the last open task is
 * not a completion: only a tick that turns an open task done counts.
 */
export function momentStep(before: MomentSnapshot | null, after: MomentSnapshot): MomentStep {
  if (!before || before.scopeKey !== after.scopeKey) return allDone(after.tasks) ? "settled" : "none";
  if (!after.tasks.length) return "none";
  const wasDone = allDone(before.tasks);
  const isDone = allDone(after.tasks);
  if (wasDone && !isDone) return "reopen";
  if (!wasDone && isDone) {
    const previous = new Map(before.tasks.map((t) => [t.id, t.done]));
    const known = after.tasks.every((t) => previous.has(t.id));
    const ticked = after.tasks.some((t) => previous.get(t.id) === false);
    return known && ticked ? "complete" : "settled";
  }
  if (doneCount(before.tasks) !== doneCount(after.tasks) || before.tasks.length !== after.tasks.length) return isDone ? "none" : "progress";
  return "none";
}

export type MomentScope = "project" | "view";

export type MomentCopy = {
  headline: string;
  sub: string;
  /** The one next step. */
  next: string;
  /** What a screen reader hears, once. */
  say: string;
};

const NBSP = "\u00a0";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "today at 16:42", "yesterday at 09:05", "on 18 Aug at 16:42". */
export function whenWords(at: Date, now: Date): string {
  const time = `${two(at.getHours())}:${two(at.getMinutes())}`;
  if (sameDay(at, now)) return `today at${NBSP}${time}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(at, y)) return `yesterday at${NBSP}${time}`;
  return `on ${at.getDate()}${NBSP}${MONTHS[at.getMonth()]} at${NBSP}${time}`;
}

/**
 * A project name that can sit inside a sentence, or null when it would read
 * badly there: empty, too long, or carrying its own punctuation ("The
 * Orchard, events", "Q3: venue", "Done!"). The caller then names the project
 * without using its name.
 */
export function nameForSentence(projectName: string, max = 40): string | null {
  const name = projectName.replace(/\s+/g, " ").trim();
  if (!name || name.length > max) return null;
  if (/[,.;:!?()[\]{}"\u201c\u201d\u2014\u2013/\\|]/.test(name)) return null;
  return name;
}

/**
 * What the headline, sub-line and next step say once a scope is done.
 * live: you just ticked the last one. Otherwise it was done before you came.
 */
export function momentCopy({
  scope,
  projectName,
  total,
  at,
  now,
  live,
}: {
  scope: MomentScope;
  projectName: string;
  total: number;
  at: Date | null;
  now: Date;
  live: boolean;
}): MomentCopy {
  const name = nameForSentence(projectName);
  const headline = scope === "view" ? "Everything in this view is done." : name ? `Everything for ${name} is done.` : "Every task in this project is done.";
  const count = total === 1 ? "The one task" : `All ${total} tasks`;
  const when = at ? whenWords(at, now) : null;
  let sub: string;
  if (live) sub = `${count}, finished ${when ?? whenWords(now, now)}. You ticked the last one.`;
  else sub = when ? `${count}. The last one was ticked ${when}.` : `${count} are done.`;
  if (!live && total === 1 && !when) sub = "The one task is done.";
  const next = scope === "project" ? "Add a task" : "Show everything";
  const say = `${headline} ${total === 1 ? "1 task" : `${total} tasks`} finished.`;
  return { headline, sub, next, say };
}

/** The latest completion time among the tasks, if any carry one. */
export function lastDoneAt(times: readonly (string | null | undefined)[]): Date | null {
  let best: number | null = null;
  for (const t of times) {
    if (!t) continue;
    const ms = Date.parse(t);
    if (!Number.isNaN(ms) && (best === null || ms > best)) best = ms;
  }
  return best === null ? null : new Date(best);
}
