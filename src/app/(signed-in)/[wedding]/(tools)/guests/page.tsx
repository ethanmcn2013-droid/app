import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type OpenWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { needsOldScreens, toolsFor } from "@/server/wedding/which-screens";
import { peopleNamedIn } from "@/lib/wedding/guests";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { GuestsTool } from "@/components/app/wedding/tools/guests-tool";
import { GuestsSuite } from "@/components/app/wedding/suite/guests-suite";
import { WeddingProvider } from "@/components/app/wedding/suite/wedding-context";
import { loadWeddingView } from "@/server/wedding/view";
import { WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";

export const dynamic = "force-dynamic";
export const metadata = { title: "Guests · Signal Studio" };

/**
 * The guest list of the wedding in the address (Wedding tools, 12 Oct 2026).
 * One the reader can't open is the same quiet "unavailable" as on every other
 * page. A Project that is not a wedding says so plainly.
 */
export default async function WeddingGuestsPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const open = await openWedding({ page: "/guests", ...props });
  if (!open) return <ProjectUnavailable />;
  const params = await props.searchParams;
  const [wedding, tools] = await Promise.all([loadWeddingProject(open.workspaceId), toolsFor(open)]);
  if (!wedding.isWedding) {
    return <>
      <ActiveProjectRouteSync project={open.project} />
      <WeddingUnavailable tool="Guests" projectName={open.name} />
    </>;
  }
  const tab = params.tab === "replies" || params.tab === "numbers" ? params.tab : "list";
  const before = <GuestsBefore open={open} date={wedding.date} tab={tab} />;
  return <>
    <ActiveProjectRouteSync project={open.project} />
    {tools ? <GuestsTool {...tools}>{(await needsOldScreens()) ? before : null}</GuestsTool> : before}
  </>;
}

/** The screen before the new tools. */
async function GuestsBefore({ open, date, tab }: { open: OpenWedding; date: string | null; tab: "list" | "replies" | "numbers" }) {
  const sample = isDemoMode();
  const [read, today, view] = await Promise.all([loadGuestList(open.workspaceId), readerToday(sample), sample ? null : loadWeddingView(open.workspaceId)]);
  const suite = <GuestsSuite projectName={open.name} weddingDate={date} today={today} households={read.households} initialTab={tab} />;
  return view ? <WeddingProvider projectId={open.workspaceId} {...view} mentioned={peopleNamedIn(read.households)}>{suite}</WeddingProvider> : suite;
}

/** Today as a calendar date in the reader's own time zone. */
async function readerToday(sample: boolean): Promise<string> {
  if (sample) return REVIEW_SUITE_FIXTURE.reviewToday;
  const timeZone = await getCurrentUser()
    .then((id) => getUserPreferences(id))
    .then((preferences) => validTimeZone(preferences.timeZone), () => "UTC");
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}
