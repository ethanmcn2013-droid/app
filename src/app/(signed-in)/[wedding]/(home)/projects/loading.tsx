import { isActiveProjectV3Enabled } from "@/lib/projects/flags";
import { ProjectConsoleSkeleton } from "@/components/app/project/project-console-skeleton";
import { ProjectPageSkeleton } from "@/components/app/project/project-page-skeleton";
import { ToolStays } from "@/components/app/tool-stays";

/**
 * Loading skeleton for /app/project (v3). Mirrors the settled page so
 * nothing jumps when it arrives: the Projects index (title, its summary
 * line, the view and search controls, then the Console's tabs, figures and
 * rows) when the index renders, or, with the index off, the one
 * Project's overview, which is then the page.
 */
const BLOCK = "rounded-full bg-[var(--v3-sunken)]";

export default function ProjectOverviewLoading() {
  const withIndex = isActiveProjectV3Enabled();
  return (
    <div
      className="min-h-0 flex-1 overflow-auto bg-[var(--v3-canvas)] motion-safe:animate-pulse"
      role="status"
      aria-busy="true"
      aria-label="Loading projects"
    >
      <ToolStays />
      <div className={`mx-auto w-full max-w-[var(--v3-page-w)] px-4 pb-16 pt-5 md:px-[32px] md:pt-[28px]`}>
        {withIndex ? (
          <>
            <div className="mb-3 flex items-start justify-between gap-4 md:mb-5 md:items-end">
              <div className="space-y-3">
                <div className={`h-6 w-32 ${BLOCK}`} />
                <div className={`h-3 w-64 max-w-full ${BLOCK}`} />
              </div>
              <div className="flex gap-2">
                <div className="hidden h-[32px] w-[112px] rounded-[var(--v3-radius)] bg-[var(--v3-sunken)] md:block" />
                <div className="hidden h-[32px] w-[220px] rounded-[var(--v3-radius)] bg-[var(--v3-sunken)] md:block" />
                <div className="h-[36px] w-[118px] rounded-[var(--v3-radius)] bg-[var(--v3-sunken)] md:h-[32px] md:w-[124px]" />
              </div>
            </div>
            <ProjectConsoleSkeleton rows={2} />
          </>
        ) : (
          // Flag off, the overview is the page.
          <ProjectPageSkeleton />
        )}
      </div>
    </div>
  );
}
