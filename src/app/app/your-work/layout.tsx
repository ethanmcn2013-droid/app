import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";

export const metadata = { title: "Your work · Signal Studio" };

export default function YourWorkLayout({ children }: { children: React.ReactNode }) {
  return <TasksRuntimeLayoutMount>{children}</TasksRuntimeLayoutMount>;
}
