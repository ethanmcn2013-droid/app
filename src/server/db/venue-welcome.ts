import "server-only";
import { cache } from "react";
import { and, desc, eq, gt, isNull, like, lte, or, sql } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import { db } from "./index";
import { compCodes, entitlements } from "./schema";

export type VenueWelcome = {
  /** The comp code that bridged the user in (e.g. "LAMBSHIL-MP93X"). */
  code: string;
  /** Display name to show in the welcome card. */
  sponsorName: string;
  /** Stable slug, used in the dismissal localStorage key + analytics. */
  sponsorSlug: string;
};

type CompNotes = {
  sponsor_slug?: string;
  sponsor_name?: string;
  source_type?: string;
};

/**
 * Detect whether the user redeemed a venue-edition wedding code on
 * their way into Tasks. Returns sponsor info if so, null otherwise.
 *
 * Tasks's `redeemCompCodeAction` inserts an `entitlements` row with
 * `source = "comp"` and `notes = "comp:<CODE>"`. The originating
 * `comp_codes` row carries sponsor identity as a JSON blob in its
 * own `notes` field (written by studio's `issue-codes.ts` script).
 * This helper joins the two via a second query (no SQL hackery) and
 * returns sponsor identity for the welcome card.
 *
 * Returns null for any user without an active wedding comp entitlement
 * or whose comp_code has no sponsor JSON (e.g. older non-venue comps).
 */
export async function detectVenueWelcome(
  userId: string,
  projectId: string,
  database = db,
): Promise<VenueWelcome | null> {
  if (!projectId) return null;
  return findVenueWelcome(userId, projectId, database);
}

/** Legacy experimental new-project planning flow; never use for an existing project. */
export async function detectVenueWelcomeForLegacyPlanning(userId: string): Promise<VenueWelcome | null> {
  return findVenueWelcome(userId, null, db);
}

async function findVenueWelcome(userId: string, projectId: string | null, database: typeof db): Promise<VenueWelcome | null> {
  const now = new Date();
  const [entitlementRow] = await database
    .select({ notes: entitlements.notes })
    .from(entitlements)
    .where(
      and(
        eq(entitlements.userId, userId),
        projectId === null ? undefined : eq(entitlements.workspaceId, projectId),
        lte(entitlements.startedAt, now),
        eq(entitlements.tier, "wedding"),
        eq(entitlements.source, "comp"),
        or(
          isNull(entitlements.expiresAt),
          gt(entitlements.expiresAt, now),
        ),
        like(entitlements.notes, "comp:%"),
      ),
    )
    .orderBy(desc(entitlements.startedAt))
    .limit(1);

  if (!entitlementRow?.notes) return null;
  const code = entitlementRow.notes.replace(/^comp:/, "");
  if (!code) return null;

  const [compRow] = await database
    .select({ notes: compCodes.notes })
    .from(compCodes)
    .where(eq(compCodes.code, code))
    .limit(1);

  if (!compRow?.notes) return null;
  let parsed: CompNotes;
  try {
    parsed = JSON.parse(compRow.notes) as CompNotes;
  } catch {
    return null;
  }
  if (
    !parsed.sponsor_slug ||
    !parsed.sponsor_name ||
    parsed.source_type !== "venue_edition"
  ) {
    return null;
  }
  return {
    code,
    sponsorName: parsed.sponsor_name,
    sponsorSlug: parsed.sponsor_slug,
  };
}

/**
 * Idempotently stamp the user's wedding-comp entitlement with the
 * first-board-reach timestamp. Powers the /hq/partners "Reached
 * board" column without an event-log table, one boolean per
 * entitlement, written on the board's first venue-welcome render.
 *
 * Idempotent on `reached_board_at IS NULL`, subsequent visits leave
 * the original timestamp in place. Swallows errors (e.g. missing
 * column in pre-migration prod) so a measurement helper can never
 * break the board render. Worst case: the measurement is missed for
 * that visit; product-functional impact is zero.
 */
export async function markVenueEntitlementReached(
  userId: string,
  projectId: string,
  code: string,
  database = db,
): Promise<void> {
  if (!projectId || !code) return;
  try {
    await database.run(sql`
      UPDATE entitlements
      SET reached_board_at = unixepoch()
      WHERE user_id = ${userId}
        AND workspace_id = ${projectId}
        AND notes = ${`comp:${code}`}
        AND tier = 'wedding'
        AND source = 'comp'
        AND started_at <= unixepoch()
        AND (expires_at IS NULL OR expires_at > unixepoch())
        AND reached_board_at IS NULL
    `);
  } catch {
    // Don't crash the board on a measurement-helper failure. Most
    // likely cause: drizzle/0001_add_reached_board_at.sql hasn't
    // been applied to prod Turso yet.
    console.warn("[venue-welcome] first project view could not be recorded");
  }
}

/**
 * The display name of the venue gifting this Project right now, for the
 * "A gift from …" line on its published guest page. Nothing else about the
 * grant leaves this function: no code, slug, user, notes or term dates.
 *
 * "Right now" is the welcome card's rule, applied to the Project rather than
 * one member: a wedding comp entitlement on this Project that has started and
 * has not expired (a revoked grant carries the epoch-zero expiry, so it is
 * past), whose comp code carries venue-edition sponsor JSON. The newest such
 * grant wins. One read: the entitlement joined to its code, as
 * `sponsoredGrants` in `sponsored-wedding-date.ts` does.
 */
export async function readCurrentVenueGiftName(
  projectId: string,
  database: Pick<typeof db, "select"> = db,
  now = new Date(),
): Promise<string | null> {
  if (!projectId) return null;
  const rows = await database
    .select({ sponsorNotes: compCodes.notes })
    .from(entitlements)
    .innerJoin(compCodes, eq(entitlements.notes, sql`'comp:' || ${compCodes.code}`))
    .where(
      and(
        eq(entitlements.workspaceId, projectId),
        lte(entitlements.startedAt, now),
        eq(entitlements.tier, "wedding"),
        eq(entitlements.source, "comp"),
        or(isNull(entitlements.expiresAt), gt(entitlements.expiresAt, now)),
        like(entitlements.notes, "comp:%"),
      ),
    )
    .orderBy(desc(entitlements.startedAt));
  for (const row of rows) {
    if (!row.sponsorNotes) continue;
    let parsed: CompNotes;
    try {
      parsed = JSON.parse(row.sponsorNotes) as CompNotes;
    } catch {
      continue;
    }
    if (parsed?.sponsor_slug && typeof parsed.sponsor_name === "string" && parsed.sponsor_name && parsed.source_type === "venue_edition") {
      return parsed.sponsor_name;
    }
  }
  return null;
}

export type SponsorInfo = {
  sponsorName: string;
  sponsorSlug: string;
};

/**
 * Look up the sponsor identity for a given comp code without needing
 * a redeemed entitlement. Used by the sign-up bridge, the visitor is
 * not authenticated yet, so we cannot go via the user's entitlements
 * row. We resolve sponsor identity straight from `comp_codes.notes`
 * JSON (same shape studio's `issue-codes.ts` writes).
 *
 * Returns null for unknown codes, codes with no sponsor JSON, or
 * non-venue comps.
 */
async function lookupSponsorByCode(
  rawCode: string,
): Promise<SponsorInfo | null> {
  const code = rawCode.trim().toUpperCase();
  if (!code) return null;
  const [compRow] = await db
    .select({ notes: compCodes.notes })
    .from(compCodes)
    .where(eq(compCodes.code, code))
    .limit(1);
  if (!compRow?.notes) return null;
  let parsed: CompNotes;
  try {
    parsed = JSON.parse(compRow.notes) as CompNotes;
  } catch {
    return null;
  }
  if (
    !parsed.sponsor_slug ||
    !parsed.sponsor_name ||
    parsed.source_type !== "venue_edition"
  ) {
    return null;
  }
  return {
    sponsorName: parsed.sponsor_name,
    sponsorSlug: parsed.sponsor_slug,
  };
}

/**
 * The venue a gift code came from, by name, for the sign-up page and the
 * link's preview card. Null for any other code, and when it can't be read:
 * a name is worth having here, never worth failing over.
 */
export const giftFrom = cache(async (code: string): Promise<string | null> => {
  if (isDemoMode()) return code.toUpperCase() === "REVIEW-SUCCESS" ? "The Orchard" : null;
  const sponsor = await lookupSponsorByCode(code).catch(() => null);
  return sponsor?.sponsorName ?? null;
});
