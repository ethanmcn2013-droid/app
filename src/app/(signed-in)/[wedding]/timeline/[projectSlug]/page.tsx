import type { Metadata } from "next";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { requireAppAccessTasks } from "@/server/app-access";
import TimelineProjectPage from "@/modules/timeline/app/plan/[projectSlug]/page";
import { timelineTitle } from "@/modules/timeline/app/title";
import { findWedding, openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
/** See the wedding's own timeline, one folder up. */
export const maxDuration = 300;

type Props = WeddingPageProps<{ projectSlug: string }>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { wedding: segment, projectSlug } = await params;
  const wedding = await findWedding(segment);
  return wedding ? timelineTitle(wedding.workspaceId, projectSlug) : { title: "Timeline · Signal Studio" };
}

export default async function TimelineProjectRoute(props: Props) {
  await requireAppAccessTasks();
  const { projectSlug } = await props.params;
  const wedding = await openWedding({ page: `/timeline/${projectSlug}`, ...props });
  if (!wedding) return <ProjectUnavailable />;
  return (
    <>
      <ActiveProjectRouteSync project={wedding.project} />
      <TimelineProjectPage wedding={wedding.project} projectSlug={projectSlug} query={await props.searchParams} />
    </>
  );
}
