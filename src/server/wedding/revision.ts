import "server-only";

import { sql } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/server/db/schema";
import { weddingSettings } from "@/server/db/schema";

/**
 * Says that something of this wedding has changed, whichever screen changed it.
 * A page that is open asks every so often whether there is anything newer than
 * what it has (`tools/save.ts`), and this number is the answer. So the
 * wedding's name, its date and its currency raise it too, though none of the
 * three is kept with the tools. It gives back the new one.
 */
export async function raiseRevisionWith(tx: Pick<LibSQLDatabase<typeof schema>, "insert">, workspaceId: string): Promise<number> {
  const [row] = await tx.insert(weddingSettings)
    .values({ workspaceId, revision: 1, updatedAt: Math.floor(Date.now() / 1000) })
    .onConflictDoUpdate({ target: weddingSettings.workspaceId, set: { revision: sql`${weddingSettings.revision} + 1` } })
    .returning({ revision: weddingSettings.revision });
  return row!.revision;
}
