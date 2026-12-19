// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root. In-memory database; no saved output.
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");
const c = createClient({ url: ":memory:" });
await c.executeMultiple(`
CREATE TABLE comp_codes (code TEXT PRIMARY KEY, notes TEXT);
CREATE TABLE entitlements (id TEXT PRIMARY KEY, notes TEXT, source TEXT);
CREATE TABLE sponsored_use_intents (id TEXT PRIMARY KEY, entitlement_id TEXT, created_at INTEGER);
CREATE TABLE organisation_plans (id TEXT PRIMARY KEY, organisation_id TEXT NOT NULL, issuance_id TEXT NOT NULL, licence_code_id TEXT NOT NULL);
CREATE UNIQUE INDEX pl ON organisation_plans(licence_code_id);
INSERT INTO comp_codes VALUES ('VENUE-AAAA', '{"venue_issuance":{"licenseCodeId":"lc_1","issuanceId":"iss_1"}}');
INSERT INTO comp_codes VALUES ('OPS-BBBB', 'Typed by an operator for a friend');
INSERT INTO entitlements VALUES ('e1','comp:VENUE-AAAA','comp'), ('e2','comp:OPS-BBBB','comp');
INSERT INTO sponsored_use_intents VALUES ('i1','e1',10), ('i2','e2',10);
INSERT INTO organisation_plans VALUES ('op_1','org_1','iss_1','lc_1');
`);
const q = (on) => `SELECT p.id FROM sponsored_use_intents i JOIN entitlements e ON e.id = i.entitlement_id JOIN comp_codes c ON c.code = substr(e.notes, 6) JOIN organisation_plans p ON ${on} WHERE p.organisation_id = ? AND e.source = 'comp' AND e.notes LIKE 'comp:%' AND json_valid(c.notes)`;
const bare = q("p.licence_code_id = json_extract(c.notes, '$.venue_issuance.licenseCodeId') AND p.issuance_id = json_extract(c.notes, '$.venue_issuance.issuanceId')");
const guarded = q("p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END AND p.issuance_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.issuanceId') END");
for (const [name, sql] of [["where-only json_valid", bare], ["case-guarded", guarded]]) {
  try { const r = await c.execute({ sql, args: ["org_1"] }); console.log(name + ":", r.rows.map(x => x.id)); } catch (e) { console.log(name + ":", e.message); }
  try { const p = await c.execute({ sql: "EXPLAIN QUERY PLAN " + sql, args: ["org_1"] }); console.log("  plan:", p.rows.map(x => x.detail).join(" | ")); } catch (e) { console.log("  plan error", e.message); }
}
