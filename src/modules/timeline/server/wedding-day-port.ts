import "server-only";

import { eq } from "drizzle-orm";
import { primaryPlanSlug, undateBigDayRow } from "./big-day";
import { db } from "./db/timeline-client";
import { getProjectsForWorkspace } from "./db/timeline-queries";
import { workspaces } from "./db/timeline-schema";

/**
 * The one way into the Timeline for a wedding date that has been cleared. Its
 * only caller is `src/server/projects/project-timeline-day.ts`.
 *
 * Nothing here checks who is asking: the caller has just proved who may change
 * the date, and stored the change. The Timeline is found by its binding, which
 * only the Project's owner can make, so it is right whoever cleared the date.
 */
export async function clearWeddingDay(projectId: string): Promise<void> {
  const bound = await db
    .select({ slug: workspaces.slug })
    .from(workspaces) // isolation-ok: scoped to the one Project whose date the caller was allowed to clear; returns slugs, only to take the day off its row.
    .where(eq(workspaces.suiteWorkspaceId, projectId));
  for (const { slug } of bound) {
    const planSlug = primaryPlanSlug(await getProjectsForWorkspace(slug), projectId);
    if (planSlug) await undateBigDayRow(slug, planSlug);
  }
}
