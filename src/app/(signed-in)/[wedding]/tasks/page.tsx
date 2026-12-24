import { Suspense } from "react";
import Link from "next/link";
import { PROJECT_PAGE_PATH } from "@/lib/product-urls";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { readSponsoredWeddingDate } from "@/server/db/sponsored-wedding-date";
import { db } from "@/server/db";
import { HybridWorkspace } from "@/components/hybrid/hybrid-workspace";
import { TasksRuntimePageMount } from "@/components/app/tasks-runtime-mount";
import { TemplatedToast } from "@/components/app/templated-toast";
import { VenueWelcomeCard } from "@/components/welcome/venue-welcome-card";
import {
  detectVenueWelcome,
  markVenueEntitlementReached,
} from "@/server/db/venue-welcome";
import { isDemoMode } from "@/lib/access-mode";
import {
  DEMO_SPONSOR_NAME,
  DEMO_WORKSPACE_SLUG,
} from "@/server/demo/tasks-demo";
import { ProjectUnavailable } from "@/components/app/project/project-unavailable";
import { openWedding, type WeddingPageProps } from "@/server/projects/wedding-route";

export const metadata = { title: "Board · Tasks · Signal Studio" };

export default async function TasksPage(props: WeddingPageProps) {
  const wedding = await openWedding({ page: "/tasks", ...props });
  if (!wedding) return <ProjectUnavailable />;
  const query = await props.searchParams;

  // What this person may do here comes from the verified project. The
  // server re-authorises every write regardless; this only hides controls
  // that would fail. Review mode can preview the view-only state.
  const { capabilities, completedAt } = wedding.project;
  const previewViewOnly = isDemoMode() && query.preview === "view-only";
  const canEdit = !previewViewOnly && capabilities.createOrEditTasks !== false;
  // A completed Project is read-only for tasks, but its owners still manage
  // it: reopening is how they get the board back (Project Finale).
  const canManage = !previewViewOnly && (canEdit || completedAt != null) && capabilities.manageProject !== false;

  let venue: { sponsorName: string; sponsorSlug: string } | null = null;
  const weddingDate = isDemoMode() ? null : await readSponsoredWeddingDate(db, {
    actorUserId: wedding.actorUserId, projectId: wedding.workspaceId,
  });
  if (query.welcome === "venue") {
    if (isDemoMode()) {
      venue = {
        sponsorName: DEMO_SPONSOR_NAME,
        sponsorSlug: DEMO_WORKSPACE_SLUG,
      };
    } else if (wedding.kind === "ready") {
      const welcome = await detectVenueWelcome(wedding.actorUserId, wedding.workspaceId);
      venue = welcome;
      if (welcome) {
        await markVenueEntitlementReached(wedding.actorUserId, wedding.workspaceId, welcome.code);
      }
    }
  }

  return (
    <TasksRuntimePageMount projectId={wedding.workspaceId}>
      <div className="flex h-full min-h-0 flex-col">
        {weddingDate ? (
          <div className="flex flex-shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[color:var(--v3-border)] bg-[color:var(--v3-sunken)] px-4 py-1 text-[13px] text-[color:var(--v3-text-2)] md:px-8">
            <span className="inline-flex items-center gap-2">
              <span aria-hidden="true" className="inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--v3-accent)]" />
              Wedding date{weddingDate.weddingDate ? "" : " not set yet"}
            </span>
            <Link href={weddingUrl(wedding.project, `${PROJECT_PAGE_PATH}#wedding-date`)} className="inline-flex min-h-[44px] items-center font-medium text-[color:var(--v3-accent-text)] underline decoration-[color:var(--v3-border-strong)] underline-offset-4 hover:decoration-current">
              {weddingDate.canManage ? (weddingDate.weddingDate ? "View or update wedding date" : "Add your wedding date") : "View wedding date"}
            </Link>
          </div>
        ) : null}
        <div className="min-h-0 flex-1"><HybridWorkspace view="board" canEdit={canEdit} canManage={canManage} /></div>
      </div>
      <Suspense fallback={null}>
        <TemplatedToast />
      </Suspense>
      {venue ? (
        <VenueWelcomeCard
          sponsorName={venue.sponsorName}
          sponsorSlug={venue.sponsorSlug}
          canManageWeddingDate={weddingDate?.canManage ?? false}
        />
      ) : null}
    </TasksRuntimePageMount>
  );
}
