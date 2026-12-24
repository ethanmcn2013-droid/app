import { eq } from "drizzle-orm";
import { organisationInvitations, organisations } from "@/server/db/schema";
import { irishDay } from "@/lib/venue-console/days";
import { email, whole, words } from "@/lib/venue-console/clean";
import { hashInviteToken, newId, newInviteToken, type VenueDb } from "./access";

/**
 * Sets up a venue and the link its first owner joins with. Run by the founder
 * from `scripts/venue-provision.ts`; or by an operator at `/venue/set-up`.
 */
/** That name is taken: by the same venue, which needs `again`, or by one whose short name comes out the same. */
export class VenueExists extends Error { constructor(readonly same: boolean) { super(same ? "That venue is already set up. Ask again for a new owner link." : "Another venue already uses that short name."); this.name = "VenueExists"; } }
export type NewVenue = { slug: string; name: string; owner: string; allowance: number; environment: "internal_test" | "production"; kind: "standard" | "founding" | "pilot"; endsOn: string; again?: boolean };
export async function provisionVenue(db: VenueDb, v: NewVenue, now = Date.now()): Promise<{ id: string; path: string; again: boolean }> {
  const owner = email(v.owner), name = words(v.name, 160, 1), token = newInviteToken();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v.slug) || v.slug.length > 48) throw new Error("The short name can use small letters, numbers and single dashes.");
  return db.transaction(async (tx) => {
    let again = true;
    let [o] = await tx.select().from(organisations).where(eq(organisations.slug, v.slug));
    if (o && (o.name !== name || !v.again)) throw new VenueExists(o.name === name);
    if (!o) {
      again = false;
      const id = newId("org");
      await tx.insert(organisations).values({ id, sponsorId: `venue-${v.slug}`, slug: v.slug, name, environment: v.environment, standing: v.kind === "pilot" ? "pilot" : "active", allowance: whole(v.allowance, 1, 10_000),
        eligibilityKind: v.kind, eligibilityStartsAt: now, eligibilityEndsAt: Date.parse(`${v.endsOn}T00:00:00Z`), joinedOn: irishDay(now), createdAt: now, updatedAt: now });
      [o] = await tx.select().from(organisations).where(eq(organisations.id, id));
    }
    const fresh = { role: "owner" as const, tokenHash: hashInviteToken(token), invitedBy: null, createdAt: now, expiresAt: now + 7 * 86_400_000 };
    await tx.insert(organisationInvitations).values({ id: newId("oi"), organisationId: o!.id, email: owner, ...fresh }).onConflictDoUpdate({ target: [organisationInvitations.organisationId, organisationInvitations.email], set: fresh });
    return { id: o!.id, path: `/venue/join/${token}`, again };
  }, { behavior: "immediate" });
}
