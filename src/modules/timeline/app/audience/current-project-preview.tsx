import { demoProjectPresentation } from "@/modules/timeline/lib/roadmap/demo-data";
import { withProjectIdentity } from "@/modules/timeline/server/project-identity";
import { master3Settings } from '../../server/master3-settings';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { namesNoBigDay } from "@/modules/timeline/components/m4/m4-date-card-model";
import type { WeddingRef } from "@/lib/projects/wedding-address";
import { requireUser } from "@/modules/timeline/server/auth";
import { linksTo, storedTimelinesUnder } from "@/modules/timeline/server/open-timeline";
import { getEffectiveNodesForWorkspace, getProjectsForWorkspace, getWorkspacesForUser } from "@/modules/timeline/server/db/timeline-queries";
import { getCurrentTasksWorkspaceContext } from "@/modules/timeline/server/sync/tasks-workspace-context";
import { readProjectTargetDate } from "@/modules/timeline/server/sync/tasks-target-date";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { selectCurrentPreviewWorkspace } from "./current-project-preview-model";
import { CurrentProjectPreviewView } from "./current-project-preview-view";
export const metadata: Metadata = { title: "Private preview - Timeline - Signal Studio", robots: { index: false, follow: false } };
/** Reads current owner-plan data only. No publication lookup, token, share control, sync or provisioning. */
export default async function CurrentProjectPreview({ wedding, projectSlug }: { wedding: WeddingRef; projectSlug: string }) {
  const userId = await requireUser();
  const plan = await storedPlan(userId, wedding.id, projectSlug);
  if (!plan) notFound();
  const { workspace, projects, project } = plan;
  const nodes = (await getEffectiveNodesForWorkspace(workspace.slug)).filter(node => node.projectSlug === project.slug);
  // Review stores nothing, so it reads what the plan's own page reads there.
  const presentationSettings = isDemoMode() ? demoProjectPresentation(project.slug) : await master3Settings.project(workspace.slug, project.slug);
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
    settingsUpdatedAt: isDemoMode() ? undefined : await master3Settings.projectUpdatedAt(workspace.slug, project.slug),
  });
  const backHref = linksTo(wedding, { userId, workspace, plans: projects, archived: false })(project.slug);
  return <CurrentProjectPreviewView timeline={timeline} noBigDay={namesNoBigDay(nodes, presentationSettings?.items ?? {}, targetDate ? { rowId: null, targetDate } : null)} backHref={backHref} />;
}

/** The plan as it is stored. Real reads don't use `openWeddingTimeline`, because it can set a missing timeline up. */
async function storedPlan(userId: string, weddingId: string, projectSlug: string) {
  const candidates = isDemoMode()
    ? await storedTimelinesUnder(userId, weddingId)
    : [selectCurrentPreviewWorkspace(await getWorkspacesForUser(userId), weddingId, undefined, await getCurrentTasksWorkspaceContext(userId, weddingId))];
  for (const stored of candidates) {
    if (!stored) continue;
    const projects = await getProjectsForWorkspace(stored.slug);
    const project = projects.find((candidate) => candidate.slug === projectSlug);
    if (project) return { workspace: await withProjectIdentity(userId, stored), projects, project };
  }
  return null;
}
