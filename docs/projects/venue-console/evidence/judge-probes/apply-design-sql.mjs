// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root. It takes the design file to read as its argument.
// Judge probe: apply a design's 0048 SQL the way scripts/db/migrate.mjs atomicWrite does
// (one client.batch of chunks + proof guards), and separately the way memory-test-db does
// (executeMultiple, foreign keys off). Reports proof results through the runner's guard form.
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const require = createRequire(new URL("../../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");
const [, , docPath] = process.argv;
const doc = readFileSync(docPath, "utf8");
const sqlText = /```sql\n([\s\S]*?)\n```/.exec(doc)[1];
const proofs = [];
for (const m of doc.matchAll(/^\| `([a-z0-9-]+)` \| `(SELECT [^`]+)` \| (.+?) \|$/gm)) {
  proofs.push({ id: m[1], sql: m[2], expected: m[3].replace(/[`"]/g, "").trim() });
}
const jsonProof = /\{"id": "([a-z0-9-]+)", "sql": "((?:[^"\\]|\\.)*)", "expected": ("(?:[^"\\]|\\.)*"|-?\d+)\}/g;
for (const m of doc.matchAll(jsonProof)) {
  proofs.push({ id: m[1], sql: JSON.parse('"' + m[2] + '"'), expected: String(JSON.parse(m[3])) });
}
const chunks = sqlText.split("--> statement-breakpoint").map(s => s.trim()).filter(Boolean);
const out = { chunks: chunks.length, proofCount: proofs.length, proofIds: proofs.map(p => p.id), runnerBatch: null, failedProofs: [], fixtureReplay: null, badProofShape: [] };
for (const p of proofs) if (!/^SELECT\b/i.test(p.sql.trim()) || p.sql.includes(";")) out.badProofShape.push(p.id);
const dir = mkdtempSync(join(process.env.TEMP || ".", "judge-0048-"));
try {
  const c = createClient({ url: pathToFileURL(join(dir, "a.db")).href });
  await c.execute("PRAGMA foreign_keys=ON");
  const T = "__signal_migration_proofs";
  const guards = [`DROP TABLE IF EXISTS temp.${T}`, `CREATE TEMP TABLE ${T} (id TEXT PRIMARY KEY NOT NULL, actual TEXT NOT NULL, expected TEXT NOT NULL, CHECK (actual = expected))`];
  for (const p of proofs) guards.push({ sql: `INSERT INTO temp.${T} (id, actual, expected) VALUES (?, COALESCE(CAST((SELECT value FROM (${p.sql}) LIMIT 1) AS TEXT), '__NO_ROW__'), ?)`, args: [p.id, String(p.expected)] });
  guards.push(`DROP TABLE temp.${T}`);
  try { await c.batch([...chunks, ...guards], "write"); out.runnerBatch = "ok"; }
  catch (e) {
    out.runnerBatch = "FAILED: " + String(e.message).slice(0, 160) + " at statementIndex " + e.statementIndex;
    const i = Number(e.statementIndex) - chunks.length - 2;
    if (i >= 0 && i < proofs.length) out.runnerBatch += " (proof " + proofs[i].id + ")";
  }
  const d = createClient({ url: pathToFileURL(join(dir, "b.db")).href });
  await d.execute("PRAGMA foreign_keys=ON");
  for (const ch of chunks) await d.execute(ch);
  for (const p of proofs) {
    try {
      const r = await d.execute(`SELECT value FROM (${p.sql}) LIMIT 1`);
      const v = r.rows[0]?.value;
      if (String(v) !== String(p.expected)) out.failedProofs.push(`${p.id}: got ${v} want ${p.expected}`);
    } catch (e) { out.failedProofs.push(`${p.id}: ERROR ${String(e.message).slice(0, 120)}`); }
  }
  c.close(); d.close();
  const f = createClient({ url: ":memory:" });
  await f.execute("PRAGMA foreign_keys = OFF");
  try { await f.executeMultiple(sqlText); out.fixtureReplay = "ok"; } catch (e) { out.fixtureReplay = "FAILED: " + e.message; }
  f.close();
} finally { try { rmSync(dir, { recursive: true, force: true }); } catch {} }
console.log(JSON.stringify(out, null, 2));
