/**
 * Home's loading boundary: the settled page's own shape, in the places it is
 * going to have (HomeWait).
 *
 * ArrivalSettle rides beside it and gives the page that replaces it one
 * whole-surface opacity settle rather than a cut.
 */
import { HomeWait } from "@/components/app/home/bento/home-wait";
import { ToolStays } from "@/components/app/tool-stays";
import { ArrivalSettle } from "@/components/system/arrival-settle";
import { PendingWait } from "@/components/system/pending-wait";

export default function HomeLoading() {
  return (
    <>
      <ToolStays />
      <ArrivalSettle />
      <PendingWait label="Opening Home" />
      <HomeWait />
    </>
  );
}
