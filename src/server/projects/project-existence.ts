import "server-only";

import { eq, inArray } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { parseProjectId } from "@/lib/projects/project-ref";
import { users, workspaces } from "@/server/db/schema";
import * as schema from "@/server/db/schema";

type TasksDb = LibSQLDatabase<typeof schema>;

const MAX_IDS = 500;

/**
 * Which of these Projects are proved not to exist, for a caller about to treat
 * them as deleted.
 *
 * Null means "could not prove it", and must never be read as "they are gone".
 * The reader's own account has to be found in the same snapshot, so an empty or
 * wrong database proves nothing. A Project that is archived, or that the reader
 * is not in, exists and is never returned. Nor is an id that could not be one.
 *
 * `forErasure` takes the writer lock, so the read cannot come from a stale copy.
 */
export async function provenMissingProjects(
  database: TasksDb,
  clerkId: string,
  ids: readonly string[],
  options: Readonly<{ forErasure?: boolean }> = {},
): Promise<ReadonlySet<string> | null> {
  const asked: string[] = [...new Set(ids.flatMap((id) => parseProjectId(id) ?? []))];
  if (!clerkId || asked.length > MAX_IDS) return null;
  if (asked.length === 0) return new Set();
  try {
    return await database.transaction(async (tx) => {
      const [reader] = await tx.select({ id: users.id }).from(users).where(eq(users.clerkId, clerkId)).limit(1);
      if (!reader) return null;
      // isolation-ok: existence only, for ids the caller already holds.
      const rows = await tx.select({ id: workspaces.id }).from(workspaces).where(inArray(workspaces.id, asked));
      const found = new Set(rows.map((row) => row.id));
      return new Set(asked.filter((id) => !found.has(id)));
    }, { behavior: options.forErasure ? "immediate" : "deferred" });
  } catch {
    return null;
  }
}
