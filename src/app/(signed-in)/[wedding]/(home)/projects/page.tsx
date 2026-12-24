import { getProjectOverviewData } from "@/server/actions/project-overview";
import { ProjectsHub } from "@/components/app/project/projects-hub";
import { parseConsoleFilter, parseConsoleView } from "@/lib/projects/project-console";
import { loadProjectHub } from "@/server/projects/project-hub";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

// Inherited from the signed-in layout: force-dynamic
export const dynamic = "force-dynamic";

/**
 * Every Project the reader can open, from the wedding in the address
 * (ADR 0001, D-011; ADR 0002).
 *
 * The overview read and its controls receive that proved Project. The payload
 * check below is a final guard against mismatched content.
 */
export default async function ProjectsPage(props: WeddingPageProps) {
  const project = await openWedding({ page: "/projects", ...props });
  if (!project) return <ProjectUnavailable />;
  const { view, show } = await props.searchParams;
  const authorized = project.workspaceId;

  // The index of every Project the caller can open reads the same authorized
  // membership catalog as the chooser (null with Active Project V3 off, which
  // leaves the overview as the whole page). Read alongside the overview.
  const [data, hub] = await Promise.all([
    getProjectOverviewData(authorized),
    loadProjectHub(authorized),
  ]);

  // Refuse rather than render another Project's overview.
  if (data.workspaceId !== authorized) return <ProjectUnavailable />;

  return (
    <TasksRuntimePageMount projectId={authorized}>
      <ProjectsHub
        key={authorized}
        hub={hub}
        data={data}
        initialView={parseConsoleView(view)}
        initialFilter={parseConsoleFilter(show)}
      />
    </TasksRuntimePageMount>
  );
}
