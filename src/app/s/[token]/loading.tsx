import { M4Skeleton } from "@/modules/timeline/components/m4/m4-skeleton";

/**
 * The shared page while it resolves: Master 4's frame in quiet blocks, so the
 * page lands in the same places. No timeline data reaches this boundary.
 */
export default function SharedTimelineLoading() {
  return (
    <main role="status" aria-live="polite" aria-label="Loading timeline" className="min-h-dvh">
      <M4Skeleton />
    </main>
  );
}
