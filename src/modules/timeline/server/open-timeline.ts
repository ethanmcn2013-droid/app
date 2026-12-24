import "server-only";

/**
 * Which timeline an address opens.
 *
 * Every Timeline page sits under a wedding the reader has already been proved
 * to belong to. That wedding's own timeline comes first. A timeline the reader
 * owns that belongs to no wedding yet has no address of its own, so it opens
 * under whichever wedding they are in. Another wedding's timeline never does.
 */

import { isDemoMode } from "@/lib/access-mode";
import type { WeddingRef } from "@/lib/projects/wedding-address";
import { timelineLinks } from "@/modules/timeline/lib/project-switcher-model";
import { demoWorkspace, weddingDemoWorkspace } from "@/modules/timeline/lib/roadmap/demo-data";
import { requireUser, resolveTimelineContext } from "@/modules/timeline/server/auth";
import { getProjectsForWorkspace, getWorkspacesForUser } from "@/modules/timeline/server/db/timeline-queries";
import { withProjectIdentity, type IdentifiedWorkspace } from "@/modules/timeline/server/project-identity";

export type OpenTimeline = Readonly<{
  userId: string;
  workspace: IdentifiedWorkspace;
  /** The wedding's own first. */
  plans: Awaited<ReturnType<typeof getProjectsForWorkspace>>;
  /** An archived Project's timeline is read-only (ADR 0001 §5). */
  archived: boolean;
}>;

/** The wedding's own timeline. Sets it up the first time, for its owner. */
export async function openWeddingTimeline(weddingId: string): Promise<OpenTimeline | null> {
  const userId = await requireUser();
  const context = await resolveTimelineContext(userId, weddingId);
  if (!context) return null;
  const workspace = await withProjectIdentity(userId, context.workspace);
  return { userId, workspace, plans: await getProjectsForWorkspace(workspace.slug), archived: context.archived };
}

/** Links to a timeline's plans, from the wedding the reader is in. Only that wedding's own timeline is plain `/timeline`. */
export function linksTo(wedding: WeddingRef, { workspace, plans }: OpenTimeline) {
  return timelineLinks(wedding, workspace.suiteWorkspaceId ? plans : []);
}

/** The reader's own timelines an address under this wedding can name, as they are stored. Sets nothing up. */
export async function storedTimelinesUnder(userId: string, weddingId: string) {
  const own = isDemoMode() ? [demoWorkspace, weddingDemoWorkspace] : await getWorkspacesForUser(userId);
  return [
    ...own.filter((workspace) => workspace.suiteWorkspaceId === weddingId),
    ...own.filter((workspace) => workspace.suiteWorkspaceId === null),
  ];
}

/**
 * Whether a short name is one of the reader's own timelines, and which wedding
 * it belongs to: null when it belongs to none yet. For old addresses, which may
 * name a timeline and no wedding.
 */
export async function findStoredTimeline(planSlug: string, weddingId: string | null): Promise<{ weddingId: string | null } | null> {
  const userId = await requireUser();
  const own = weddingId
    ? await storedTimelinesUnder(userId, weddingId)
    : isDemoMode() ? [demoWorkspace, weddingDemoWorkspace] : await getWorkspacesForUser(userId);
  for (const workspace of own) {
    const plans = await getProjectsForWorkspace(workspace.slug);
    if (plans.some((plan) => plan.slug === planSlug)) return { weddingId: workspace.suiteWorkspaceId };
  }
  return null;
}

/** The first of them that has what the address asks for. `look` says what that is, and gives it back. */
export async function findTimeline<T>(
  weddingId: string,
  look: (timeline: OpenTimeline) => T | null | undefined | Promise<T | null | undefined>,
): Promise<{ timeline: OpenTimeline; found: T } | null> {
  const own = await openWeddingTimeline(weddingId);
  if (!own) return null;
  const found = await look(own);
  if (found) return { timeline: own, found };
  for (const workspace of await storedTimelinesUnder(own.userId, weddingId)) {
    if (workspace.suiteWorkspaceId !== null) continue;
    const timeline = { userId: own.userId, workspace, plans: await getProjectsForWorkspace(workspace.slug), archived: false };
    const loose = await look(timeline);
    if (loose) return { timeline, found: loose };
  }
  return null;
}
