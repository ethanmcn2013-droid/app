import { and, count, eq, isNull, ne } from "drizzle-orm";
import { organisationEvents, organisationInvitations, organisationMembers, organisationPlanLinks, organisationPlans, organisationUseDays } from "@/server/db/schema";
import type { VenueTx } from "./access";

/**
 * When someone who works at a venue deletes their account, their place on the
 * team goes. The record keeps what was done, with nobody's name on it. If they
 * were the last owner, the longest-serving manager becomes one, so the venue
 * is never left with nobody who can run it.
 */
export async function eraseVenueMemberWith(tx: Pick<VenueTx, "select" | "update" | "delete">, userId: string, emails: readonly (string | null)[] = []): Promise<void> {
  for (const email of emails) if (email) await tx.delete(organisationInvitations).where(eq(organisationInvitations.email, email.toLowerCase()));
  const [m] = await tx.select().from(organisationMembers).where(eq(organisationMembers.userId, userId)); if (!m) return;
  await tx.update(organisationPlans).set({ carerMemberId: null }).where(and(eq(organisationPlans.organisationId, m.organisationId), eq(organisationPlans.carerMemberId, m.id)));
  await tx.update(organisationInvitations).set({ invitedBy: null }).where(and(eq(organisationInvitations.organisationId, m.organisationId), eq(organisationInvitations.invitedBy, m.id)));
  await tx.delete(organisationMembers).where(eq(organisationMembers.id, m.id));
  if (m.role !== "owner") return;
  const left = and(eq(organisationMembers.organisationId, m.organisationId), isNull(organisationMembers.pausedAt), ne(organisationMembers.id, m.id));
  // isolation-ok: `left` carries the erased member's own organisation id.
  const [owners] = await tx.select({ n: count() }).from(organisationMembers).where(and(left, eq(organisationMembers.role, "owner"))); if (owners?.n) return;
  // isolation-ok: the same `left`, so the same organisation.
  const [next] = await tx.select().from(organisationMembers).where(and(left, eq(organisationMembers.role, "manager"))).orderBy(organisationMembers.createdAt).limit(1);
  if (next) await tx.update(organisationMembers).set({ role: "owner" }).where(eq(organisationMembers.id, next.id));
}

/**
 * When a couple deletes their wedding, everything they sent goes too. What
 * the venue itself wrote (names, a date, a phone number) is the venue's record.
 */
export async function eraseCoupleFromVenueWith(tx: Pick<VenueTx, "select" | "update" | "delete">, workspaceId: string): Promise<void> {
  const [row] = await tx.select({ plan: organisationPlans }).from(organisationPlanLinks).innerJoin(organisationPlans, eq(organisationPlans.id, organisationPlanLinks.planId)).where(eq(organisationPlanLinks.workspaceId, workspaceId)).limit(1);
  if (!row) return;
  const { plan } = row;
  await tx.update(organisationPlans).set({ layoutId: null, layoutVersion: null, layoutOn: null, offerLayoutId: null, offerVersion: null, offerOn: null, sentCount: null, sentOn: null, sentWas: null, comingAskedOn: null, ...(plan.sentCount && plan.coming === plan.sentCount ? { coming: null } : {}) }).where(eq(organisationPlans.id, plan.id));
  await tx.delete(organisationUseDays).where(eq(organisationUseDays.planId, plan.id));
  for (const kind of ["couple_chose", "couple_yes", "couple_no", "count_sent"]) await tx.delete(organisationEvents).where(and(eq(organisationEvents.planId, plan.id), eq(organisationEvents.kind, kind)));
  await tx.delete(organisationPlanLinks).where(eq(organisationPlanLinks.workspaceId, workspaceId));
}
