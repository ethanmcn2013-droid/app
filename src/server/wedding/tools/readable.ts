import "server-only";

import type { Wedding } from "@/lib/wedding/tools/wedding";
import { opLog } from "@/server/operational-log";
import { toWedding } from "./rows";
import { readStoredWith, type Reader } from "./stored";
import { whoDid, type Did } from "./told";

/**
 * A wedding for somebody who takes their data with them (`account-export.ts`).
 *
 * The rows are in the export as they stand in the tables. The new tools keep a
 * good part of what they know in one column for each row, `more`, and nobody
 * can read that. So here is the same wedding as Guests, Money, Seating and Run
 * sheet show it, with every part by its name, and what was done last, by whom.
 *
 * Whoever calls has made sure that these weddings are theirs. A family's reply
 * link is never in it, and no link to the run sheet: the wedding itself doesn't
 * know them.
 */
export type ReadableWedding = Readonly<{ projectId: string; name: string | null }> & (
  | Readonly<{
    /** Every amount of money in it is in cents. */
    amounts: "in cents";
    day: Wedding["day"]; guests: Wedding["people"]; money: Wedding["money"]; seating: Wedding["room"]; runSheet: Wedding["run"];
    lastChanges: readonly Readonly<{ at: string; who: string | null; in: Did["part"]; what: string }>[];
  }>
  | Readonly<{ unreadable: true }>
);

export async function readableWeddings(database: Reader, projectIds: readonly string[], reader: string): Promise<ReadableWedding[]> {
  const all: ReadableWedding[] = [];
  for (const projectId of projectIds) {
    try {
      const stored = await readStoredWith(database, projectId, reader);
      if (!stored?.isWedding) continue;
      const { day, people, money, room, run } = toWedding(stored.rows, stored.context);
      const lastChanges = stored.done.map(([, who, when, part, text]) => ({ at: new Date(when * 1000).toISOString(), who: whoDid(who, stored.context), in: part, what: text }));
      all.push({ projectId, name: stored.name, amounts: "in cents", day, guests: people, money, seating: room, runSheet: run, lastChanges });
    } catch (error) {
      // The rows are in the export all the same, so nothing is missing from it.
      opLog("error", "wedding_tools", "A wedding could not be put into words for an export", { failureKind: error instanceof Error ? error.name : "unknown" });
      all.push({ projectId, name: null, unreadable: true });
    }
  }
  return all;
}
