import { TasksRuntimeLayoutMount } from "@/components/app/tasks-runtime-mount";

export const metadata = { title: "Settings · Signal Studio" };

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  return <TasksRuntimeLayoutMount>{children}</TasksRuntimeLayoutMount>;
}
