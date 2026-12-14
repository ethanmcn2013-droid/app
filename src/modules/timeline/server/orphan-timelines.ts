import "server-only";

import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { cache } from "react";
import { isDemoMode } from "@/lib/access-mode";
import { provenMissingProjects } from "@/server/projects/project-existence";
import { db } from "./db/timeline-client";
import { getWorkspacesForUser } from "./db/timeline-queries";
import { workspaces, type Workspace } from "./db/timeline-schema";
import { projectsNamedBy, withdrawTimelineWorkspaces } from "./project-erasure";
import { eraseTimelineWorkspaces } from "./timeline-gdpr";

/**
 * Timelines left behind by Projects that were deleted before deleting a Project
 * took its Timeline too.
 *
 * One counts only if it belonged to a Project, and every Project it names is
 * proved not to exist. A Timeline that never had a Project is nobody's leftover.
 * Anything short of proof leaves it exactly as it was.
 */

export type OrphanTimeline = Readonly<{ slug: string; name: string }>;

export type MissingProjects = (
  clerkId: string,
  ids: readonly string[],
  options?: Readonly<{ forErasure?: boolean }>,
) => Promise<ReadonlySet<string> | null>;

const missingProjects: MissingProjects = async (clerkId, ids, options) =>
  provenMissingProjects((await import("@/server/db")).db, clerkId, ids, options);

type Reader = Parameters<typeof projectsNamedBy>[0];

/** The owner's Timelines that belong to a Project, among `slugs` if given, with every Project each names. */
async function boundTimelines(reader: Reader, clerkId: string, slugs?: readonly string[]) {
  const rows = await reader
    .select({ slug: workspaces.slug, name: workspaces.name })
    .from(workspaces)
    .where(and(
      eq(workspaces.ownerUserId, clerkId),
      isNotNull(workspaces.suiteWorkspaceId),
      slugs ? inArray(workspaces.slug, [...slugs]) : undefined,
    ));
  const named = await projectsNamedBy(reader, rows.map((row) => row.slug));
  return rows.map((row) => ({ ...row, projectIds: [...(named.get(row.slug) ?? [])] }));
}

const allMissing = (projectIds: readonly string[], missing: ReadonlySet<string>) =>
  projectIds.length > 0 && projectIds.every((id) => missing.has(id));

export async function findOrphanTimelines(
  clerkId: string,
  missingOf: MissingProjects = missingProjects,
): Promise<readonly OrphanTimeline[]> {
  if (isDemoMode() || !clerkId) return [];
  try {
    const bound = await boundTimelines(db, clerkId);
    if (bound.length === 0) return [];
    const missing = await missingOf(clerkId, bound.flatMap((timeline) => timeline.projectIds));
    if (!missing) return [];
    return bound
      .filter((timeline) => allMissing(timeline.projectIds, missing))
      .map(({ slug, name }) => ({ slug, name }));
  } catch {
    return [];
  }
}

/** One answer per request, shared by the list and the line beneath it. */
export const orphanTimelinesFor = cache((clerkId: string) => findOrphanTimelines(clerkId));

/** The owner's Timelines for the All timelines list, without the leftovers. */
export async function listedTimelineWorkspaces(clerkId: string): Promise<Workspace[]> {
  const [owned, orphans] = await Promise.all([getWorkspacesForUser(clerkId), orphanTimelinesFor(clerkId)]);
  const leftover = new Set(orphans.map((orphan) => orphan.slug));
  return owned.filter((workspace) => !leftover.has(workspace.slug));
}

/**
 * Erase the named leftovers, for the person who owns them. Each is proved again
 * here, and its owner and Projects are read again inside each transaction. One
 * that is no longer a leftover is kept.
 *
 * Links stop first. If anything after that fails, what is left is still offered,
 * so pressing the button again finishes it.
 */
export async function eraseOrphanTimelines(
  clerkId: string,
  slugs: readonly string[],
  missingOf: MissingProjects = missingProjects,
): Promise<Readonly<{ ok: boolean }>> {
  if (isDemoMode() || !clerkId || slugs.length === 0) return { ok: false };
  try {
    const bound = await boundTimelines(db, clerkId, slugs);
    const missing = await missingOf(clerkId, bound.flatMap((timeline) => timeline.projectIds), { forErasure: true });
    if (!missing) return { ok: false };
    const select = async (tx: Reader) =>
      (await boundTimelines(tx, clerkId, slugs))
        .filter((timeline) => allMissing(timeline.projectIds, missing))
        .map((timeline) => timeline.slug);
    await withdrawTimelineWorkspaces(select);
    return { ok: (await eraseTimelineWorkspaces(select)).ok };
  } catch {
    return { ok: false };
  }
}
