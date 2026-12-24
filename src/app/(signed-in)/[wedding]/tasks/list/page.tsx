import { HybridWorkspace } from "@/components/hybrid/hybrid-workspace";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { tasksViewCapabilities } from "../capabilities";

export const metadata = { title: "List · Tasks · Signal Studio" };

export default async function TasksListPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/tasks/list", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const { canEdit, canManage } = tasksViewCapabilities(wedding, await props.searchParams);
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <HybridWorkspace view="list" canEdit={canEdit} canManage={canManage} />
    </TasksRuntimePageMount>
  );
}
