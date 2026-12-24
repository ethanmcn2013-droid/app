import { Suspense } from "react";
import type { Metadata } from "next";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { requireAppAccessTasks } from "@/server/app-access";
import { TimelineHome } from "@/modules/timeline";
import AllTimelinesLoading from "@/modules/timeline/app/loading";
import PlanLoading from "@/modules/timeline/app/plan/[projectSlug]/loading";
import { timelineTitle } from "@/modules/timeline/app/title";
import { findWedding, openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const dynamic = "force-dynamic";
/** The emails one press sends go out after the answer, about two a second, for up to four minutes. */
export const maxDuration = 300;

export async function generateMetadata({ params, searchParams }: WeddingPageProps): Promise<Metadata> {
  const wedding = (await searchParams).scope === "all" ? null : await findWedding((await params).wedding);
  return wedding ? timelineTitle(wedding.workspaceId, null) : { title: "Timeline · Signal Studio" };
}

/** The wedding's own timeline, drawn here. `?scope=all` is every timeline the reader runs. */
export default async function TimelinePage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const wedding = await openWedding({ page: "/timeline", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const query = await props.searchParams;
  const all = query.scope === "all";
  return (
    <>
      <ActiveProjectRouteSync project={wedding.project} />
      {/* The two views share one address, so `loading.tsx` isn't shown between them. */}
      <Suspense key={all ? "all" : "own"} fallback={all ? <AllTimelinesLoading /> : <PlanLoading />}>
        <TimelineHome wedding={wedding.project} query={query} />
      </Suspense>
    </>
  );
}
