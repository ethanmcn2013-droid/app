import "server-only";

import { authorizeStoredProject } from "@/server/actions/project-authz";
import { assertProjectNotDeleting, ProjectDeletionInProgressError } from "@/server/projects/project-deletion-fence";
import { db } from "@/server/db";
import { opLog } from "@/server/operational-log";
import { GuestListError, readWeddingProjectWith } from "@/server/wedding/guests";
import { raiseRevisionWith } from "@/server/wedding/revision";
import { isProjectId } from "@/lib/projects/project-ref";

/**
 * Wedding tools: the one guard every wedding write goes through (19 Dec 2026).
 *
 * The action passes the Project id the page rendered and the signed-in
 * person. Inside one immediate writer transaction this proves, in order:
 * membership with the `editWedding` capability (ADR 0001 §9, object
 * operation), an archived Project refused, a Project being deleted refused,
 * and the Project must be a wedding. A completed one is not refused: that is
 * only about its tasks. Only then does the write run, with the proven Project
 * id; every statement it makes carries that id, so an id from another Project
 * matches nothing.
 *
 * The proofs are asked in one tick, because the database answers those in one
 * trip across the network, and are looked at in the order above.
 *
 * It takes the database as an argument so the contract tests can call it as
 * a member and as a stranger against a real schema.
 */

type Database = typeof db;
export type WeddingTx = Parameters<Parameters<Database["transaction"]>[0]>[0];

export type WeddingWriteFailure = "unavailable" | "invalid" | "not-found" | "limit";
export type WeddingWriteResult<T> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: WeddingWriteFailure; message: string }>;

export const WEDDING_UNAVAILABLE = "This wedding isn’t available.";
export const WEDDING_BEING_DELETED = "That wasn’t saved. This wedding is being deleted.";

/** Something the write needs, read in the same trip as the proofs. It is handed on only when they hold. */
export type WeddingReadBeside<R> = (workspaceId: string, tx: WeddingTx) => Promise<R>;

export async function runWeddingWrite<T>(
  database: Pick<Database, "transaction">,
  actorUserId: string,
  projectId: string,
  write: (workspaceId: string, tx: WeddingTx) => Promise<T>,
): Promise<WeddingWriteResult<T>> {
  // Whatever it writes, a page that is open has to hear of it.
  return provenWrite(database, actorUserId, projectId, async () => null, async (ws, tx) => (await Promise.all([write(ws, tx), raiseRevisionWith(tx, ws)]))[0]);
}

/** The same for a write that reads the wedding beside the proofs, and gives it its next revision itself. */
export async function provenWrite<T, R>(
  database: Pick<Database, "transaction">,
  actorUserId: string,
  projectId: string,
  beside: WeddingReadBeside<R>,
  write: (workspaceId: string, tx: WeddingTx, read: R) => Promise<T>,
): Promise<WeddingWriteResult<T>> {
  if (!isProjectId(projectId)) return { ok: false, reason: "not-found", message: WEDDING_UNAVAILABLE };
  try {
    const value = await database.transaction(async (tx) => {
      const [grant, deleting, project, read] = await Promise.all([
        authorizeStoredProject({ storedProjectId: projectId, capability: "editWedding", actorUserId, archivePolicy: "enforce", executor: tx }),
        assertProjectNotDeleting(tx, projectId).then(() => null, (error: unknown) => ({ error })),
        readWeddingProjectWith(tx, projectId),
        beside(projectId, tx),
      ]);
      if (!grant.ok) throw new GuestListError("not-found", WEDDING_UNAVAILABLE);
      // Trying again never helps here. Anything else that went wrong with the question can be the network.
      if (deleting) throw deleting.error instanceof ProjectDeletionInProgressError ? new GuestListError("not-found", WEDDING_BEING_DELETED) : deleting.error;
      if (!project.isWedding) throw new GuestListError("not-found", WEDDING_UNAVAILABLE);
      return write(grant.projectId, tx, read);
    }, { behavior: "immediate" });
    return { ok: true, value };
  } catch (error) {
    if (error instanceof GuestListError) return { ok: false, reason: error.code, message: error.message };
    // The error's name only: a message can carry names people typed.
    opLog("error", "wedding_list", "Write failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return { ok: false, reason: "unavailable", message: "That didn’t save. Nothing was changed. Try again." };
  }
}
