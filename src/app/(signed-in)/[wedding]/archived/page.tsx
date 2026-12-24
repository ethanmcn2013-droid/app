import { getArchivedTasks } from "@/server/db/queries";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { AppPageHeader } from "@/components/app/page-header";
import { ArchivedApp } from "@/components/app/archived/archived-app";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";

export default async function ArchivedPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/archived", ...props });
  if (!wedding) return <ProjectUnavailable />;
  // Content and runtime follow the same authorized Project.
  const tasks = await getArchivedTasks(wedding.workspaceId);
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <AppPageHeader />
      <ArchivedApp tasks={tasks} />
    </TasksRuntimePageMount>
  );
}
