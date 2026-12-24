import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { loadProjectFiles } from "@/server/projects/project-files";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { FilesView } from "@/components/app/files/files-view";
import { FilesShelfView } from "@/components/app/files-shelf/files-shelf-view";
import { parseShelfSource } from "@/components/app/files-shelf/shelf-model";
import { filesSourcesShelfEnabled } from "@/server/files-sources-shelf-gate";
import { isDemoMode } from "@/lib/access-mode";

export const dynamic = "force-dynamic";
export const metadata = { title: "Files · Signal Studio" };

/**
 * Every file and link attached to a task in the wedding in the address.
 * `?archived=1` also lists files on archived tasks; they are left out
 * otherwise, as on every board view.
 *
 * Operators (`filesSourcesShelfEnabled`) see the internal Sources + shelf
 * redesign over the same read, with `?source=` opening one folder. Everyone
 * else sees `FilesView` exactly as before.
 */
export default async function FilesPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const project = await openWedding({ page: "/files", ...props });
  if (!project) return <ProjectUnavailable />;
  const params = await props.searchParams;
  const [read, shelf] = await Promise.all([
    loadProjectFiles(project.workspaceId, { includeArchived: params.archived === "1" }),
    filesSourcesShelfEnabled(),
  ]);
  return <main id="app-main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
    <ActiveProjectRouteSync project={project.project} />
    {shelf ? (
      <FilesShelfView
        project={project.project}
        read={read}
        sample={isDemoMode()}
        initialSource={parseShelfSource(params.source)}
      />
    ) : (
      <FilesView
        project={project.project}
        read={read}
        sample={isDemoMode()}
      />
    )}
  </main>;
}
