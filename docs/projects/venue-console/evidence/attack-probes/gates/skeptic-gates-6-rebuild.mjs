// Skeptic probe for gates-6: is loosening organisations' CHECKs a rebuild that "spreads to every console table"?
// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). The absolute path given to createRequire
// was rewritten as a path to the App root, and the relative path to DESIGN.md now points at the committed
// design beside this folder. skeptic-gates-6-rebuild.out.txt is its output from the design session, cut
// after the last line the probe prints: the final rmSync of its temporary folder then failed with EBUSY on
// Windows (the database file was still held open), a cleanup fault after every result was printed.
// Applies DESIGN.md 2.1 to a temp file-backed libSQL db, inserts one venue with a member, then runs the App's own
// precedented rebuild order (0036: create *_new, copy, DROP old, RENAME new -> old name) through client.migrate,
// the FK-safe envelope the receipt runner uses for ledger entries with migrationEnvelope "libsql-migrate".
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const require = createRequire(new URL("../../../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");

const design = readFileSync(new URL("../../../DESIGN.md", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const block = design.slice(design.indexOf("### 2.1 The SQL, complete")).match(/```sql\n([\s\S]*?)```/)[1];
const chunks = block.split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
const orgTable = chunks.find((c) => /CREATE TABLE organisations \(/.test(c));

const dir = mkdtempSync(join(tmpdir(), "gates6-"));
const db = createClient({ url: pathToFileURL(join(dir, "probe.db")).href });
await db.execute("PRAGMA foreign_keys = ON");
for (const c of chunks) await db.execute(c);
console.log("applied chunks:", chunks.length);

const orgId = "org_" + "a".repeat(24);
await db.execute({ sql: `INSERT INTO organisations (id,kind,sponsor_id,slug,name,environment,standing,allowance,eligibility_kind,
  eligibility_starts_at,eligibility_ends_at,terms_revision,provision_hash,joined_on,created_at,updated_at)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  args: [orgId, "venue", "sponsor_a", "invented-house", "Invented House", "internal_test", "active", 80, "standard", 1, 2, 1, "0".repeat(64), "2027-03-01", 1, 1] });
await db.execute({ sql: "INSERT INTO organisation_members (id, organisation_id, user_id, role, created_at) VALUES (?,?,?,?,?)",
  args: ["om_" + "b".repeat(24), orgId, "user_invented", "owner", 1] });

const fkList = async () => (await db.execute(`SELECT m.name AS child, f."table" AS parent FROM sqlite_master m, pragma_foreign_key_list(m.name) f
  WHERE m.type='table' AND m.name LIKE 'organisation_%' ORDER BY 1`)).rows.map((r) => `${r.child}->${r.parent}`).join(", ");
const before = await fkList();
console.log("child FKs before:", before);

// Loosened copy: drop the standing and eligibility value sets, allowance nullable and >= 0.
const loosened = orgTable
  .replace("CREATE TABLE organisations (", "CREATE TABLE organisations_new (")
  .replace("allowance integer NOT NULL,", "allowance integer,")
  .replace(/\n\s*CONSTRAINT organisation_standing CHECK\([^\n]*\n/, "\n")
  .replace(/CONSTRAINT organisation_allowance CHECK\(allowance BETWEEN 0 AND 10000\)/, "CONSTRAINT organisation_allowance CHECK(allowance IS NULL OR allowance >= 0)")
  .replace(/\n\s*CONSTRAINT organisation_eligibility_kind CHECK\([^\n]*\n/, "\n");
const indexes = chunks.filter((c) => /CREATE UNIQUE INDEX organisations_/.test(c));

// A: plain batch("write") with foreign_keys ON (no envelope).
try {
  await db.batch([loosened, "INSERT INTO organisations_new SELECT * FROM organisations", "DROP TABLE organisations",
    "ALTER TABLE organisations_new RENAME TO organisations", ...indexes], "write");
  console.log("A batch(write), FK on: OK");
} catch (e) { console.log("A batch(write), FK on: FAILED ->", String(e.message).split("\n")[0].slice(0, 120)); }

// B: the runner's FK-safe envelope (client.migrate), as 0036 uses, followed by the runner-style FK proof.
try {
  await db.migrate([loosened, "INSERT INTO organisations_new SELECT * FROM organisations", "DROP TABLE organisations",
    "ALTER TABLE organisations_new RENAME TO organisations", ...indexes]);
  console.log("B client.migrate (FK-safe envelope): OK");
} catch (e) { console.log("B client.migrate: FAILED ->", String(e.message).split("\n")[0].slice(0, 120)); }

const after = await fkList();
console.log("child FKs after: ", after);
console.log("child FKs unchanged:", before === after);
console.log("foreign_key_check rows:", (await db.execute("SELECT COUNT(*) AS n FROM pragma_foreign_key_check")).rows[0].n);
console.log("member still joins its venue:", (await db.execute("SELECT COUNT(*) AS n FROM organisation_members m JOIN organisations o ON o.id = m.organisation_id")).rows[0].n);
console.log("foreign_keys pragma after:", (await db.execute("PRAGMA foreign_keys")).rows[0].foreign_keys);
for (const [label, patch] of [["standing 'trial'", "standing='trial'"], ["allowance NULL", "allowance=NULL"], ["eligibility_kind 'founding_25'", "eligibility_kind='founding_25'"]]) {
  try { await db.execute(`UPDATE organisations SET ${patch} WHERE id='${orgId}'`); console.log("ACCEPTED after rebuild:", label); }
  catch (e) { console.log("REFUSED after rebuild:", label, String(e.message).split("\n")[0].slice(0, 90)); }
}
const otherTablesTouched = (await db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'organisation%' ORDER BY 1")).rows.map((r) => r.name).join(", ");
console.log("tables now:", otherTablesTouched);
db.close();
rmSync(dir, { recursive: true, force: true });
