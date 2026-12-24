import "server-only";

import { opLog } from "@/server/operational-log";
import { guestGiftName } from "@/modules/timeline/lib/audience-timeline";

/**
 * "A gift from …" on a published guest page.
 *
 * The founder's call (14 Dec 2026): the gifting venue's display name, and only
 * that, may reach guests of a published Timeline. It comes from the Project's
 * current venue grant (`readCurrentVenueGiftName`), passes the DTO's own
 * `giftedBy` rule, and is otherwise left off. Nothing here can fail a page.
 */
export type GiftNameReader = (projectId: string) => Promise<string | null>;

// Imported on use, so a page with no Tasks Project never opens the Tasks database.
const tasksGiftName: GiftNameReader = async projectId =>
  (await import("@/server/db/venue-welcome")).readCurrentVenueGiftName(projectId);

let readGiftName: GiftNameReader = tasksGiftName;

/** Tests only: stand in for the Tasks read. `null` puts the real one back. */
export function setGiftNameReaderForTests(reader: GiftNameReader | null): void {
  readGiftName = reader ?? tasksGiftName;
}

/**
 * The guest-safe venue name for a publication's source, or undefined. A
 * Timeline-only page (`timeline:<slug>`) has no Tasks Project and so no gift.
 */
export async function giftedByForSource(sourceWorkspaceId: string): Promise<string | undefined> {
  if (!sourceWorkspaceId || sourceWorkspaceId.startsWith("timeline:")) return undefined;
  try {
    return guestGiftName(await readGiftName(sourceWorkspaceId)) ?? undefined;
  } catch {
    // No ids, names or error text: the page simply renders without the line.
    opLog("warn", "timeline", "gift line could not be read");
    return undefined;
  }
}
