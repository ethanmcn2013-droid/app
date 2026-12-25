/**
 * /app/tasks/list loading boundary: the list's own columns as ghost rows,
 * so the first visit says what is coming rather than showing an empty table.
 * The sidebar lockup does the waiting (loading-error v2).
 */
import { ToolStays } from "@/components/app/tool-stays";
import { HeaderSkeleton, ListSkeleton } from "@/components/tasks/skeletons";
import { PendingWait } from "@/components/system/pending-wait";

export default function TasksListLoading() {
  return (
    <div className="flex h-full min-h-0 flex-col bg-[color:var(--v3-canvas)]" aria-busy="true">
      <ToolStays />
      <PendingWait label="Loading your tasks" />
      <div className="mx-auto w-full max-w-[var(--v3-page-w)]">
        <HeaderSkeleton />
      </div>
      <ListSkeleton />
    </div>
  );
}
