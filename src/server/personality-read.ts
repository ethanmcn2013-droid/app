import "server-only";

import { sql } from "drizzle-orm";
import { db } from "@/server/db";
import { isDemoMode } from "@/lib/access-mode";
import {
  PERSONALITY_DEFAULTS,
  type PersonalityPrefs,
} from "@/lib/personality-prefs";

/**
 * Raw personality-prefs read for a given user id.
 *
 * This is a plain server-only helper, NOT a server action, so an explicit
 * user id is safe here: only a trusted server caller (milestones.ts,
 * resolving the completing user) passes one. Keep it out of any "use server"
 * file, so a client can never read another user's flags.
 */
export async function readPersonalityPrefs(
  userId: string,
  executor: Pick<typeof db, "get"> = db,
): Promise<PersonalityPrefs> {
  if (isDemoMode()) return { ...PERSONALITY_DEFAULTS };

  try {
    const row = await executor.get<{ value: string }>(sql`
      SELECT value FROM meta WHERE key = ${`personality:${userId}`}
    `);
    if (!row) return { ...PERSONALITY_DEFAULTS };
    const parsed = JSON.parse(row.value) as Partial<PersonalityPrefs>;
    return {
      greeting:
        typeof parsed.greeting === "boolean"
          ? parsed.greeting
          : PERSONALITY_DEFAULTS.greeting,
      tips:
        typeof parsed.tips === "boolean"
          ? parsed.tips
          : PERSONALITY_DEFAULTS.tips,
      celebrations:
        typeof parsed.celebrations === "boolean"
          ? parsed.celebrations
          : PERSONALITY_DEFAULTS.celebrations,
    };
  } catch {
    return { ...PERSONALITY_DEFAULTS };
  }
}
