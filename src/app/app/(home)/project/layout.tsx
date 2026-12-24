import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";

export const metadata = { title: "Projects · Signal Studio" };

export default function ProjectLayout({ children }: { children: React.ReactNode }) {
  return <TasksRuntimeLayoutMount>{children}</TasksRuntimeLayoutMount>;
}
