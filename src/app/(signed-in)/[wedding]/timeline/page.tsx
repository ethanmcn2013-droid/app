import "@/modules/timeline/timeline.css";
import { ActiveProjectFromUrl } from "@/components/app/active-project-from-url";
import { requireAppAccessTasks } from "@/server/app-access";
import { TimelineHome } from "@/modules/timeline";
import type { TimelineIndexSearchParams } from "@/modules/timeline/app/page";

export const dynamic = "force-dynamic";
export const metadata = { title: "Timeline · Signal Studio" };

export default async function TimelinePage({
  searchParams,
}: {
  /** See TimelineIndexSearchParams: plan-naming params redirect; view params (zoom, group, sort, status) shape All projects. */
  searchParams: Promise<TimelineIndexSearchParams>;
}) {
  await requireAppAccessTasks();
  const { workspaceId } = await searchParams;
  return (
    <>
      <ActiveProjectFromUrl requested={typeof workspaceId === "string" ? workspaceId : null} />
      <TimelineHome searchParams={searchParams} />
    </>
  );
}
