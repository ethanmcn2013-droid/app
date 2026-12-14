import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { latestPublicationForProject } from "@/modules/timeline/app/audience/project-publications";
import { validateIanaTimezone } from "@/modules/timeline/lib/audience-timeline";
import { defaultAudienceKind } from "@/modules/timeline/lib/default-audience-kind";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { getOwnerAudiencePublications } from "./audience-timeline";
import { primaryPlanSlug } from "./big-day";
import { getEffectiveNodesForWorkspace, getProjectsForWorkspace } from "./db/timeline-queries";
import { getSharedPageView, type SharedPageDefaults, type SharedPageView } from "./shared-page";
import { readProjectTargetDate } from "./sync/tasks-target-date";
import { getTasksProjectType } from "./sync/tasks-workspace-prefs";

/**
 * What the shared page needs from outside its own database, read before any
 * transaction opens. Each read has a safe answer when it fails, so none of
 * them can stop an owner hiding a date.
 */

type OwnedWorkspace = Readonly<{ slug: string; suiteWorkspaceId: string | null; templateId: string | null }>;

/** Where a page's "today" falls when neither the plan nor its owner has said. */
const HOME_TIME_ZONE = "Europe/Dublin";

async function ownerTimeZone(): Promise<string> {
  try {
    return validateIanaTimezone((await getUserPreferences(await getCurrentUser())).timeZone ?? HOME_TIME_ZONE);
  } catch {
    return HOME_TIME_ZONE;
  }
}

/** The wording and time zone a new page starts with. */
export async function sharedPageDefaults(userId: string, workspace: OwnedWorkspace): Promise<SharedPageDefaults> {
  const [type, timezone] = await Promise.all([
    workspace.suiteWorkspaceId ? getTasksProjectType(userId, workspace.suiteWorkspaceId) : null,
    ownerTimeZone(),
  ]);
  return { audienceKind: defaultAudienceKind(type ?? { templateId: workspace.templateId }), timezone };
}

/** The Project's target date, on the one plan that carries its big day. */
export async function sharedPageTargetDate(
  userId: string,
  workspace: OwnedWorkspace,
  projectSlug: string,
): Promise<string | null | undefined> {
  if (!workspace.suiteWorkspaceId) return null;
  const plans = await getProjectsForWorkspace(workspace.slug);
  return primaryPlanSlug(plans, workspace.suiteWorkspaceId) === projectSlug
    ? readProjectTargetDate(userId, workspace.suiteWorkspaceId)
    : null;
}

/**
 * The shared page as the owner's screens show it. Pass the target date when
 * the page has already read it. Review mode answers from its fixtures, where
 * nothing can be written and no link can be copied.
 */
export async function readSharedPage(
  workspaceSlug: string,
  projectSlug: string,
  targetDate?: string | null,
): Promise<SharedPageView | null> {
  if (!isDemoMode()) return getSharedPageView({ workspaceSlug, projectSlug, targetDate });
  const nodes = (await getEffectiveNodesForWorkspace(workspaceSlug)).filter((node) => node.projectSlug === projectSlug);
  const page = latestPublicationForProject(
    await getOwnerAudiencePublications(workspaceSlug),
    projectSlug,
    new Set(nodes.map((node) => node.id)),
  );
  return {
    publicationId: page?.id ?? null,
    state: page?.state ?? "none",
    visibleNodeIds: page?.items.map((item) => item.sourceRelation) ?? [],
    bigDayNodeId: null,
    hasWorkingLink: Boolean(page?.activeShareCount),
    canCopyLink: false,
    linkEndsOn: null,
    publishedAt: page?.publishedAt ?? null,
    lastUpdatedAt: page?.lastUpdatedAt ?? null,
    timezone: page?.timezone ?? null,
    differences: [],
    differencesKey: "",
    olderLinks: [],
  };
}
