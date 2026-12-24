import "server-only";

import { opLog, safeError } from "@/server/operational-log";

/**
 * A wedding has one date, so when it is cleared the Timeline's wedding day
 * loses its day too. Without this the Timeline, and any guest with the link,
 * would go on counting to a day that no longer stands.
 *
 * Call it once the cleared date is stored. The Timeline is another database,
 * so a failure here is logged and never turns the save into an error.
 *
 * A date that is set or moved needs no call: every page already reads the row
 * on the newer date, and the Timeline puts it right when it opens.
 *
 * The module gate allows only this file to reach the Timeline's port.
 */
export async function clearTimelineWeddingDay(projectId: string): Promise<void> {
  try {
    await (await import("@/modules/timeline/server/wedding-day-port")).clearWeddingDay(projectId);
  } catch (error) {
    opLog("error", "wedding-date", "the Timeline kept a cleared wedding date", { error: safeError(error) });
  }
}
