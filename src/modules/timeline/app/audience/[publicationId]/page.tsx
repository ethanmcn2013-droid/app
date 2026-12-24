import { isDemoMode } from '@/lib/access-mode';
import { db } from '../../../server/db/timeline-client';
import { createOwnerGuestSummaryStore } from '../../../server/owner-guest-summary';
import { master3Settings } from '../../../server/master3-settings';
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { WeddingRef } from "@/lib/projects/wedding-address";
import { findTimeline, linksTo } from "@/modules/timeline/server/open-timeline";
import { getOwnerAudiencePublications, shareLinkEnd } from "@/modules/timeline/server/audience-timeline";
import { ownerPublicationToTimelineDto } from "@/modules/timeline/lib/owner-artifact";
import { presentViewerCount } from "@/modules/timeline/lib/viewer-count";
import { TimelineArtifactStudio } from "../artifact-studio";
import { drawnPhoto } from "@/modules/timeline/components/m4/m4-photo-model";
import { MARA_FINN_DEMO_SLUG, maraFinnDemoGuestPhotos } from "@/modules/timeline/lib/mara-finn-demo";
import { ownerPhotosForPublication } from "@/modules/timeline/server/date-photos";

export const metadata: Metadata = {
  title: "Page details · Timeline",
  robots: { index: false, follow: false },
};

export default async function TimelineArtifactStudioPage({ wedding, publicationId }: { wedding: WeddingRef; publicationId: string }) {
  // Its owner's page only, on a timeline an address under this wedding can name.
  const opened = await findTimeline(wedding.id, async ({ userId, workspace }) =>
    workspace.ownerUserId === userId
      ? (await getOwnerAudiencePublications(workspace.slug)).find((candidate) => candidate.id === publicationId)
      : null);
  if (!opened) notFound();
  const { timeline: { userId, workspace, plans }, found: publication } = opened;

  // Back to the plan this page belongs to. An older page whose dates have all
  // left their plans is listed under "Older links" on the first one.
  const plan = plans.find((candidate) => candidate.slug === publication.projectSlug) ?? plans[0];
  const hrefFor = linksTo(wedding, opened.timeline);

  const guestSummaryStore = createOwnerGuestSummaryStore(db);
  const demo = isDemoMode();
  const guestSummary = demo ? {} : await guestSummaryStore.read(userId, workspace.slug, publication.id);
  const settingsAvailable = demo || await master3Settings.available();
  // Only a page with a working link has an end date to set. Review has no stored link, so it shows an empty one.
  const link = demo ? { hasWorkingLink: true, endsOn: null } : publication.state !== "published" ? null : await shareLinkEnd(publication.id, publication.timezone);
  const photos = demo
    ? publication.projectSlug === MARA_FINN_DEMO_SLUG ? maraFinnDemoGuestPhotos() : {}
    // Every photo of each date, in order: what the shared page sends.
    : Object.fromEntries([...await ownerPhotosForPublication(publication.id)].flatMap(([id, set]) => set.length > 0 ? [[id, set.map(drawnPhoto)]] : []));

  return (
    <TimelineArtifactStudio
      publication={{ state: publication.state, activeShareCount: publication.activeShareCount,
        milestoneCount: publication.items.filter(item => item.state !== 'cancelled').length,
        views: presentViewerCount({ count: publication.qualifiedViewCount, lastViewedAt: publication.lastQualifiedViewAt }) }}
      publicationId={publication.id}
      workspaceSlug={workspace.slug}
      followerCount={guestSummary.followerCount}
      settingsAvailable={settingsAvailable}
      planHref={hrefFor(plan?.slug ?? null)}
      timeline={ownerPublicationToTimelineDto(publication)}
      photos={photos}
      link={link?.hasWorkingLink ? { endsOn: link.endsOn, timezone: publication.timezone } : null}
      shareHref={hrefFor(plan?.slug ?? null, "share")}
    />
  );
}
