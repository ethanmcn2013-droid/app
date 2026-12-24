import { redirect } from "next/navigation";
import { isFirstRun } from "@/server/db/queries";
import { ImportApp } from "@/components/app/import/import-app";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { firstRunSetupPath } from "@/server/projects/first-run-setup";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

// A runtime, DB-backed view, never prerender it.
export const dynamic = "force-dynamic";

export const metadata = {
  title: "Import · Signal Studio",
};

/**
 * The import writes into the wedding in the address, and says its name. The
 * action proves that same Project again before it writes a row.
 */
export default async function ImportPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/import", ...props });
  if (!wedding) return <ProjectUnavailable />;
  // Mirror the rest of the signed-in shell: fresh installs land in setup
  // first, even if someone typed this address directly.
  if (await isFirstRun(wedding.workspaceId)) redirect(await firstRunSetupPath(wedding.project));
  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <ImportApp projectId={wedding.workspaceId} workspaceName={wedding.name} />
    </TasksRuntimePageMount>
  );
}
