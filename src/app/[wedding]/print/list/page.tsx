import { getTasks } from "@/server/db/queries";
import { PrintList } from "@/components/app/print/print-list";
import { readWorkspaceColumnConfig } from "@/server/db/board-config-read";
import { gatePrintProject, PrintRefusal } from "../print-project";
import type { WeddingPageProps } from "@/server/projects/wedding-route";
import { APP_LOCALE } from "@/lib/locale";

export default async function PrintListPage(props: WeddingPageProps) {
  const gate = await gatePrintProject("/print/list", props);
  if (gate.kind === "refused") return <PrintRefusal />;
  const ws = gate.workspaceId;

  const [tasks, columnConfig] = await Promise.all([
    getTasks(ws),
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
      workspaceName={gate.name}
      generatedAt={generatedAt}
      columnConfig={columnConfig}
    />
  );
}
