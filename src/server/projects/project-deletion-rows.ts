import "server-only";

import { eq, inArray, like, or } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import {
  activities,
  attachments,
  comments,
  driveFolderGrants,
  entitlements,
  meta,
  notifications,
  pendingInvites,
  projectDriveOperations,
  projectDriveSubfolders,
  resources,
  weddingGuests,
  weddingHouseholds,
  weddingSettings,
  weddingCosts,
  weddingPayments,
  weddingQuotes,
  weddingSources,
  weddingTables,
  weddingSeats,
  weddingSeatRules,
  weddingRun,
  weddingRunLinks,
  shareLinkVisits,
  shareLinks,
  suiteOutbox,
  tasks,
  workspaceEvents,
  workspaceMembers,
  workspaceSponsorships,
  workspaceStorage,
} from "@/server/db/schema";
import * as schema from "@/server/db/schema";
import { deleteNativeAttachmentRowsInTransaction } from "@/server/attachments/native-upload-custody";
import { eraseEntitlementsInTransaction } from "@/server/venue-issuance/erasure";
import { eraseCoupleFromVenueWith } from "@/server/venue-console/erasure";
import { eraseProjectConversationRows } from "@/server/conversations/account-lifecycle";
import { projectOwnedMetaKeys } from "@/lib/projects/project-hub";
import { retireProjectDriveSubfolders } from "@/server/connections/project-drive-subfolders-lifecycle";

type ProjectRowsExecutor = Pick<
  LibSQLDatabase<typeof schema>,
  "delete" | "get" | "insert" | "run" | "select" | "update"
>;

/**
 * Remove every local row owned by one Project, leaves first.
 *
 * This function deliberately has no provider dependency. A Drive resource is
 * only a local metadata pointer here: deleting it never trashes or deletes the
 * person's provider-owned file or folder. The caller owns the surrounding
 * writer transaction and deletes the workspace row itself after this returns.
 */
export async function deleteProjectRowsInTransaction(
  transaction: ProjectRowsExecutor,
  workspaceId: string,
): Promise<readonly string[]> {
  await retireProjectDriveSubfolders(transaction, eq(projectDriveSubfolders.workspaceId, workspaceId));
  await eraseProjectConversationRows(transaction, workspaceId);
  const taskRows = await transaction
    .select({ id: tasks.id })
    .from(tasks)
    .where(eq(tasks.workspaceId, workspaceId));
  const taskIds = taskRows.map((row) => row.id);
  const byTaskOrWorkspace = (
    taskColumn: SQLiteColumn,
    workspaceColumn: SQLiteColumn,
  ) =>
    or(
      taskIds.length > 0 ? inArray(taskColumn, taskIds) : undefined,
      eq(workspaceColumn, workspaceId),
    )!;

  // `attachments` is the Signal-owned byte table. Drive uploads live in
  // `resources` and remain provider-owned. Move the exact native rows through
  // shared custody so retained locator aliases fail closed before deletion.
  const attachmentRows = await transaction
    .select({ id: attachments.id })
    .from(attachments)
    .where(byTaskOrWorkspace(attachments.taskId, attachments.workspaceId));
  const { cleanupReceiptKeys: nativeByteCleanupReceiptKeys } =
    await deleteNativeAttachmentRowsInTransaction(transaction, {
      workspaceId,
      attachmentIds: attachmentRows.map((row) => row.id),
    });

  const links = await transaction
    .select({ token: shareLinks.token })
    .from(shareLinks)
    .where(eq(shareLinks.workspaceId, workspaceId));
  if (links.length > 0) {
    await transaction
      .delete(shareLinkVisits)
      .where(inArray(shareLinkVisits.token, links.map((row) => row.token)));
  }
  await transaction
    .delete(shareLinks)
    .where(eq(shareLinks.workspaceId, workspaceId));

  await transaction
    .delete(activities)
    .where(byTaskOrWorkspace(activities.taskId, activities.workspaceId));
  await transaction
    .delete(comments)
    .where(byTaskOrWorkspace(comments.taskId, comments.workspaceId));
  await transaction
    .delete(notifications)
    .where(byTaskOrWorkspace(notifications.taskId, notifications.workspaceId));

  await transaction
    .delete(resources)
    .where(byTaskOrWorkspace(resources.taskId, resources.workspaceId));
  // The guest list: people before their invitations, no cascade relied on.
  await transaction.delete(weddingRunLinks).where(eq(weddingRunLinks.workspaceId, workspaceId));
  await transaction.delete(weddingRun).where(eq(weddingRun.workspaceId, workspaceId));
  await transaction.delete(weddingSeats).where(eq(weddingSeats.workspaceId, workspaceId));
  await transaction.delete(weddingSeatRules).where(eq(weddingSeatRules.workspaceId, workspaceId));
  await transaction.delete(weddingTables).where(eq(weddingTables.workspaceId, workspaceId));
  await transaction.delete(weddingPayments).where(eq(weddingPayments.workspaceId, workspaceId));
  await transaction.delete(weddingQuotes).where(eq(weddingQuotes.workspaceId, workspaceId));
  await transaction.delete(weddingCosts).where(eq(weddingCosts.workspaceId, workspaceId));
  await transaction.delete(weddingSources).where(eq(weddingSources.workspaceId, workspaceId));
  await transaction.delete(weddingSettings).where(eq(weddingSettings.workspaceId, workspaceId));
  await transaction.delete(weddingGuests).where(eq(weddingGuests.workspaceId, workspaceId));
  await transaction.delete(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, workspaceId));
  await transaction.delete(tasks).where(eq(tasks.workspaceId, workspaceId));
  await eraseCoupleFromVenueWith(transaction, workspaceId);
  await eraseEntitlementsInTransaction(transaction, eq(entitlements.workspaceId, workspaceId));
  await transaction
    .delete(pendingInvites)
    .where(eq(pendingInvites.workspaceId, workspaceId));
  await transaction
    .delete(workspaceEvents)
    .where(eq(workspaceEvents.workspaceId, workspaceId));
  await transaction
    .delete(workspaceSponsorships)
    .where(eq(workspaceSponsorships.workspaceId, workspaceId));
  await transaction
    .delete(suiteOutbox)
    .where(eq(suiteOutbox.workspaceId, workspaceId));
  await transaction.delete(meta).where(like(meta.key, `board:${workspaceId}:%`));
  // Status, target date and purpose are exact-key rows named by the Project id.
  await transaction
    .delete(meta)
    .where(inArray(meta.key, [...projectOwnedMetaKeys(workspaceId)]));

  // RESTRICT-backed storage metadata is consumed only after all resources.
  // Provider connections are intentionally not Project rows and survive.
  await transaction
    .delete(driveFolderGrants)
    .where(eq(driveFolderGrants.workspaceId, workspaceId));
  await transaction
    .delete(projectDriveOperations)
    .where(eq(projectDriveOperations.workspaceId, workspaceId));
  await transaction
    .delete(workspaceStorage)
    .where(eq(workspaceStorage.workspaceId, workspaceId));
  await transaction
    .delete(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId));

  return nativeByteCleanupReceiptKeys;
}
