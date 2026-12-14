import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNotNull, isNull, lt, lte, ne, not, sql } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import type { GuestDatePhoto, OwnerDatePhoto } from "../lib/date-photo";
import { db } from "./db/timeline-client";
import {
  nodeOverlays,
  tasks,
  timelineDatePhotos,
  timelinePublicationItems,
  timelinePublications,
} from "./db/timeline-schema";
import { liveShareSchemaAvailable, withLiveShareSchema } from "./live-share-schema";
import { deletePhotoFiles, isPhotoId, photoStorageConfigured, putPhotoFile } from "./photo-files";
import type { PhotoImage } from "./photo-image";

/**
 * One photo on one date.
 *
 * Only a `ready` row is ever served. A row leaves `ready` before its files are
 * deleted and is dropped after, so access always stops first and a file that
 * could not be deleted is never forgotten.
 *
 * Nothing here checks who is asking, except that every write names its
 * workspace. `photo-http.ts` and `guest-http.ts` do the rest.
 */

/** Long enough for any upload still running; after that it was abandoned. */
const STALE_UPLOAD_MS = 60 * 60 * 1000;
/** A removed date can be put back for this long with its photo. */
const REMOVED_DATE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;
const CLEANUP_BATCH = 200;
/** What one timeline may keep. Far more than any plan needs; it stops an account filling the store. */
export const MAX_PHOTOS = 200;
export const MAX_STORED_PHOTO_BYTES = 200 * 1024 * 1024;

/** Changes whenever the photo does, and cannot be turned back into its id. */
export function photoVersion(photoId: string): string {
  return createHash("sha256").update(`timeline-photo:${photoId}`).digest("hex").slice(0, 16);
}

type ReadyRow = { id: string; width: number | null; height: number | null };
const guestPhoto = (row: ReadyRow): GuestDatePhoto => ({
  width: row.width!,
  height: row.height!,
  version: photoVersion(row.id),
});
export const ownerPhoto = (row: ReadyRow): OwnerDatePhoto => ({ id: row.id, ...guestPhoto(row) });

/** Whether to offer photos at all. Off in demo, before the migration, and without storage. */
export async function datePhotosAvailable(): Promise<boolean> {
  return !isDemoMode() && photoStorageConfigured() && (await liveShareSchemaAvailable());
}

/**
 * The owner's photos on one plan, by date id. Call only for a workspace the
 * owner has already been proved to own. Empty before the migration.
 */
export async function photosForPlan(
  workspaceSlug: string,
  projectSlug: string,
): Promise<ReadonlyMap<string, OwnerDatePhoto>> {
  if (isDemoMode()) return new Map();
  const result = await withLiveShareSchema(() =>
    db
      .select({
        nodeId: timelineDatePhotos.nodeId,
        id: timelineDatePhotos.id,
        width: timelineDatePhotos.width,
        height: timelineDatePhotos.height,
      })
      .from(timelineDatePhotos)
      .where(
        and(
          eq(timelineDatePhotos.workspaceSlug, workspaceSlug),
          eq(timelineDatePhotos.projectSlug, projectSlug),
          eq(timelineDatePhotos.state, "ready"),
        ),
      ),
  );
  return result.status === "available"
    ? new Map(result.value.map((row) => [row.nodeId, ownerPhoto(row)]))
    : new Map();
}

/** The ready photos on dates that have a row on this shared page. That row is the only grant. */
function sharedPagePhotos(publicationId: string) {
  return db
    .select({
      publicId: timelinePublicationItems.publicId,
      id: timelineDatePhotos.id,
      width: timelineDatePhotos.width,
      height: timelineDatePhotos.height,
    })
    .from(timelinePublicationItems)
    .innerJoin(
      timelinePublications,
      eq(timelinePublications.id, timelinePublicationItems.publicationId),
    )
    .innerJoin(
      timelineDatePhotos,
      and(
        eq(timelineDatePhotos.workspaceSlug, timelinePublications.workspaceSlug),
        eq(timelineDatePhotos.nodeId, timelinePublicationItems.sourceRelation),
        eq(timelineDatePhotos.state, "ready"),
      ),
    )
    .where(eq(timelinePublicationItems.publicationId, publicationId));
}

/**
 * What the guest resolver adds to each item, keyed by the item's public id.
 * A page must still open when photos cannot be read, so every failure is "none".
 */
export async function guestPhotosForPublication(
  publicationId: string,
): Promise<ReadonlyMap<string, GuestDatePhoto>> {
  try {
    const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId));
    return result.status === "available"
      ? new Map(result.value.map((row) => [row.publicId, guestPhoto(row)]))
      : new Map();
  } catch {
    return new Map();
  }
}

/**
 * The same photos for the page's owner, who reads them as themselves and not
 * through the link. Call only for a page the owner has been proved to own.
 */
export async function ownerPhotosForPublication(publicationId: string): Promise<ReadonlyMap<string, OwnerDatePhoto>> {
  if (isDemoMode()) return new Map();
  try {
    const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId));
    return result.status === "available"
      ? new Map(result.value.map((row) => [row.publicId, ownerPhoto(row)]))
      : new Map();
  } catch {
    // The notes beside the pictures still have to be reachable.
    return new Map();
  }
}

/** The photo behind one item of a page whose link has already been checked. */
export async function findGuestPhoto(
  publicationId: string,
  publicId: string,
): Promise<{ id: string; version: string } | null> {
  const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId));
  if (result.status !== "available") return null;
  const row = result.value.find((candidate) => candidate.publicId === publicId);
  return row ? { id: row.id, version: photoVersion(row.id) } : null;
}

/** A ready photo and the workspace it belongs to. The caller must prove who owns that workspace. */
export async function findOwnerPhoto(
  photoId: string,
): Promise<{ id: string; workspaceSlug: string; version: string } | null> {
  if (!isPhotoId(photoId)) return null;
  const result = await withLiveShareSchema(async () => {
    const [row] = await db
      .select({ id: timelineDatePhotos.id, workspaceSlug: timelineDatePhotos.workspaceSlug })
      .from(timelineDatePhotos)
      .where(and(eq(timelineDatePhotos.id, photoId), eq(timelineDatePhotos.state, "ready")))
      .limit(1);
    return row ?? null;
  });
  return result.status === "available" && result.value
    ? { ...result.value, version: photoVersion(result.value.id) }
    : null;
}

/** Delete a photo already marked `removing`: files first, then the row that names them. */
async function finishRemoval(workspaceSlug: string, photoId: string): Promise<boolean> {
  const row = and(
    eq(timelineDatePhotos.id, photoId),
    eq(timelineDatePhotos.workspaceSlug, workspaceSlug),
    eq(timelineDatePhotos.state, "removing"),
  );
  try {
    await deletePhotoFiles(photoId);
    await db.delete(timelineDatePhotos).where(row);
    return true;
  } catch {
    // To the back of the queue, so one stuck file cannot hold up the others.
    await db
      .update(timelineDatePhotos)
      .set({ updatedAt: new Date() })
      .where(row)
      .catch(() => undefined);
    return false;
  }
}

/** Whether one more photo fits. The one it would replace does not count; one still uploading does. */
export async function hasRoomForPhoto(workspaceSlug: string, nodeId: string): Promise<boolean> {
  const [kept] = await db
    .select({
      photos: sql<number>`count(*)`,
      bytes: sql<number>`coalesce(sum(coalesce(${timelineDatePhotos.bytesLarge}, 0) + coalesce(${timelineDatePhotos.bytesSmall}, 0)), 0)`,
    })
    .from(timelineDatePhotos)
    .where(
      and(
        eq(timelineDatePhotos.workspaceSlug, workspaceSlug),
        inArray(timelineDatePhotos.state, ["pending", "ready"]),
        ne(timelineDatePhotos.nodeId, nodeId),
      ),
    );
  return Number(kept?.photos ?? 0) < MAX_PHOTOS && Number(kept?.bytes ?? 0) < MAX_STORED_PHOTO_BYTES;
}

/** Whether a page that is switched on shows this date, so a photo put on it is seen at once. */
export async function dateIsOnLivePage(workspaceSlug: string, nodeId: string): Promise<boolean> {
  const rows = await db
    .select({ publicId: timelinePublicationItems.publicId })
    .from(timelinePublicationItems)
    .innerJoin(timelinePublications, eq(timelinePublications.id, timelinePublicationItems.publicationId))
    .where(
      and(
        eq(timelinePublications.workspaceSlug, workspaceSlug),
        eq(timelinePublications.state, "published"),
        eq(timelinePublicationItems.sourceRelation, nodeId),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export type StoreDatePhotoResult =
  | Readonly<{ status: "saved"; photo: OwnerDatePhoto }>
  | Readonly<{ status: "unavailable" | "failed" }>;

/**
 * Store a photo on a date, replacing any it had. The old one stays in place
 * until both new files are safely stored.
 */
export async function storeDatePhoto(
  date: Readonly<{ workspaceSlug: string; projectSlug: string; nodeId: string }>,
  image: PhotoImage,
): Promise<StoreDatePhotoResult> {
  if (!(await datePhotosAvailable())) return { status: "unavailable" };
  const id = randomUUID();
  const now = new Date();
  const mine = and(
    eq(timelineDatePhotos.id, id),
    eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
  );
  // The row first: from here on the cleanup job can find whatever gets stored.
  await db.insert(timelineDatePhotos).values({
    id,
    workspaceSlug: date.workspaceSlug,
    projectSlug: date.projectSlug,
    nodeId: date.nodeId,
    state: "pending",
    createdAt: now,
    updatedAt: now,
  });

  try {
    await putPhotoFile(id, "large", image.large);
    await putPhotoFile(id, "small", image.small);
    const replaced = await db.transaction(
      async (tx) => {
        const old = await tx
          .update(timelineDatePhotos)
          .set({ state: "removing", updatedAt: new Date() })
          .where(
            and(
              eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
              eq(timelineDatePhotos.nodeId, date.nodeId),
              eq(timelineDatePhotos.state, "ready"),
            ),
          )
          .returning({ id: timelineDatePhotos.id });
        const saved = await tx
          .update(timelineDatePhotos)
          .set({
            state: "ready",
            width: image.width,
            height: image.height,
            bytesLarge: image.large.byteLength,
            bytesSmall: image.small.byteLength,
            updatedAt: new Date(),
          })
          .where(and(mine, eq(timelineDatePhotos.state, "pending")))
          .returning({ id: timelineDatePhotos.id });
        // Account erasure or cleanup took the row while the files were uploading.
        if (saved.length !== 1) throw new Error("Photo upload was superseded");
        return old;
      },
      { behavior: "immediate" },
    );
    for (const old of replaced) await finishRemoval(date.workspaceSlug, old.id);
    return { status: "saved", photo: ownerPhoto({ id, width: image.width, height: image.height }) };
  } catch {
    // The row may already be gone, so delete by key rather than through it.
    // If this fails too, a surviving row is picked up by the cleanup job.
    try {
      await db.update(timelineDatePhotos).set({ state: "removing" }).where(mine);
      await deletePhotoFiles(id);
      await db.delete(timelineDatePhotos).where(mine);
    } catch {}
    return { status: "failed" };
  }
}

/**
 * Remove a photo for good. Access stops with the first write. `deleted` is
 * false when storage could not delete the files yet; the daily job keeps trying.
 */
export async function removeDatePhoto(
  workspaceSlug: string,
  photoId: string,
): Promise<{ found: boolean; deleted: boolean }> {
  const none = { found: false, deleted: false };
  if (!isPhotoId(photoId)) return none;
  const result = await withLiveShareSchema(async () => {
    const rows = await db
      .update(timelineDatePhotos)
      .set({ state: "removing", updatedAt: new Date() })
      .where(
        and(eq(timelineDatePhotos.id, photoId), eq(timelineDatePhotos.workspaceSlug, workspaceSlug)),
      )
      .returning({ id: timelineDatePhotos.id });
    return rows.length
      ? { found: true, deleted: await finishRemoval(workspaceSlug, photoId) }
      : none;
  });
  return result.status === "available" ? result.value : none;
}

/** The date is still on a plan and has not been removed from it. */
const dateStillThere = sql`(
  (
    EXISTS (
      SELECT 1 FROM ${tasks}
      WHERE ${tasks.workspaceSlug} = ${timelineDatePhotos.workspaceSlug}
        AND ${tasks.id} = ${timelineDatePhotos.nodeId} AND ${tasks.kind} = 'milestone'
    ) OR EXISTS (
      SELECT 1 FROM ${nodeOverlays}
      WHERE ${nodeOverlays.workspaceSlug} = ${timelineDatePhotos.workspaceSlug}
        AND ${nodeOverlays.nodeId} = ${timelineDatePhotos.nodeId} AND ${nodeOverlays.source} = 'manual'
    )
  ) AND NOT EXISTS (
    SELECT 1 FROM ${nodeOverlays}
    WHERE ${nodeOverlays.workspaceSlug} = ${timelineDatePhotos.workspaceSlug}
      AND ${nodeOverlays.nodeId} = ${timelineDatePhotos.nodeId} AND ${nodeOverlays.hidden} = 1
  )
)`;

export type PhotoCleanup = Readonly<{ deleted: number; waiting: number }>;

/**
 * The daily job. Clears abandoned uploads, photos whose files could not be
 * deleted at the time, and photos of dates removed over seven days ago.
 * A removed date that was put back keeps its photo. Past `deadline` it starts
 * no more deletions; what is left waits for tomorrow.
 */
export async function cleanupDatePhotos(now = new Date(), deadline?: Date): Promise<PhotoCleanup> {
  const result = await withLiveShareSchema(async () => {
    // isolation-ok: every write below is housekeeping across all workspaces, and returns no content.
    const removing = { state: "removing" as const, updatedAt: now };
    await db
      .update(timelineDatePhotos)
      .set(removing)
      .where(
        and(
          eq(timelineDatePhotos.state, "pending"),
          lt(timelineDatePhotos.createdAt, new Date(now.getTime() - STALE_UPLOAD_MS)),
        ),
      );
    await db
      .update(timelineDatePhotos)
      .set({ deleteAfter: null })
      .where(and(isNotNull(timelineDatePhotos.deleteAfter), dateStillThere));
    await db
      .update(timelineDatePhotos)
      .set(removing)
      .where(and(eq(timelineDatePhotos.state, "ready"), lte(timelineDatePhotos.deleteAfter, now)));
    await db
      .update(timelineDatePhotos)
      .set({ deleteAfter: new Date(now.getTime() + REMOVED_DATE_GRACE_MS) })
      .where(
        and(
          eq(timelineDatePhotos.state, "ready"),
          isNull(timelineDatePhotos.deleteAfter),
          not(dateStillThere),
        ),
      );
    const rows = await db
      .select({ id: timelineDatePhotos.id, workspaceSlug: timelineDatePhotos.workspaceSlug })
      .from(timelineDatePhotos) // isolation-ok: the cleanup job covers every workspace.
      .where(eq(timelineDatePhotos.state, "removing"))
      .orderBy(asc(timelineDatePhotos.updatedAt))
      .limit(CLEANUP_BATCH);
    let deleted = 0;
    for (const row of rows) {
      if (deadline && new Date() >= deadline) break;
      if (await finishRemoval(row.workspaceSlug, row.id)) deleted++;
    }
    return { deleted, waiting: rows.length - deleted };
  });
  return result.status === "available" ? result.value : { deleted: 0, waiting: 0 };
}
