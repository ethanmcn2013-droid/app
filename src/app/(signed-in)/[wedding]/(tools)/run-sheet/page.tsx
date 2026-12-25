import { notFound } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { loadWeddingProject } from "@/server/wedding/guests";
import { toolsFor } from "@/server/wedding/which-screens";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { RunTool } from "@/components/app/wedding/tools/run-tool";
import { TOOLS_ON } from "@/components/app/wedding/tools/which";
import { WeddingUnavailable } from "@/components/app/wedding/wedding-states";

export const dynamic = "force-dynamic";
export const metadata = { title: "Run sheet · Signal Studio" };

/**
 * The wedding day hour by hour (Wedding tools, 25 Dec 2026). Whoever may see
 * Guests may see it. It came with the new tools and replaces no screen, so with
 * those switched off (which.ts) there is no such page.
 */
export default async function WeddingRunSheetPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  if (!TOOLS_ON) notFound();
  const open = await openWedding({ page: "/run-sheet", ...props });
  if (!open) return <ProjectUnavailable />;
  const [wedding, tools] = await Promise.all([loadWeddingProject(open.workspaceId), toolsFor(open)]);
  return <>
    <ActiveProjectRouteSync project={open.project} />
    {wedding.isWedding && tools ? <RunTool {...tools} /> : <WeddingUnavailable tool="Run sheet" projectName={open.name} />}
  </>;
}
