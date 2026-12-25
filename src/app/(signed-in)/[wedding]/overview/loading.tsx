import { ProjectPageSkeleton } from "@/components/app/project/project-page-skeleton";
import { ToolStays } from "@/components/app/tool-stays";

/** Loading skeleton for one Project's page. Mirrors its settled shape. */
export default function ProjectPageLoading() {
  return (
    <div
      className="min-h-0 flex-1 overflow-auto bg-[var(--v3-canvas)] motion-safe:animate-pulse"
      role="status"
      aria-busy="true"
      aria-label="Loading project"
    >
      <ToolStays />
      <div className="mx-auto w-full max-w-[var(--v3-page-w)] px-4 pb-16 pt-5 md:px-8 md:pt-[28px]">
        <ProjectPageSkeleton />
      </div>
    </div>
  );
}
