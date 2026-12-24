import { getProjectOverviewData } from "@/server/actions/project-overview";
import { ProjectPageView } from "@/components/app/project/project-page-view";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { loadProjectPageFacts } from "@/server/projects/project-hub";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export const metadata = { title: "Project · Signal Studio" };

/**
 * One Project's own page (11 Dec 2026). Opening a Project from the list, the
 * sidebar or its menu lands here. The list of every Project is `/projects`.
 */
export default async function ProjectOwnPage(props: WeddingPageProps) {
  const project = await openWedding({ page: "/overview", ...props });
  if (!project) return <ProjectUnavailable />;

  const authorized = project.workspaceId;
  const [data, page] = await Promise.all([
    getProjectOverviewData(authorized),
    loadProjectPageFacts(authorized),
  ]);
  // Refuse rather than render another Project's overview.
  if (data.workspaceId !== authorized) return <ProjectUnavailable />;

  const today = page.today ?? data.todayIso ?? new Date().toISOString().slice(0, 10);

  return (
    <TasksRuntimePageMount projectId={authorized}>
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
