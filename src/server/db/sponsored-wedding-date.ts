import "server-only";

import { and, eq, sql } from "drizzle-orm";
import type { CoupleAccessDb } from "./couple-access-term";
import { isVenueEditionCompNotes } from "./couple-access-term";
import { dateWeddingSteps } from "./wedding-step-dates";
import { PROJECT_TARGET_ROW } from "./wedding-day";
import { compCodes, entitlements, meta, workspaces } from "./schema";
import { authorizeStoredProject } from "@/server/actions/project-authz";
import { hasAccountDeletionStartedWith } from "@/server/account-deletion-lifecycle";
import { assertProjectNotDeleting } from "@/server/projects/project-deletion-fence";
import { raiseRevisionWith } from "@/server/wedding/revision";
import { projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { extendedCoupleAccessExpiryMs, normaliseWeddingDateMs } from "@/lib/venue-access-term";
import type { SponsoredWeddingDate, WeddingDateResult, WeddingDateUpdate } from "@/lib/sponsored-wedding-date";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import { WEDDING_DATE_LABEL, weddingDay } from "@/lib/wedding/wedding-day";

type Reader = Pick<CoupleAccessDb, "select">;
type Project = typeof workspaces.$inferSelect;

/** The kind of Project a venue's gift is for. A wedding template alone is not enough. */
const isGiftWedding = (project: Project) => project.contextType === "wedding" || project.activeDomain === "wedding";

async function sponsoredGrants(database: Reader, projectId: string) {
  const rows = await database.select({
    id: entitlements.id, userId: entitlements.userId,
    startedAt: entitlements.startedAt, expiresAt: entitlements.expiresAt,
    durationDays: compCodes.durationDays, sponsorNotes: compCodes.notes,
  }).from(entitlements).innerJoin(compCodes, eq(entitlements.notes, sql`'comp:' || ${compCodes.code}`))
    .where(and(eq(entitlements.workspaceId, projectId), eq(entitlements.source, "comp"), eq(entitlements.tier, "wedding")));
  return rows.filter(row => isVenueEditionCompNotes(row.sponsorNotes));
}

type Grants = Awaited<ReturnType<typeof sponsoredGrants>>;
function recipientAccess(rows: Grants, actorUserId: string, now: Date): SponsoredWeddingDate["access"] {
  const own = rows.filter(row => row.userId === actorUserId && row.startedAt <= now);
  // Epoch zero is the local revocation sentinel. Elapsed positive terms are
  // distinct: D-022 requires recomputation on a date change, without a cutoff.
  const live = own.filter(row => row.expiresAt === null || row.expiresAt.getTime() > 0);
  if (live.some(row => row.expiresAt === null)) return { status: "active", expiresAt: null };
  const end = Math.max(...live.map(row => row.expiresAt!.getTime()));
  if (Number.isFinite(end)) return { status: end > now.getTime() ? "active" : "expired", expiresAt: new Date(end).toISOString() };
  return { status: own.length ? "revoked" : "none", expiresAt: null };
}

/** Read only the date of the named, freshly authorized sponsored Project. */
export async function readSponsoredWeddingDate(database: Reader, input: { projectId: string; actorUserId: string }, now = new Date()): Promise<SponsoredWeddingDate | null> {
  const [found] = await database.select({ project: workspaces, target: meta.value }).from(workspaces)
    .leftJoin(meta, PROJECT_TARGET_ROW).where(eq(workspaces.id, input.projectId)).limit(1);
  if (!found) return null;
  const { project } = found;
  const grant = await authorizeStoredProject({ storedProjectId: project.id, actorUserId: input.actorUserId, capability: "open", archivePolicy: "enforce", executor: database });
  if (!grant.ok || !isGiftWedding(project)) return null;
  const rows = await sponsoredGrants(database, project.id);
  if (!rows.length) return null;
  const weddingDate = weddingDay(project, found.target);
  return {
    projectId: project.id, weddingDate, revision: project.revision,
    // The steps and the gift count from the Project's own date, never from a target nobody saved as the wedding date.
    ...(weddingDate !== null && weddingDate !== project.primaryDate ? { needsSaving: true as const } : {}),
    canManage: grant.capabilities.manageProject && !grant.archived,
    access: recipientAccess(rows, input.actorUserId, now),
  };
}

/**
 * Whether this person finds something to press on the Project page, the one
 * place where a wedding's date is set: whoever owns the wedding, and with a
 * venue's gift, which has a form there, whoever manages it. Anybody else only
 * reads the date there, so nothing sends them to it.
 *
 * Guests, Money and Seating ask this each time they open, so it is one trip to
 * the database: the three reads go out together.
 */
export async function maySetWeddingDate(database: Reader, input: { projectId: string; actorUserId: string }): Promise<boolean> {
  const [[project], grant, gifts] = await Promise.all([
    database.select().from(workspaces).where(eq(workspaces.id, input.projectId)).limit(1),
    authorizeStoredProject({ storedProjectId: input.projectId, actorUserId: input.actorUserId, capability: "open", archivePolicy: "enforce", executor: database }),
    sponsoredGrants(database, input.projectId),
  ]);
  if (!project || !grant.ok || grant.archived) return false;
  return isGiftWedding(project) && gifts.length ? grant.capabilities.manageProject : project.ownerUserId === input.actorUserId;
}

/** The Project page's form. It is for a venue's gift, and refuses a date changed since the form was opened. */
export async function updateSponsoredWeddingDate(database: CoupleAccessDb, input: WeddingDateUpdate & { actorUserId: string }, now = new Date()): Promise<WeddingDateResult> {
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision < 1) return { ok: false, reason: "unavailable" };
  return saveWeddingDate(database, input, { expectedRevision: input.expectedRevision }, now);
}

/** Any wedding's date, said or moved on the Timeline or set on the Project page. The last save wins. */
export async function updateWeddingDate(database: CoupleAccessDb, input: Omit<WeddingDateUpdate, "expectedRevision"> & { actorUserId: string }, now = new Date()): Promise<WeddingDateResult> {
  return saveWeddingDate(database, input, null, now);
}

/**
 * The only writer of a wedding's date after sign-up. The Project's own date,
 * the target every other page counts to, the steps dated from it and a venue
 * gift's end commit or roll back together.
 */
async function saveWeddingDate(
  database: CoupleAccessDb,
  input: Omit<WeddingDateUpdate, "expectedRevision"> & { actorUserId: string },
  form: { expectedRevision: number } | null,
  now: Date,
): Promise<WeddingDateResult> {
  if (typeof input.projectId !== "string" || !input.projectId) return { ok: false, reason: "unavailable" };
  if (input.weddingDate !== null && (typeof input.weddingDate !== "string" || normaliseWeddingDateMs(input.weddingDate) === null)) return { ok: false, reason: "invalid-date" };
  const weddingDate = input.weddingDate?.trim() ?? null;
  return database.transaction(async tx => {
    const [project] = await tx.select().from(workspaces).where(eq(workspaces.id, input.projectId)).limit(1);
    if (!project) return { ok: false, reason: "unavailable" };
    const grant = await authorizeStoredProject({ storedProjectId: project.id, actorUserId: input.actorUserId, capability: "manageProject", archivePolicy: "enforce", executor: tx });
    if (!grant.ok || grant.archived || !(form ? isGiftWedding(project) : isWeddingWorkspace(project))) return { ok: false, reason: "unavailable" };
    if (await hasAccountDeletionStartedWith(tx, input.actorUserId) || (project.ownerUserId && await hasAccountDeletionStartedWith(tx, project.ownerUserId))) return { ok: false, reason: "unavailable" };
    await assertProjectNotDeleting(tx, project.id);
    const rows = isGiftWedding(project) ? await sponsoredGrants(tx, project.id) : [];
    if (form && !rows.length) return { ok: false, reason: "unavailable" };
    if (form && project.revision !== form.expectedRevision) return { ok: false, reason: "conflict" };

    const changed = project.primaryDate !== weddingDate;
    if (changed) await tx.update(workspaces).set({ primaryDate: weddingDate, primaryDateLabel: WEDDING_DATE_LABEL, revision: project.revision + 1 }).where(eq(workspaces.id, project.id));
    const target = { value: weddingDate ?? "", updatedAt: now };
    await tx.insert(meta).values({ key: projectTargetDateMetaKey(project.id), ...target }).onConflictDoUpdate({ target: meta.key, set: target });
    if (changed && isWeddingWorkspace(project)) await raiseRevisionWith(tx, project.id);
    await dateWeddingSteps(tx, { projectId: project.id, previousDate: project.primaryDate, weddingDate }, now);
    const weddingDateMs = normaliseWeddingDateMs(weddingDate);
    for (const row of rows) {
      // Never convert revocation, a future grant, or departed/deleting member
      // into new access. Neither account-wide gifts nor purchases enter rows.
      const currentMs = row.expiresAt?.getTime() ?? null;
      if (weddingDateMs === null || currentMs === null || currentMs <= 0 || row.startedAt > now) continue;
      const recipient = await authorizeStoredProject({ storedProjectId: project.id, actorUserId: row.userId, capability: "open", archivePolicy: "enforce", executor: tx });
      if (!recipient.ok || await hasAccountDeletionStartedWith(tx, row.userId)) continue;
      const nextMs = extendedCoupleAccessExpiryMs({ currentExpiresAtMs: currentMs, redeemedAtMs: row.startedAt.getTime(), weddingDateMs, mintedDurationDays: row.durationDays });
      if (nextMs !== null && nextMs > currentMs) {
        await tx.update(entitlements).set({ expiresAt: new Date(nextMs) }).where(eq(entitlements.id, row.id));
        row.expiresAt = new Date(nextMs);
      }
    }
    return { ok: true, data: { projectId: project.id, weddingDate, revision: project.revision + Number(changed), canManage: true, access: recipientAccess(rows, input.actorUserId, now) } };
  }, { behavior: "immediate" });
}
