import "server-only";

import { eq, inArray, sql } from "drizzle-orm";
import type { CoupleAccessDb } from "./couple-access-term";
import { meta, workspaces } from "./schema";
import { projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { projectTargetDay } from "@/lib/wedding/wedding-day";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";

/**
 * Reading a Project's date. A wedding's one date is kept in two places, and
 * `lib/wedding/wedding-day.ts` says how to read them as one. Read either place
 * through here, never on its own.
 */

/** What the rule needs from the Project, for a query on `workspaces`. */
export const PROJECT_DATE_COLUMNS = {
  contextType: workspaces.contextType,
  activeDomain: workspaces.activeDomain,
  templateId: workspaces.templateId,
  primaryDate: workspaces.primaryDate,
  primaryDateLabel: workspaces.primaryDateLabel,
};

/** Joins `meta` to the Project's target date, in that same query. */
export const PROJECT_TARGET_ROW = eq(meta.key, sql`${projectTargetDateMetaKey("")} || ${workspaces.id}`);

/**
 * The named `meta` rows, where a wedding's target date is its one date, and
 * is absent when it has none. The caller has already authorized the Projects.
 */
export async function readProjectMetaWith(
  database: Pick<CoupleAccessDb, "select">,
  projectIds: readonly string[],
  keys: readonly string[],
): Promise<Array<{ key: string; value: string }>> {
  const [rows, projects] = await Promise.all([
    database.select({ key: meta.key, value: meta.value }).from(meta).where(inArray(meta.key, [...keys])),
    database.select({ id: workspaces.id, ...PROJECT_DATE_COLUMNS }).from(workspaces).where(inArray(workspaces.id, [...projectIds])),
  ]);
  const byKey = new Map(rows.map((row) => [row.key, row.value]));
  for (const project of projects) {
    if (!isWeddingWorkspace(project)) continue;
    const key = projectTargetDateMetaKey(project.id);
    const day = projectTargetDay(project, byKey.get(key));
    if (day) byKey.set(key, day);
    else byKey.delete(key);
  }
  return [...byKey].map(([key, value]) => ({ key, value }));
}
