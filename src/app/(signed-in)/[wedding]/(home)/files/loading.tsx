/**
 * /app/files loading boundary. The shell is already on screen, so the wait
 * stays in the content column as a tracing of the settled page. No shimmer
 * and no invented names; static blocks satisfy reduced motion without a query.
 */
import { ToolStays } from "@/components/app/tool-stays";
import { ArrivalSettle } from "@/components/system/arrival-settle";
import { FilesSkeleton } from "@/components/app/files/files-skeleton";

export default function FilesLoading() {
  return (
    <>
      <ToolStays />
      <ArrivalSettle />
      <FilesSkeleton />
    </>
  );
}
