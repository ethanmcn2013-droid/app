import { requireAppAccessTasks } from "@/server/app-access";
import { resolveProjectForRoute } from "@/server/projects/route-authz";
import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";
import { dayOrdinalIn, ordinalToIsoDate } from "@/lib/projects/project-console";
import { loadGuestList, loadWeddingProject } from "@/server/wedding/guests";
import { loadMoney } from "@/server/wedding/money";
import { loadWeddingView } from "@/server/wedding/view";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { MoneySuite } from "@/components/app/wedding/suite/money-suite";
import { WeddingProvider } from "@/components/app/wedding/suite/wedding-context";
import { WeddingUnavailable } from "@/components/app/wedding/wedding-states";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";

export const dynamic = "force-dynamic";
export const metadata = { title: "Money · Signal Studio" };

/**
 * /app/wedding/money: the wedding's budget, payments and who's paying
 * (live since 19 Dec 2026). Demo and review show the sample couple from
 * memory; a real wedding reads and saves its own money through the guarded
 * wedding actions. The Project comes from the same route boundary as Tasks.
 */
export default async function WeddingMoneyPage({ searchParams }: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAppAccessTasks();
  const params = await searchParams ?? {};
  const requested = typeof params.workspaceId === "string" ? params.workspaceId : null;
  // A Calendar payment opens its cost line.
  const openCost = typeof params.cost === "string" ? params.cost : null;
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
  const read = await loadGuestList(decision.workspaceId);
  if (sample) {
    return <>
      <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
      <MoneySuite projectName={decision.name} weddingDate={wedding.date} today={REVIEW_SUITE_FIXTURE.reviewToday} households={read.households} openCost={openCost} />
    </>;
  }
  const [money, view, today] = await Promise.all([loadMoney(decision.workspaceId), loadWeddingView(decision.workspaceId), readerToday()]);
  return <>
    <ActiveProjectRouteSync project={decision.project} requestedProjectId={requested} />
    <WeddingProvider projectId={decision.workspaceId} {...view}>
      <MoneySuite projectName={decision.name} weddingDate={wedding.date} today={today} households={read.households} initial={money} openCost={openCost} />
    </WeddingProvider>
  </>;
}

/** Today as a calendar date in the reader's own time zone. */
async function readerToday(): Promise<string> {
  const timeZone = await getCurrentUser()
    .then((id) => getUserPreferences(id))
    .then((preferences) => validTimeZone(preferences.timeZone), () => "UTC");
  return ordinalToIsoDate(dayOrdinalIn(timeZone)(Date.now()));
}
