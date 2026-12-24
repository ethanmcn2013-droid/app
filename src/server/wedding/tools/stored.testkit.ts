import { and, eq } from "drizzle-orm";
import { freshFileDb } from "../../db/memory-test-db";
import { users, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { NO_ROWS, toRows, toWedding } from "./rows";
import { readStored, writeStoredWith, type Stored, type ToolsDatabase } from "./stored";

/** For tests only: a database with three invented people and two weddings. Mara and Finn plan the first, Aoife the second. */
export const ONE = "p-0000000000000000000041";
export const TWO = "p-0000000000000000000042";
export const NOW = Date.parse("2027-01-15T12:00:00Z") / 1000;

export async function seeded(): Promise<Readonly<{ db: ToolsDatabase; client: Awaited<ReturnType<typeof freshFileDb>>["client"]; cleanup: () => void }>> {
  const { db, client, cleanup } = await freshFileDb();
  const person = (id: string, name: string) => ({ id, clerkId: id, handle: id, name, email: `${id}@example.test`, initials: name[0]!, color: "fixture" });
  await db.insert(users).values([person("mara", "Mara Byrne"), person("finn", "Finn Doyle"), person("aoife", "Aoife Kelly")]);
  await db.insert(workspaces).values([
    { id: ONE, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding", primaryDate: "2027-06-12" },
    { id: TWO, slug: "aoife", name: "Aoife’s wedding", ownerUserId: "aoife", activeDomain: "wedding" },
  ]);
  await db.insert(workspaceMembers).values([
    { workspaceId: ONE, userId: "mara", role: "owner", joinedAt: new Date(1_000_000) }, { workspaceId: ONE, userId: "finn", role: "member", joinedAt: new Date(2_000_000) },
    { workspaceId: TWO, userId: "aoife", role: "owner", joinedAt: new Date(1_000_000) },
  ]);
  return { db, client, cleanup };
}

/** The real database lets one write after the other. A file on this disk refuses the second, so here they wait for each other. */
export function oneByOne(db: ToolsDatabase): ToolsDatabase {
  let last: Promise<unknown> = Promise.resolve();
  const transaction: ToolsDatabase["transaction"] = (f, config) => {
    const mine = last.then(() => db.transaction(f, config));
    last = mine.catch(() => undefined);
    return mine;
  };
  return new Proxy(db, { get: (of, key) => (key === "transaction" ? transaction : Reflect.get(of, key, of)) });
}

export async function storedOf(db: ToolsDatabase, ws: string, reader: string | null = "mara", now?: number): Promise<Stored> {
  const stored = await readStored(db, ws, reader, now);
  if (!stored) throw new Error(`no project ${ws}`);
  return stored;
}
export const weddingIn = async (db: ToolsDatabase, ws: string, reader: string | null = "mara", now?: number): Promise<Wedding> => {
  const stored = await storedOf(db, ws, reader, now);
  return toWedding(stored.rows, stored.context);
};

/** Puts a wedding into a project as it is, whatever is there. */
export async function putWedding(db: ToolsDatabase, ws: string, W: Wedding, now?: number): Promise<void> {
  const stored = await storedOf(db, ws, "mara", now);
  await db.transaction(async (tx) => { await writeStoredWith(tx, { ...stored, rows: { ...NO_ROWS, settings: stored.rows.settings } }, toRows(W, NO_ROWS, stored.context, { at: now ?? NOW, by: "mara" }), "mara"); });
}
export const revisionOf = async (db: ToolsDatabase, ws: string): Promise<number> => (await db.select().from(weddingSettings).where(and(eq(weddingSettings.workspaceId, ws))))[0]?.revision ?? 0;
