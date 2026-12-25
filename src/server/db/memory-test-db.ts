import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * Build a fresh in-memory libSQL database for integration tests.
 *
 * Normal tests apply the content-addressed current-schema baseline. Historical
 * files 0000-0013 are adoption evidence, not a bootstrap path, and must never
 * be replayed against an existing database.
 *
 * Foreign keys are OFF on purpose: tests that assert tenant deletes and reads
 * must prove the explicit predicates do the work, never a cascade.
 */
export type MemoryTestDbOptions = Readonly<{
  /** Exceptional hook for the focused 0013 legacy-data migration test only. */
  beforeMigration?: (
    filename: string,
    client: ReturnType<typeof createClient>,
  ) => Promise<void>;
}>;

export async function freshMemoryDb(options: MemoryTestDbOptions = {}) {
  const here = dirname(fileURLToPath(import.meta.url));
  const drizzleDir = join(here, "..", "..", "..", "drizzle");
  const client = createClient({ url: ":memory:" });
  await client.execute("PRAGMA foreign_keys = OFF");

  if (!options.beforeMigration) {
    const runtimeFiles = readdirSync(drizzleDir)
      .filter((file) => /^\d{4}_.+\.sql$/.test(file) && file >= "0014_")
      .sort();
    for (const file of runtimeFiles) {
      await client.executeMultiple(readFileSync(join(drizzleDir, file), "utf8"));
    }
  } else {
    // Deliberately isolated historical replay used only to prove 0013's data
    // transformation. The old chain depended on this push-only attachment
    // table, so it is not the supported fresh-database runner.
    await client.executeMultiple(`
      CREATE TABLE IF NOT EXISTS attachments (
        id text PRIMARY KEY NOT NULL,
        workspace_id text,
        task_id text NOT NULL,
        uploader_user_id text NOT NULL,
        filename text NOT NULL,
        stored_path text NOT NULL,
        mime_type text NOT NULL,
        size_bytes integer NOT NULL,
        created_at integer DEFAULT (unixepoch()) NOT NULL
      );
    `);
    const files = readdirSync(drizzleDir)
      .filter((file) => /^\d{4}_.+\.sql$/.test(file) && file < "0014_")
      .sort();
    for (const file of files) {
      await options.beforeMigration(file, client);
      await client.executeMultiple(readFileSync(join(drizzleDir, file), "utf8"));
    }
  }

  return { client, db: drizzle(client, { schema }) };
}

let ours: string | null = null;
let folders = 0;
/** Tries for twenty seconds, and takes nothing but the one folder it is told. */
const AFTERWARDS = `
const { rmSync } = require("node:fs");
for (let i = 0; i < 100; i++) {
  try { rmSync(process.argv[1], { recursive: true, force: true }); break; }
  catch { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200); }
}`;

/**
 * A new folder for a database that a test needs on the disk. All of them lie in
 * one, and that one goes when the tests of this file are over.
 *
 * Windows lets nobody delete a database that a process has opened, not even
 * after closing it. So there a small process of its own does it, as soon as
 * this one is gone.
 */
export function testFolder(): string {
  if (ours === null) {
    const all = (ours = mkdtempSync(join(tmpdir(), "signal-file-db-")));
    process.once("exit", () => {
      try {
        rmSync(all, { recursive: true, force: true });
      } catch {
        spawn(process.execPath, ["-e", AFTERWARDS, all], { detached: true, stdio: "ignore", windowsHide: true }).unref();
      }
    });
  }
  const folder = join(ours, String(++folders));
  mkdirSync(folder);
  return folder;
}

/**
 * Transaction-capable sibling for integration tests. libSQL reconnects after
 * an interactive transaction against `:memory:`, which destroys that isolated
 * database; an owned temporary file keeps the same schema. The returned cleanup
 * function closes it, and it is gone when the tests of this file are over.
 */
export async function freshFileDb() {
  const here = dirname(fileURLToPath(import.meta.url));
  const drizzleDir = join(here, "..", "..", "..", "drizzle");
  const client = createClient({
    url: pathToFileURL(join(testFolder(), "test.db")).href,
  });
  await client.execute("PRAGMA foreign_keys = OFF");
  const runtimeFiles = readdirSync(drizzleDir)
    .filter((file) => /^\d{4}_.+\.sql$/.test(file) && file >= "0014_")
    .sort();
  for (const file of runtimeFiles) {
    await client.executeMultiple(readFileSync(join(drizzleDir, file), "utf8"));
  }
  return {
    client,
    db: drizzle(client, { schema }),
    cleanup: () => client.close(),
  };
}
