import { requireAppAccessTasks } from "@/server/app-access";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { AutomationEditor } from "@/components/app/automations/automation-editor";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export const metadata = { title: "Automation · Signal Studio" };

/**
 * One draft on the canvas. The id names a draft in the reader's own browser;
 * the server knows nothing about it, so past the wedding check there is nothing
 * here to look up, authorize or leak. A draft this browser does not hold is
 * answered in the page ("This draft is not in this browser").
 */
export default async function AutomationPage(props: WeddingPageProps<{ id: string }>) {
  await requireAppAccessTasks();
  const { id } = await props.params;
  const wedding = await openWedding({ page: `/automations/${id}`, ...props });
  if (!wedding) return <ProjectUnavailable />;
  return <>
    <ActiveProjectRouteSync project={wedding.project} />
    <AutomationEditor id={id} />
  </>;
}
