"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { getCurrentUser } from "@/server/auth";
import { eq, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { userPreferences, users } from "@/server/db/schema";
import { queueUsageErasure } from "@/server/sponsored-use/erasure";
import {
  type DailySignalCadence,
  type WeeklySummary,
  type ThemeMode,
  type UserPreferencesPatch,
  upsertUserPreferences,
} from "@/server/db/preferences";

const CADENCE: DailySignalCadence[] = ["off", "weekdays", "daily"];
const SUMMARY: WeeklySummary[] = ["off", "mondays"];
// D-013: dark ships for the signed-in app (2026-08-11). This allow-list
// stays the server-side enforcement boundary — anything outside these
// three is silently dropped rather than written.
const THEME: ThemeMode[] = ["system", "light", "dark"];

export async function updateUserPreferencesAction(
  raw: UserPreferencesPatch,
): Promise<void> {
  const me = await getCurrentUser();
  const patch: UserPreferencesPatch = {};
  if (
    raw.dailySignalCadence !== undefined &&
    CADENCE.includes(raw.dailySignalCadence)
  ) {
    patch.dailySignalCadence = raw.dailySignalCadence;
  }
  if (
    raw.weeklySummary !== undefined &&
    SUMMARY.includes(raw.weeklySummary)
  ) {
    patch.weeklySummary = raw.weeklySummary;
  }
  if (raw.timeZone !== undefined) {
    patch.timeZone = raw.timeZone ? String(raw.timeZone).slice(0, 64) : null;
  }
  if (raw.themeMode !== undefined && THEME.includes(raw.themeMode)) {
    patch.themeMode = raw.themeMode;
  }
  await upsertUserPreferences(me, patch);
  revalidatePath("/settings/notifications");
}

/** One-way measurement withdrawal. The gift and all app capabilities remain. */
export async function optOutOfSponsoredMeasurementAction(): Promise<void> {
  const me = await getCurrentUser();
  await db.transaction(async tx => {
    const [actor] = await tx.select({ clerkId: users.clerkId }).from(users).where(eq(users.id, me));
    if (!actor?.clerkId) throw new Error("Account unavailable");
    await tx.insert(userPreferences).values({ userId: me, sponsorMeasurementEnabled: false })
      .onConflictDoUpdate({ target: userPreferences.userId,
        set: { sponsorMeasurementEnabled: false, updatedAt: sql`(unixepoch())` } });
    await queueUsageErasure(tx, actor.clerkId);
  }, { behavior: "immediate" });
  revalidatePath(WEDDING_PAGES, "layout");
}
