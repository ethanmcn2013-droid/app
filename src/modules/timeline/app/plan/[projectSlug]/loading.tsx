/**
 * Loading boundary for /app/timeline/[projectSlug]: Master 4's own frame, so
 * the page arrives in the place its blocks already held. Server Component,
 * zero client JS; only the status line is announced.
 */
import { M4Skeleton } from "@/modules/timeline/components/m4/m4-skeleton";

export default function PlanLoading() {
  return (
    <div data-timeline-module role="status" aria-live="polite">
      <M4Skeleton viewer="owner" />
    </div>
  );
}
