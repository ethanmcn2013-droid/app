import "server-only";

/**
 * Project Finale: completing and reopening a Project.
 *
 * completeProject
 *   - needs `manageProject`, proved again inside the writer transaction;
 *   - re-reads every task and re-checks eligibility on the server;
 *   - refuses when the task set changed since the owner saw it (the client's
 *     fingerprint no longer matches), so nothing celebrates by mistake;
 *   - writes one record and stamps `workspaces.completedAt` in one
 *     transaction; the same idempotency key always returns the same record.
 *
 * reopenProject
 *   - needs `manageProject`;
 *   - clears `completedAt` and stamps the latest record as reopened. Earlier
 *     records are never rewritten; the next completion takes the next
 *     sequence number.
 */

import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { activities, projectCompletions, tasks, workspaces } from "@/server/db/schema";
import { proveProjectCapability, type AuthzQueryExecutor } from "@/server/actions/project-authz";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { assertProjectNotDeleting } from "@/server/projects/project-deletion-fence";
import { isTaskDone } from "@/lib/board-columns";
import { parseProjectId, type ProjectId } from "@/lib/projects/project-ref";
import { completionEligibility, eligibilityFingerprint, type EligibilityTask } from "@/lib/projects/completion-eligibility";
import { buildCompletionMetrics, parseCompletionMetrics, type CompletionMetrics } from "@/lib/projects/completion-metrics";

export type CompletionRecord = Readonly<{
  id: string;
  projectId: string;
  sequence: number;
  completedAt: string;
  completedBy: string;
  metrics: CompletionMetrics;
  reopenedAt: string | null;
}>;

export type CompleteResult =
  | Readonly<{ ok: true; record: CompletionRecord; replay: boolean }>
  | Readonly<{ ok: false; reason: "refused" | "changed" | "open" | "empty" }>;

export type ReopenResult = Readonly<{ ok: true; reopened: boolean }> | Readonly<{ ok: false; reason: "refused" }>;

/** What the owner is told when a task moved under them. */
export const CHANGED_WHILE_FINISHING = "One task changed while you were finishing. Take a look.";

const KEY_SHAPE = /^[A-Za-z0-9_-]{8,128}$/;

type Database = typeof db;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function toRecord(row: typeof projectCompletions.$inferSelect): CompletionRecord | null {
  const metrics = parseCompletionMetrics(row.metrics);
  if (!metrics) return null;
  return Object.freeze({
    id: row.id,
    projectId: row.workspaceId,
    sequence: row.sequence,
    completedAt: row.completedAt.toISOString(),
    completedBy: row.completedBy,
    metrics,
    reopenedAt: row.reopenedAt ? row.reopenedAt.toISOString() : null,
  });
}

/** Every live task in the Project, with done-ness resolved from its columns. */
export async function readEligibilityTasks(executor: AuthzQueryExecutor, projectId: string): Promise<EligibilityTask[]> {
  const config = await readWorkspaceColumnConfig(projectId, executor);
  const rows = await executor
    .select({ id: tasks.id, parentTaskId: tasks.parentTaskId, lane: tasks.lane, boardColumnKey: tasks.boardColumnKey, isMilestone: tasks.isMilestone })
    .from(tasks)
    .where(and(eq(tasks.workspaceId, projectId), isNull(tasks.archivedAt)));
  return rows.map((row) => ({
    id: row.id,
    parentId: row.parentTaskId,
    done: isTaskDone({ lane: row.lane, boardColumnKey: row.boardColumnKey }, config),
    milestone: Boolean(row.isMilestone),
  }));
}

async function contributorIds(executor: AuthzQueryExecutor, projectId: string): Promise<string[]> {
  const rows: { userId: string }[] = await executor
    .select({ userId: activities.userId })
    .from(activities)
    .innerJoin(tasks, eq(tasks.id, activities.taskId))
    .where(and(eq(tasks.workspaceId, projectId), inArray(activities.kind, ["move", "toggleComplete"])));
  return rows.map((r) => r.userId);
}

export async function completeProject(input: {
  actorUserId: string;
  projectId: string;
  idempotencyKey: string;
  fingerprint: string;
  now?: Date;
}, database: Database = db): Promise<CompleteResult> {
  const projectId = parseProjectId(input.projectId);
  if (!projectId || !KEY_SHAPE.test(input.idempotencyKey)) return { ok: false, reason: "refused" };
  const outer = await proveProjectCapability(input.actorUserId, projectId, "manageProject", "defer", database);
  if (!outer.ok) return { ok: false, reason: "refused" };

  return database.transaction(async (tx: Tx) => {
    // Re-prove on the writer snapshot: a membership revoked a moment ago counts.
    const grant = await proveProjectCapability(input.actorUserId, projectId, "manageProject", "defer", tx);
    if (!grant.ok) return { ok: false, reason: "refused" } as const;
    await assertProjectNotDeleting(tx, projectId);

    // A retry with the same key returns the record it wrote.
    const [prior] = await tx.select().from(projectCompletions).where(eq(projectCompletions.idempotencyKey, input.idempotencyKey)).limit(1);
    if (prior) {
      const record = prior.workspaceId === projectId ? toRecord(prior) : null;
      return record ? ({ ok: true, record, replay: true } as const) : ({ ok: false, reason: "refused" } as const);
    }

    const [project] = await tx
      .select({ name: workspaces.name, contextType: workspaces.contextType, createdAt: workspaces.createdAt, completedAt: workspaces.completedAt })
      .from(workspaces)
      .where(eq(workspaces.id, projectId))
      .limit(1);
    if (!project) return { ok: false, reason: "refused" } as const;

    // Completed from another tab: hand back the standing record, write nothing.
    if (project.completedAt) {
      const [latest] = await tx.select().from(projectCompletions)
        .where(and(eq(projectCompletions.workspaceId, projectId), isNull(projectCompletions.reopenedAt)))
        .orderBy(desc(projectCompletions.sequence)).limit(1);
      const record = latest ? toRecord(latest) : null;
      return record ? ({ ok: true, record, replay: true } as const) : ({ ok: false, reason: "refused" } as const);
    }

    const list = await readEligibilityTasks(tx, projectId);
    const eligibility = completionEligibility(list);
    if (!eligibility.eligible) return { ok: false, reason: eligibility.reason === "empty" ? "empty" : "open" } as const;
    if (eligibilityFingerprint(list) !== input.fingerprint) return { ok: false, reason: "changed" } as const;

    // Stored at second precision, so the record returned now equals the one read later.
    const now = new Date(Math.floor((input.now ?? new Date()).getTime() / 1000) * 1000);
    const metrics = buildCompletionMetrics({
      projectName: project.name,
      contextType: project.contextType,
      tasks: list,
      createdAt: project.createdAt,
      completedAt: now,
      contributorIds: await contributorIds(tx, projectId),
    });
    const [last] = await tx.select({ sequence: projectCompletions.sequence }).from(projectCompletions)
      .where(eq(projectCompletions.workspaceId, projectId)).orderBy(desc(projectCompletions.sequence)).limit(1);
    const row = {
      id: randomUUID(),
      workspaceId: projectId,
      sequence: (last?.sequence ?? 0) + 1,
      completedAt: now,
      completedBy: input.actorUserId,
      metrics: JSON.stringify(metrics),
      idempotencyKey: input.idempotencyKey,
      reopenedAt: null,
      reopenedBy: null,
    };
    await tx.insert(projectCompletions).values(row);
    const stamped = await tx.update(workspaces)
      .set({ completedAt: now, revision: sqlIncrement(), updatedAt: now })
      .where(and(eq(workspaces.id, projectId), isNull(workspaces.completedAt)))
      .returning({ id: workspaces.id });
    if (!stamped[0]) throw new Error("Project completion lost its stamp.");
    return { ok: true, record: toRecord(row as typeof projectCompletions.$inferSelect)!, replay: false } as const;
  }, { behavior: "immediate" });
}

export async function reopenProject(input: { actorUserId: string; projectId: string; now?: Date }, database: Database = db): Promise<ReopenResult> {
  const projectId = parseProjectId(input.projectId);
  if (!projectId) return { ok: false, reason: "refused" };
  const outer = await proveProjectCapability(input.actorUserId, projectId, "manageProject", "defer", database);
  if (!outer.ok) return { ok: false, reason: "refused" };
  return database.transaction(async (tx: Tx) => {
    const grant = await proveProjectCapability(input.actorUserId, projectId, "manageProject", "defer", tx);
    if (!grant.ok) return { ok: false, reason: "refused" } as const;
    const [project] = await tx.select({ completedAt: workspaces.completedAt }).from(workspaces).where(eq(workspaces.id, projectId)).limit(1);
    if (!project) return { ok: false, reason: "refused" } as const;
    if (!project.completedAt) return { ok: true, reopened: false } as const; // already open: a no-op
    const now = input.now ?? new Date();
    const [latest] = await tx.select({ id: projectCompletions.id }).from(projectCompletions)
      .where(and(eq(projectCompletions.workspaceId, projectId), isNull(projectCompletions.reopenedAt)))
      .orderBy(desc(projectCompletions.sequence)).limit(1);
    if (latest) {
      await tx.update(projectCompletions).set({ reopenedAt: now, reopenedBy: input.actorUserId })
        .where(and(eq(projectCompletions.id, latest.id), isNull(projectCompletions.reopenedAt)));
    }
    await tx.update(workspaces).set({ completedAt: null, revision: sqlIncrement(), updatedAt: now }).where(eq(workspaces.id, projectId));
    return { ok: true, reopened: true } as const;
  }, { behavior: "immediate" });
}

/** Every completion of a Project, newest first. Needs `open`. */
export async function listProjectCompletions(actorUserId: string, candidate: string, database: Database = db): Promise<CompletionRecord[] | null> {
  const projectId = parseProjectId(candidate);
  if (!projectId) return null;
  const grant = await proveProjectCapability(actorUserId, projectId, "open", "defer", database);
  if (!grant.ok) return null;
  return readCompletions(database, projectId);
}

export async function readCompletions(executor: AuthzQueryExecutor, projectId: ProjectId): Promise<CompletionRecord[]> {
  const rows = await executor.select().from(projectCompletions)
    .where(eq(projectCompletions.workspaceId, projectId)).orderBy(desc(projectCompletions.sequence));
  return rows.map(toRecord).filter((r): r is CompletionRecord => r !== null);
}

function sqlIncrement() {
  return sql`${workspaces.revision} + 1`;
}
