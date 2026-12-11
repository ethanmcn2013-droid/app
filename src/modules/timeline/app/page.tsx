import { PROJECT_PAGE_PATH } from "@/lib/product-urls";
import Link from "next/link";
import { redirect, unstable_rethrow } from "next/navigation";
import { TimelineTabs, type SwitcherOption, type TimelineTabProject } from "@/components/app/portfolio/timeline-tabs";
import { monogramOf } from "@/lib/projects/project-chooser";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import { M4Overview, type OverviewProject } from "@/modules/timeline/components/m4/m4-overview";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { demoProjectPresentation, demoWorkspace, weddingDemoWorkspace } from "@/modules/timeline/lib/roadmap/demo-data";
import { master3Settings } from "@/modules/timeline/server/master3-settings";
import type { Workspace } from "@/modules/timeline/server/db/timeline-schema";
import { loadProjectCatalogAction } from "@/server/actions/project-catalog";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { StartPlanButton } from "@/modules/timeline/app/_components/start-plan-button";
import { getProjectOverviewData } from "@/server/actions/project-overview";
import { formatLongDay } from "@/lib/home/home-words";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import {
  getCurrentWorkspace,
  requireUser,
  resolveTimelineContext,
} from "@/modules/timeline/server/auth";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
  getWorkspacesForUser,
} from "@/modules/timeline/server/db/timeline-queries";
import styles from "./_components/timeline-index.module.css";

export const metadata = { title: "Timeline · Signal Studio" };
export const dynamic = "force-dynamic";

export type TimelineIndexSearchParams = {
  workspaceId?: string;
  planningPeriodId?: string;
  project?: string;
  projectSlug?: string;
  mode?: string;
  /** `project`: open this Project's primary plan (All projects rows use it). */
  open?: string;
  zoom?: string;
  group?: string;
  sort?: string;
  /** Status filter chips: `at-risk,on-track,…`. Parsed by `parseStatusFilter`. */
  status?: string;
  /** Combined timeline: `<projectId>,<projectId>`. Parsed by `parseCombined`. */
  with?: string;
};

/**
 * The Timeline index.
 *
 * With Active Project V3 on, a bare `/app/timeline` (or one carrying only the
 * sidebar's `?workspaceId=`) is **All projects**: every Project on one time
 * scale. Every request that names a plan keeps today's behaviour and
 * redirects into it: `?open=project` (what an All projects row emits),
 * `?project=`, `?projectSlug=` and the Milestones deep link `?mode=edit`. So
 * does everything when V3 is off or the portfolio read returns null.
 */
export default async function TimelineOwnerHome({
  searchParams,
}: {
  searchParams: Promise<TimelineIndexSearchParams>;
}) {
  const userId = await requireUser();
  const requested = await searchParams;
  const requestedWorkspaceId = requested.workspaceId?.trim();
  const namesAPlan =
    requested.open === "project" ||
    Boolean(requested.project?.trim()) ||
    Boolean(requested.projectSlug?.trim()) ||
    requested.mode === "edit";

  if (!namesAPlan) {
    const overview = await loadOverview(userId, requestedWorkspaceId);
    const last = await lastPlanFor(userId, requestedWorkspaceId ?? overview.activeId ?? undefined, requested.planningPeriodId?.trim());
    return (
      <M4Overview
        projects={overview.projects}
        sample={isDemoMode()}
        viewSwitch={
          <TimelineTabs
            current="all"
            allHref={requestedWorkspaceId ? `/app/timeline?${new URLSearchParams({ workspaceId: requestedWorkspaceId })}` : "/app/timeline"}
            project={last?.project ?? null}
            sections={last ? [{ title: `Timelines in ${last.project.name}`, options: last.plans }] : []}
          />
        }
      />
    );
  }

  // A bare request names no Project: keep the one the reader has open (the
  // active-Project cookie, through the same route boundary every page uses)
  // rather than falling back to whichever Timeline sorts first.
  const activeId = requestedWorkspaceId ? null : await activeProjectId();
  const contextId = requestedWorkspaceId ?? activeId;
  const resolvedContext = contextId
    ? await resolveTimelineContext(
        userId,
        contextId,
        requested.planningPeriodId?.trim(),
      )
    : null;

  if (requestedWorkspaceId && !resolvedContext) {
    return <UnavailableProjectContext />;
  }

  const workspace =
    resolvedContext?.workspace ?? (await getCurrentWorkspace(userId));
  if (!workspace) {
    return (
      <IndexCard
        title="Your timelines will appear here"
        body="Create a project first. Tasks you mark as milestones become a private timeline you shape here before anything is shared."
      >
        <Link href="/app/project" className={styles.primary}>
          Open Projects
        </Link>
      </IndexCard>
    );
  }

  const projects = await getProjectsForWorkspace(workspace.slug);
  const requestedProjectSlug =
    requested.projectSlug?.trim() ?? requested.project?.trim();
  const project =
    projects.find((candidate) => candidate.slug === requestedProjectSlug) ??
    projects[0];
  if (project) {
    // Redirect, not a direct call: the [projectSlug] segment's own loading
    // boundary and metadata only run at the canonical address. The path comes
    // from the module's own URL helper (docs/SUITE_URL_AND_NAMING_CONTRACT.md),
    // and `mode` rides along so a Milestones deep link still opens the first
    // milestone's panel.
    redirect(
      buildTimelineProjectHref(project.slug, {
        workspaceId: resolvedContext?.workspaceId,
        planningPeriodId: resolvedContext?.planningPeriodId,
        mode: requested.mode === "edit" ? "edit" : null,
      }),
    );
  }

  // No plan yet. The Project already has a name, so it is never asked for
  // again: one button starts the plan from it (live QA, 11 Dec 2026).
  const targetDate = resolvedContext ? await projectTargetDate(resolvedContext.workspaceId) : null;

  return (
    <IndexCard
      title={workspace.name}
      body={
        targetDate
          ? `This project has no plan yet. Start one and add the milestones on the way to ${formatLongDay(targetDate)}, its target date.`
          : "This project has no plan yet. Start one and add the milestones that matter, with a date for each."
      }
    >
      <StartPlanButton
        workspaceSlug={workspace.slug}
        projectName={workspace.name}
        workspaceId={resolvedContext?.workspaceId}
        planningPeriodId={resolvedContext?.planningPeriodId ?? undefined}
      />
    </IndexCard>
  );
}

/** The Project's target date (`YYYY-MM-DD`), or null when unset or unreadable. */
async function projectTargetDate(projectId: string): Promise<string | null> {
  try {
    const data = await getProjectOverviewData(projectId);
    return data.workspaceId === projectId && data.targetDate ? data.targetDate.slice(0, 10) : null;
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

/** The Project the reader has open, from the active-Project cookie. Null when there is none or it cannot be proved. */
async function activeProjectId(): Promise<string | null> {
  try {
    const decision = await resolveProjectForRoute(undefined);
    return decision.kind === "ready" ? decision.workspaceId : null;
  } catch {
    return null;
  }
}

/**
 * All timelines: every Timeline the reader owns, each plan read through the
 * same DTO and model the plan page uses, plus catalog Projects that have no
 * Timeline yet. Reads only; nothing is provisioned from a render. The open
 * Project comes first.
 */
async function loadOverview(userId: string, requestedWorkspaceId: string | undefined): Promise<{ projects: OverviewProject[]; activeId: string | null }> {
  const activeId = requestedWorkspaceId ?? (await activeProjectId());
  const demo = isDemoMode();
  const now = demo ? new Date(PINNED_REVIEW_CALENDAR_FRAME.nowIso) : new Date();
  let workspaces: Workspace[] = [];
  try {
    workspaces = demo ? [demoWorkspace, weddingDemoWorkspace] : await getWorkspacesForUser(userId);
  } catch {
    workspaces = [];
  }
  const projects: OverviewProject[] = await Promise.all(
    workspaces.map(async (workspace) => {
      const suiteId = workspace.suiteWorkspaceId ?? null;
      // The review's state-coverage workspace has no suite id; it is addressed by slug.
      const contextId = suiteId ?? (demo ? workspace.slug : null);
      const [plans, nodes] = await Promise.all([
        getProjectsForWorkspace(workspace.slug).catch(() => []),
        getEffectiveNodesForWorkspace(workspace.slug).catch(() => []),
      ]);
      const planRows = await Promise.all(
        plans.map(async (plan) => {
          const planNodes = nodes.filter((node) => node.projectSlug === plan.slug);
          let presentationSettings = demo ? demoProjectPresentation(plan.slug) : undefined;
          if (!demo) {
            try {
              presentationSettings = await master3Settings.project(workspace.slug, plan.slug);
            } catch {
              presentationSettings = undefined;
            }
          }
          const shown = planNodes.filter((node) => !node.hidden && node.audienceState !== "cancelled");
          return {
            key: `${workspace.slug}:${plan.slug}`,
            href: buildTimelineProjectHref(plan.slug, { workspaceId: contextId ?? undefined }),
            dto: ownerProjectToTimelineDto({ project: plan, workspace, nodes: planNodes, now, settings: { ownerDisplayLabel: null }, presentationSettings }),
            hidden: planNodes.filter((node) => node.hidden && node.audienceState !== "cancelled").length,
            undated: shown.filter((node) => !node.targetDate).length,
          };
        }),
      );
      return {
        key: workspace.slug,
        name: workspace.name,
        monogram: monogramOf(workspace.name),
        tileId: suiteId ?? workspace.slug,
        active: Boolean(activeId && suiteId === activeId),
        overviewHref: suiteId ? `${PROJECT_PAGE_PATH}?${new URLSearchParams({ workspaceId: suiteId })}` : null,
        openHref: null,
        plans: planRows,
      };
    }),
  );
  // Catalog Projects with no Timeline yet still appear, with a way in.
  if (!demo) {
    try {
      const catalog = await loadProjectCatalogAction();
      if (catalog.ok) {
        const known = new Set(workspaces.map((workspace) => workspace.suiteWorkspaceId).filter(Boolean));
        for (const row of catalog.catalog.rows) {
          if (row.archived || !row.selectable || known.has(row.id)) continue;
          projects.push({
            key: `catalog:${row.id}`,
            name: row.name,
            monogram: row.monogram,
            tileId: row.id,
            active: row.id === activeId,
            overviewHref: `${PROJECT_PAGE_PATH}?${new URLSearchParams({ workspaceId: row.id })}`,
            openHref: `/app/timeline?${new URLSearchParams({ workspaceId: row.id, open: "project" })}`,
            plans: [],
          });
        }
      }
    } catch {
      // The catalog only adds Projects without a Timeline; a failure leaves the owned ones.
    }
  }
  projects.sort((a, b) => Number(b.active) - Number(a.active));
  return { projects, activeId };
}

/**
 * What the second tab names on All projects: the Project the reader was last
 * in (the sidebar's `?workspaceId=`, else their current one), where its tab
 * goes (its first plan), and its plans for the switcher. Everything comes
 * from the reader's own authorized context; a failure leaves "One project".
 */
async function lastPlanFor(
  userId: string,
  workspaceId: string | undefined,
  planningPeriodId: string | undefined,
): Promise<{ project: TimelineTabProject; plans: SwitcherOption[] } | null> {
  try {
    const context = workspaceId ? await resolveTimelineContext(userId, workspaceId, planningPeriodId) : null;
    const workspace = context?.workspace ?? (await getCurrentWorkspace(userId));
    if (!workspace) return null;
    const plans = await getProjectsForWorkspace(workspace.slug);
    const [first] = plans;
    if (!first) return null;
    const hrefFor = (slug: string) =>
      buildTimelineProjectHref(slug, {
        workspaceId: context?.workspaceId,
        planningPeriodId: context?.planningPeriodId,
      });
    return {
      project: {
        id: context?.workspaceId ?? workspace.suiteWorkspaceId ?? workspace.slug,
        name: workspace.name,
        monogram: monogramOf(workspace.name),
        href: hrefFor(first.slug),
      },
      plans: plans.map((plan) => ({ key: `plan:${plan.slug}`, name: plan.name, href: hrefFor(plan.slug) })),
    };
  } catch {
    return null;
  }
}

function IndexCard({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <div data-timeline-module className={styles.page}>
      <section className={styles.card} aria-labelledby="timeline-index-title">
        <span className={styles.mark} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
            <path d="M8 2.5 13.5 8 8 13.5 2.5 8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </span>
        <h1 id="timeline-index-title" className={styles.title}>
          {title}
        </h1>
        <p className={styles.body}>{body}</p>
        {children}
      </section>
    </div>
  );
}

function UnavailableProjectContext() {
  return (
    <IndexCard
      title="That project is not available"
      body="It may have been removed, or your access may have changed. Choose a project you can open."
    >
      <Link href="/app/project" className={styles.primary}>
        Open Projects
      </Link>
    </IndexCard>
  );
}
