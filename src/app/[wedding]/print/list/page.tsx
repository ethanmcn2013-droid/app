import { getTasks, getWorkspaceName } from "@/server/db/queries";
import { PrintList } from "@/components/app/print/print-list";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { gatePrintProject, PrintRefusal } from "../print-project";
import type { WeddingPageProps } from "@/server/projects/wedding-route";
import { APP_LOCALE } from "@/lib/locale";

export default async function PrintListPage(props: WeddingPageProps) {
  const gate = await gatePrintProject("/print/list", props);
  if (gate.kind === "refused") return <PrintRefusal />;
  const ws = gate.workspaceId;

  const [tasks, workspaceName, columnConfig] = await Promise.all([
    getTasks(ws),
    getWorkspaceName(ws),
    readWorkspaceColumnConfig(ws),
  ]);

  const generatedAt = new Date().toLocaleDateString(APP_LOCALE, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <PrintList
      tasks={tasks}
      workspaceName={workspaceName}
      generatedAt={generatedAt}
      columnConfig={columnConfig}
    />
  );
}
