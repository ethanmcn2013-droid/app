import { withProjectIdentity } from "@/modules/timeline/server/project-identity";
import { Master3SettingsForm } from './master3-settings-form';
import { master3Settings } from '../../server/master3-settings';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { namesNoBigDay } from "@/modules/timeline/components/m4/m4-date-card-model";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import { requireUser, resolveTimelineContext } from "@/modules/timeline/server/auth";
import { getEffectiveNodesForWorkspace, getProjectsForWorkspace, getWorkspacesForUser } from "@/modules/timeline/server/db/timeline-queries";
import { getCurrentTasksWorkspaceContext } from "@/modules/timeline/server/sync/tasks-workspace-context";
import { readProjectTargetDate } from "@/modules/timeline/server/sync/tasks-target-date";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { selectCurrentPreviewWorkspace } from "./current-project-preview-model";
import { CurrentProjectPreviewView } from "./current-project-preview-view";
export const metadata: Metadata = { title: "Private preview - Timeline - Signal Studio", robots: { index: false, follow: false } };
/** Reads current owner-plan data only. No publication lookup, token, share control, sync or provisioning. */
export default async function CurrentProjectPreview({ params, searchParams }: {
  params: Promise<{ projectSlug: string }>;
  searchParams: Promise<{ workspaceId?: string | string[]; planningPeriodId?: string | string[] }>;
}) {
  const userId = await requireUser();
  const [{ projectSlug }, requested] = await Promise.all([params, searchParams]);
  if (typeof requested.workspaceId !== "string" || !requested.workspaceId.trim() ||
    (requested.planningPeriodId !== undefined && typeof requested.planningPeriodId !== "string")) notFound();
  const workspaceId = requested.workspaceId.trim();
  const planningPeriodId = requested.planningPeriodId?.trim();
  // Only the synthetic demo branch uses the demo resolver. Real reads do not call
  // resolveTimelineContext because it can provision a missing Timeline binding.
  const demo = isDemoMode() ? await resolveTimelineContext(userId, workspaceId, planningPeriodId) : null;
  const stored = isDemoMode() ? demo?.workspace : selectCurrentPreviewWorkspace(
    await getWorkspacesForUser(userId), workspaceId, planningPeriodId,
    await getCurrentTasksWorkspaceContext(userId, workspaceId),
  );
  if (!stored) notFound();
  const workspace = await withProjectIdentity(userId, stored);
  const projects = await getProjectsForWorkspace(workspace.slug);
  const project = projects.find(candidate => candidate.slug === projectSlug);
  if (!project) notFound();
  const nodes = (await getEffectiveNodesForWorkspace(workspace.slug)).filter(node => node.projectSlug === project.slug);
  const presentationSettings=await master3Settings.project(workspace.slug,project.slug);
  // The Project's target date is the big day, on the Project's own plan only. Still a read: nothing is written here.
  const targetDate = !isDemoMode() && primaryPlanSlug(projects, workspace.suiteWorkspaceId) === project.slug
    ? await readProjectTargetDate(userId, workspace.suiteWorkspaceId!) : null;
  const timeline = ownerProjectToTimelineDto({ project, workspace, nodes,
    now: isDemoMode() ? new Date(PINNED_REVIEW_CALENDAR_FRAME.nowIso) : new Date(),
    settings: {
      ownerDisplayLabel: null,
      // Today in the reader's own zone, so this preview and the plan agree on what has passed.
      ...(isDemoMode() ? {} : { readerTimeZone: await readerTimeZone() }),
      ...(targetDate ? { primaryDate: targetDate, bigDay: bigDaySettings(project.slug, workspace, presentationSettings?.presentation) } : {}),
    },
    presentationSettings,
    settingsUpdatedAt:await master3Settings.projectUpdatedAt(workspace.slug,project.slug),
  });
  const backHref = buildTimelineProjectHref(project.slug, { workspaceId, planningPeriodId });
  const canEdit = workspace.ownerUserId === userId && await master3Settings.available();
  return <><CurrentProjectPreviewView timeline={timeline} noBigDay={namesNoBigDay(nodes, presentationSettings?.items ?? {}, targetDate ? { rowId: null, targetDate } : null)} backHref={backHref} canEdit={canEdit} />{canEdit?<Master3SettingsForm workspaceSlug={workspace.slug} projectSlug={project.slug} settings={presentationSettings} items={nodes.filter(node=>!node.hidden).map(node=>({id:node.id,title:node.title}))}/>:null}</>;
}
