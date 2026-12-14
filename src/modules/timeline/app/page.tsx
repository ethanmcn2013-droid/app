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
import { namesNoBigDay } from "@/modules/timeline/components/m4/m4-date-card-model";
import { getOwnerAudiencePublications } from "@/modules/timeline/server/audience-timeline";
import { master3Settings } from "@/modules/timeline/server/master3-settings";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { withProjectIdentities, withProjectIdentity, type IdentifiedWorkspace } from "@/modules/timeline/server/project-identity";
import { readProjectTargetDates } from "@/modules/timeline/server/sync/tasks-target-date";
import { loadProjectCatalogAction } from "@/server/actions/project-catalog";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { M4FirstDatePage } from "@/modules/timeline/components/m4/m4-first-date";
import { m4VariantOf } from "@/modules/timeline/components/m4/m4-model";
import { calendarDateInTimeZone } from "@/modules/timeline/lib/audience-timeline";
import { defaultAudienceKind, projectTypeOf } from "@/modules/timeline/lib/default-audience-kind";
import { getProjectOverviewData } from "@/server/actions/project-overview";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import {
  getCurrentWorkspace,
  requireUser,
  resolveTimelineContext,
} from "@/modules/timeline/server/auth";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
} from "@/modules/timeline/server/db/timeline-queries";
import { ConnectProjectForm } from "./_components/connect-project-form";
import { LiveLinks, type LiveLink } from "./_components/live-links";
import { OrphanTimelines } from "./_components/orphan-timelines";
import { listedTimelineWorkspaces } from "@/modules/timeline/server/orphan-timelines";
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
      >
        <OrphanTimelines userId={userId} />
      </M4Overview>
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

  const stored =
    resolvedContext?.workspace ?? (await getCurrentWorkspace(userId));
  const workspace = stored && (await withProjectIdentity(userId, stored));
  if (!workspace) {
    return (
      <IndexCard
        title="Your timelines will appear here"
        body="Create a project, then tell us the big day. Your timeline starts there, and you choose what guests see."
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

  const stillShared = workspace.ownerUserId === userId ? await liveLinksFor(workspace.slug) : [];

  // No plan yet. The day belongs to a Project, so a Timeline bound to none
  // has nothing to count to and is sent to Projects instead.
  if (!resolvedContext && !workspace.suiteWorkspaceId) {
    return (
      <IndexCard
        title={workspace.name}
        body="This timeline has no dates yet. Open the project to set its day."
      >
        <Link href="/app/project" className={styles.primary}>
          Open Projects
        </Link>
        {workspace.ownerUserId === userId && !isDemoMode() ? <ConnectProjectForm workspaceSlug={workspace.slug} /> : null}
        {stillShared.length > 0 ? <LiveLinks workspaceSlug={workspace.slug} links={stillShared} today={calendarDateInTimeZone(new Date(), await readerTimeZone())} /> : null}
      </IndexCard>
    );
  }

  // The same question the plan page asks. Saying the day makes the plan; a
  // target date the Project already has is offered, never assumed.
  const projectId = resolvedContext?.workspaceId ?? workspace.suiteWorkspaceId;
  const [targetDate, timeZone] = await Promise.all([
    projectId ? projectTargetDate(projectId) : null,
    // Today in the reader's own zone, as on the Project page; review keeps Dublin.
    isDemoMode() ? "Europe/Dublin" : readerTimeZone(),
  ]);
  const today = calendarDateInTimeZone(new Date(), timeZone);
  return (
    <div data-timeline-module className="flex min-h-0 w-full flex-1 flex-col">
      <M4FirstDatePage
        workspaceSlug={workspace.slug}
        projectName={workspace.name}
        variant={m4VariantOf({ audienceKind: defaultAudienceKind(projectTypeOf(workspace)) })}
        today={today}
        initialDate={targetDate}
        workspaceId={resolvedContext?.workspaceId}
        planningPeriodId={resolvedContext?.planningPeriodId ?? undefined}
        below={stillShared.length > 0 ? <LiveLinks workspaceSlug={workspace.slug} links={stillShared} today={today} /> : null}
      />
    </div>
  );
}

/**
 * The shared pages still live in a workspace. Read only where it has no
 * timeline, because everywhere else a timeline's own Share turns them off.
 */
async function liveLinksFor(workspaceSlug: string): Promise<LiveLink[]> {
  if (isDemoMode()) return [];
  try {
    return (await getOwnerAudiencePublications(workspaceSlug))
      .filter((page) => page.state === "published" && page.activeShareCount > 0)
      .map((page) => ({ publicationId: page.id, label: page.label, dateCount: page.items.length, sharedOn: page.publishedAt?.toISOString().slice(0, 10) ?? null }));
  } catch (error) {
    unstable_rethrow(error);
    return [];
  }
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
  let workspaces: IdentifiedWorkspace[] = [];
  try {
    workspaces = demo ? [demoWorkspace, weddingDemoWorkspace] : await withProjectIdentities(userId, await listedTimelineWorkspaces(userId));
  } catch {
    workspaces = [];
  }
  // Each Project's target date, in one read. Unreadable leaves every plan on
  // its last dated row, as before.
  const boundIds = demo ? [] : workspaces.flatMap((workspace) => workspace.suiteWorkspaceId ?? []);
  const [targetDates, timeZone] = await Promise.all([
    boundIds.length > 0 ? readProjectTargetDates(userId, boundIds) : null,
    demo ? null : readerTimeZone(),
  ]);
  const projects: OverviewProject[] = await Promise.all(
    workspaces.map(async (workspace) => {
      const suiteId = workspace.suiteWorkspaceId ?? null;
      // The review's state-coverage workspace has no suite id; it is addressed by slug.
      const contextId = suiteId ?? (demo ? workspace.slug : null);
      const [plans, nodes] = await Promise.all([
        getProjectsForWorkspace(workspace.slug).catch(() => []),
        getEffectiveNodesForWorkspace(workspace.slug).catch(() => []),
      ]);
      const bigDay = suiteId ? targetDates?.get(suiteId) : null;
      const bigDayPlan = bigDay ? primaryPlanSlug(plans, suiteId) : null;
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
            dto: ownerProjectToTimelineDto({ project: plan, workspace, nodes: planNodes, now, settings: { ownerDisplayLabel: null, ...(timeZone ? { readerTimeZone: timeZone } : {}), ...(bigDay && plan.slug === bigDayPlan ? { primaryDate: bigDay, bigDay: bigDaySettings(plan.slug, workspace, presentationSettings?.presentation) } : {}) }, presentationSettings }),
            hidden: planNodes.filter((node) => node.hidden && node.audienceState !== "cancelled").length,
            undated: shown.filter((node) => !node.targetDate).length,
            noBigDay: namesNoBigDay(planNodes, presentationSettings?.items ?? {}, bigDay && plan.slug === bigDayPlan ? { rowId: null, targetDate: bigDay } : null),
          };
        }),
      );
      const stillShared = plans.length === 0 ? await liveLinksFor(workspace.slug) : [];
      return {
        key: workspace.slug,
        name: workspace.name,
        monogram: monogramOf(workspace.name),
        tileId: suiteId ?? workspace.slug,
        active: Boolean(activeId && suiteId === activeId),
        overviewHref: suiteId ? `${PROJECT_PAGE_PATH}?${new URLSearchParams({ workspaceId: suiteId })}` : null,
        openHref: plans.length === 0 && suiteId ? `/app/timeline?${new URLSearchParams({ workspaceId: suiteId, open: "project" })}` : null,
        stillShared: stillShared.length > 0 ? <LiveLinks workspaceSlug={workspace.slug} links={stillShared} today={calendarDateInTimeZone(now, timeZone ?? "Europe/Dublin")} /> : null,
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
    const stored = context?.workspace ?? (await getCurrentWorkspace(userId));
    if (!stored) return null;
    const workspace = await withProjectIdentity(userId, stored);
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
