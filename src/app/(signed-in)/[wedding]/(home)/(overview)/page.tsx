import { notFound } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";
import { HomeBentoUnavailable, HomeBentoView } from "@/components/app/home/bento/home-bento-view";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";
import { loadHomeBento } from "@/server/home/home-bento-read";
import { projectPageUrl } from "@/lib/projects/project-url";
import { parseWeddingSegment, weddingUrl } from "@/lib/projects/wedding-address";
import { PROJECT_APP_PATH } from "@/lib/product-urls";
import { loadHomeWedding, maySetOpenDate } from "@/server/wedding/home-load";

export const dynamic = "force-dynamic";
export const metadata = { title: "Home · Signal Studio" };

/**
 * Home, at the wedding's own address with nothing after it (20 October 2026).
 *
 * The launch countdown, done this week, a year of activity and four start
 * cards, across every Project the reader can open (`loadHomeBento`). The
 * chrome names the Project in the address, never a guess from Home's figures.
 */
export default async function HomePage(props: WeddingPageProps) {
  // Any single word at the root reaches this page. One that can't be a wedding
  // stops here: the gate never checked it, so asking who is signed in throws.
  if (!parseWeddingSegment((await props.params).wedding)) notFound();
  await requireAppAccessTasks();
  const opening = openWedding({ page: "/", ...props });
  const [open, model] = await Promise.all([opening, loadHomeBento(opening)]);
  if (!open) return <ProjectUnavailable />;

  const active = open.kind === "ready";
  // Home asks for a target date only while no Project has one.
  const asksForDate = model !== null && model.launches.length === 0 && model.nextBigDay === null;
  const [wedding, maySetDate] = await Promise.all([
    // The open Project's wedding card, when it is a wedding. A failed read leaves Home as it was.
    active ? loadHomeWedding(open).catch(() => null) : null,
    active && asksForDate ? maySetOpenDate(open).catch(() => false) : false,
  ]);
  // "Set a target date" opens the current Project's own page with its date picker open, for whoever finds one there.
  const targetHref = !active ? weddingUrl(open.project, PROJECT_APP_PATH) : maySetDate ? projectPageUrl(open.project, "?set=target") : null;

  return (
    <>
      <ActiveProjectRouteSync project={open.project} />
      {model ? <HomeBentoView model={model} targetHref={targetHref} wedding={wedding} /> : <HomeBentoUnavailable />}
    </>
  );
}
