import type { AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { maraFinnDemoDto, maraFinnDemoGuestPhotos, type MaraFinnDemoPhoto } from "@/modules/timeline/lib/mara-finn-demo";
import { SHOWCASE_DAYS, type ShowcaseDay } from "./showcase-script";

/**
 * Everything the showcase page is given: the Mara & Finn guest page on three
 * days, and the guest photos. Invented people, places and dates.
 *
 * It is made from the guest's own fixture and nothing else, so it can hold no
 * date a guest is not shown: "The dress" is the owner's alone and is not here.
 * A test reads this whole value for it.
 *
 * Server only in practice (the DTO validator reaches node:crypto). The page
 * passes it to the client as props.
 */
export type ShowcaseData = Readonly<{
  days: Readonly<Record<ShowcaseDay, AudienceTimelineDto>>;
  photos: Readonly<Record<string, readonly MaraFinnDemoPhoto[]>>;
}>;

export function timelineShowcaseData(): ShowcaseData {
  return {
    days: {
      planning: maraFinnDemoDto({ today: SHOWCASE_DAYS.planning, sparse: false }),
      wedding: maraFinnDemoDto({ today: SHOWCASE_DAYS.wedding, sparse: false }),
      after: maraFinnDemoDto({ today: SHOWCASE_DAYS.after, sparse: false }),
    },
    photos: maraFinnDemoGuestPhotos(),
  };
}
