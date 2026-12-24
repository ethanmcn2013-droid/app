import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { requireAppAccessTasks } from "@/server/app-access";
import TimelineArtifactStudioPage, {
  metadata,
} from "@/modules/timeline/app/audience/[publicationId]/page";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
export { metadata };

export default async function TimelineArtifactStudioRoute(props: WeddingPageProps<{ publicationId: string }>) {
  await requireAppAccessTasks();
  const { publicationId } = await props.params;
  const wedding = await openWedding({ page: `/timeline/audience/${publicationId}`, ...props });
  if (!wedding) return <ProjectUnavailable />;
  return (
    <>
      <ActiveProjectRouteSync project={wedding.project} />
      <TimelineArtifactStudioPage wedding={wedding.project} publicationId={publicationId} />
    </>
  );
}
