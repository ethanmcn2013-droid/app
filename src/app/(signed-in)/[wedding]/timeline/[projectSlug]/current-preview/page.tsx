import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { requireAppAccessTasks } from "@/server/app-access";
import CurrentProjectPreview, { metadata } from "@/modules/timeline/app/audience/current-project-preview";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export { metadata };

export default async function CurrentProjectPreviewRoute(props: WeddingPageProps<{ projectSlug: string }>) {
  await requireAppAccessTasks();
  const { projectSlug } = await props.params;
  const wedding = await openWedding({ page: `/timeline/${projectSlug}/current-preview`, ...props });
  if (!wedding) return <ProjectUnavailable />;
  return (
    <>
      <ActiveProjectRouteSync project={wedding.project} />
      <CurrentProjectPreview wedding={wedding.project} projectSlug={projectSlug} />
    </>
  );
}
