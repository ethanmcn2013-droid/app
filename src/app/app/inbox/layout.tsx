import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";

export const metadata = { title: "Inbox · Signal Studio" };

export default function InboxLayout({ children }: { children: React.ReactNode }) {
  return <TasksRuntimeLayoutMount>{children}</TasksRuntimeLayoutMount>;
}
