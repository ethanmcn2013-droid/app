import { isDemoMode } from '@/lib/access-mode';
import { db } from '../../../server/db/timeline-client';
import { createOwnerGuestSummaryStore } from '../../../server/owner-guest-summary';
import { master3Settings } from '../../../server/master3-settings';
import { LinkEndForm } from '../link-end-form';
import { Master3SettingsForm } from '../master3-settings-form';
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
  const settingsAvailable = await master3Settings.available();
  const settings = settingsAvailable ? await master3Settings.publication(publication.id) : undefined;
  // Only a page with a working link has an end date to set. Review has no stored link.
  const link = demo || publication.state !== "published" ? null : await shareLinkEnd(publication.id, publication.timezone);
  // The venue referral toggle lives in the settings form below (Master 4
  // keeps owner settings out of the page itself).

  return (
    <>
    <TimelineArtifactStudio
      publication={{ state: publication.state, activeShareCount: publication.activeShareCount,
        milestoneCount: publication.items.filter(item => item.state !== 'cancelled').length,
        views: presentViewerCount({ count: publication.qualifiedViewCount, lastViewedAt: publication.lastQualifiedViewAt }) }}
      followerCount={guestSummary.followerCount}
      settingsAvailable={settingsAvailable}
      planHref={buildTimelineProjectHref(plan?.slug ?? null, planContext)}
      timeline={ownerPublicationToTimelineDto(publication)}
      shareHref={buildTimelineProjectHref(plan?.slug ?? null, { ...planContext, share: true })}
    />
    {link?.hasWorkingLink ? <LinkEndForm workspaceSlug={workspace.slug} publicationId={publication.id} endsOn={link.endsOn} timezone={publication.timezone} /> : null}
    {settingsAvailable?<Master3SettingsForm workspaceSlug={workspace.slug} publicationId={publication.id} settings={settings} items={publication.items.map(item=>({id:item.publicId,title:item.title}))}/>:null}
    </>
  );
}
