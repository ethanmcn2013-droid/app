import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import {
  loadAnalyticsProjects,
  loadPortfolioAnalytics,
  loadProjectAnalytics,
  loadProjectStanding,
} from "@/server/projects/project-analytics";
import { loadAnalyticsWall } from "@/server/projects/project-analytics-wall";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { AnalyticsView, parseAnalyticsPart } from "@/components/app/analytics/analytics-view";
import { parseAnalyticsRange, type ProjectAnalytics } from "@/lib/projects/project-analytics";
import { parseQuestion, type ProjectStanding } from "@/lib/projects/project-analytics-questions";
import { parseWallSort } from "@/lib/projects/project-analytics-wall";
import { isActiveProjectV3Enabled } from "@/lib/projects/flags";
import type { ProjectCardStats } from "@/lib/projects/project-hub";

export const dynamic = "force-dynamic";
export const metadata = { title: "Analytics · Signal Studio" };

/** The open Project's card figures, from the calculation already on the page. */
function cardStats(analytics: ProjectAnalytics, standing: ProjectStanding): ProjectCardStats {
  return {
    status: standing.status,
    targetDate: standing.targetDate,
    purpose: null,
    total: analytics.status.reduce((sum, row) => sum + row.count, 0),
    complete: analytics.status.filter((row) => row.isDone).reduce((sum, row) => sum + row.count, 0),
    overdue: analytics.overdue.count,
  };
}

/**
 * Plain questions answered from real tasks (`?ask=`), for the wedding in the
 * address or across every Project the reader can open (`?scope=all`), and a
 * card per Project (`?view=projects`). Nothing is read before the wedding is
 * proved, and the wider scope reads only Projects from the reader's own
 * membership catalog.
 */
export default async function AnalyticsPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const open = await openWedding({ page: "/analytics", ...props });
  if (!open) return <ProjectUnavailable />;
  const params = await props.searchParams;
  const one = (key: string) => (typeof params[key] === "string" ? (params[key] as string) : null);
  const range = parseAnalyticsRange(one("range"));

  const everyProject = isActiveProjectV3Enabled();
  const projects = everyProject ? await loadAnalyticsProjects() : null;
  const part = projects ? parseAnalyticsPart(one("view")) : "ask";
  const wantsAll = projects !== null && one("scope") === "all";
  const portfolio = wantsAll ? await loadPortfolioAnalytics(range) : null;
  const shared = {
    wedding: open.project,
    projects: projects ?? [],
    part,
    ask: parseQuestion(one("ask")),
    sort: parseWallSort(one("sort")),
    everyProject: projects !== null,
  };

  if (portfolio) {
    const standing = await loadProjectStanding(open.workspaceId);
    const wall = await loadAnalyticsWall({ id: open.workspaceId, stats: cardStats(portfolio.analytics, standing) });
    return <>
      <ActiveProjectRouteSync project={open.project} />
      <AnalyticsView {...shared} scope={{ kind: "all" }} analytics={portfolio.analytics} wall={wall} />
    </>;
  }

  const [analytics, standing] = await Promise.all([
    loadProjectAnalytics(open.workspaceId, range),
    loadProjectStanding(open.workspaceId),
  ]);
  const wall = part === "projects"
    ? await loadAnalyticsWall({ id: open.workspaceId, stats: cardStats(analytics, standing) })
    : null;
  return <>
    <ActiveProjectRouteSync project={open.project} />
    <AnalyticsView
      {...shared}
      scope={{ kind: "one", projectId: open.workspaceId, name: open.name, standing }}
      analytics={analytics}
      wall={wall}
    />
  </>;
}
