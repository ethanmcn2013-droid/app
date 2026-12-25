"use client";

/**
 * The frame of the Timeline that is coming: one plan, or every one of them.
 *
 * ArrivalSettle used to ride beside it, but it always renders an inline
 * <script>, and React raises the dev overlay ("Encountered a script tag while
 * rendering React component") when a loading boundary renders one on a
 * client navigation. The shared fix belongs in
 * src/components/system/arrival-settle.tsx (render the script only before
 * hydration); until then this boundary stays script-free.
 */
import { useSearchParams } from "next/navigation";
import { ToolStays } from "@/components/app/tool-stays";
import AllTimelinesLoading from "@/modules/timeline/app/loading";
import PlanLoading from "@/modules/timeline/app/plan/[projectSlug]/loading";

export default function TimelineLoading() {
  const all = useSearchParams().get("scope") === "all";
  return (
    <>
      <ToolStays />
      {all ? <AllTimelinesLoading /> : <PlanLoading />}
    </>
  );
}
