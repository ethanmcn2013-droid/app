import "server-only";
import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { compCodes, organisationLayouts, organisationLayoutVersions, organisationMembers, organisationPlans, organisations, organisationUseDays } from "@/server/db/schema";
import { whole } from "@/lib/venue-console/clean";
import { irishDay } from "@/lib/venue-console/days";
import { venueUseCountsOn } from "@/lib/venue-console/flags";
import type { SealSpec, Snapshot, Tool } from "@/lib/venue-console/types";
import { planForProject, readLinkedPlan } from "./plans";
import { recordWith } from "./commands";
import type { VenueDb, VenueTx } from "./access";

/**
 * What a couple sees of their venue, and the only three things that go back:
 * the room they choose, their answer to a changed room, and the final number.
 * Each is sent by a press of a button that says so. Their guests, seats, tasks
 * and money are never read here.
 */
export type VenueRoomChoice = Snapshot & { id: string };
export type CoupleVenue = {
  venue: string; seal: SealSpec | null; choices: VenueRoomChoice[];
  chosen: VenueRoomChoice | null; changed: VenueRoomChoice | null; asked: string | null; sent: { n: number; on: string } | null;
};
type Reader = Pick<VenueTx, "select">;
const snap = (id: string, v: typeof organisationLayoutVersions.$inferSelect): VenueRoomChoice => ({ ...(JSON.parse(v.snapshot) as Omit<Snapshot, "version" | "on">), id, version: v.version, on: v.publishedOn });
async function versionOf(reader: Reader, organisationId: string, layoutId: string | null, version: number | null) {
  if (!layoutId || !version) return null;
  const [v] = await reader.select().from(organisationLayoutVersions).where(and(eq(organisationLayoutVersions.organisationId, organisationId), eq(organisationLayoutVersions.layoutId, layoutId), eq(organisationLayoutVersions.version, version)));
  return v ? snap(layoutId, v) : null;
}

export async function readCoupleVenue(db: VenueDb, workspaceId: string): Promise<CoupleVenue | null> {
  const plan = await planForProject(db, workspaceId); if (!plan) return null;
  const [[o], offered, chosen, changed] = await Promise.all([
    db.select().from(organisations).where(eq(organisations.id, plan.organisationId)),
    db.select({ id: organisationLayouts.id, v: organisationLayoutVersions }).from(organisationLayouts)
      .innerJoin(organisationLayoutVersions, and(eq(organisationLayoutVersions.organisationId, organisationLayouts.organisationId), eq(organisationLayoutVersions.layoutId, organisationLayouts.id), eq(organisationLayoutVersions.version, organisationLayouts.publishedVersion)))
      .where(and(eq(organisationLayouts.organisationId, plan.organisationId), eq(organisationLayouts.offered, true), isNotNull(organisationLayouts.publishedVersion))).orderBy(organisationLayouts.createdAt),
    versionOf(db, plan.organisationId, plan.layoutId, plan.layoutVersion), versionOf(db, plan.organisationId, plan.offerLayoutId, plan.offerVersion),
  ]);
  return o ? { venue: o.name, seal: o.sealLive ? (JSON.parse(o.sealLive) as SealSpec) : null, choices: offered.map((x) => snap(x.id, x.v)), chosen, changed, asked: plan.comingAskedOn, sent: plan.sentCount && plan.sentOn ? { n: plan.sentCount, on: plan.sentOn } : null } : null;
}

const noOffer = { offerLayoutId: null, offerVersion: null, offerOn: null };
const own = (tx: VenueTx, planId: string, set: Partial<typeof organisationPlans.$inferInsert>) => tx.update(organisationPlans).set(set).where(eq(organisationPlans.id, planId));
/** Call inside the couple's own guarded write, with the project id it proved. Returns the room to lay out, or null when that version is no longer the one offered. */
export async function chooseRoomWith(tx: VenueTx, workspaceId: string, seen: { id: string; version: number }, now = Date.now()): Promise<VenueRoomChoice | null> {
  const plan = await readLinkedPlan(tx, workspaceId); if (!plan) return null;
  const [l] = await tx.select().from(organisationLayouts).where(and(eq(organisationLayouts.organisationId, plan.organisationId), eq(organisationLayouts.id, seen.id), eq(organisationLayouts.offered, true)));
  const room = l && l.publishedVersion === seen.version && (await versionOf(tx, plan.organisationId, l.id, l.publishedVersion)); if (!room) return null;
  await own(tx, plan.id, { layoutId: room.id, layoutVersion: room.version, layoutOn: irishDay(now), ...noOffer });
  await recordWith(tx, plan.organisationId, "couple_chose", { name: room.name }, { plan: plan.id }, now);
  return room;
}
/** Yes or no to a changed room. `version` is the one they were looking at, so a yes is never given to a newer one. */
export async function answerRoomWith(tx: VenueTx, workspaceId: string, yes: boolean, seen: { id: string; version: number }, now = Date.now()): Promise<VenueRoomChoice | "kept" | null> {
  const plan = await readLinkedPlan(tx, workspaceId); if (!plan || plan.offerLayoutId !== seen.id || plan.offerVersion !== seen.version) return null;
  const room = await versionOf(tx, plan.organisationId, plan.offerLayoutId, plan.offerVersion); if (!room) return null;
  await own(tx, plan.id, yes ? { layoutId: room.id, layoutVersion: room.version, layoutOn: irishDay(now), ...noOffer } : noOffer);
  await recordWith(tx, plan.organisationId, yes ? "couple_yes" : "couple_no", {}, { plan: plan.id }, now);
  return yes ? room : "kept";
}
export async function sendCountWith(tx: VenueTx, workspaceId: string, count: unknown, now = Date.now()): Promise<{ n: number; on: string } | null> {
  const n = whole(count, 1, 2000), plan = await readLinkedPlan(tx, workspaceId); if (!plan) return null;
  const on = irishDay(now); await own(tx, plan.id, { sentCount: n, sentOn: on, sentWas: plan.sentCount && plan.sentCount !== n ? plan.sentCount : null, coming: n, comingAskedOn: null });
  await recordWith(tx, plan.organisationId, "count_sent", { n }, { plan: plan.id }, now); return { n, on };
}

/** Counts that a tool was opened today, once a day, only while counting is on. Never says who. */
export async function noteUse(db: VenueDb, workspaceId: string, tool: Tool, now = Date.now()): Promise<void> {
  if (!venueUseCountsOn()) return;
  const plan = await planForProject(db, workspaceId); if (!plan) return;
  await db.transaction(async (tx) => {
    if (await readLinkedPlan(tx, workspaceId)) await tx.insert(organisationUseDays).values({ organisationId: plan.organisationId, planId: plan.id, day: irishDay(now), tool }).onConflictDoNothing();
  }, { behavior: "immediate" });
}

/** The issuance a gift's notes name, or a value that matches nothing. */
const issuanceOf = (notes: string): string => {
  try { const id = (JSON.parse(notes) as { venue_issuance?: { issuanceId?: unknown } }).venue_issuance?.issuanceId; return typeof id === "string" ? id : ""; } catch { return ""; }
};
export type GiftEnvelope = { a: string; b: string; date: string | null; venue: string; seal: SealSpec | null };
/** What is on the outside of a gift nobody has opened. Whoever holds the link holds the gift, so it shows them what their venue wrote on it and nothing else. */
export async function readEnvelope(db: Pick<VenueDb, "select">, code: string): Promise<{ gift: GiftEnvelope; organisationId: string } | null> {
  if (!/^VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}$/.test(code)) return null;
  const [gift] = await db.select({ notes: compCodes.notes, redeemed: compCodes.redeemed, expiresAt: compCodes.expiresAt }).from(compCodes).where(eq(compCodes.code, code)).limit(1);
  if (!gift?.notes || gift.redeemed || (gift.expiresAt && gift.expiresAt.getTime() <= Date.now())) return null;
  // isolation-ok: found by the one-use code itself, through the licence only that gift carries.
  const rows = await db.select({ organisationId: organisationPlans.organisationId, a: organisationPlans.nameA, b: organisationPlans.nameB, date: organisationPlans.weddingDate, venue: organisations.name, seal: organisations.sealLive })
    .from(organisationPlans).innerJoin(organisations, eq(organisations.id, organisationPlans.organisationId)).where(and(isNull(organisationPlans.withdrawnAt), eq(organisationPlans.issuanceId, issuanceOf(gift.notes)))).limit(1);
  const plan = rows[0];
  return plan ? { organisationId: plan.organisationId, gift: { a: plan.a, b: plan.b, date: plan.date, venue: plan.venue, seal: plan.seal ? (JSON.parse(plan.seal) as SealSpec) : null } } : null;
}
/** Whether this person works for the venue a gift came from, paused or not. */
export async function isVenueStaff(db: Pick<VenueDb, "select">, userId: string, organisationId: string): Promise<boolean> {
  const [m] = await db.select({ id: organisationMembers.id }).from(organisationMembers).where(and(eq(organisationMembers.organisationId, organisationId), eq(organisationMembers.userId, userId))).limit(1);
  return Boolean(m);
}
