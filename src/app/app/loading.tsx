/**
 * /app loading boundary: the page's settled geometry as ghost rows, inside
 * the shell, while the sidebar's own lockup holds the wait.
 *
 * Spec: loading-error v2. No takeover and no spinner: the ring in the
 * lockup draws while the page is on its way and shuts when it lands.
 * Ghost rows fill every column so nothing reflows on arrival, and the
 * count line holds its place. After 5 s the wait is said once for
 * assistive tech; after 15 s the top bar names it ("Slow to answer ·
 * trying every 30 s") with Try again.
 *
 * ArrivalSettle still gives the surface that replaces this one whole-surface
 * opacity settle.
 */
import { ArrivalSettle } from "@/components/system/arrival-settle";
import { PendingWait } from "@/components/system/pending-wait";
import { GhostRows } from "@/components/tasks/skeletons";

export default function AppLoading() {
  return (
    <>
      <ArrivalSettle />
      <div className="flex h-full min-h-0 flex-col bg-[color:var(--v3-canvas)]" aria-busy="true">
        <PendingWait label="Loading" />
        <GhostRows heading />
      </div>
    </>
  );
}
