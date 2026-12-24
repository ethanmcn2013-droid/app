import { HybridWorkspace } from "@/components/hybrid/hybrid-workspace";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { tasksViewCapabilities } from "../capabilities";

export const metadata = { title: "Calendar · Tasks · Signal Studio" };

export default async function TasksCalendarPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/tasks/calendar", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const { canEdit, canManage } = tasksViewCapabilities(wedding, await props.searchParams);
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <HybridWorkspace view="calendar" canEdit={canEdit} canManage={canManage} />
    </TasksRuntimePageMount>
  );
}
