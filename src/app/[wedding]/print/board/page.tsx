import { getTasks, getWorkspaceName } from "@/server/db/queries";
import { getColumnConfig } from "@/server/actions/board";
import { publicBoardColumns } from "@/lib/public-board-lanes";
import { PrintBoard } from "@/components/app/print/print-board";
import { gatePrintProject, PrintRefusal } from "../print-project";
import type { WeddingPageProps } from "@/server/projects/wedding-route";
import { APP_LOCALE } from "@/lib/locale";

export default async function PrintBoardPage(props: WeddingPageProps) {
  const gate = await gatePrintProject("/print/board", props);
  if (gate.kind === "refused") return <PrintRefusal />;
  const ws = gate.workspaceId;

  const [tasks, workspaceName, columnConfig] = await Promise.all([
    getTasks(ws),
    getWorkspaceName(ws),
    getColumnConfig(ws),
  ]);
  const columns = publicBoardColumns(columnConfig, tasks);

  const generatedAt = new Date().toLocaleDateString(APP_LOCALE, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  return (
    <PrintBoard
      columns={columns}
      tasks={tasks}
      workspaceName={workspaceName}
      generatedAt={generatedAt}
    />
  );
}
