/**
 * The metrics frozen into a completion record. Only what can be proved:
 *
 *   tasks         top-level tasks in a done column at completion time
 *   subtasks      subtasks that are done; left out when there are none
 *   milestones    milestone tasks that are done; left out when there are none
 *   days          calendar days from the project's creation to completion,
 *                 counting both ends (a project finished the day it began is 1)
 *   completedAt   the completion timestamp
 *   startedAt     the project's creation timestamp
 *   contributors  distinct people the activity log shows completing or
 *                 moving a task; left out below 2, and only as reliable as the
 *                 log, which began recording on its own start date
 *
 * Timeline views, unique viewers and project viewers are not tracked well
 * enough to show and are never included. A missing value is left out, never
 * written as zero. The finale and the summary both read this one snapshot.
 */

export type CompletionMetrics = Readonly<{
  v: 1;
  projectName: string;
  contextType: string;
  tasks: number;
  subtasks?: number;
  milestones?: number;
  days: number;
  startedAt: string;
  completedAt: string;
  contributors?: number;
}>;

export type MetricTask = { id: string; parentId?: string | null; done: boolean; milestone?: boolean };

const DAY = 24 * 60 * 60 * 1000;
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) / DAY);

export function buildCompletionMetrics(input: {
  projectName: string;
  contextType: string;
  tasks: readonly MetricTask[];
  createdAt: Date;
  completedAt: Date;
  contributorIds: readonly string[];
}): CompletionMetrics {
  const top = input.tasks.filter((t) => !t.parentId && t.done);
  const subs = input.tasks.filter((t) => t.parentId && t.done).length;
  const milestones = top.filter((t) => t.milestone).length;
  const contributors = new Set(input.contributorIds.filter(Boolean)).size;
  const days = Math.max(1, dayNumber(input.completedAt) - dayNumber(input.createdAt) + 1);
  return Object.freeze({
    v: 1,
    projectName: input.projectName,
    contextType: input.contextType,
    tasks: top.length,
    ...(subs > 0 ? { subtasks: subs } : {}),
    ...(milestones > 0 ? { milestones } : {}),
    days,
    startedAt: input.createdAt.toISOString(),
    completedAt: input.completedAt.toISOString(),
    ...(contributors >= 2 ? { contributors } : {}),
  });
}

/** Read a stored snapshot defensively: anything unproven is dropped. */
export function parseCompletionMetrics(json: string): CompletionMetrics | null {
  try {
    const raw = JSON.parse(json) as Record<string, unknown>;
    const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : undefined);
    if (raw.v !== 1 || typeof raw.completedAt !== "string" || typeof raw.startedAt !== "string") return null;
    const tasks = count(raw.tasks);
    const days = count(raw.days);
    if (!tasks || !days) return null;
    const subtasks = count(raw.subtasks);
    const milestones = count(raw.milestones);
    const contributors = count(raw.contributors);
    return Object.freeze({
      v: 1,
      projectName: typeof raw.projectName === "string" ? raw.projectName : "",
      contextType: typeof raw.contextType === "string" ? raw.contextType : "project",
      tasks,
      ...(subtasks ? { subtasks } : {}),
      ...(milestones ? { milestones } : {}),
      days,
      startedAt: raw.startedAt,
      completedAt: raw.completedAt,
      ...(contributors && contributors >= 2 ? { contributors } : {}),
    });
  } catch {
    return null;
  }
}

export type MetricTile = { key: string; value: number; label: string };

/** The finale's row, in order, with only the values the record holds. */
export function metricTiles(m: CompletionMetrics): MetricTile[] {
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);
  const tiles: MetricTile[] = [{ key: "tasks", value: m.tasks, label: plural(m.tasks, "task completed", "tasks completed") }];
  if (m.subtasks) tiles.push({ key: "subtasks", value: m.subtasks, label: plural(m.subtasks, "subtask", "subtasks") });
  if (m.milestones) tiles.push({ key: "milestones", value: m.milestones, label: plural(m.milestones, "milestone reached", "milestones reached") });
  tiles.push({ key: "days", value: m.days, label: plural(m.days, "day, start to finish", "days, start to finish") });
  if (m.contributors) tiles.push({ key: "contributors", value: m.contributors, label: "people involved" });
  return tiles;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "3 June 2027", with non-breaking spaces. */
export function longDate(iso: string): string {
  const d = new Date(iso);
  return `${d.getDate()}\u00a0${MONTHS[d.getMonth()]}\u00a0${d.getFullYear()}`;
}

/** "Completed twice. Latest 3 June 2027." */
export function completionHistoryLine(count: number, latestIso: string): string {
  const times = count === 1 ? "once" : count === 2 ? "twice" : `${count} times`;
  return count <= 1 ? `Completed ${longDate(latestIso)}.` : `Completed ${times}. Latest ${longDate(latestIso)}.`;
}
