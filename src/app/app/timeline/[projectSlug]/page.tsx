import { ActiveProjectFromUrl } from "@/components/app/active-project-from-url";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { requireAppAccessTasks } from "@/server/app-access";
import TimelineProjectPage from "@/modules/timeline/app/plan/[projectSlug]/page";

export { generateMetadata } from "@/modules/timeline/app/plan/[projectSlug]/page";
export const dynamic = "force-dynamic";

export default async function TimelineProjectRoute(props: {
  params: Promise<{ projectSlug: string }>;
  searchParams: Promise<{ workspaceId?: string; planningPeriodId?: string; mode?: string }>;
}) {
  await requireAppAccessTasks();
  const { workspaceId } = await props.searchParams;
  return (
    <>
      {/* A plan opened without its Project may belong to another one than the
          reader last had open, so the sidebar then names none. */}
      {typeof workspaceId === "string"
        ? <ActiveProjectFromUrl requested={workspaceId} />
        : <ActiveProjectRouteSync project={null} requestedProjectId={null} />}
      <TimelineProjectPage {...props} />
    </>
  );
}
