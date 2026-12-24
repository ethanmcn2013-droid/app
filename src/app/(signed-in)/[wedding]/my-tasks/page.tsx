import { MyWeekApp } from "@/components/app/my-week/my-week-app";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";

export const metadata = { title: "My tasks · Signal Studio" };

export default async function MyTasksPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/my-tasks", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const { manageProject, createOrEditTasks } = wedding.project.capabilities;
  // MyWeekApp reads the runtime's own task state, so chrome and content move
  // together (D-022). It renders the page header itself: the description and
  // the filter in the header's action slot come from that same task state.
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <MyWeekApp canSetUpProject={manageProject && createOrEditTasks} />
    </TasksRuntimePageMount>
  );
}
