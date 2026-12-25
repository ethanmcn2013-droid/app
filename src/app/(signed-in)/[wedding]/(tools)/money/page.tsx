import { requireAppAccessTasks } from "@/server/app-access";
import { openWedding, type OpenWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { loadMoney } from "@/server/wedding/money";
import { needsOldScreens, toolsFor } from "@/server/wedding/which-screens";
import { loadWeddingView } from "@/server/wedding/view";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { MoneyTool } from "@/components/app/wedding/tools/money-tool";
import { MoneySuite } from "@/components/app/wedding/suite/suites-later";
import { WeddingProvider } from "@/components/app/wedding/suite/wedding-context";
import { WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";

export const dynamic = "force-dynamic";
export const metadata = { title: "Money · Signal Studio" };

/**
 * The wedding's budget, payments and who's paying (live since 19 Dec 2026).
 * Demo and review show the sample couple from memory; a real wedding reads and
 * saves its own money through the guarded wedding actions.
 */
export default async function WeddingMoneyPage(props: WeddingPageProps) {
  await requireAppAccessTasks();
  const open = await openWedding({ page: "/money", ...props });
  if (!open) return <ProjectUnavailable />;
  const params = await props.searchParams;
  // A Calendar payment opens its cost line.
  const openCost = typeof params.cost === "string" ? params.cost : null;
  const [wedding, tools] = await Promise.all([loadWeddingProject(open.workspaceId), toolsFor(open)]);
  if (!wedding.isWedding) {
    return <>
      <ActiveProjectRouteSync project={open.project} />
      <WeddingUnavailable tool="Money" projectName={open.name} />
    </>;
  }
  const before = <MoneyBefore open={open} date={wedding.date} openCost={openCost} />;
  return <>
    <ActiveProjectRouteSync project={open.project} />
    {tools ? <MoneyTool {...tools}>{(await needsOldScreens()) ? before : null}</MoneyTool> : before}
  </>;
}

/** The screen before the new tools. */
async function MoneyBefore({ open, date, openCost }: { open: OpenWedding; date: string | null; openCost: string | null }) {
  const read = await loadGuestList(open.workspaceId);
  if (isDemoMode()) return <MoneySuite projectName={open.name} weddingDate={date} today={REVIEW_SUITE_FIXTURE.reviewToday} households={read.households} openCost={openCost} />;
  const [money, view, today] = await Promise.all([loadMoney(open.workspaceId), loadWeddingView(open.workspaceId), readerToday()]);
  return (
    <WeddingProvider projectId={open.workspaceId} {...view}>
      <MoneySuite projectName={open.name} weddingDate={date} today={today} households={read.households} initial={money} openCost={openCost} />
    </WeddingProvider>
  );
}

/** Today as a calendar date in the reader's own time zone. */
async function readerToday(): Promise<string> {
  const timeZone = await getCurrentUser()
    .then((id) => getUserPreferences(id))
    .then((preferences) => validTimeZone(preferences.timeZone), () => "UTC");
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}
