import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { compCodes, entitlements, meta, organisationEvents, organisationPlanLinks, organisationPlans } from "@/server/db/schema";
import { generateCompCode } from "@/lib/comp-code";
import { issuanceReceiptKey, manifestHash, parseManifest, venueCodeFingerprint, VenueIssuanceError, type IssuanceManifest } from "@/lib/venue-issuance/protocol";
import { canonicalVenueCodeNotes, readCanonicalVenueClaim, readCode, readManifest } from "@/server/venue-issuance/canonical";
import { executeVenueIssuance } from "@/server/venue-issuance/store";
import { irishDay } from "@/lib/venue-console/days";
import { refuse, type Organisation, type VenueDb, type VenueReader, type VenueTx } from "./access";

type PlanRow = typeof organisationPlans.$inferSelect;

export const newIssuanceIds = () => ({ issuanceId: `vi-${randomBytes(16).toString("hex")}`, licenceCodeId: `vlc-${randomBytes(16).toString("hex")}` });

/**
 * The gift code for a plan, made the first time it is asked for. The plan row
 * is written first and names its issuance, so a request that stops half way
 * is finished by the next one and can never make a second code.
 */
export async function planCode(db: VenueDb, organisation: Organisation, plan: PlanRow, now: number): Promise<string> {
  const read = async () => {
    const manifest = await readManifest(db, plan.issuanceId);
    if (manifest.sponsorId !== organisation.sponsorId) return refuse("unavailable", "That link could not be read.");
    return (await readCode(db, manifest, manifest.codes[0]!)).code;
  };
  try { return await read(); } catch (error) { if (!(error instanceof VenueIssuanceError) || error.code !== "not_found") throw error; }
  eligible(organisation, now);
  const code = generateCompCode("VENUE");
  const manifest: IssuanceManifest = {
    version: 1, issuanceId: plan.issuanceId, sponsorId: organisation.sponsorId, sponsorSlug: organisation.slug, sponsorName: organisation.name,
    environment: organisation.environment, issuedAt: now,
    eligibility: { kind: organisation.eligibilityKind, reference: `venue-console:${organisation.slug}`, startsAt: organisation.eligibilityStartsAt, endsAt: organisation.eligibilityEndsAt },
    tier: "wedding", durationDays: 548, codes: [{ licenseCodeId: plan.licenceCodeId, codeFingerprint: venueCodeFingerprint(code) }],
  };
  try { await executeVenueIssuance(db, { operation: "issue", manifest, codes: [{ licenseCodeId: plan.licenceCodeId, code }] }, organisation.environment, now); } catch (error) {
    if (error instanceof VenueIssuanceError && error.code === "conflict") return read(); // The same plan, asked for twice at once.
    throw error;
  }
  // isolation-ok: the plan just read inside its own venue. It may have been withdrawn while its code was made.
  const [still] = await db.select({ withdrawnAt: organisationPlans.withdrawnAt }).from(organisationPlans).where(eq(organisationPlans.id, plan.id));
  if (!still || still.withdrawnAt) {
    await stopPlanCode(db, organisation, plan, now);
    return refuse("invalid", "That plan was withdrawn.");
  }
  return code;
}

export function eligible(o: Organisation, now: number): void {
  if (now < o.eligibilityStartsAt || now >= o.eligibilityEndsAt) refuse("forbidden", "Your venue’s plan has ended, so new plans cannot be given.");
}
/** Takes back a plan whose code was never made. One that has a code stays, and can be asked for its link again. */
export async function forgetUnmade(db: VenueDb, plan: PlanRow): Promise<void> {
  await db.transaction(async (tx) => {
    const [made] = await tx.select({ key: meta.key }).from(meta).where(eq(meta.key, issuanceReceiptKey(plan.issuanceId)));
    if (made) return;
    await tx.delete(organisationEvents).where(and(eq(organisationEvents.organisationId, plan.organisationId), eq(organisationEvents.planId, plan.id)));
    await tx.delete(organisationPlans).where(and(eq(organisationPlans.organisationId, plan.organisationId), eq(organisationPlans.id, plan.id)));
  }, { behavior: "immediate" });
}

/** Stops a code nobody has used. True when it is stopped; false when the couple has already started. */
export async function stopPlanCode(db: VenueDb, organisation: Organisation, plan: PlanRow, now: number): Promise<boolean> {
  try {
    const manifest = await readManifest(db, plan.issuanceId);
    await executeVenueIssuance(db, { operation: "withdraw", issuanceId: plan.issuanceId, manifestHash: manifestHash(manifest), licenseCodeId: plan.licenceCodeId }, organisation.environment, now);
    return true;
  } catch (error) {
    if (error instanceof VenueIssuanceError && error.code === "not_found") return true; // No code was ever made.
    if (error instanceof VenueIssuanceError && error.code === "already_claimed") return false;
    throw error;
  }
}

/**
 * Notes which waiting plans have been started. Three reads however many plans
 * there are, and nothing about the project goes further than the link row.
 */
export async function noticeStarts(db: VenueDb, organisation: Organisation): Promise<void> {
  const waiting = await db.select().from(organisationPlans)
    .where(and(eq(organisationPlans.organisationId, organisation.id), isNull(organisationPlans.startedOn), isNull(organisationPlans.withdrawnAt)));
  if (!waiting.length) return;
  const manifests = new Map<string, IssuanceManifest>();
  for (const row of await db.select().from(meta).where(inArray(meta.key, waiting.map((p) => issuanceReceiptKey(p.issuanceId))))) {
    try { const m = parseManifest(JSON.parse(row.value).manifest); if (m.sponsorId === organisation.sponsorId) manifests.set(m.issuanceId, m); } catch { /* A damaged receipt starts nothing. */ }
  }
  const byNotes = new Map(waiting.flatMap((p) => { const m = manifests.get(p.issuanceId); return m ? [[canonicalVenueCodeNotes(m, m.codes[0]!), p] as const] : []; }));
  if (!byNotes.size) return;
  const used = await db.select({ code: compCodes.code, notes: compCodes.notes }).from(compCodes).where(and(inArray(compCodes.notes, [...byNotes.keys()]), eq(compCodes.redeemed, 1)));
  if (!used.length) return;
  // isolation-ok: the exact one-use codes this venue gave. Only the plan's own
  // start day is kept for the venue; the project id goes to the erasure link.
  const grants = await db.select({ workspaceId: entitlements.workspaceId, startedAt: entitlements.startedAt, notes: entitlements.notes }).from(entitlements)
    .where(and(eq(entitlements.source, "comp"), inArray(entitlements.notes, used.map((c) => `comp:${c.code}`))));
  for (const code of used) {
    const plan = byNotes.get(code.notes!)!, grant = grants.find((g) => g.notes === `comp:${code.code}`);
    await markStarted(db, plan.id, grant?.workspaceId ?? null, irishDay(grant?.startedAt.getTime() ?? plan.createdAt));
  }
}
async function markStarted(db: VenueDb, planId: string, workspaceId: string | null, day: string): Promise<void> {
  await db.transaction(async (tx) => {
    const done = await tx.update(organisationPlans).set({ startedOn: day }).where(and(eq(organisationPlans.id, planId), isNull(organisationPlans.startedOn), isNull(organisationPlans.withdrawnAt))).returning({ id: organisationPlans.id });
    if (done.length && workspaceId) await linkWith(tx, planId, workspaceId);
  }, { behavior: "immediate" });
}
/** Only while the gift is still there, so a wedding being deleted is not written down again behind it. */
async function linkWith(tx: VenueTx, planId: string, workspaceId: string): Promise<void> {
  const [grant] = await tx.select({ id: entitlements.id }).from(entitlements).where(and(eq(entitlements.workspaceId, workspaceId), eq(entitlements.source, "comp"))).limit(1);
  if (grant) await tx.insert(organisationPlanLinks).values({ planId, workspaceId, createdAt: Date.now() }).onConflictDoNothing();
}

/** The plan a venue gave this project, found once from the gift itself and remembered after that. */
export async function planForProject(db: VenueDb, workspaceId: string): Promise<PlanRow | null> {
  const linked = () => readLinkedPlan(db, workspaceId);
  const known = await linked();
  if (known) return known;
  const grants = await db.select({ id: entitlements.id, notes: entitlements.notes }).from(entitlements)
    .where(and(eq(entitlements.workspaceId, workspaceId), eq(entitlements.source, "comp"), eq(entitlements.tier, "wedding")));
  for (const grant of grants) {
    if (!grant.notes?.startsWith("comp:VENUE-")) continue;
    const claim = await readCanonicalVenueClaim(db, { entitlementId: grant.id });
    if (!claim) continue;
    // isolation-ok: found from the project's own proven gift, by its unique licence.
    const [plan] = await db.select().from(organisationPlans).where(eq(organisationPlans.licenceCodeId, claim.licenseCodeId)).limit(1);
    if (!plan) continue; // Given before the console existed.
    if (plan.startedOn) await db.transaction((tx) => linkWith(tx, plan.id, workspaceId), { behavior: "immediate" });
    else await markStarted(db, plan.id, workspaceId, irishDay(claim.grantStartsAt));
    return linked();
  }
  return null;
}
export async function readLinkedPlan(reader: VenueReader, workspaceId: string): Promise<PlanRow | null> {
  const [row] = await reader.select({ plan: organisationPlans }).from(organisationPlanLinks)
    .innerJoin(organisationPlans, eq(organisationPlans.id, organisationPlanLinks.planId)).where(eq(organisationPlanLinks.workspaceId, workspaceId)).limit(1);
  return row?.plan ?? null;
}
