import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SharedTimelineArtifact } from "@/modules/timeline/app/audience/shared-timeline-artifact";
import type { AudienceKind } from "@/modules/timeline/lib/audience-timeline";
import { resolveAudienceTimeline } from "@/modules/timeline/server/audience-timeline";
import { master3SocialDetails } from "@/modules/timeline/lib/master3-social";
import { getTimelineGuestServices } from "@/modules/timeline/server/guest-http";
import { isDemoMode } from "@/lib/access-mode";
import { MARA_FINN_DEMO_TOKEN, maraFinnDemoDto, maraFinnDemoGuestPhotos, reviewDayOf } from "@/modules/timeline/lib/mara-finn-demo";

export const dynamic = "force-dynamic";
export const revalidate = 0;
export const fetchCache = "force-no-store";

/**
 * Viewer vocabulary, never the storage enum: "A shared couple timeline." was
 * grammar from a database column. The unfurl introduces the page in the same
 * register the artifact's own kicker uses.
 */
const KIND_DESCRIPTIONS: Readonly<Record<AudienceKind, string>> = {
  couple: "A shared wedding timeline.",
  class: "A shared class timeline.",
  module: "A shared project timeline.",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const result = await resolveAudienceTimeline(token);

  // Reject unavailable links in metadata as well as the page body so neither
  // emits publication details. Next can stream this boundary with HTTP 200;
  // the generic not-found body and no-store/noindex headers are the contract.
  if (result.kind !== "ok") notFound();

  const details = master3SocialDetails(result.dto);
  const title = details?.title ?? result.dto.label;
  const description = details?.description ?? KIND_DESCRIPTIONS[result.dto.audienceKind];
  // Twitter-style consumers read their own tags or fall back to the layout's
  // generic containment card — which drops the timeline's name. Mirror the
  // OpenGraph facts explicitly so every unfurl carries the label. The card
  // image comes from the segment's file convention (`../opengraph-image`),
  // which remains data-free unless the owner explicitly includes public details.
  return {
    title: `${title} · timeline`,
    description,
    alternates: { canonical: null },
    manifest: null,
    robots: { index: false, follow: false, noarchive: true, nosnippet: true },
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "timeline",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function SharedTimelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  /** Review only, on the Mara & Finn link: another day, or fewer photos (see `reviewDayOf`). */
  searchParams: Promise<{ say?: string }>;
}) {
  const [{ token }, { say }] = await Promise.all([params, searchParams]);
  const resolved = await resolveAudienceTimeline(token);
  if (resolved.kind !== "ok") notFound();
  const demo = isDemoMode() && token === MARA_FINN_DEMO_TOKEN;
  const day = demo ? reviewDayOf(say) : null;
  // Review reads the same page on the day it asks for. Anything else is the link's own page.
  const result = day ? { ...resolved, dto: maraFinnDemoDto(day) } : resolved;
  // Review's photos are files that come with the app, each date's in order.
  const demoPhotos = demo ? maraFinnDemoGuestPhotos(day) : null;

  return (
    <main className="contents">
      <SharedTimelineArtifact timeline={result.dto} shareToken={token}
        // The page draws one photo per date for now: each date's cover.
        photoFiles={demoPhotos ? Object.fromEntries(Object.entries(demoPhotos).map(([id, set]) => [id, set[0]])) : undefined}
        services={await getTimelineGuestServices(token)} />
    </main>
  );
}
