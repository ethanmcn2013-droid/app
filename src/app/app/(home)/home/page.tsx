import { requireAppAccessTasks } from "@/server/app-access";
import { HomeBentoUnavailable, HomeBentoView } from "@/components/app/home/bento/home-bento-view";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { loadHomeBento } from "@/server/home/home-bento-read";
import { projectPageUrl } from "@/lib/projects/project-url";
import { PROJECT_APP_PATH } from "@/lib/product-urls";
import { loadHomeWedding } from "@/server/wedding/home-load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home · Signal Studio" };

/**
 * /app/home — the authenticated front door (20 October 2026).
 *
 * The launch countdown, done this week, a year of activity and four start
 * cards, across every Project the reader can open (`loadHomeBento`). The
 * Full Briefing was retired the same day; its old addresses redirect here.
 *
 * The chrome still names the reader's current Project: the same authorized
 * route decision every other page uses, never a guess from Home's figures.
 */
export default async function HomePage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAppAccessTasks();

  const params = (await searchParams) ?? {};
  const requested = typeof params.workspaceId === "string" ? params.workspaceId : null;
  const [model, route] = await Promise.all([loadHomeBento(), resolveProjectForRoute(requested)]);
  const project = route.kind === "ready" || route.kind === "archived" ? route.project : null;
  // "Set a target date" opens the current Project's own page with its date picker open.
  const targetHref = route.kind === "ready" ? `${projectPageUrl(route.workspaceId, route.name)}&set=target` : PROJECT_APP_PATH;
  // The open Project's wedding card, when it is a wedding. A failed read leaves Home as it was.
  const wedding = route.kind === "ready" ? await loadHomeWedding(route.workspaceId, route.name).catch(() => null) : null;

  return (
    <>
      <ActiveProjectRouteSync project={project} requestedProjectId={requested} />
      {model ? <HomeBentoView model={model} targetHref={targetHref} wedding={wedding} /> : <HomeBentoUnavailable />}
    </>
  );
}
