/**
 * Ids of dates that are not Tasks tasks: a date added on the Timeline, or the
 * Project's big day. A link for one opens the plan, never a task.
 */

const TIMELINE_ONLY_PREFIX = "manual:";

/** The big day when it has no Timeline row yet. One per Project. */
export function bigDayDateId(projectId: string): string {
  return `${TIMELINE_ONLY_PREFIX}big-day:${projectId}`;
}

export function isTimelineOnlyDateId(id: string): boolean {
  return id.startsWith(TIMELINE_ONLY_PREFIX);
}
