/**
 * Home's loading boundary. A wedding's Home comes in one change (HomeComing),
 * and the Home from before waits in its own shape, in the places it is going to
 * have.
 *
 * ArrivalSettle rides beside it and gives the page that replaces it one
 * whole-surface opacity settle rather than a cut.
 */
import { HomeComing } from "@/components/app/home/bento/home-wait";
import { ToolStays } from "@/components/app/tool-stays";
import { ArrivalSettle } from "@/components/system/arrival-settle";
import { PendingWait } from "@/components/system/pending-wait";

export default function HomeLoading() {
  return (
    <>
      <ToolStays />
      <ArrivalSettle />
      <PendingWait label="Opening Home" />
      <HomeComing />
    </>
  );
}
