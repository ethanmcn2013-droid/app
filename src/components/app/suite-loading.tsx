import { HomeOnItsWay } from "@/components/app/home/bento/home-wait";
import { ToolsWait } from "@/components/app/wedding/tools/tools-wait";
import { PendingWait } from "@/components/system/pending-wait";
import { GhostRows } from "@/components/tasks/skeletons";

/**
 * Product-neutral fallback for the shared authenticated frame. Product route
 * boundaries may provide richer loaders; this one must never identify a
 * sibling product incorrectly while the common access check resolves. Guests,
 * Money and Seating are told by their address, and wait on their own ground
 * from this first picture on, and so is Home, in Home's own shape.
 */
export function SuiteLoading() {
  // Loading-error v2: ghost rows in the page's geometry, while the sidebar's
  // lockup holds the wait. No pulsing dot: nothing loops.
  return (
    <main
      id="app-main-content"
      tabIndex={-1}
      aria-busy="true"
      className="min-h-0 min-w-0 flex-1 bg-[color:var(--v3-canvas)]"
    >
      <ToolsWait>
        <PendingWait label="Opening Signal Studio" />
        <HomeOnItsWay><GhostRows heading /></HomeOnItsWay>
      </ToolsWait>
    </main>
  );
}
