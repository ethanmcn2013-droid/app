import { PROJECT_APP_PATH, PROJECT_PAGE_PATH } from "@/lib/product-urls";
import { redirect, unstable_rethrow } from "next/navigation";
import { TimelineTabs } from "@/components/app/portfolio/timeline-tabs";
import { WeddingLink } from "@/components/app/wedding-link";
import { monogramOf } from "@/lib/projects/project-chooser";
import { isDemoMode } from "@/lib/access-mode";
import { PINNED_REVIEW_CALENDAR_FRAME } from "@/lib/calendar-frame";
import type { AddressQuery } from "@/lib/projects/old-addresses";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { M4Overview, type OverviewProject } from "@/modules/timeline/components/m4/m4-overview";
import { ownerProjectToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { demoProjectPresentation, demoWorkspace, weddingDemoWorkspace } from "@/modules/timeline/lib/roadmap/demo-data";
import { namesNoBigDay } from "@/modules/timeline/components/m4/m4-date-card-model";
import { currentPublication } from "@/modules/timeline/app/audience/project-publications";
import { getOwnerAudiencePublications } from "@/modules/timeline/server/audience-timeline";
import { master3Settings } from "@/modules/timeline/server/master3-settings";
import { bigDaySettings, primaryPlanSlug } from "@/modules/timeline/server/big-day";
import { readerTimeZone } from "@/modules/timeline/server/reader-time-zone";
import { withProjectIdentities, type IdentifiedWorkspace } from "@/modules/timeline/server/project-identity";
import { readProjectTargetDates } from "@/modules/timeline/server/sync/tasks-target-date";
import { loadProjectCatalogAction } from "@/server/actions/project-catalog";
import { M4FirstDatePage } from "@/modules/timeline/components/m4/m4-first-date";
import { m4VariantOf } from "@/modules/timeline/components/m4/m4-model";
import { calendarDateInTimeZone } from "@/modules/timeline/lib/audience-timeline";
import { defaultAudienceKind, projectTypeOf } from "@/modules/timeline/lib/default-audience-kind";
import { getProjectOverviewData } from "@/server/actions/project-overview";
import { allTimelinesUrl, timelineLinks, timelineUrl } from "@/modules/timeline/lib/project-switcher-model";
import { requireUser } from "@/modules/timeline/server/auth";
import { openWeddingTimeline, type OpenTimeline } from "@/modules/timeline/server/open-timeline";
import {
  getEffectiveNodesForWorkspace,
  getProjectsForWorkspace,
} from "@/modules/timeline/server/db/timeline-queries";
import { ConnectProjectForm } from "./_components/connect-project-form";
import { LiveLinks, type LiveLink } from "./_components/live-links";
import { OrphanTimelines } from "./_components/orphan-timelines";
import { TimelinePlan } from "./plan/[projectSlug]/page";
import { listedTimelineWorkspaces } from "@/modules/timeline/server/orphan-timelines";
import styles from "./_components/timeline-index.module.css";

export const dynamic = "force-dynamic";

/**
 * A wedding's Timeline, at `/{wedding}/timeline`. Its own timeline is drawn
 * here, in place. With none yet, this asks for the day. `?scope=all` is every
 * timeline the reader runs, on one page.
 *
 * `?share=open` with no timeline named opens the one that is shared, which is
 * where the old "Shared pages" address goes.
 */
export default async function TimelineHome({ wedding, query }: { wedding: WeddingRef; query: AddressQuery }) {
  if (query.scope === "all") return <AllTimelines wedding={wedding} />;

  const timeline = await openWeddingTimeline(wedding.id);
  if (!timeline) return <UnavailableProjectContext />;
  const { userId, workspace, plans } = timeline;
  const [first] = plans;
  if (first) {
    if (query.share === "open") {
      const shared = await sharedPlanSlug(timeline);
      if (shared && shared !== first.slug) redirect(timelineUrl(wedding, shared, "share"));
    }
    return <TimelinePlan wedding={wedding} timeline={timeline} planSlug={first.slug} query={query} />;
  }

  // No plan yet: the same question the plan page asks. Saying the day makes
  // the plan; a target date the Project already has is offered, never assumed.
  const [stillShared, targetDate, timeZone] = await Promise.all([
    workspace.ownerUserId === userId ? liveLinksFor(workspace.slug) : [],
    projectTargetDate(wedding.id),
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
        below={stillShared.length > 0 ? <LiveLinks workspaceSlug={workspace.slug} links={stillShared} today={today} /> : null}
      />
    </div>
  );
}

/** Which of a wedding's timelines guests have, when the owner has more than one. Null is no better answer than the first. */
async function sharedPlanSlug({ userId, workspace, plans }: OpenTimeline): Promise<string | null> {
  if (plans.length < 2 || workspace.ownerUserId !== userId) return null;
  const live = (await getOwnerAudiencePublications(workspace.slug))
    .filter((page) => page.state === "published" && plans.some((plan) => plan.slug === page.projectSlug));
  return currentPublication(live)?.projectSlug ?? null;
}

async function AllTimelines({ wedding }: { wedding: WeddingRef }) {
  const own = await ownTimeline(wedding.id);
  const userId = own?.userId ?? (await requireUser());
  const projects = await loadOverview(userId, wedding);
  const hrefFor = timelineLinks(wedding, own?.plans ?? []);
  const name = own?.workspace.name ?? wedding.name ?? "Your project";
  return (
    <M4Overview
      projects={projects}
      sample={isDemoMode()}
      viewSwitch={
        <TimelineTabs
          current="all"
          allHref={allTimelinesUrl(wedding)}
          project={{ id: wedding.id, name, monogram: monogramOf(name), href: timelineUrl(wedding) }}
          sections={own ? [{ title: `Timelines in ${name}`, options: own.plans.map((plan) => ({ key: `plan:${plan.slug}`, name: plan.name, href: hrefFor(plan.slug) })) }] : []}
        />
      }
    >
      <OrphanTimelines userId={userId} />
    </M4Overview>
  );
}

/** The open wedding's own timeline, for the tab beside "All projects". One that won't open leaves the rest of the page as it is. */
async function ownTimeline(weddingId: string): Promise<OpenTimeline | null> {
  try {
    return await openWeddingTimeline(weddingId);
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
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

/**
 * All timelines: every Timeline the reader owns, each plan read through the
 * same DTO and model the plan page uses, plus catalog Projects that have no
 * Timeline yet. Reads only; nothing is provisioned from a render. The open
 * Project comes first.
 */
async function loadOverview(userId: string, wedding: WeddingRef): Promise<OverviewProject[]> {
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
      const ref = suiteId ? { id: suiteId, name: workspace.name } : null;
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
            href: ref ? timelineLinks(ref, plans)(plan.slug) : timelineUrl(wedding, plan.slug),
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
        active: suiteId === wedding.id,
        overviewHref: ref ? weddingUrl(ref, PROJECT_PAGE_PATH) : null,
        openHref: plans.length === 0 && ref ? timelineUrl(ref) : null,
        below: (
          <>
            {/* A timeline with no project and no dates has no page of its own, so it is connected from here. */}
            {plans.length === 0 && !ref && !demo ? <ConnectProjectForm workspaceSlug={workspace.slug} /> : null}
            {stillShared.length > 0 ? <LiveLinks workspaceSlug={workspace.slug} links={stillShared} today={calendarDateInTimeZone(now, timeZone ?? "Europe/Dublin")} /> : null}
          </>
        ),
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
            active: row.id === wedding.id,
            overviewHref: weddingUrl(row, PROJECT_PAGE_PATH),
            openHref: timelineUrl(row),
            plans: [],
          });
        }
      }
    } catch {
      // The catalog only adds Projects without a Timeline; a failure leaves the owned ones.
    }
  }
  return projects.sort((a, b) => Number(b.active) - Number(a.active));
}

/** The reader may open the project, but its timeline didn't answer or isn't theirs to set up. */
function UnavailableProjectContext() {
  return (
    <div data-timeline-module className={styles.page}>
      <section className={styles.card} aria-labelledby="timeline-index-title">
        <span className={styles.mark} aria-hidden="true">
          <svg width="20" height="20" viewBox="0 0 16 16" fill="none">
            <path d="M8 2.5 13.5 8 8 13.5 2.5 8Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        </span>
        <h1 id="timeline-index-title" className={styles.title}>
          That project is not available
        </h1>
        <p className={styles.body}>It may have been removed, or your access may have changed. Choose a project you can open.</p>
        <WeddingLink page={PROJECT_APP_PATH} className={styles.primary}>
          Open Projects
        </WeddingLink>
      </section>
    </div>
  );
}
