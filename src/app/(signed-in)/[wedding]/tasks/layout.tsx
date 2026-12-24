import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";
import type { WeddingParams } from "@/server/projects/wedding-route";

export const metadata = { title: "Tasks · Signal Studio" };

export default function TasksLayout({ children, params }: { children: React.ReactNode; params: WeddingParams }) {
  return <TasksRuntimeLayoutMount params={params}>{children}</TasksRuntimeLayoutMount>;
}
