import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type OpenWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { needsOldScreens, toolsFor } from "@/server/wedding/which-screens";
import { readSeatingStateWith } from "@/server/wedding/seating";
import { readCoupleVenue } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import { loadWeddingView } from "@/server/wedding/view";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { SeatingTool } from "@/components/app/wedding/tools/seating-tool";
import { SeatingSuite } from "@/components/app/wedding/suite/seating-suite";
import { WeddingProvider } from "@/components/app/wedding/suite/wedding-context";
import { SeatingNeedsGuests, WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { WEDDING_GUESTS_APP_PATH } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";

export const dynamic = "force-dynamic";
export const metadata = { title: "Seating · Signal Studio" };

/**
 * The wedding's table plan (19 Dec 2026). Demo and review show the sample; a
 * real wedding loads its saved plan, and with nobody on the guest list yet it
 * points to Guests.
 */
export default async function WeddingSeatingSuitePage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const open = await openWedding({ page: "/seating", ...props });
  if (!open) return <ProjectUnavailable />;
  const [wedding, tools] = await Promise.all([loadWeddingProject(open.workspaceId), toolsFor(open)]);
  if (!wedding.isWedding) {
    return <>
      <ActiveProjectRouteSync project={open.project} />
      <WeddingUnavailable tool="Seating" projectName={open.name} />
    </>;
  }
  const before = <SeatingBefore open={open} date={wedding.date} />;
  return <>
    <ActiveProjectRouteSync project={open.project} />
    {tools ? <SeatingTool {...tools}>{(await needsOldScreens()) ? before : null}</SeatingTool> : before}
  </>;
}

/** The screen before the new tools. */
async function SeatingBefore({ open, date }: { open: OpenWedding; date: string | null }) {
  const sample = isDemoMode();
  const [read, view, saved, today, venue] = await Promise.all([
    loadGuestList(open.workspaceId),
    sample ? null : loadWeddingView(open.workspaceId),
    sample ? null : readSeatingStateWith(db, open.workspaceId),
    sample ? REVIEW_SUITE_FIXTURE.reviewToday : readerToday(),
    // A venue that can't be read never keeps the couple from their own plan.
    sample || !consoleOpen() ? null : readCoupleVenue(db, open.workspaceId).catch(() => null),
  ]);
  if (!sample && read.households.length === 0) return <SeatingNeedsGuests guestsHref={weddingUrl(open.project, WEDDING_GUESTS_APP_PATH)} />;
  const suite = <SeatingSuite projectName={open.name} weddingDate={date} today={today} households={read.households} saved={saved} venue={venue} />;
  return view ? <WeddingProvider projectId={open.workspaceId} {...view}>{suite}</WeddingProvider> : suite;
}

async function readerToday(): Promise<string> {
  const timeZone = await getCurrentUser()
    .then((id) => getUserPreferences(id))
    .then((preferences) => validTimeZone(preferences.timeZone), () => "UTC");
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}
