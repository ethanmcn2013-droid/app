import { CompletionSummary } from "@/components/app/project/summary/completion-summary";
import { PrintOnOpen } from "@/components/app/project/summary/print-on-open";
import { loadCompletionSummary } from "@/server/projects/completion-summary";
import { gatePrintProject, PrintRefusal, type PrintSearchParams } from "../print-project";

/**
 * The Summary as a PDF: the shared print gate, the print chrome and the
 * browser's own Save as PDF. It opens the print dialog once, on arrival.
 */
export default async function PrintSummaryPage({ searchParams }: { searchParams: PrintSearchParams }) {
  const gate = await gatePrintProject("/print/summary", searchParams);
  if (gate.kind === "refused") return <PrintRefusal />;
  const view = await loadCompletionSummary(gate.workspaceId);
  if (!view || view.completions.length === 0) return <PrintRefusal />;
  return (
    <>
      <CompletionSummary view={view} variant="print" />
      <PrintOnOpen />
    </>
  );
}
