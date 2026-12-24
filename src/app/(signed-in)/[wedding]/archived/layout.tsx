import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";
import type { WeddingParams } from "@/server/projects/wedding-route";

export const metadata = { title: "Archived tasks · Signal Studio" };

export default function ArchivedLayout({ children, params }: { children: React.ReactNode; params: WeddingParams }) {
  return <TasksRuntimeLayoutMount params={params}>{children}</TasksRuntimeLayoutMount>;
}
