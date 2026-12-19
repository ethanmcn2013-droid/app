/**
 * When a project can be completed. Pure, shared by the board (to show the
 * "You've done it" bar) and the server (to re-check at the moment an owner
 * presses Complete project).
 *
 * Rules:
 * - Every live task counts: top-level tasks and subtasks (tasks with a
 *   parent). Archived tasks are out of scope.
 * - A task is done when it sits in one of the project's done columns; the
 *   caller resolves that with the workspace's column config.
 * - Subtasks count where they exist. An open subtask keeps the project open,
 *   because the model has no "optional" flag, so every subtask is required.
 * - An empty project is never complete.
 */

export type EligibilityTask = {
  id: string;
  /** Set for a subtask. */
  parentId?: string | null;
  done: boolean;
  /** Archived tasks are ignored. */
  archived?: boolean;
  milestone?: boolean;
};

export type Eligibility = {
  eligible: boolean;
  reason: "empty" | "open" | "ready";
  tasks: number;
  subtasks: number;
  openTasks: number;
  openSubtasks: number;
  milestones: number;
};

export function completionEligibility(input: readonly EligibilityTask[]): Eligibility {
  const live = input.filter((t) => !t.archived);
  const top = live.filter((t) => !t.parentId);
  const subs = live.filter((t) => Boolean(t.parentId));
  const openTasks = top.filter((t) => !t.done).length;
  const openSubtasks = subs.filter((t) => !t.done).length;
  const milestones = top.filter((t) => t.milestone && t.done).length;
  const base = { tasks: top.length, subtasks: subs.length, openTasks, openSubtasks, milestones };
  if (top.length === 0) return { eligible: false, reason: "empty", ...base };
  if (openTasks > 0 || openSubtasks > 0) return { eligible: false, reason: "open", ...base };
  return { eligible: true, reason: "ready", ...base };
}

/** A fingerprint of the task set the owner saw, so the server can refuse when it changed. */
export function eligibilityFingerprint(input: readonly EligibilityTask[]): string {
  return input
    .filter((t) => !t.archived)
    .map((t) => `${t.id}:${t.done ? 1 : 0}`)
    .sort()
    .join(",");
}
