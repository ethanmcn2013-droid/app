import { isDemoMode } from '@/lib/access-mode';
import { db } from '../../../server/db/timeline-client';
import { createOwnerGuestSummaryStore } from '../../../server/owner-guest-summary';
import { master3Settings } from '../../../server/master3-settings';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  getCurrentWorkspace,
  requireUser,
  resolveTimelineContext,
} from "@/modules/timeline/server/auth";
import { getOwnerAudiencePublications, shareLinkEnd } from "@/modules/timeline/server/audience-timeline";
import { getProjectsForWorkspace } from "@/modules/timeline/server/db/timeline-queries";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import { ownerPublicationToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { presentViewerCount } from "@/modules/timeline/lib/viewer-count";
import { TimelineArtifactStudio } from "../artifact-studio";
import { drawnPhoto } from "@/modules/timeline/components/m4/m4-photo-model";
import { MARA_FINN_DEMO_GUEST_PHOTOS, MARA_FINN_DEMO_SLUG } from "@/modules/timeline/lib/mara-finn-demo";
import { ownerPhotosForPublication } from "@/modules/timeline/server/date-photos";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Page details · Timeline",
  robots: { index: false, follow: false },
};

export default async function TimelineArtifactStudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ publicationId: string }>;
  searchParams: Promise<{ workspaceId?: string; planningPeriodId?: string }>;
}) {
  const userId = await requireUser();
  const [{ publicationId }, requested] = await Promise.all([params, searchParams]);
  const requestedWorkspaceId = requested.workspaceId?.trim();
  const context = requestedWorkspaceId
    ? await resolveTimelineContext(
        userId,
        requestedWorkspaceId,
        requested.planningPeriodId?.trim(),
      )
    : null;
  if (requestedWorkspaceId && !context) notFound();

  const workspace = context?.workspace ?? (await getCurrentWorkspace(userId));
  if (!workspace || workspace.ownerUserId !== userId) notFound();

  const publications = await getOwnerAudiencePublications(workspace.slug);
  const publication = publications.find((candidate) => candidate.id === publicationId);
  if (!publication) notFound();

  // Back to the plan this page belongs to. An older page whose dates have all
  // left their plans is listed under "Older links" on the first one.
  const plans = await getProjectsForWorkspace(workspace.slug);
  const plan = plans.find((candidate) => candidate.slug === publication.projectSlug) ?? plans[0];
  const planContext = { workspaceId: context?.workspaceId, planningPeriodId: context?.planningPeriodId, open: true };

  const guestSummaryStore = createOwnerGuestSummaryStore(db);
  const demo = isDemoMode();
  const guestSummary = demo ? {} : await guestSummaryStore.read(userId, workspace.slug, publication.id);
  const settingsAvailable = demo || await master3Settings.available();
  // Only a page with a working link has an end date to set. Review has no stored link, so it shows an empty one.
  const link = demo ? { hasWorkingLink: true, endsOn: null } : publication.state !== "published" ? null : await shareLinkEnd(publication.id, publication.timezone);
  const photos = demo
    ? publication.projectSlug === MARA_FINN_DEMO_SLUG ? MARA_FINN_DEMO_GUEST_PHOTOS : {}
    // Each date's cover: this page draws one photo per date.
    : Object.fromEntries([...await ownerPhotosForPublication(publication.id)].flatMap(([id, set]) => set[0] ? [[id, drawnPhoto(set[0])]] : []));

  return (
    <TimelineArtifactStudio
      publication={{ state: publication.state, activeShareCount: publication.activeShareCount,
        milestoneCount: publication.items.filter(item => item.state !== 'cancelled').length,
        views: presentViewerCount({ count: publication.qualifiedViewCount, lastViewedAt: publication.lastQualifiedViewAt }) }}
      publicationId={publication.id}
      workspaceSlug={workspace.slug}
      followerCount={guestSummary.followerCount}
      settingsAvailable={settingsAvailable}
      planHref={buildTimelineProjectHref(plan?.slug ?? null, planContext)}
      timeline={ownerPublicationToTimelineDto(publication)}
      photos={photos}
      link={link?.hasWorkingLink ? { endsOn: link.endsOn, timezone: publication.timezone } : null}
      shareHref={buildTimelineProjectHref(plan?.slug ?? null, { ...planContext, share: true })}
    />
  );
}
