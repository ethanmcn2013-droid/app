import { getTasks, getWorkspaceName } from "@/server/db/queries";
import { PrintCalendar } from "@/components/app/print/print-calendar";
import { gatePrintProject, PrintRefusal } from "../print-project";
import type { WeddingPageProps } from "@/server/projects/wedding-route";
import { APP_LOCALE } from "@/lib/locale";

export default async function PrintCalendarPage(props: WeddingPageProps) {
  const gate = await gatePrintProject("/print/calendar", props);
  if (gate.kind === "refused") return <PrintRefusal />;
  const ws = gate.workspaceId;

  const [tasks, workspaceName] = await Promise.all([
    getTasks(ws),
    getWorkspaceName(ws),
  ]);

  const generatedAt = new Date().toLocaleDateString(APP_LOCALE, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <PrintCalendar
      tasks={tasks}
      workspaceName={workspaceName}
      generatedAt={generatedAt}
    />
  );
}
