import { redirect } from "next/navigation";
import { getProjectOverviewData } from "@/server/actions/project-overview";
import { ProjectsFirstRun } from "@/components/app/project/projects-first-run";
import { ProjectPageView } from "@/components/app/project/project-page-view";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { loadProjectPageFacts } from "@/server/projects/project-hub";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { projectPageUrl } from "@/lib/projects/project-url";

export const dynamic = "force-dynamic";
export const metadata = { title: "Project · Signal Studio" };

/**
 * /app/project/overview — one Project's own page (11 Dec 2026).
 *
 * Opening a Project from the list, the sidebar or its menu lands here. The
 * list of every Project stays at `/app/project`.
 *
 * Same route contract as the list (ADR 0001 §4, D-022): `workspaceId` is
 * resolved and authorized against a fresh membership query before anything
 * is read; a bare entry replace-redirects to the canonical URL naming the
 * Project the caller has open; the overview read is checked against the
 * authorized Project; and the runtime mounts with this page's own
 * `searchParams`, so chrome and content follow the URL together. That last
 * part is also what lets the guarded Active Project switch, which lands
 * here, verify itself and finish.
 */
export default async function ProjectOwnPage({
  searchParams,
}: {
  searchParams: Promise<{ workspaceId?: string | string[] }>;
}) {
  const { workspaceId } = await searchParams;
  const project = await resolveProjectForRoute(workspaceId);

  if (project.kind === "unavailable") return <ProjectUnavailable />;
  if (project.kind === "empty") return <ProjectsFirstRun />;

  const authorized = project.workspaceId;
  // `redirect` throws Next's control-flow exception; it stays outside any
  // try/catch, deliberately.
  if (project.kind === "ready" && project.canonicalRedirectTo !== null) {
    redirect(projectPageUrl(project.canonicalRedirectTo));
  }

  const [data, page] = await Promise.all([
    getProjectOverviewData(authorized),
    loadProjectPageFacts(authorized),
  ]);
  // Refuse rather than render another Project's overview.
  if (data.workspaceId !== authorized) return <ProjectUnavailable />;

  const today = page.today ?? data.todayIso ?? new Date().toISOString().slice(0, 10);

  return (
    <TasksRuntimePageMount searchParams={searchParams}>
      <ProjectPageView
        key={authorized}
        data={data}
        row={page.row}
        colorIndex={page.colorIndex}
        facts={page.facts}
        today={today}
        archived={project.kind === "archived"}
      />
    </TasksRuntimePageMount>
  );
}
