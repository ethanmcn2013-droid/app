import { orphanTimelinesFor } from "@/modules/timeline/server/orphan-timelines";
import { OrphanTimelinesNotice } from "./orphan-timelines-notice";

/** At the foot of All timelines, for the owner only. Nothing at all unless a deleted project left a timeline behind. */
export async function OrphanTimelines({ userId }: { userId: string }) {
  const timelines = await orphanTimelinesFor(userId);
  return timelines.length > 0 ? <OrphanTimelinesNotice timelines={timelines} /> : null;
}
