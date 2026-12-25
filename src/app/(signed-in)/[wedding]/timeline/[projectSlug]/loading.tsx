import { ToolStays } from "@/components/app/tool-stays";
import PlanLoading from "@/modules/timeline/app/plan/[projectSlug]/loading";

export default function TimelinePlanLoading() {
  return (
    <>
      <ToolStays />
      <PlanLoading />
    </>
  );
}
