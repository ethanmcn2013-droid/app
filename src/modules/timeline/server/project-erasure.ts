import "server-only";

import { and, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { opLog } from "@/server/operational-log";
import { unpublishAudiencePublicationInTransaction } from "./audience-revocation";
import { db } from "./db/timeline-client";
import {
  audienceShares,
  projects,
  suiteProjectBindings,
  timelinePublications,
  workspaces,
} from "./db/timeline-schema";
import { forgetStoppedLinks } from "./share-link-box";
import { eraseTimelineWorkspaces, type TimelineWorkspaceSelector } from "./timeline-gdpr";

/**
 * What happens to a Timeline when its Project is deleted.
 *
 * The only caller outside the module is
 * `src/server/projects/project-timeline-erasure.ts`, which decides when. Nothing
 * here checks who is asking: the Project's deletion has already proved its
 * primary owner, and `orphan-timelines.ts` proves the Timeline's own.
 *
 * Both steps are safe to repeat, and do nothing for a Project with no Timeline.
 */

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Reader = Pick<Transaction, "select" | "all">;

async function tableExists(reader: Reader, name: string): Promise<boolean> {
  const rows = await reader.all<{ name: string }>(
    sql`SELECT name FROM sqlite_schema WHERE type = 'table' AND name = ${name}`,
  );
  return rows.length === 1;
}

/**
 * Every Project each workspace names: its own, its confirmed binding, and the
 * Project any of its plans came from. Old Timelines can hold plans from several,
 * so a workspace is only ever erased when none of the others still needs it.
 */
export async function projectsNamedBy(
  reader: Reader,
  slugs: readonly string[],
): Promise<ReadonlyMap<string, ReadonlySet<string>>> {
  const named = new Map(slugs.map((slug) => [slug, new Set<string>()]));
  if (slugs.length === 0) return named;
  const own = await reader
    .select({ slug: workspaces.slug, projectId: workspaces.suiteWorkspaceId })
    .from(workspaces)
    .where(inArray(workspaces.slug, [...slugs]));
  const plans = await reader
    .select({ slug: projects.workspaceSlug, projectId: projects.sourceTasksWorkspaceId })
    .from(projects)
    .where(inArray(projects.workspaceSlug, [...slugs]));
  // Absent before 0001.
  const bindings = (await tableExists(reader, "suite_project_bindings"))
    ? await reader
        .select({ slug: suiteProjectBindings.timelineWorkspaceSlug, projectId: suiteProjectBindings.tasksWorkspaceId })
        .from(suiteProjectBindings)
        .where(inArray(suiteProjectBindings.timelineWorkspaceSlug, [...slugs]))
    : [];
  for (const row of [...own, ...plans, ...bindings]) {
    if (row.projectId) named.get(row.slug)?.add(row.projectId);
  }
  return named;
}

/**
 * The Project's own Timeline, split by whether another Project has a plan in
 * it. Found by binding rather than by owner: only the Project's owner can make
 * a binding, and the Timeline holds that Project's dates whoever has it.
 */
async function timelinesOf(
  reader: Reader,
  projectId: string,
): Promise<Readonly<{ only: readonly string[]; shared: readonly string[] }>> {
  // A deployment whose Timeline database was never set up has nothing to erase.
  if (!(await tableExists(reader, "workspaces"))) return { only: [], shared: [] };
  const bound = await reader
    .select({ slug: workspaces.slug })
    .from(workspaces) // isolation-ok: scoped to the one Project whose deletion proved its primary owner; returns slugs, only to erase them.
    .where(eq(workspaces.suiteWorkspaceId, projectId));
  const confirmed = (await tableExists(reader, "suite_project_bindings"))
    ? await reader
        .select({ slug: suiteProjectBindings.timelineWorkspaceSlug })
        .from(suiteProjectBindings)
        .where(eq(suiteProjectBindings.tasksWorkspaceId, projectId))
    : [];
  const slugs = [...new Set([...bound, ...confirmed].map((row) => row.slug))];
  const only: string[] = [];
  const shared: string[] = [];
  for (const [slug, projectIds] of await projectsNamedBy(reader, slugs)) {
    ([...projectIds].every((id) => id === projectId) ? only : shared).push(slug);
  }
  return { only, shared };
}

/** Take these publications down: their links stop and their followers hear nothing more. */
async function withdrawPublications(tx: Transaction, scope: SQL | undefined): Promise<void> {
  if (!scope) return;
  const rows = await tx
    .selectDistinct({ id: timelinePublications.id, workspaceSlug: timelinePublications.workspaceSlug })
    .from(timelinePublications)
    .leftJoin(
      audienceShares,
      and(eq(audienceShares.publicationId, timelinePublications.id), eq(audienceShares.state, "active")),
    )
    .where(and(scope, or(
      eq(timelinePublications.state, "published"),
      eq(audienceShares.state, "active"),
    )));
  for (const row of rows) {
    await unpublishAudiencePublicationInTransaction(tx, row.id, row.workspaceSlug);
    await forgetStoppedLinks(tx, row.id);
  }
}

/** Every shared link in these workspaces stops. Nothing else changes. */
export async function withdrawTimelineWorkspaces(select: TimelineWorkspaceSelector): Promise<void> {
  await db.transaction(async (tx) => {
    const slugs = await select(tx);
    if (slugs.length > 0) {
      await withdrawPublications(tx, inArray(timelinePublications.workspaceSlug, [...slugs]));
    }
  }, { behavior: "immediate" });
}

/**
 * Every link to anything made from this Project stops, and nothing is erased.
 * A failure throws, so the Project can be kept until its links are known to be off.
 */
export async function withdrawProjectTimeline(projectId: string): Promise<void> {
  await db.transaction(async (tx) => {
    if (!(await tableExists(tx, "workspaces"))) return;
    const { only } = await timelinesOf(tx, projectId);
    await withdrawPublications(tx, or(
      eq(timelinePublications.sourceWorkspaceId, projectId),
      only.length > 0 ? inArray(timelinePublications.workspaceSlug, [...only]) : undefined,
    ));
  }, { behavior: "immediate" });
}

/**
 * Erase the Timeline of a Project that is already gone. Throws if anything that
 * should have gone is left, so the caller knows to try again.
 */
export async function eraseProjectTimeline(projectId: string): Promise<void> {
  // Again, for a link made after the first time.
  await withdrawProjectTimeline(projectId);
  const { shared } = await timelinesOf(db, projectId);
  if (shared.length > 0) {
    opLog("warn", "timeline-project-erasure", "timeline kept because another project has a plan in it", {
      count: shared.length,
    });
  }
  const result = await eraseTimelineWorkspaces(async (tx) => (await timelinesOf(tx, projectId)).only);
  if (!result.ok) throw new Error(result.error);
}
