import { PROJECT_PAGE_PATH } from "@/lib/product-urls";
import { notFound } from "next/navigation";
import { latestPublicationForProject } from "@/modules/timeline/app/audience/project-publications";
import { PlanSurface } from "@/modules/timeline/app/plan/[projectSlug]/_components/v3/plan-surface";
import type { SharePublicationSummary } from "@/modules/timeline/app/plan/[projectSlug]/_components/v3/share-state";
import { GuestPreview } from "@/modules/timeline/app/plan/[projectSlug]/_components/v3/guest-preview";
import { TimelineTabs, type SwitcherOption } from "@/components/app/portfolio/timeline-tabs";
import { monogramOf } from "@/lib/projects/project-chooser";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { portfolioRowHref } from "@/lib/projects/project-portfolio";
import { calendarDateInTimeZone } from "@/modules/timeline/lib/audience-timeline";
import { buildTimelineProjectHref, toAuthorizedProjectOptions } from "@/modules/timeline/lib/project-switcher-model";
import {
  getCurrentWorkspace,
  requireUser,
  resolveTimelineContext,
} from "@/modules/timeline/server/auth";
import { readBoundProjectArchiveState } from "@/modules/timeline/server/archived-project-policy";
import { readSyncFreshness } from "@/modules/timeline/server/sync/sync-state";
import { readProjectTargetDate } from "@/modules/timeline/server/sync/tasks-target-date";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { bigDayOn, countedRowId, withBigDayRow } from "@/modules/timeline/lib/big-day-rows";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { getOwnerAudiencePublications } from "@/modules/timeline/server/audience-timeline";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
  type EffectiveNode,
} from "@/modules/timeline/server/db/timeline-queries";
import type { Master3ProjectSettings } from "@/modules/timeline/lib/master3-presentation";
import { loadProjectCatalogAction } from "@/server/actions/project-catalog";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { demoProjectPresentation } from "@/modules/timeline/lib/roadmap/demo-data";
import { master3Settings } from "@/modules/timeline/server/master3-settings";
import { createOwnerGuestSummaryStore } from "@/modules/timeline/server/owner-guest-summary";
import { db as timelineDb } from "@/modules/timeline/server/db/timeline-client";
import { shouldAskFirstDate } from "@/modules/timeline/components/m4/m4-first-date-model";
import { passedIsDoneFor } from "@/modules/timeline/components/m4/m4-model";
import { defaultAudienceKind } from "@/modules/timeline/lib/default-audience-kind";
import { M4OwnerView } from "./_components/m4-owner-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ projectSlug: string }>;
}) {
  const { projectSlug } = await params;
  return { title: `${decodeURIComponent(projectSlug)} · Timeline · Signal Studio` };
}

/** Owner-entered presentation (place, times). Review reads its fixture, never the table. */
async function presentationFor(workspaceSlug: string, projectSlug: string) {
  if (isDemoMode()) return { settings: demoProjectPresentation(projectSlug), updatedAt: undefined };
  try {
    const [settings, updatedAt] = await Promise.all([
      master3Settings.project(workspaceSlug, projectSlug),
      master3Settings.projectUpdatedAt(workspaceSlug, projectSlug),
    ]);
    return { settings, updatedAt };
  } catch {
    return { settings: undefined, updatedAt: undefined };
  }
}

/**
 * The editor's optional milestone details (time, place, guest note), read from
 * the same presentation settings the plan view renders, by node id. Null when
 * the settings tables are not there, so the editor never offers a field it
 * cannot save. Review reads its fixture and keeps edits on screen.
 */
async function detailsFor(
  workspace: Parameters<typeof bigDaySettings>[1] & { slug: string },
  projectSlug: string,
  savedNodes: readonly EffectiveNode[],
  /** The Project's target date, on its own plan only. */
  targetDate: string | null,
) {
  const { slug: workspaceSlug, templateId } = workspace;
  // The big day as the plan's own page draws it: there from the first paint, saved or not.
  const planOf = (presentation?: Master3ProjectSettings["presentation"], flagged: (id: string) => boolean = () => false) => {
    const bigDay = targetDate ? bigDaySettings(projectSlug, workspace, presentation) : null;
    const nodes = bigDay && targetDate
      ? withBigDayRow(savedNodes, { ...bigDay, targetDate, workspaceSlug, planSlug: projectSlug })
      : [...savedNodes];
    return {
      nodes,
      bigDayKind: bigDay?.kind ?? null,
      countedNodeId: countedRowId(nodes, flagged, bigDay && targetDate ? bigDayOn(nodes, bigDay.nodeId, targetDate) : null),
    };
  };
  // How the plan counts, by the one rule its own page uses. Unreadable settings leave the plan's kind to decide.
  const audienceKind = defaultAudienceKind({ templateId });
  let settings: Master3ProjectSettings | undefined;
  if (isDemoMode()) settings = demoProjectPresentation(projectSlug);
  else {
    try {
      if (!(await master3Settings.available())) return { ...planOf(), initialDetails: null, finalNodeId: null, passedIsDone: passedIsDoneFor({ audienceKind }) };
      settings = await master3Settings.project(workspaceSlug, projectSlug);
    } catch {
      return { ...planOf(), initialDetails: null, finalNodeId: null, passedIsDone: passedIsDoneFor({ audienceKind }) };
    }
  }
  const items = settings?.items ?? {};
  const plan = planOf(settings?.presentation, (id) => Boolean(items[id]?.final));
  const { nodes } = plan;
  const initialDetails = Object.fromEntries(
    nodes.map((node) => [node.id, { time: items[node.id]?.time ?? null, place: items[node.id]?.place ?? null, note: items[node.id]?.note ?? null, forYou: items[node.id]?.forYou === true }]),
  );
  const lastDated = nodes
    .filter((node) => !node.hidden && node.audienceState !== "cancelled" && node.targetDate)
    .sort((a, b) => (a.targetDate! < b.targetDate! ? -1 : a.targetDate! > b.targetDate! ? 1 : 0))
    .at(-1);
  return {
    ...plan,
    initialDetails,
    finalNodeId: plan.countedNodeId ?? lastDated?.id ?? null,
    passedIsDone: passedIsDoneFor({ audienceKind, presentation: settings?.presentation }),
  };
}

/** Confirmed followers of the live link; null when unknown (review, no link, or a failed read). */
async function followersFor(userId: string, workspaceSlug: string, publicationId: string | null): Promise<number | null> {
  if (isDemoMode() || !publicationId) return null;
  try {
    return (await createOwnerGuestSummaryStore(timelineDb).read(userId, workspaceSlug, publicationId)).followerCount ?? null;
  } catch {
    return null;
  }
}

export const dynamic = "force-dynamic";

/** Keeps whichever Project and period the owner arrived with. */
function withContext(
  path: string,
  context: { workspaceId?: string | null; planningPeriodId?: string | null },
  extra?: Record<string, string>,
) {
  const query = new URLSearchParams(extra);
  const workspaceId = context.workspaceId?.trim();
  const planningPeriodId = context.planningPeriodId?.trim();
  if (workspaceId) {
    query.set("workspaceId", workspaceId);
    if (planningPeriodId) query.set("planningPeriodId", planningPeriodId);
  }
  const value = query.toString();
  return value ? `${path}?${value}` : path;
}

/** Other Projects for the plan menu. The catalog is authorized; a failure leaves the menu to this Project's plans. */
async function otherProjectsFor(currentProjectId: string | null): Promise<SwitcherOption[]> {
  try {
    const result = await loadProjectCatalogAction();
    if (!result.ok) return [];
    return result.catalog.rows
      .filter((row) => !row.archived && row.selectable && row.id !== currentProjectId)
      .slice(0, 12)
      .map((row) => ({
        key: `project:${row.id}`,
        name: row.name,
        href: portfolioRowHref(row.id),
        tile: { id: row.id, monogram: row.monogram },
      }));
  } catch {
    return [];
  }
}

/**
 * One plan (v3 redesign, 24 Sep 2026): one surface to read, edit and share.
 *
 * Every server read is exactly as before: the authorized context, the
 * effective nodes, the owner's publications and the one publication the whole
 * page means, read-through freshness, the archive state from the binding when
 * the entry carries no Project, and one clock. What changed is the
 * presentation: no embedded guest page, no View/Milestones tabs.
 */
export default async function TimelineProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ projectSlug: string }>;
  searchParams: Promise<{
    workspaceId?: string;
    planningPeriodId?: string;
    mode?: string;
    /** `edit`: the editor. `guest`: the guest preview, in the app shell. */
    view?: string;
  }>;
}) {
  const { projectSlug } = await params;
  const userId = await requireUser();
  const requested = await searchParams;
  const requestedWorkspaceId = requested.workspaceId?.trim();
  const context = requestedWorkspaceId
    ? await resolveTimelineContext(
        userId,
        requestedWorkspaceId,
        requested.planningPeriodId?.trim(),
      )
    : null;
  if (requestedWorkspaceId && !context) notFound();
  const workspace = context?.workspace ?? (await getCurrentWorkspace(userId));
  if (!workspace) notFound();

  // ── F6 · AN ARCHIVED PROJECT'S TIMELINE IS READ-ONLY (ADR 0001 §5) ───────
  // A bare entry carries no requested Project, so the archive state is read
  // from the binding instead of assumed to be false.
  const archived = context
    ? context.archived
    : (await readBoundProjectArchiveState(userId, workspace)).kind === "archived";
  // `?mode=edit` is not a permission: on an archived Project it opens
  // nothing. The refusal that matters lives in the actions, because a Server
  // Action is addressable whatever this page renders.
  const openFirstPanel = !archived && requested.mode === "edit";

  const projects = await getProjectsForWorkspace(workspace.slug);
  const project = projects.find((candidate) => candidate.slug === projectSlug);
  if (!project) notFound();

  const projectOptions = toAuthorizedProjectOptions(projects, workspace.slug);
  const queryContext = {
    workspaceId: context?.workspaceId,
    planningPeriodId: context?.planningPeriodId,
  };
  const manageHref = withContext("/app/timeline/audience", queryContext, { project: project.slug });
  const planPath = `/app/timeline/${encodeURIComponent(project.slug)}`;
  const previewHref = withContext(planPath, queryContext, { view: "guest" });
  const editHref = withContext(planPath, queryContext, { view: "edit" });
  const viewHref = withContext(planPath, queryContext);
  const editing = requested.mode === "edit" || requested.view === "edit";
  const suiteProjectId = context?.workspaceId ?? workspace.suiteWorkspaceId ?? null;
  const tasksHref = suiteProjectId ? `/app/tasks?${new URLSearchParams({ workspaceId: suiteProjectId })}` : "/app/tasks";
  const overviewHref = suiteProjectId ? `${PROJECT_PAGE_PATH}?${new URLSearchParams({ workspaceId: suiteProjectId })}` : null;
  const allHref = suiteProjectId ? `/app/timeline?${new URLSearchParams({ workspaceId: suiteProjectId })}` : "/app/timeline";

  // One clock: review reads the pinned suite calendar frame; production reads
  // the request clock at this boundary only.
  const now = isDemoMode() ? new Date(PINNED_REVIEW_CALENDAR_FRAME.nowIso) : new Date();
  // The Project's target date is the big day. Only the Project's own plan
  // counts to it; unset or unreadable leaves the last dated row, as before.
  const bigDayProjectId =
    !isDemoMode() && primaryPlanSlug(projects, suiteProjectId) === project.slug ? suiteProjectId : null;
  const [timeZone, targetDate, effectiveNodes, publications, syncFreshness, otherProjects] = await Promise.all([
    // Review keeps its pinned frame; a real reader gets today in their own zone, as on the Project page.
    isDemoMode() ? null : readerTimeZone(),
    bigDayProjectId ? readProjectTargetDate(userId, bigDayProjectId) : null,
    getEffectiveNodesForWorkspace(workspace.slug),
    getOwnerAudiencePublications(workspace.slug),
    // Read-through freshness: the loader READS the persisted state; the
    // refresh itself is a client act (a render must not mutate).
    readSyncFreshness({
      timelineWorkspaceSlug: workspace.slug,
      timelineSlug: project.slug,
    }),
    otherProjectsFor(suiteProjectId),
  ]);
  const todayIso = timeZone ? calendarDateInTimeZone(now, timeZone) : PINNED_REVIEW_CALENDAR_FRAME.today;
  const projectNodes = effectiveNodes.filter((node) => node.projectSlug === project.slug);
  // One selection rule for the whole surface: the header, Preview and Share
  // all mean the same publication.
  const latestPublication = latestPublicationForProject(
    publications,
    project.slug,
    new Set(projectNodes.map((node) => node.id)),
  );
  const publication: SharePublicationSummary | null = latestPublication
    ? {
        id: latestPublication.id,
        label: latestPublication.label,
        state: latestPublication.state,
        activeShareCount: latestPublication.activeShareCount,
        timezone: latestPublication.timezone,
        divergedTitles: latestPublication.items
          .filter((item) => item.divergedAt !== null)
          .map((item) => item.title),
        publishedOn: latestPublication.publishedAt
          ? calendarDateInTimeZone(latestPublication.publishedAt, latestPublication.timezone)
          : null,
      }
    : null;

  const viewSwitch = (
    <TimelineTabs
      key="view-switch"
      current="project"
      allHref={allHref}
      project={{
        id: suiteProjectId ?? workspace.slug,
        name: workspace.name,
        monogram: monogramOf(workspace.name),
        href: buildTimelineProjectHref(project.slug, queryContext),
      }}
      sections={[
        {
          title: `Timelines in ${workspace.name}`,
          options: projectOptions.map((option) => ({
            key: `plan:${option.slug}`,
            name: option.name,
            href: buildTimelineProjectHref(option.slug, queryContext),
            current: option.slug === project.slug,
          })),
        },
        { title: "Other projects", options: otherProjects },
      ]}
    />
  );

  if (!editing) {
    const [{ settings: presentationSettings, updatedAt: settingsUpdatedAt }, followers] = await Promise.all([
      presentationFor(workspace.slug, project.slug),
      followersFor(userId, workspace.slug, latestPublication?.state === "published" ? latestPublication.id : null),
    ]);
    const dto = ownerProjectToTimelineDto({
      project,
      workspace,
      nodes: projectNodes,
      now,
      settings: {
        ownerDisplayLabel: null,
        ...(timeZone ? { readerTimeZone: timeZone } : {}),
        ...(targetDate ? { primaryDate: targetDate, bigDay: bigDaySettings(project.slug, workspace, presentationSettings?.presentation) } : {}),
      },
      presentationSettings,
      settingsUpdatedAt,
    });
    const shown = projectNodes.filter((node) => !node.hidden && node.audienceState !== "cancelled");
    const shared = Boolean(publication && publication.state === "published" && publication.activeShareCount > 0);
    return (
      <div data-timeline-module className="flex min-h-0 w-full flex-1 flex-col">
        <M4OwnerView
          dto={dto}
          options={{
            viewer: "owner",
            hiddenCount: projectNodes.filter((node) => node.hidden && node.audienceState !== "cancelled").length,
            undatedCount: shown.filter((node) => !node.targetDate).length,
            followers,
            shared,
          }}
          viewSwitch={viewSwitch}
          editHref={archived ? null : editHref}
          planSlug={project.slug}
          // Ask only on the Project's own plan, and only when its target date is
          // known to be unset: an unreadable date (undefined) must never ask.
          // Review passes nothing and asks on its fixtures.
          askFirstDate={isDemoMode() ? undefined : shouldAskFirstDate({ ownPlan: bigDayProjectId !== null, targetDate })}
          startInPreview={requested.view === "guest"}
          previewNote={
            shared
              ? "This is the plan as guests will see it. Your shared link updates when you publish changes."
              : "This is how guests will see the plan once you share it."
          }
          share={{
            workspaceSlug: workspace.slug,
            planName: project.name,
            todayIso,
            publication,
            manageHref,
            previewHref,
            canManage: workspace.ownerUserId === userId,
            canPublish: !archived,
          }}
        />
      </div>
    );
  }

  const { nodes: planNodes, bigDayKind, countedNodeId, initialDetails, finalNodeId, passedIsDone } = await detailsFor(
    workspace,
    project.slug,
    projectNodes,
    targetDate ?? null,
  );
  return (
    <div data-timeline-module className="flex min-h-0 w-full flex-1 flex-col">
      <PlanSurface
        initialNodes={planNodes}
        workspaceSlug={workspace.slug}
        projectSlug={project.slug}
        planName={project.name}
        suiteProjectName={workspace.name}
        suiteProjectId={suiteProjectId ?? workspace.slug}
        overviewHref={overviewHref}
        todayIso={todayIso}
        nowMs={now.getTime()}
        archived={archived}
        canManage={workspace.ownerUserId === userId}
        // ADR 0001 §5, exactly: existing links stay manageable and revocable;
        // new publishing is disabled. Revoke is the security control.
        canPublish={!archived}
        // Archived Projects do not refresh from Tasks, and review is a
        // read-only fixture boundary with no Tasks source behind it.
        autoSync={!archived && !isDemoMode()}
        reviewMode={isDemoMode()}
        freshness={
          syncFreshness
            ? {
                status: syncFreshness.status,
                lastSuccessAtMs: syncFreshness.lastSuccessAt?.getTime() ?? null,
                sourceCount: syncFreshness.sourceCount,
                importedCount: syncFreshness.importedCount,
                truncated: syncFreshness.truncated,
                errorCode: syncFreshness.errorCode,
              }
            : null
        }
        publication={publication}
        // What guests see: the same frozen page `/s/[token]` renders, from the
        // same publication, drawn read-only in the side column.
        guestPreview={latestPublication ? <GuestPreview publication={latestPublication} now={now} /> : null}
        previewHref={previewHref}
        manageHref={manageHref}
        tasksHref={tasksHref}
        openFirstPanel={openFirstPanel}
        viewSwitch={viewSwitch}
        doneHref={viewHref}
        initialDetails={initialDetails}
        finalNodeId={finalNodeId}
        countedNodeId={countedNodeId}
        healBigDay={!archived && workspace.ownerUserId === userId ? bigDayKind : null}
        passedIsDone={passedIsDone}
      />
    </div>
  );
}
