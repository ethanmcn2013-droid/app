import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireAppAccessTasks } from "@/server/app-access";
import { ActiveProjectRouteSync } from "@/components/app/active-project-route-sync";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { LAUNCHER_NAME, toolBySlug } from "@/components/shell/launcher/launcher-catalog";
import { WeddingHub } from "@/components/app/wedding/wedding-hub";
import { isDemoMode } from "@/lib/access-mode";
import { WEDDING_GUESTS_APP_PATH } from "@/lib/product-urls";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";
import { listMyWorkspaces } from "@/server/auth";
import { readWeddingIdsWith } from "@/server/wedding/guests";
import { openWedding, type WeddingPageProps, type WeddingParams } from "@/server/projects/wedding-route";
import { db } from "@/server/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: WeddingParams<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tool = toolBySlug(slug);
  return { title: `${slug === "wedding-planner" ? "Wedding hub" : tool ? tool.name : LAUNCHER_NAME} · Signal Studio` };
}

/** A wedding in the hub, by the address of its guest list. */
const guestsOf = ({ id, name }: WeddingRef & { name: string }) => ({ id, name, href: weddingUrl({ id, name }, WEDDING_GUESTS_APP_PATH) });

/**
 * A built tool's landing. Wedding hub is the only one: an active directory for
 * its existing Guest list. Every other slug, including the removed Coming soon
 * tools (11 Dec 2026), is a 404.
 */
export default async function ToolPage(props: WeddingPageProps<{ slug: string }>) {
  await requireAppAccessTasks();
  const { slug } = await props.params;
  if (slug !== "wedding-planner" || !toolBySlug(slug)) notFound();
  const wedding = await openWedding({ page: `/tools/${slug}`, ...props });
  if (!wedding) return <ProjectUnavailable />;
  return <>
    <ActiveProjectRouteSync project={wedding.project} />
    {await readHub()}
  </>;
}

async function readHub() {
  const memberProjects = await listMyWorkspaces();
  // Demo membership is a synthetic wedding project backed by the existing
  // Guest list fixture. The demo path must remain database-free.
  if (isDemoMode()) return <WeddingHub projects={memberProjects.map(guestsOf)} />;

  // Keep the classification read bounded like the sidebar, and only ask
  // about projects the current user is already known to be a member of.
  const candidates = memberProjects.slice(0, 200);
  let weddingIds: string[];
  try {
    weddingIds = await readWeddingIdsWith(db, candidates.map((project) => project.id));
  } catch {
    return <WeddingHub projects={[]} available={false} />;
  }
  const weddingIdSet = new Set(weddingIds);
  return <WeddingHub projects={candidates.filter((project) => weddingIdSet.has(project.id)).map(guestsOf)} />;
}
