import { CompletionSummary } from "@/components/app/project/summary/completion-summary";
import { PrintOnOpen } from "@/components/app/project/summary/print-on-open";
import { loadCompletionSummary } from "@/server/projects/completion-summary";
import { gatePrintProject, PrintRefusal } from "../print-project";
import type { WeddingPageProps } from "@/server/projects/wedding-route";

/**
 * The Summary as a PDF: the shared print gate, the print chrome and the
 * browser's own Save as PDF. It opens the print dialog once, on arrival.
 */
export default async function PrintSummaryPage(props: WeddingPageProps) {
  const gate = await gatePrintProject("/print/summary", props);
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
