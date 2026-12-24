import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";
import type { WeddingParams } from "@/server/projects/wedding-route";

export default function MyTasksLayout({ children, params }: { children: React.ReactNode; params: WeddingParams }) {
  return <TasksRuntimeLayoutMount params={params}>{children}</TasksRuntimeLayoutMount>;
}
