import { and, asc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import {
  activity,
  comments,
  nodeOverlays,
  projectSources,
  projects,
  subtasks,
  tasks,
  workspaces,
  timelinePublications,
  timelinePublicationItems,
  audienceShares,
  audienceViewReceipts,
  suiteProjectBindings,
  timelineSourceSyncState,
  timelineProjectPresentation,
  timelinePublicationPresentation,
  timelineGuestSubscriptions,
  timelineGuestDeliveries,
  timelineShareLinks,
  timelineGuestNews,
  timelineDatePhotos,
} from "./db/timeline-schema";
import { opLog } from "@/server/operational-log";
import { db } from "./db/timeline-client";
import { datePhotoSetsAvailable } from "./live-share-schema";
import { PHOTO_CONTENT_TYPE, deletePhotoFiles, openPhotoFile } from "./photo-files";

type AudienceShareExport = Pick<
  typeof audienceShares.$inferSelect,
  | "id"
  | "publicationId"
  | "state"
  | "version"
  | "expiresAt"
  | "createdAt"
  | "rotatedAt"
  | "revokedAt"
>;

const audienceShareExportColumns = {
  id: audienceShares.id,
  publicationId: audienceShares.publicationId,
  state: audienceShares.state,
  version: audienceShares.version,
  expiresAt: audienceShares.expiresAt,
  createdAt: audienceShares.createdAt,
  rotatedAt: audienceShares.rotatedAt,
  revokedAt: audienceShares.revokedAt,
};

type DatePhotoRow = typeof timelineDatePhotos.$inferSelect;
/** Every photo of every date. `slot` and `sortOrder` are there once 0004 has run; before it a date has one photo. */
type DatePhotoExport = Omit<DatePhotoRow, "slot" | "sortOrder"> & Partial<Pick<DatePhotoRow, "slot" | "sortOrder">> & {
  /** The photo itself, or null when its file could not be read. Then `fileMissing` says so in words. */
  file: { contentType: string; base64: string } | null;
  fileMissing?: string;
};

const FILE_MISSING = "This photo could not be read, so its picture is not in this export.";
const photosMissing = (count: number) =>
  `${count === 1 ? "1 photo" : `${count} photos`} could not be read and ${count === 1 ? "is" : "are"} not in this export. Export again before you delete anything.`;

/** Whether 0003 has run. A partial schema is neither answer, and throws. */
async function hasLiveShareTables(
  database: Pick<typeof db, "all">,
  purpose: "export" | "erasure",
): Promise<boolean> {
  const tables = await database.all<{ name: string; type: string }>(sql`
    SELECT name, type FROM sqlite_schema WHERE name IN (
      'timeline_share_links', 'timeline_guest_news', 'timeline_date_photos'
    )
  `);
  if (tables.length !== 0 && (
    tables.length !== 3 || tables.some((object) => object.type !== "table")
  )) throw new Error(`Timeline live share ${purpose} schema is incomplete`);
  return tables.length === 3;
}

/** The larger of the two stored copies. The smaller is the same picture. */
async function exportPhotoFile(photoId: string): Promise<DatePhotoExport["file"]> {
  // Storage answers "gone" and "not now" alike, so each photo gets a second try.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const file = await openPhotoFile(photoId, "large");
      if (!file) continue;
      const bytes = Buffer.from(await new Response(file.stream).arrayBuffer());
      return { contentType: PHOTO_CONTENT_TYPE, base64: bytes.toString("base64") };
    } catch {}
  }
  return null;
}

/**
 * GDPR Art. 20 (data portability) — Timeline module.
 *
 * Returns everything Timeline holds for the user, keyed at the workspace
 * layer (`workspaces.ownerUserId` = Clerk userId).
 *
 * Audience publications, items, and link lifecycle metadata owned by the
 * user's workspaces are included. Token digests and short-lived qualified-
 * view session digests are omitted: neither is portable user content and
 * exposing them would weaken the sharing boundary. The encrypted copies of
 * share links are omitted for the same reason; only when each was made is here.
 *
 * May be called from the GDPR orchestrator in src/server/ via the boundary-
 * approved import path (check-module-boundaries.mjs gdprOrchestrators list).
 */
export async function exportForUser(clerkId: string): Promise<
  | { available: true; workspaces: (typeof workspaces.$inferSelect)[]; projects: (typeof projects.$inferSelect)[]; tasks: (typeof tasks.$inferSelect)[]; subtasks: (typeof subtasks.$inferSelect)[]; activity: (typeof activity.$inferSelect)[]; comments: (typeof comments.$inferSelect)[]; projectSources: (typeof projectSources.$inferSelect)[]; nodeOverlays: (typeof nodeOverlays.$inferSelect)[]; publications: (typeof timelinePublications.$inferSelect)[]; publicationItems: (typeof timelinePublicationItems.$inferSelect)[]; audienceShares: AudienceShareExport[]; projectPresentation: (typeof timelineProjectPresentation.$inferSelect)[]; publicationPresentation: (typeof timelinePublicationPresentation.$inferSelect)[]; shareLinks: Pick<typeof timelineShareLinks.$inferSelect, "shareId" | "createdAt">[]; guestNews: (typeof timelineGuestNews.$inferSelect)[]; datePhotos: DatePhotoExport[]; /** Set when the export is not complete, and says what is missing. */ incomplete?: string }
  | { available: false; reason: string }
> {
  try {
    const ownedWorkspaces = await db
      .select()
      .from(workspaces)
      .where(eq(workspaces.ownerUserId, clerkId));

    const slugs = ownedWorkspaces.map((w) => w.slug);

    if (slugs.length === 0) {
      return {
        available: true,
        workspaces: [],
        projects: [],
        tasks: [],
        subtasks: [],
        activity: [],
        comments: [],
        projectSources: [],
        nodeOverlays: [],
        publications: [],
        publicationItems: [],
        audienceShares: [],
        projectPresentation: [],
        publicationPresentation: [],
        shareLinks: [],
        guestNews: [],
        datePhotos: [],
      };
    }

    const [
      projectRows,
      taskRows,
      subtaskRows,
      activityRows,
      commentRows,
      sourceRows,
      overlayRows,
      publicationRows,
    ] = await Promise.all([
      db.select().from(projects).where(inArray(projects.workspaceSlug, slugs)),
      db.select().from(tasks).where(inArray(tasks.workspaceSlug, slugs)),
      db.select().from(subtasks).where(inArray(subtasks.workspaceSlug, slugs)),
      db.select().from(activity).where(inArray(activity.workspaceSlug, slugs)),
      db.select().from(comments).where(inArray(comments.workspaceSlug, slugs)),
      db.select().from(projectSources).where(inArray(projectSources.workspaceSlug, slugs)),
      db.select().from(nodeOverlays).where(inArray(nodeOverlays.workspaceSlug, slugs)),
      db.select().from(timelinePublications).where(inArray(timelinePublications.workspaceSlug, slugs)),
    ]);

    // Collect publication items and audience shares keyed by publication id.
    const pubIds = publicationRows.map((p) => p.id);
    const [pubItemRows, shareRows] = pubIds.length
      ? await Promise.all([
          db.select().from(timelinePublicationItems).where(inArray(timelinePublicationItems.publicationId, pubIds)),
          db
            .select(audienceShareExportColumns)
            .from(audienceShares)
            .where(inArray(audienceShares.publicationId, pubIds)),
        ])
      : [[], []];

    const presentationTables = await db.all<{ name: string; type: string }>(sql`
      SELECT name, type FROM sqlite_schema WHERE name IN (
        'timeline_project_presentation', 'timeline_publication_presentation',
        'timeline_guest_subscriptions', 'timeline_guest_deliveries'
      )
    `);
    if (presentationTables.length !== 0 && (
      presentationTables.length !== 4 || presentationTables.some((object) => object.type !== "table")
    )) throw new Error("Timeline presentation export schema is incomplete");
    const [projectPresentation, publicationPresentation] = presentationTables.length === 4
      ? await Promise.all([
          db.select().from(timelineProjectPresentation)
            .where(inArray(timelineProjectPresentation.workspaceSlug, slugs)),
          pubIds.length ? db.select().from(timelinePublicationPresentation)
            .where(inArray(timelinePublicationPresentation.publicationId, pubIds)) : [],
        ])
      : [[], []];
    const liveShare = await hasLiveShareTables(db, "export");
    // Before 0004 the photo table has no slot or sort order to name.
    const { slot: _slot, sortOrder: _sortOrder, ...before0004 } = getTableColumns(timelineDatePhotos);
    const photoColumns = liveShare && (await datePhotoSetsAvailable(db)) ? getTableColumns(timelineDatePhotos) : before0004;
    const [shareLinks, guestNews, photoRows] = liveShare
      ? await Promise.all([
          pubIds.length ? db
            .select({ shareId: timelineShareLinks.shareId, createdAt: timelineShareLinks.createdAt })
            .from(timelineShareLinks)
            .innerJoin(audienceShares, eq(audienceShares.id, timelineShareLinks.shareId))
            .where(inArray(audienceShares.publicationId, pubIds)) : [],
          pubIds.length ? db.select().from(timelineGuestNews)
            .where(inArray(timelineGuestNews.publicationId, pubIds)) : [],
          // Only photos the owner can still see: the others are on their way out.
          // Every photo of a date is its own row, so all three come.
          db.select(photoColumns).from(timelineDatePhotos).where(and(
            inArray(timelineDatePhotos.workspaceSlug, slugs),
            eq(timelineDatePhotos.state, "ready"),
          )).orderBy(asc(timelineDatePhotos.nodeId), asc(timelineDatePhotos.createdAt), asc(timelineDatePhotos.id)) as Promise<Omit<DatePhotoExport, "file" | "fileMissing">[]>,
        ])
      : [[], [], []];
    const datePhotos: DatePhotoExport[] = [];
    for (const photo of photoRows) {
      const file = await exportPhotoFile(photo.id);
      datePhotos.push({ ...photo, file, ...(file ? {} : { fileMissing: FILE_MISSING }) });
    }
    const missing = datePhotos.filter((photo) => photo.file === null).length;
    if (missing > 0) opLog("error", "timeline-export", "photos missing from an account export", { missing });
    // Another person's subscription address and consent tokens are not the
    // owner's portable content. Owner erasure still explicitly removes them.
    return {
      available: true,
      ...(missing > 0 ? { incomplete: photosMissing(missing) } : {}),
      workspaces: ownedWorkspaces,
      projects: projectRows,
      tasks: taskRows,
      subtasks: subtaskRows,
      activity: activityRows,
      comments: commentRows,
      projectSources: sourceRows,
      nodeOverlays: overlayRows,
      publications: publicationRows,
      publicationItems: pubItemRows,
      audienceShares: shareRows,
      projectPresentation,
      publicationPresentation,
      shareLinks,
      guestNews,
      datePhotos,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return { available: false, reason };
  }
}

type ErasureTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Names the workspaces to erase. It runs inside each erasing transaction, so
 * whatever it proves (an owner, a deleted Project) is true when the rows go.
 */
export type TimelineWorkspaceSelector = (tx: ErasureTransaction) => Promise<readonly string[]>;

/** Stop serving every photo in these workspaces, and name the files to delete. */
async function withdrawPhotosForErasure(select: TimelineWorkspaceSelector): Promise<string[]> {
  return db.transaction(async (tx) => {
    if (!(await hasLiveShareTables(tx, "erasure"))) return [];
    const slugs = [...(await select(tx))];
    if (slugs.length === 0) return [];
    const rows = await tx
      .update(timelineDatePhotos)
      .set({ state: "removing" })
      .where(inArray(timelineDatePhotos.workspaceSlug, slugs))
      .returning({ id: timelineDatePhotos.id });
    return rows.map((row) => row.id);
  });
}

/**
 * GDPR right-to-erasure — Timeline module.
 *
 * Hard-deletes every row owned by `clerkId` across all Timeline tables.
 * Mirrors the erasure logic from the standalone roadmap repo
 * (`roadmap/src/server/account-erasure.ts`), extended to also sweep
 * timeline publications, publication items, audience shares, and qualified-
 * view receipts.
 *
 * Explicit deletes for every child table — never relies on FK cascade,
 * which is not reliably enforced over Turso's stateless HTTP.
 *
 * Returns `{ ok: true }` on success, `{ ok: false, error }` on failure so
 * the orchestrator can attempt every product eraser and then fail closed
 * before identity deletion.
 *
 * Stored photo files go first, because a photo's row is the only record of
 * where they are. If storage fails, nothing else is deleted and the rows stay,
 * already hidden from guests, so a retry can finish.
 *
 * One local transaction includes ownership selection and every child sweep.
 * Failure rolls back this module; the orchestrator still attempts other stores.
 * Idempotent: retrying a failed or completed erasure is safe.
 */
export async function eraseForUser(
  clerkId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  // Timeline owns by immutable Clerk identity, independently of Tasks membership.
  return eraseTimelineWorkspaces(async (tx) => (await tx
    .select({ slug: workspaces.slug })
    .from(workspaces)
    .where(eq(workspaces.ownerUserId, clerkId))).map((workspace) => workspace.slug));
}

/**
 * The one erasure of a Timeline workspace: every row in every table, and every
 * stored photo. Account erasure names an owner's workspaces; deleting a Project
 * names that Project's. Everything `eraseForUser` promises above is done here.
 *
 * Nothing here checks who is asking.
 */
export async function eraseTimelineWorkspaces(
  select: TimelineWorkspaceSelector,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const erasedPhotoIds = await withdrawPhotosForErasure(select);
    for (const photoId of erasedPhotoIds) await deletePhotoFiles(photoId);
    await db.transaction(async (tx) => {
      const slugs = [...(await select(tx))];
      if (slugs.length === 0) return;

      // Before 0001 BOTH normalized tables are absent. Inspect that exact state
      // instead of catching failed deletes: operational/partial-schema failures
      // must roll back, not be mistaken for successful legacy cleanup.
      const normalizedTables = await tx.all<{ name: string; type: string }>(sql`
        SELECT name, type FROM sqlite_schema
        WHERE name IN ('suite_project_bindings', 'timeline_source_sync_state')
      `);
      if (normalizedTables.length !== 0 && (
        normalizedTables.length !== 2 || normalizedTables.some((object) => object.type !== "table")
      )) {
        throw new Error("Timeline normalized erasure schema is incomplete");
      }
      if (normalizedTables.length === 2) {
        await tx.delete(timelineSourceSyncState)
          .where(inArray(timelineSourceSyncState.timelineWorkspaceSlug, slugs));
        // All states are owned data, including orphaned and retired bindings.
        await tx.delete(suiteProjectBindings)
          .where(inArray(suiteProjectBindings.timelineWorkspaceSlug, slugs));
      }

      const taskRows = await tx
        .select({ id: tasks.id })
        .from(tasks)
        .where(inArray(tasks.workspaceSlug, slugs));
      if (taskRows.length > 0) {
        await tx.delete(subtasks).where(inArray(subtasks.taskId, taskRows.map((t) => t.id)));
      }
      // Also cover workspace-owned legacy orphans when FKs were not enforced.
      await tx.delete(subtasks).where(inArray(subtasks.workspaceSlug, slugs));

      const pubRows = await tx
        .select({ id: timelinePublications.id })
        .from(timelinePublications)
        .where(inArray(timelinePublications.workspaceSlug, slugs));
      // Exact pre-0002 absence is supported. Partial or view-occupied schema
      // must fail and roll back rather than leave guest contact data behind.
      const master3Tables = await tx.all<{ name: string; type: string }>(sql`
        SELECT name, type FROM sqlite_schema WHERE name IN (
          'timeline_project_presentation', 'timeline_publication_presentation',
          'timeline_guest_subscriptions', 'timeline_guest_deliveries'
        )
      `);
      if (master3Tables.length !== 0 && (
        master3Tables.length !== 4 || master3Tables.some((object) => object.type !== "table")
      )) throw new Error("Timeline guest erasure schema is incomplete");
      if (master3Tables.length === 4) {
        await tx.delete(timelineProjectPresentation)
          .where(inArray(timelineProjectPresentation.workspaceSlug, slugs));
      }
      // Exact pre-0003 absence is supported; a partial schema fails as above.
      const liveShareTables = await hasLiveShareTables(tx, "erasure");
      if (liveShareTables) {
        // Their files were deleted above. A photo added since then is
        // not on that list, so it stops the erasure rather than losing its files.
        await tx.delete(timelineDatePhotos).where(and(
          inArray(timelineDatePhotos.workspaceSlug, slugs),
          inArray(timelineDatePhotos.id, erasedPhotoIds),
        ));
        const [photo] = await tx
          .select({ id: timelineDatePhotos.id })
          .from(timelineDatePhotos)
          .where(inArray(timelineDatePhotos.workspaceSlug, slugs))
          .limit(1);
        if (photo) throw new Error("Timeline photo files must be erased before their rows");
      }
      if (pubRows.length > 0) {
        const pubIds = pubRows.map((p) => p.id);
        if (liveShareTables) {
          await tx.delete(timelineGuestNews)
            .where(inArray(timelineGuestNews.publicationId, pubIds));
          await tx.delete(timelineShareLinks).where(inArray(
            timelineShareLinks.shareId,
            tx.select({ id: audienceShares.id }).from(audienceShares)
              .where(inArray(audienceShares.publicationId, pubIds)),
          ));
        }
        if (master3Tables.length === 4) {
          await tx.delete(timelineGuestDeliveries)
            .where(inArray(timelineGuestDeliveries.publicationId, pubIds));
          await tx.delete(timelineGuestSubscriptions)
            .where(inArray(timelineGuestSubscriptions.publicationId, pubIds));
          await tx.delete(timelinePublicationPresentation)
            .where(inArray(timelinePublicationPresentation.publicationId, pubIds));
        }
        await tx.delete(audienceViewReceipts)
          .where(inArray(audienceViewReceipts.publicationId, pubIds));
        await tx.delete(audienceShares)
          .where(inArray(audienceShares.publicationId, pubIds));
        await tx.delete(timelinePublicationItems)
          .where(inArray(timelinePublicationItems.publicationId, pubIds));
        await tx.delete(timelinePublications)
          .where(inArray(timelinePublications.workspaceSlug, slugs));
      }

      // Explicit child cleanup works with FKs on or off; keep RESTRICT intact.
      await tx.delete(comments).where(inArray(comments.workspaceSlug, slugs));
      await tx.delete(nodeOverlays).where(inArray(nodeOverlays.workspaceSlug, slugs));
      await tx.delete(activity).where(inArray(activity.workspaceSlug, slugs));
      await tx.delete(projectSources).where(inArray(projectSources.workspaceSlug, slugs));
      await tx.delete(tasks).where(inArray(tasks.workspaceSlug, slugs));
      await tx.delete(projects).where(inArray(projects.workspaceSlug, slugs));
      await tx.delete(workspaces).where(inArray(workspaces.slug, slugs));
    });
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return { ok: false, error };
  }
}
