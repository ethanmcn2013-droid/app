import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { CompletionSummary } from "@/components/app/project/summary/completion-summary";
import { loadCompletionSummary } from "@/server/projects/completion-summary";
import { withActiveProject } from "@/lib/projects/project-url";
import type { ProjectId } from "@/lib/projects/project-ref";
import styles from "@/components/app/project/summary/summary-page.module.css";

export const dynamic = "force-dynamic";

/**
 * /app/projects/[id]/summary: the permanent record of a Project's
 * completions (Project Finale, slice 6). The finale's "See the summary" and
 * the Completed group in Projects both land here. Needs `open`; anything else
 * gets the one neutral refusal.
 */
export default async function ProjectSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const view = await loadCompletionSummary(decodeURIComponent(id));
  if (!view) return <ProjectUnavailable />;
  const projectId = view.projectId as ProjectId;
  return (
    <TasksRuntimePageMount searchParams={Promise.resolve({ workspaceId: projectId })}>
      <div className={`${styles.page} thin-scroll`}>
        <div className="mx-auto w-full max-w-[var(--v3-page-w)] px-4 md:px-8">
          <CompletionSummary
            view={view}
            boardHref={withActiveProject("/app/tasks", projectId)}
            pdfHref={withActiveProject("/print/summary", projectId)}
          />
        </div>
      </div>
    </TasksRuntimePageMount>
  );
}
