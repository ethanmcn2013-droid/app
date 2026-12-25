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
 *
 * Guests, Money and Seating stand on a ground of their own, so the wait for
 * one of them is that ground (ToolsWait). This is the only one they have:
 * tools-ahead.ts says why. Home has a shape of its own, and stands in that
 * (HomeOnItsWay).
 */
import { HomeOnItsWay } from "@/components/app/home/bento/home-wait";
import { ToolsWait } from "@/components/app/wedding/tools/tools-wait";
import { ArrivalSettle } from "@/components/system/arrival-settle";
import { PendingWait } from "@/components/system/pending-wait";
import { GhostRows } from "@/components/tasks/skeletons";

export default function AppLoading() {
  return (
    <ToolsWait>
      <ArrivalSettle />
      <div className="flex h-full min-h-0 flex-col bg-[color:var(--v3-canvas)]" aria-busy="true">
        <PendingWait label="Loading" />
        <HomeOnItsWay><GhostRows heading /></HomeOnItsWay>
      </div>
    </ToolsWait>
  );
}
