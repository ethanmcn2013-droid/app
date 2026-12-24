import { requireAppAccessTasks } from "@/server/app-access";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { LauncherPanel } from "@/components/shell/launcher/launcher-panel";
import { LAUNCHER_NAME } from "@/components/shell/launcher/launcher-catalog";
import { projectDriveUiEnabled } from "@/lib/project-drive-ui";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export const metadata = { title: `${LAUNCHER_NAME} · Signal Studio` };

/**
 * Every app, connection and built tool in one directory. The same catalogue as
 * the top bar's launcher, drawn as a page so deep links have a home.
 */
export default async function ToolsPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const wedding = await openWedding({ page: "/tools", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const messagesEnabled = false; // Chat was removed on 9 December 2026.
  return <>
    <ActiveProjectRouteSync project={wedding.project} />
    <LauncherPanel
      variant="page"
      messagesEnabled={messagesEnabled}
      driveFlag={projectDriveUiEnabled()}
      currentPath="/tools"
    />
  </>;
}
