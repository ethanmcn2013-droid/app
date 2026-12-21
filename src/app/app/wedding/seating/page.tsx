import { requireAppAccessTasks } from "@/server/app-access";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { readSeatingStateWith } from "@/server/wedding/seating";
import { loadWeddingView } from "@/server/wedding/view";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { SeatingSuite } from "@/components/app/wedding/suite/seating-suite";
import { WeddingProvider } from "@/components/app/wedding/suite/wedding-context";
import { SeatingNeedsGuests, WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { WEDDING_GUESTS_APP_PATH } from "@/lib/product-urls";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seating · Signal Studio" };

/**
 * /app/wedding/seating (19 Dec 2026): the table plan of the active wedding
 * Project. Demo and review show the sample; a real wedding loads its saved
 * plan, and with nobody on the guest list yet it points to Guests.
 */
export default async function WeddingSeatingSuitePage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAppAccessTasks();
  const params = await searchParams ?? {};
  const requested = typeof params.workspaceId === "string" ? params.workspaceId : null;
  const decision = await resolveProjectForRoute(requested);
  if (decision.kind === "unavailable" || decision.kind === "empty") {
    return <>
      <ActiveProjectRouteSync project={null} requestedProjectId={requested} />
      <WeddingUnavailable kind="no-project" />
    </>;
  }
  const wedding = await loadWeddingProject(decision.workspaceId);
  if (!wedding.isWedding) {
    return <>
      <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
      <WeddingUnavailable kind="not-wedding" projectName={decision.name} />
    </>;
  }
  const sample = isDemoMode();
  const [read, view, saved, today] = await Promise.all([
    loadGuestList(decision.workspaceId),
    sample ? null : loadWeddingView(decision.workspaceId),
    sample ? null : readSeatingStateWith(db, decision.workspaceId),
    sample ? REVIEW_SUITE_FIXTURE.reviewToday : readerToday(),
  ]);
  if (!sample && read.households.length === 0) {
    return <>
      <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
      <SeatingNeedsGuests guestsHref={`${WEDDING_GUESTS_APP_PATH}?workspaceId=${encodeURIComponent(decision.workspaceId)}`} />
    </>;
  }
  const suite = <SeatingSuite projectName={decision.name} weddingDate={wedding.date} today={today} households={read.households} saved={saved} />;
  return <>
    <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
    {view ? <WeddingProvider projectId={decision.workspaceId} {...view}>{suite}</WeddingProvider> : suite}
  </>;
}

async function readerToday(): Promise<string> {
  const timeZone = await getCurrentUser()
    .then((id) => getUserPreferences(id))
    .then((preferences) => validTimeZone(preferences.timeZone), () => "UTC");
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}
