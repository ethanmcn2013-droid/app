// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root. Do not run it inside the repository: it writes
// a temporary database beside itself. Its output is quoted in DESIGN.md section 12.1 (R1).
// Throwaway check for design-invariants.md: do several nested transactions in a row,
// inside one outer libSQL transaction, commit and roll back as one unit?
// Uses only the worktree's installed drizzle-orm and @libsql/client. Writes one temp
// database file beside this script and removes it.
import { createRequire } from "node:module";
import { mkdtempSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(new URL("../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");
const { drizzle } = require("drizzle-orm/libsql");
const { sql } = require("drizzle-orm");

const here = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(here, "spike-db-"));
const client = createClient({ url: pathToFileURL(join(dir, "spike.db")).href });
const db = drizzle(client);
const count = async (table) => Number((await client.execute(`SELECT COUNT(*) AS n FROM ${table}`)).rows[0].n);
const out = {};
try {
  await client.execute("CREATE TABLE codes (id text PRIMARY KEY)");
  await client.execute("CREATE TABLE plans (id text PRIMARY KEY)");

  // 1. Three nested transactions in a row, then outer rows: all commit.
  await db.transaction(async (tx) => {
    for (const id of ["a", "b", "c"]) {
      await tx.transaction(async (inner) => { await inner.run(sql`INSERT INTO codes (id) VALUES (${id})`); });
      await tx.run(sql`INSERT INTO plans (id) VALUES (${id})`);
    }
  }, { behavior: "immediate" });
  out.commitTogether = { codes: await count("codes"), plans: await count("plans") };

  // 2. Two nested transactions succeed and release, then the outer body throws: nothing stays.
  await client.execute("DELETE FROM codes"); await client.execute("DELETE FROM plans");
  let threw = false;
  try {
    await db.transaction(async (tx) => {
      for (const id of ["a", "b"]) {
        await tx.transaction(async (inner) => { await inner.run(sql`INSERT INTO codes (id) VALUES (${id})`); });
        await tx.run(sql`INSERT INTO plans (id) VALUES (${id})`);
      }
      throw new Error("synthetic failure after two released savepoints");
    }, { behavior: "immediate" });
  } catch { threw = true; }
  out.outerThrowRollsBackReleased = { threw, codes: await count("codes"), plans: await count("plans") };

  // 3. The third nested transaction fails inside (trigger), the error propagates: nothing stays.
  await client.execute("CREATE TRIGGER third_fails BEFORE INSERT ON codes WHEN (SELECT COUNT(*) FROM codes) >= 2 BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END");
  threw = false;
  try {
    await db.transaction(async (tx) => {
      for (const id of ["a", "b", "c"]) {
        await tx.transaction(async (inner) => { await inner.run(sql`INSERT INTO codes (id) VALUES (${id})`); });
        await tx.run(sql`INSERT INTO plans (id) VALUES (${id})`);
      }
    }, { behavior: "immediate" });
  } catch { threw = true; }
  out.innerFailureRollsBackAll = { threw, codes: await count("codes"), plans: await count("plans") };
  await client.execute("DROP TRIGGER third_fails");

  // 4. After the failure the same connection still works (no dangling transaction).
  await db.transaction(async (tx) => {
    await tx.transaction(async (inner) => { await inner.run(sql`INSERT INTO codes (id) VALUES ('z')`); });
  }, { behavior: "immediate" });
  out.connectionUsableAfterFailure = { codes: await count("codes") };
} finally {
  client.close();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may hold the handle briefly */ }
}
console.log(JSON.stringify(out, null, 2));
