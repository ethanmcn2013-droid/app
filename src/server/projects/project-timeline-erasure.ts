import "server-only";

import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { parseProjectId } from "@/lib/projects/project-ref";
import { meta, workspaces } from "@/server/db/schema";
import * as schema from "@/server/db/schema";
import { opLog, safeError } from "@/server/operational-log";

/**
 * Keeps a Project's deletion and its Timeline's erasure in step. They live in
 * two databases, so no one transaction covers both:
 *
 *   1. Once the deletion is authorized and its intent is committed, the
 *      Timeline's links are switched off. If that fails, the Project stays.
 *   2. The transaction that deletes the Project also writes a receipt here.
 *   3. The Timeline is erased, and the receipt goes last.
 *
 * So a link is never live once its Project is gone, nothing is erased unless the
 * Project really was deleted, and a receipt left by a failure or a crash is
 * picked up by the daily job. Erasing twice is harmless, so no lease is needed.
 *
 * The module gate allows only this file to reach the Timeline's erasure port.
 */

type TasksDb = LibSQLDatabase<typeof schema>;

export const TIMELINE_ERASURE_META_PREFIX = "project-deletion:timeline-erasure:v1:";
const DEFAULT_LIMIT = 25;

export type ProjectTimelinePort = Readonly<{
  /** Switch off every link. Erases nothing. Throws if any might still work. */
  withdraw(projectId: string): Promise<void>;
  /** Erase everything. Throws if anything is left. */
  erase(projectId: string): Promise<void>;
}>;

export const projectTimeline: ProjectTimelinePort = {
  async withdraw(projectId: string) {
    await (await import("@/modules/timeline/server/project-erasure")).withdrawProjectTimeline(projectId);
  },
  async erase(projectId: string) {
    await (await import("@/modules/timeline/server/project-erasure")).eraseProjectTimeline(projectId);
  },
};

/** Call in the transaction that deletes the Project, and nowhere else: the receipt is the authority to erase. */
export async function stageTimelineErasure(
  transaction: Pick<TasksDb, "insert">,
  projectId: string,
): Promise<string> {
  const key = `${TIMELINE_ERASURE_META_PREFIX}${projectId}`;
  await transaction
    .insert(meta)
    .values({ key, value: "{}", updatedAt: sql<Date>`unixepoch()` })
    .onConflictDoNothing();
  return key;
}

export type TimelineErasureResult = Readonly<{ erased: number; waiting: number }>;

/** Work through receipts, longest waiting first. A failed one keeps its receipt and goes to the back. */
export async function runTimelineErasures(
  deps: Readonly<{ database: TasksDb; timeline: ProjectTimelinePort }>,
  input: Readonly<{ keys?: readonly string[]; limit?: number }> = {},
): Promise<TimelineErasureResult> {
  // isolation-ok: receipts outlive the Projects they name, and hold only an id.
  const receipts = await deps.database
    .select({ key: meta.key })
    .from(meta)
    .where(and(
      like(meta.key, `${TIMELINE_ERASURE_META_PREFIX}%`),
      input.keys ? inArray(meta.key, [...input.keys]) : undefined,
    ))
    .orderBy(asc(meta.updatedAt), asc(meta.key))
    .limit(input.limit ?? DEFAULT_LIMIT);
  let erased = 0;
  for (const { key } of receipts) {
    try {
      const projectId = parseProjectId(key.slice(TIMELINE_ERASURE_META_PREFIX.length));
      if (!projectId) throw new TypeError("Invalid timeline erasure receipt");
      const [project] = await deps.database
        .select({ id: workspaces.id })
        .from(workspaces)
        .where(eq(workspaces.id, projectId))
        .limit(1);
      if (project) throw new Error("Timeline erasure receipt names a Project that still exists");
      await deps.timeline.erase(projectId);
      await deps.database.delete(meta).where(eq(meta.key, key));
      erased += 1;
    } catch (error) {
      opLog("error", "timeline-project-erasure", "timeline erasure is waiting for another try", {
        error: safeError(error),
      });
      await deps.database
        .update(meta)
        .set({ updatedAt: sql<Date>`unixepoch()` })
        .where(eq(meta.key, key))
        .catch(() => undefined);
    }
  }
  return { erased, waiting: receipts.length - erased };
}

/** The daily job. */
export async function finishPendingTimelineErasures(): Promise<TimelineErasureResult> {
  const { db } = await import("@/server/db");
  return runTimelineErasures({ database: db, timeline: projectTimeline });
}
