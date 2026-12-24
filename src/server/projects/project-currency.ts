import "server-only";

import { eq } from "drizzle-orm";
import type { db } from "@/server/db";
import { weddingSettings, workspaces } from "@/server/db/schema";
import { currencyOf, type CoupleCurrency, type ProjectCurrency } from "@/lib/money";
import { readWeddingProjectWith } from "@/server/wedding/guests";
import { raiseRevisionWith } from "@/server/wedding/revision";

/**
 * One currency for a project, whichever screen asks (24 Dec 2026).
 *
 * It is stored twice, on the project and on the wedding's settings, and until
 * now Tasks read one and Money the other. Reads settle on one answer through
 * `currencyOf`; a change writes both, in the caller's transaction. Only the
 * sign changes: no amount is read or written here.
 */

type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

/** The caller has proved the reader may open this project. */
export async function readProjectCurrencyWith(ex: Executor, projectId: string): Promise<ProjectCurrency> {
  const [row] = await ex
    .select({ project: workspaces.currency, wedding: weddingSettings.currency })
    .from(workspaces)
    .leftJoin(weddingSettings, eq(weddingSettings.workspaceId, workspaces.id))
    .where(eq(workspaces.id, projectId))
    .limit(1);
  return currencyOf({ project: row?.project, wedding: row?.wedding });
}

/** The caller has proved the writer may manage this project, inside `tx`. */
export async function writeProjectCurrencyWith(tx: Executor, projectId: string, currency: CoupleCurrency): Promise<void> {
  await tx.update(workspaces).set({ currency }).where(eq(workspaces.id, projectId));
  if (!(await readWeddingProjectWith(tx, projectId)).isWedding) return;
  const updatedAt = Math.floor(Date.now() / 1000);
  await tx.insert(weddingSettings)
    .values({ workspaceId: projectId, currency, updatedAt })
    .onConflictDoUpdate({ target: weddingSettings.workspaceId, set: { currency, updatedAt } });
  await raiseRevisionWith(tx, projectId);
}
