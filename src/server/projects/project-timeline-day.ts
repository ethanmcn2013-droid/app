import "server-only";

import { opLog, safeError } from "@/server/operational-log";

/**
 * A wedding has one date, so when it is saved or cleared the Timeline's
 * wedding day goes with it. Without this, any guest with the link would go on
 * seeing the old day until the owner next opened the Timeline, and a cleared
 * day would stay there for good.
 *
 * Call it once the date is stored. The Timeline is another database, so a
 * failure here is tried again, then logged, and never turns the save into an
 * error. A new day that did not get there is put there when the owner next
 * opens the Timeline. A cleared one is not: it stays until the next save.
 *
 * The module gate allows only this file to reach the Timeline's port.
 */
export async function moveTimelineWeddingDay(projectId: string, day: string | null): Promise<void> {
  for (const last of [false, true]) {
    try {
      const { moveWeddingDay } = await import("@/modules/timeline/server/wedding-day-port");
      return await moveWeddingDay(projectId, day);
    } catch (error) {
      if (last) opLog("error", "wedding-date", "the Timeline's wedding day did not follow the wedding date", { error: safeError(error) });
    }
  }
}
