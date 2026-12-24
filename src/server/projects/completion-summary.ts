import "server-only";

/**
 * Project Finale: what the Summary page reads.
 *
 *   completions  every completion record, newest first, with who completed it.
 *                The figures come from the frozen record, never recounted.
 *   milestones   the Project's milestone tasks with their dates, as they stand
 *   people       everyone the activity log shows moving or completing a task,
 *                plus whoever completed the Project; by name, never by email
 *
 * Needs `open`, like the board. A caller who may not open the Project gets
 * null, the same answer as a Project that does not exist.
 */

import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/server/db";
import { activities, tasks, users, workspaces } from "@/server/db/schema";
import { proveProjectCapability } from "@/server/actions/project-authz";
import { readCompletions, type CompletionRecord } from "@/server/projects/completion";
import { NAMING_COLUMNS, shownProjectName } from "@/server/projects/wedding-name";
import { parseProjectId } from "@/lib/projects/project-ref";
import { initialsOf } from "@/lib/projects/project-console";
import { isDemoMode } from "@/lib/access-mode";
import { getCurrentUser } from "@/server/auth";
import { demoCompletionSummary } from "@/server/demo/completion-demo";
import { DEMO_WORKSPACE_ID } from "@/server/demo/tasks-demo";

export type SummaryPerson = Readonly<{ id: string; name: string; initials: string }>;
export type SummaryMilestone = Readonly<{ id: string; title: string; date: string | null; doneAt: string | null }>;
export type SummaryCompletion = CompletionRecord & Readonly<{ completedByName: string | null }>;

export type CompletionSummaryView = Readonly<{
  projectId: string;
  projectName: string;
  contextType: string;
  /** True while the Project stands completed (not reopened). */
  completed: boolean;
  completions: readonly SummaryCompletion[];
  milestones: readonly SummaryMilestone[];
  people: readonly SummaryPerson[];
}>;

type Database = typeof db;

const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);

/** Order milestones by their date, undated last, then by title. */
export function orderMilestones(list: readonly SummaryMilestone[]): SummaryMilestone[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) {
      if (a.date === null) return 1;
      if (b.date === null) return -1;
      return a.date.localeCompare(b.date);
    }
    return a.title.localeCompare(b.title, "en");
  });
}

/** People by name, each once; a person with no name on file is left out. */
export function namedPeople(rows: readonly { id: string; name: string | null; initials?: string | null }[]): SummaryPerson[] {
  const seen = new Map<string, SummaryPerson>();
  for (const row of rows) {
    const name = row.name?.trim();
    if (!name || seen.has(row.id)) continue;
    seen.set(row.id, Object.freeze({ id: row.id, name, initials: row.initials?.trim() || initialsOf(name) }));
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, "en"));
}

export async function readCompletionSummary(actorUserId: string, candidate: string, database: Database = db): Promise<CompletionSummaryView | null> {
  const projectId = parseProjectId(candidate);
  if (!projectId) return null;
  const grant = await proveProjectCapability(actorUserId, projectId, "open", "defer", database);
  if (!grant.ok) return null;

  const [project] = await database
    .select({ id: workspaces.id, name: workspaces.name, completedAt: workspaces.completedAt, ...NAMING_COLUMNS })
    .from(workspaces)
    .leftJoin(users, eq(users.id, workspaces.ownerUserId))
    .where(eq(workspaces.id, projectId))
    .limit(1);
  if (!project) return null;

  const [records, milestoneRows, activityRows] = await Promise.all([
    readCompletions(database, projectId),
    database
      .select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt, completedAt: tasks.completedAt })
      .from(tasks)
      .where(and(eq(tasks.workspaceId, projectId), eq(tasks.isMilestone, true), isNull(tasks.archivedAt), isNull(tasks.parentTaskId))),
    database
      .selectDistinct({ userId: activities.userId })
      .from(activities)
      .innerJoin(tasks, eq(tasks.id, activities.taskId))
      .where(and(eq(tasks.workspaceId, projectId), inArray(activities.kind, ["move", "toggleComplete"]))),
  ]);

  const ids = [...new Set([...activityRows.map((r: { userId: string | null }) => r.userId), ...records.map((r) => r.completedBy)].filter((id): id is string => Boolean(id)))];
  const userRows = ids.length
    ? await database.select({ id: users.id, name: users.name, initials: users.initials }).from(users).where(inArray(users.id, ids))
    : [];
  const nameOf = new Map(userRows.map((u: { id: string; name: string | null }) => [u.id, u.name?.trim() || null]));

  return Object.freeze({
    projectId,
    projectName: shownProjectName(project),
    contextType: project.contextType,
    completed: project.completedAt !== null,
    completions: records.map((r) => Object.freeze({ ...r, completedByName: nameOf.get(r.completedBy) ?? null })),
    milestones: orderMilestones(
      milestoneRows.map((m: { id: string; title: string; dueAt: Date | null; completedAt: Date | null }) => ({ id: m.id, title: m.title, date: iso(m.dueAt), doneAt: iso(m.completedAt) })),
    ),
    people: namedPeople(userRows),
  });
}

/** The page's one read: demo store in demo and review, the database otherwise. */
export async function loadCompletionSummary(candidate: string): Promise<CompletionSummaryView | null> {
  if (isDemoMode()) return candidate === DEMO_WORKSPACE_ID ? demoCompletionSummary() : null;
  return readCompletionSummary(await getCurrentUser(), candidate);
}
