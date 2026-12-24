import { requireAppAccessTasks } from "@/server/app-access";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { AutomationsList } from "@/components/app/automations/automations-list";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export const metadata = { title: "Automations · Signal Studio" };

/**
 * Automations: a preview. Past the wedding check the page reads nothing from
 * the server and writes nothing to it: every draft is kept in the reader's own
 * browser, and nothing runs.
 */
export default async function AutomationsPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const wedding = await openWedding({ page: "/automations", ...props });
  if (!wedding) return <ProjectUnavailable />;
  return <>
    <ActiveProjectRouteSync project={wedding.project} />
    <AutomationsList />
  </>;
}
