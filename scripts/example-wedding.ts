/**
 * Puts one of the demo's weddings into a project, with new ids for everything
 * in it, to try the wedding tools with. The people are invented.
 *
 *   node --import tsx --import ./src/test/register-server-only.mjs scripts/example-wedding.ts \
 *     --db file:./.data/try.db --project <id> --name mara [--today 2026-12-24] [--replace]
 *
 * `--name`: mara (all three tools full), empty, building, big, unusual, late or
 * changed. `--today`: the day it is set on; every date moves along with it.
 *
 * For tests and for a hand at the keyboard, never for the app: a project's own
 * guests, money and tables would be gone. So it takes nothing but a file on
 * this disk that has the app's tables, and a wedding that has something in it
 * already only with `--replace`.
 */

import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import type { Wedding } from "../src/lib/wedding/tools/wedding";
import * as schema from "../src/server/db/schema";
import { example } from "../src/server/wedding/tools/example.testkit";
import { toRows } from "../src/server/wedding/tools/rows";
import { readStored, writeStoredWith, type ToolsDatabase } from "../src/server/wedding/tools/stored";
import { SAMPLES } from "../src/server/wedding/tools/walk.testkit";

type Name = (typeof SAMPLES)[number];
type Asked = Readonly<{ project: string; name: Name; today?: string; replace?: boolean; now?: number }>;

/** Only a file on this disk, or memory. Anything with a host in it is somebody's real wedding. */
export const isOnThisDisk = (url: string): boolean => /^file:(?!\/\/[^/])/.test(url) || url === ":memory:";

export async function putExample(db: ToolsDatabase, { project, name, today = new Date().toISOString().slice(0, 10), replace = false, now = Math.floor(Date.now() / 1000) }: Asked): Promise<Wedding> {
  if (!SAMPLES.includes(name)) throw new Error(`There is no wedding called ${name}. There are: ${SAMPLES.join(", ")}.`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("--today is a day like 2026-12-24.");
  const W = example(name, today);
  const [row] = await db.select({ owner: schema.workspaces.ownerUserId }).from(schema.workspaces).where(eq(schema.workspaces.id, project));
  if (!row) throw new Error(`There is no project ${project} in this file.`);
  const before = await readStored(db, project, row.owner, now);
  const full = before && [before.rows.households, before.rows.costs, before.rows.tables].some((l) => l.length > 0);
  if (full && !replace) throw new Error("This wedding has something in it already. With --replace it is gone.");
  await db.update(schema.workspaces).set({ name: W.day.couple.join(" & "), primaryDate: W.day.day, activeDomain: "wedding" }).where(eq(schema.workspaces.id, project));
  const stored = await readStored(db, project, row.owner, now);
  if (!stored) throw new Error(`There is no project ${project} in this file.`);
  await db.transaction(async (tx) => { await writeStoredWith(tx, stored, toRows(W, stored.rows, stored.context, { at: now, by: row.owner ?? "" }), row.owner); });
  return W;
}

async function main(args: readonly string[]): Promise<void> {
  const of = (flag: string): string | undefined => { const i = args.indexOf(`--${flag}`); return i < 0 ? undefined : args[i + 1]; };
  const [url, project, name] = [of("db"), of("project"), of("name")];
  if (!url || !project || !name) throw new Error("It needs --db file:<path>, --project <id> and --name <wedding>.");
  if (!isOnThisDisk(url)) throw new Error("Only a file on this disk: --db file:<path>.");
  const client = createClient({ url });
  try {
    const W = await putExample(drizzle(client, { schema }) as ToolsDatabase, { project, name: name as Name, today: of("today"), replace: args.includes("--replace") });
    console.log(`${name}: ${W.people.households.length} households, ${W.money.costs.length} costs and ${W.room.tables.length} tables are in ${project}.`);
  } finally {
    client.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch((error: unknown) => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
}
