"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { isDemoMode } from "@/lib/access-mode";
import { requireUser } from "@/modules/timeline/server/auth";
import { eraseOrphanTimelines } from "@/modules/timeline/server/orphan-timelines";

const FAILED = "That did not finish. Try again.";

/** "Delete them". `slugs` are the timelines the confirmation named; each is proved again before anything goes. */
export async function deleteOrphanTimelinesAction(
  slugs: readonly string[],
): Promise<Readonly<{ ok: true }> | Readonly<{ error: string }>> {
  if (isDemoMode()) return { error: "Demo mode is read-only." };
  const valid =
    Array.isArray(slugs) &&
    slugs.length > 0 &&
    slugs.length <= 200 &&
    slugs.every((slug) => typeof slug === "string" && slug.length > 0 && slug.length <= 120);
  if (!valid) return { error: FAILED };
  try {
    const { ok } = await eraseOrphanTimelines(await requireUser(), slugs);
    revalidatePath(WEDDING_PAGES, "layout");
    revalidatePath("/s/[token]", "page");
    return ok ? { ok: true } : { error: FAILED };
  } catch {
    return { error: FAILED };
  }
}
