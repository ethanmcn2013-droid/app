import { notFound } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { SeatingSuite } from "@/components/app/wedding/suite/seating-suite";
import { WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seating · Signal Studio" };

/**
 * /app/wedding/seating (design pass, 14 Dec 2026). A sample only: it renders in
 * review and demo mode from in-memory data and is not found anywhere else,
 * so nothing here reads or writes a real wedding.
 */
export default async function WeddingSeatingSuitePage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAppAccessTasks();
  if (!isDemoMode()) notFound();
  const params = await searchParams ?? {};
  const requested = typeof params.workspaceId === "string" ? params.workspaceId : null;
  const decision = await resolveProjectForRoute(requested);
  if (decision.kind === "unavailable" || decision.kind === "empty") {
    return <>
      <ActiveProjectRouteSync project={null} requestedProjectId={requested} />
      <WeddingUnavailable kind="no-project" />
    </>;
  }
  const [wedding, read] = await Promise.all([loadWeddingProject(decision.workspaceId), loadGuestList(decision.workspaceId)]);
  return <>
    <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
    <SeatingSuite
      projectName={decision.name}
      weddingDate={wedding.date}
      today={REVIEW_SUITE_FIXTURE.reviewToday}
      households={read.households}
    />
  </>;
}
