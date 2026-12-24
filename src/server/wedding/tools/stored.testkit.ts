import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { freshFileDb } from "../../db/memory-test-db";
import * as schema from "../../db/schema";
import { users, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { NO_ROWS, toRows, toWedding } from "./rows";
import { readStored, writeStoredWith, type Stored, type ToolsDatabase } from "./stored";

/** For tests only: a database with three invented people and two weddings. Mara and Finn plan the first, Aoife the second. */
export const ONE = "p-0000000000000000000041";
export const TWO = "p-0000000000000000000042";
export const NOW = Date.parse("2027-01-15T12:00:00Z") / 1000;

let first: Promise<string> | null = null;
/** Making the tables takes seconds. So it is done once in a file of tests, and each test gets a copy. */
export async function seeded(): Promise<Readonly<{ db: ToolsDatabase; client: Client; cleanup: () => void }>> {
  const from = await (first ??= made());
  const folder = mkdtempSync(join(tmpdir(), "wedding-tools-"));
  const file = join(folder, "test.db");
  copyFileSync(from, file);
  const client = createClient({ url: pathToFileURL(file).href });
  await client.execute("PRAGMA foreign_keys = OFF");
  // Many hundred saves in one test: this way each is one write to the disk, and not four.
  await client.execute("PRAGMA journal_mode = WAL");
  return { db: drizzle(client, { schema }), client, cleanup: () => { client.close(); gone(folder); } };
}
function gone(folder: string): void {
  try {
    rmSync(folder, { recursive: true, force: true });
  } catch {
    // Windows may hold on to the file for a moment longer.
  }
}
async function made(): Promise<string> {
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
  await client.execute("PRAGMA wal_checkpoint(TRUNCATE)");
  const [{ file }] = (await client.execute("select file from pragma_database_list where name = 'main'")).rows as unknown as [{ file: string }];
  const folder = mkdtempSync(join(tmpdir(), "wedding-tools-"));
  const copy = join(folder, "first.db");
  copyFileSync(file.startsWith("file:") ? fileURLToPath(file) : file, copy);
  cleanup();
  process.once("exit", () => gone(folder));
  return copy;
}

/**
 * The real database lets one write after the other. A file on this disk refuses
 * the second, so here they wait for each other.
 *
 * `client`: all of them on this one connection, for a test with hundreds of
 * saves. Opening and closing one for each of them breaks the file driver on
 * Windows sooner or later. Nobody may read while something is being saved then.
 */
export function oneByOne(db: ToolsDatabase, client: Client | null = null): ToolsDatabase {
  let last: Promise<unknown> = Promise.resolve();
  const onThis = async <T>(f: (tx: never) => Promise<T>): Promise<T> => {
    await client!.execute("BEGIN IMMEDIATE");
    try {
      const done = await f(db as never);
      await client!.execute("COMMIT");
      return done;
    } catch (error) {
      await client!.execute("ROLLBACK");
      throw error;
    }
  };
  const transaction: ToolsDatabase["transaction"] = (f, config) => {
    const mine = last.then(() => (client ? onThis(f as never) : db.transaction(f, config))) as ReturnType<typeof f>;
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
/** Makes the project the one this wedding is about: its name, its day. */
export async function asProject(db: ToolsDatabase, ws: string, W: Wedding): Promise<void> {
  await db.update(workspaces).set({ name: W.day.couple.join(" & "), primaryDate: W.day.day }).where(eq(workspaces.id, ws));
}
export const revisionOf = async (db: ToolsDatabase, ws: string): Promise<number> => (await db.select().from(weddingSettings).where(and(eq(weddingSettings.workspaceId, ws))))[0]?.revision ?? 0;
