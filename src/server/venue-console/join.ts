import "server-only";
import { eq } from "drizzle-orm";
import { organisationInvitations, organisationMembers, organisations, users } from "@/server/db/schema";
import type { Role, SealSpec } from "@/lib/venue-console/types";
import { hashInviteToken, isInviteToken, newId, type VenueDb } from "./access";
import { recordWith } from "./commands";

/**
 * Joining a venue's team. The link alone is not enough: the person must be
 * signed in with the address it was made for, and that address must be proved.
 */
export type InvitePreview = { venue: string; role: Role; email: string; by: string | null; seal: SealSpec | null };
export async function readInvite(db: Pick<VenueDb, "select">, token: unknown, now = Date.now()): Promise<InvitePreview | null> {
  if (!isInviteToken(token)) return null;
  const [row] = await db.select({ i: organisationInvitations, o: organisations, by: users.name }).from(organisationInvitations)
    .innerJoin(organisations, eq(organisations.id, organisationInvitations.organisationId))
    .leftJoin(organisationMembers, eq(organisationMembers.id, organisationInvitations.invitedBy)).leftJoin(users, eq(users.id, organisationMembers.userId))
    .where(eq(organisationInvitations.tokenHash, hashInviteToken(token))).limit(1);
  return row && row.i.expiresAt > now ? { venue: row.o.name, role: row.i.role, email: row.i.email, by: row.by, seal: row.o.sealLive ? (JSON.parse(row.o.sealLive) as SealSpec) : null } : null;
}
export type JoinResult = "joined" | "gone" | "wrong_person" | "elsewhere";
export async function joinVenue(db: VenueDb, input: { token: unknown; userId: string; verifiedEmails: readonly string[] }, now = Date.now()): Promise<JoinResult> {
  if (!isInviteToken(input.token)) return "gone";
  const hash = hashInviteToken(input.token), proved = new Set(input.verifiedEmails.map((e) => e.trim().toLowerCase()));
  return db.transaction(async (tx) => {
    const [invite] = await tx.select().from(organisationInvitations).where(eq(organisationInvitations.tokenHash, hash));
    if (!invite || invite.expiresAt <= now) return "gone";
    if (!proved.has(invite.email)) return "wrong_person";
    const [already] = await tx.select().from(organisationMembers).where(eq(organisationMembers.userId, input.userId));
    if (already && already.organisationId !== invite.organisationId) return "elsewhere";
    await tx.delete(organisationInvitations).where(eq(organisationInvitations.id, invite.id));
    if (already) return "joined"; // Their role stays what the team last made it.
    const id = newId("om");
    await tx.insert(organisationMembers).values({ id, organisationId: invite.organisationId, userId: input.userId, role: invite.role, createdAt: now });
    await recordWith(tx, invite.organisationId, "joined", { role: invite.role }, { member: id }, now);
    return "joined";
  }, { behavior: "immediate" });
}
