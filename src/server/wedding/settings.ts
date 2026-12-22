import "server-only";

import { asc, eq } from "drizzle-orm";
import { db } from "@/server/db";
import { users, weddingSettings, workspaceMembers } from "@/server/db/schema";
import { isDemoMode } from "@/lib/access-mode";
import { GuestListError } from "@/server/wedding/guests";
import { DEFAULT_WEDDING_SETTINGS, type WeddingCurrency, type WeddingPartner, type WeddingSettings, type WeddingSettingsPatch } from "@/lib/wedding/settings";
import { cleanText } from "@/lib/wedding/guests";

/**
 * Wedding tools: the couple's settings and the people planning (19 Dec 2026).
 *
 * The partners are the Project's own members: each partner signs in as
 * themselves, and nothing new is added to membership. The owner comes first,
 * then members in the order they joined; the first two are "the couple".
 */

type Database = typeof db;
type Executor = Pick<Database, "select" | "insert" | "update" | "delete">;

const nowSeconds = () => Math.floor(Date.now() / 1000);

export async function readWeddingSettingsWith(ex: Executor, workspaceId: string): Promise<WeddingSettings> {
  const [row] = await ex.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, workspaceId)).limit(1);
  if (!row) return DEFAULT_WEDDING_SETTINGS;
  return {
    currency: row.currency === "GBP" ? "GBP" : "EUR",
    mealsOn: row.mealsOn,
    dinnerPlaces: row.dinnerPlaces,
    replyBy: row.replyBy,
    venue: row.venue,
    place: row.place,
    ceremonyTime: row.ceremonyTime,
    eveningTime: row.eveningTime,
    budgetCents: row.budgetCents,
  };
}

export async function loadWeddingSettings(workspaceId: string): Promise<WeddingSettings> {
  if (isDemoMode()) return DEFAULT_WEDDING_SETTINGS;
  return readWeddingSettingsWith(db, workspaceId);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Saves only the fields given; an unknown or malformed value is refused, never guessed. */
export async function saveWeddingSettingsWith(ex: Executor, workspaceId: string, patch: WeddingSettingsPatch): Promise<WeddingSettings> {
  const current = await readWeddingSettingsWith(ex, workspaceId);
  const next: Record<string, unknown> = {};
  if (patch.currency !== undefined) {
    if (patch.currency !== "EUR" && patch.currency !== "GBP") throw new GuestListError("invalid", "Choose euro or pound.");
    next.currency = patch.currency satisfies WeddingCurrency;
  }
  if (patch.mealsOn !== undefined) next.mealsOn = patch.mealsOn === true;
  if (patch.dinnerPlaces !== undefined) {
    const n = patch.dinnerPlaces;
    if (n !== null && (!Number.isInteger(n) || n < 1 || n > 2000)) throw new GuestListError("invalid", "Use a whole number of places.");
    next.dinnerPlaces = n;
  }
  if (patch.replyBy !== undefined) {
    if (patch.replyBy !== null && !ISO_DATE.test(patch.replyBy)) throw new GuestListError("invalid", "That date doesn’t look right.");
    next.replyBy = patch.replyBy;
  }
  if (patch.budgetCents !== undefined) {
    const n = patch.budgetCents;
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 100_000_000_000)) throw new GuestListError("invalid", "That budget doesn’t look right.");
    next.budgetCents = n;
  }
  for (const key of ["venue", "place", "ceremonyTime", "eveningTime"] as const) {
    if (patch[key] !== undefined) next[key] = cleanText(patch[key] ?? null, 80);
  }
  const merged = { ...current, ...next } as WeddingSettings;
  await ex.insert(weddingSettings)
    .values({ workspaceId, ...merged, updatedAt: nowSeconds() })
    .onConflictDoUpdate({ target: weddingSettings.workspaceId, set: { ...next, updatedAt: nowSeconds() } });
  return merged;
}

/**
 * The people planning this wedding: owner first, then members by join date.
 * These names reach guests on reply pages and seating signs, so someone with
 * no saved name is "Partner", never any part of their email address.
 */
export async function readWeddingPartnersWith(ex: Executor, workspaceId: string): Promise<WeddingPartner[]> {
  const rows = await ex
    .select({ id: workspaceMembers.userId, role: workspaceMembers.role, name: users.name, initials: users.initials })
    .from(workspaceMembers)
    .innerJoin(users, eq(users.id, workspaceMembers.userId))
    .where(eq(workspaceMembers.workspaceId, workspaceId))
    .orderBy(asc(workspaceMembers.joinedAt), asc(workspaceMembers.userId));
  const ordered = [...rows.filter((r) => r.role === "owner"), ...rows.filter((r) => r.role !== "owner")];
  return ordered.map((row) => {
    const saved = row.name?.trim().split(/\s+/)[0];
    if (!saved) return { id: row.id, name: "Partner", initial: "P", unnamed: true };
    return { id: row.id, name: saved, initial: (row.initials?.trim()?.[0] ?? saved[0]!).toUpperCase() };
  });
}

export async function loadWeddingPartners(workspaceId: string): Promise<WeddingPartner[]> {
  return readWeddingPartnersWith(db, workspaceId);
}
