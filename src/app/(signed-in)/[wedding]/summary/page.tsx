import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { CompletionSummary } from "@/components/app/project/summary/completion-summary";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { loadCompletionSummary } from "@/server/projects/completion-summary";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import styles from "@/components/app/project/summary/summary-page.module.css";

export const dynamic = "force-dynamic";

/**
 * The permanent record of a Project's completions (Project Finale, slice 6).
 * The finale's "See the summary" and the Completed group in Projects both land
 * here. Needs `open`; anything else gets the one neutral refusal.
 */
export default async function ProjectSummaryPage(props: WeddingPageProps) {
  const project = await openWedding({ page: "/summary", ...props });
  const view = project ? await loadCompletionSummary(project.workspaceId) : null;
  if (!project || !view) return <ProjectUnavailable />;
  return (
    <TasksRuntimePageMount projectId={project.workspaceId}>
      <div className={`${styles.page} thin-scroll`}>
        <div className="mx-auto w-full max-w-[var(--v3-page-w)] px-4 md:px-8">
          <CompletionSummary
            view={view}
            boardHref={weddingUrl(project.project, PRODUCT_APP_PATHS.tasks)}
            pdfHref={weddingUrl(project.project, "/print/summary")}
          />
        </div>
      </div>
    </TasksRuntimePageMount>
  );
}
