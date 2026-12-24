import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, ne, isNotNull, isNull, lt, lte, not, sql } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import {
  MAX_PHOTOS_PER_DATE,
  PHOTO_FRAME_RE,
  type GuestDatePhoto,
  type GuestDatePhotoSet,
  type OwnerDatePhoto,
  type OwnerDatePhotoSet,
} from "../lib/date-photo";
import { db } from "./db/timeline-client";
import {
  nodeOverlays,
  tasks,
  timelineDatePhotos,
  timelinePublicationItems,
  timelinePublications,
} from "./db/timeline-schema";
import {
  datePhotoSetsAvailable,
  liveShareSchemaAvailable,
  withLiveShareSchema,
  type LiveShareDatabase,
} from "./live-share-schema";
import { deletePhotoFiles, isPhotoId, photoStorageConfigured, putPhotoFile } from "./photo-files";
import type { PhotoImage } from "./photo-image";

/**
 * The photos on one date: up to three, in order, the first the cover.
 *
 * Only a `ready` row is ever served. A row leaves `ready` before its files are
 * deleted and is dropped after, so access always stops first and a file that
 * could not be deleted is never forgotten.
 *
 * Nothing here checks who is asking, except that every write names its
 * workspace. `photo-http.ts` and `guest-http.ts` do the rest.
 *
 * Before 0004_date_photo_sets a date holds one photo and the table has no
 * `slot` or `sort_order`, so nothing here names them without asking
 * `datePhotoSetsAvailable` first. A new row is written through raw SQL for
 * the same reason: Drizzle's insert names every column it knows.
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

/** How many photos a date may hold: three once 0004 has run, one before. */
export async function photosPerDate(database: LiveShareDatabase = db): Promise<number> {
  return (await datePhotoSetsAvailable(database)) ? MAX_PHOTOS_PER_DATE : 1;
}

/** A date's photos in the order they are shown. Before 0004 there is one, so any order is it. */
function shownOrder(sets: boolean) {
  return sets
    ? [asc(timelineDatePhotos.sortOrder), asc(timelineDatePhotos.createdAt), asc(timelineDatePhotos.id)]
    : [asc(timelineDatePhotos.createdAt), asc(timelineDatePhotos.id)];
}

/** Rows in order, gathered into one list per key. */
function grouped<R, T>(rows: readonly R[], key: (row: R) => string, value: (row: R) => T): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const list = map.get(key(row));
    if (list) list.push(value(row));
    else map.set(key(row), [value(row)]);
  }
  return map;
}

/** The ready photos on one date, in order. */
async function readyOnDate(
  database: Pick<typeof db, "select">,
  date: Readonly<{ workspaceSlug: string; nodeId: string }>,
  sets: boolean,
) {
  return await database
    .select({ id: timelineDatePhotos.id, width: timelineDatePhotos.width, height: timelineDatePhotos.height })
    .from(timelineDatePhotos)
    .where(
      and(
        eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
        eq(timelineDatePhotos.nodeId, date.nodeId),
        eq(timelineDatePhotos.state, "ready"),
      ),
    )
    .orderBy(...shownOrder(sets));
}

/** How many photos a date has now. Asked before a new one is read, so a full date is refused at once. */
export async function readyPhotoCount(workspaceSlug: string, nodeId: string): Promise<number> {
  const [row] = await db
    .select({ photos: sql<number>`count(*)` })
    .from(timelineDatePhotos)
    .where(
      and(
        eq(timelineDatePhotos.workspaceSlug, workspaceSlug),
        eq(timelineDatePhotos.nodeId, nodeId),
        eq(timelineDatePhotos.state, "ready"),
      ),
    );
  return Number(row?.photos ?? 0);
}

/**
 * The owner's photos on one plan, by date id, each date's in order. Call only
 * for a workspace the owner has already been proved to own. Empty before the
 * migration.
 */
export async function photosForPlan(
  workspaceSlug: string,
  projectSlug: string,
): Promise<ReadonlyMap<string, OwnerDatePhotoSet>> {
  if (isDemoMode()) return new Map();
  const result = await withLiveShareSchema(async () =>
    await db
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
      )
      .orderBy(...shownOrder(await datePhotoSetsAvailable())),
  );
  return result.status === "available"
    ? grouped(result.value, (row) => row.nodeId, ownerPhoto)
    : new Map();
}

/**
 * The ready photos on dates that have a row on this shared page, each date's
 * in order. That row is the only grant. `publicId` narrows it to one item.
 */
async function sharedPagePhotos(publicationId: string, publicId?: string) {
  const sets = await datePhotoSetsAvailable();
  return await db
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
    .where(
      and(
        eq(timelinePublicationItems.publicationId, publicationId),
        publicId === undefined ? undefined : eq(timelinePublicationItems.publicId, publicId),
      ),
    )
    .orderBy(asc(timelinePublicationItems.publicId), ...shownOrder(sets));
}

/**
 * What the guest resolver adds to each item, keyed by the item's public id.
 * A page must still open when photos cannot be read, so every failure is "none".
 */
export async function guestPhotosForPublication(
  publicationId: string,
): Promise<ReadonlyMap<string, GuestDatePhotoSet>> {
  try {
    const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId));
    return result.status === "available"
      ? grouped(result.value, (row) => row.publicId, guestPhoto)
      : new Map();
  } catch {
    return new Map();
  }
}

/**
 * The same photos for the page's owner, who reads them as themselves and not
 * through the link. Call only for a page the owner has been proved to own.
 */
export async function ownerPhotosForPublication(publicationId: string): Promise<ReadonlyMap<string, OwnerDatePhotoSet>> {
  if (isDemoMode()) return new Map();
  try {
    const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId));
    return result.status === "available"
      ? grouped(result.value, (row) => row.publicId, ownerPhoto)
      : new Map();
  } catch {
    // The notes beside the pictures still have to be reachable.
    return new Map();
  }
}

/**
 * One photo of one item on a page whose link has already been checked.
 * `frame` null is the item's cover, as old pages and emails ask. Otherwise it
 * must be the version of a photo in that item's set as it is now: anything
 * else is null, and never another picture.
 */
export async function findGuestPhoto(
  publicationId: string,
  publicId: string,
  frame: string | null = null,
): Promise<{ id: string; version: string } | null> {
  if (frame !== null && !PHOTO_FRAME_RE.test(frame)) return null;
  const result = await withLiveShareSchema(async () => await sharedPagePhotos(publicationId, publicId));
  if (result.status !== "available") return null;
  const set = result.value.filter((candidate) => candidate.publicId === publicId);
  const row = frame === null ? set[0] : set.find((candidate) => photoVersion(candidate.id) === frame);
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

/** Whether one more photo fits on this timeline. One still uploading counts; the one it replaces does not. A date's own three are `photosPerDate`. */
export async function hasRoomForPhoto(workspaceSlug: string, replaces: string | null = null): Promise<boolean> {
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
        replaces === null ? undefined : ne(timelineDatePhotos.id, replaces),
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
  | Readonly<{ status: "unavailable" | "failed" | "full" | "gone" }>;

/** The date filled while the files were uploading. */
class DateFull extends Error {}
/** The photo to replace is no longer on this date. */
class PhotoGone extends Error {}

/**
 * Add a photo to the end of a date's set. The others stay exactly as they
 * are, and a date that is full says so. Before 0004 a date is full with one.
 *
 * `replaces` names a photo on this date whose place the new one takes. Both
 * change in one step, after the new files are stored, so a failure at any
 * point leaves the old photo exactly where it was.
 */
export async function storeDatePhoto(
  date: Readonly<{ workspaceSlug: string; projectSlug: string; nodeId: string }>,
  image: PhotoImage,
  replaces: string | null = null,
): Promise<StoreDatePhotoResult> {
  if (!(await datePhotosAvailable())) return { status: "unavailable" };
  const id = randomUUID();
  const now = Math.floor(Date.now() / 1000);
  const mine = and(
    eq(timelineDatePhotos.id, id),
    eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
  );
  // The row first: from here on the cleanup job can find whatever gets stored.
  // Raw, with its columns named, so it means the same before 0004 and after.
  await db.run(sql`
    INSERT INTO timeline_date_photos (id, workspace_slug, project_slug, node_id, state, created_at, updated_at)
    VALUES (${id}, ${date.workspaceSlug}, ${date.projectSlug}, ${date.nodeId}, 'pending', ${now}, ${now})
  `);

  try {
    await putPhotoFile(id, "large", image.large);
    await putPhotoFile(id, "small", image.small);
    await db.transaction(
      async (tx) => {
        const sets = await datePhotoSetsAvailable(tx);
        // Inside the writer's lock, so two at once cannot both take the last place.
        const ready = sets
          ? await tx
              .select({ id: timelineDatePhotos.id, slot: timelineDatePhotos.slot, sortOrder: timelineDatePhotos.sortOrder })
              .from(timelineDatePhotos)
              .where(
                and(
                  eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
                  eq(timelineDatePhotos.nodeId, date.nodeId),
                  eq(timelineDatePhotos.state, "ready"),
                ),
              )
          : (await readyOnDate(tx, date, false)).map((row) => ({ id: row.id, slot: 0, sortOrder: 0 }));
        const old = replaces === null ? null : ready.find((row) => row.id === replaces);
        if (old === undefined) throw new PhotoGone();
        const perDate = sets ? MAX_PHOTOS_PER_DATE : 1;
        const taken = new Set(ready.map((row) => row.slot));
        const slot = old?.slot ?? Array.from({ length: perDate }, (_, index) => index).find((index) => !taken.has(index));
        if (slot === undefined || (!old && ready.length >= perDate)) throw new DateFull();
        // First, because the database allows one ready photo in a place.
        if (old) {
          await tx
            .update(timelineDatePhotos)
            .set({ state: "removing", updatedAt: new Date() })
            .where(and(eq(timelineDatePhotos.id, old.id), eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug)));
        }
        const shown = {
          state: "ready" as const,
          width: image.width,
          height: image.height,
          bytesLarge: image.large.byteLength,
          bytesSmall: image.small.byteLength,
          updatedAt: new Date(),
        };
        // On the end: after the last one shown, whatever its number.
        const last = Math.max(-1, ...ready.map((row) => row.sortOrder));
        const saved = await tx
          .update(timelineDatePhotos)
          .set(sets ? { ...shown, slot, sortOrder: old ? old.sortOrder : last + 1 } : shown)
          .where(and(mine, eq(timelineDatePhotos.state, "pending")))
          .returning({ id: timelineDatePhotos.id });
        // Account erasure or cleanup took the row while the files were uploading.
        if (saved.length !== 1) throw new Error("Photo upload was superseded");
      },
      { behavior: "immediate" },
    );
  } catch (error) {
    // The row may already be gone, so delete by key rather than through it.
    // If this fails too, a surviving row is picked up by the cleanup job.
    // Only this photo goes: the date's others are never touched.
    try {
      await db.update(timelineDatePhotos).set({ state: "removing" }).where(mine);
      await deletePhotoFiles(id);
      await db.delete(timelineDatePhotos).where(mine);
    } catch {}
    return { status: error instanceof DateFull ? "full" : error instanceof PhotoGone ? "gone" : "failed" };
  }
  // The new photo is in its place. If the old files will not go yet, the daily job keeps trying.
  if (replaces !== null) await finishRemoval(date.workspaceSlug, replaces);
  return { status: "saved", photo: ownerPhoto({ id, width: image.width, height: image.height }) };
}

export type OrderDatePhotosResult =
  | Readonly<{ status: "saved"; photos: OwnerDatePhotoSet }>
  | Readonly<{ status: "stale" | "unavailable" }>;

/**
 * Put a date's photos in a new order, the first the cover. `order` must name
 * the date's ready photos exactly, each once; anything else is "stale", so a
 * page that missed a change cannot lose or invent a photo. Only `sort_order`
 * changes: no slot moves and no file is touched.
 */
export async function orderDatePhotos(
  date: Readonly<{ workspaceSlug: string; projectSlug: string; nodeId: string }>,
  order: readonly string[],
): Promise<OrderDatePhotosResult> {
  if (!(await datePhotosAvailable()) || !(await datePhotoSetsAvailable())) return { status: "unavailable" };
  return await db.transaction(
    async (tx) => {
      const rows = await tx
        .select({ id: timelineDatePhotos.id, width: timelineDatePhotos.width, height: timelineDatePhotos.height })
        .from(timelineDatePhotos)
        .where(
          and(
            eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug),
            eq(timelineDatePhotos.projectSlug, date.projectSlug),
            eq(timelineDatePhotos.nodeId, date.nodeId),
            eq(timelineDatePhotos.state, "ready"),
          ),
        );
      const ids = new Set(rows.map((row) => row.id));
      if (new Set(order).size !== order.length || order.length !== rows.length || order.some((id) => !ids.has(id))) {
        return { status: "stale" as const };
      }
      for (const [index, id] of order.entries()) {
        await tx
          .update(timelineDatePhotos)
          .set({ sortOrder: index, updatedAt: new Date() })
          .where(and(eq(timelineDatePhotos.id, id), eq(timelineDatePhotos.workspaceSlug, date.workspaceSlug)));
      }
      const byId = new Map(rows.map((row) => [row.id, row]));
      return { status: "saved" as const, photos: order.map((id) => ownerPhoto(byId.get(id)!)) };
    },
    { behavior: "immediate" },
  );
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
