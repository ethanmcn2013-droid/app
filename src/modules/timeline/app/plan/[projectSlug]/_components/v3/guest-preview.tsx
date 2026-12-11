/**
 * What guests see, for the plan's side column (spec 3.2): the page a guest
 * opens, from the latest publication (the frozen copy, never the live
 * plan), drawn compact. The column puts it in a phone frame, read-only and
 * inert. It is Master 4's guest view, the same component `/s/[token]`
 * renders, at a phone's width, so it takes the single-column layout.
 */

import { M4Brand, M4Timeline } from "@/modules/timeline/components/m4/m4-timeline";
import type { AudienceOwnerPublication } from "@/modules/timeline/server/audience-timeline";
import { ownerPublicationToTimelineDto } from "@/modules/timeline/lib/owner-artifact";

const GUEST = { viewer: "guest" } as const;

export function GuestPreview({ publication, now }: { publication: AudienceOwnerPublication; now: Date }) {
  return <M4Timeline dto={ownerPublicationToTimelineDto(publication, now)} options={GUEST} viewSwitch={<M4Brand />} />;
}
