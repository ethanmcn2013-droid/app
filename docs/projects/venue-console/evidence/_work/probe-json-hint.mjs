// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root. In-memory database; no saved output.
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");
const c = createClient({ url: ":memory:" });
await c.executeMultiple(`
CREATE TABLE comp_codes (code TEXT PRIMARY KEY, redeemed INTEGER NOT NULL DEFAULT 0, expires_at INTEGER, notes TEXT);
CREATE TABLE organisation_plans (id TEXT PRIMARY KEY, organisation_id TEXT NOT NULL, issuance_id TEXT NOT NULL, licence_code_id TEXT NOT NULL, start_observed_at INTEGER, withdrawn_at INTEGER);
CREATE UNIQUE INDEX pl ON organisation_plans(licence_code_id);
INSERT INTO comp_codes VALUES ('VENUE-AAAA', 1, NULL, '{"venue_issuance":{"licenseCodeId":"lc_1"}}');
INSERT INTO comp_codes VALUES ('OPS-BBBB', 0, 5, 'Typed by an operator for a friend');
INSERT INTO organisation_plans VALUES ('op_1','org_1','iss_1','lc_1',NULL,NULL);
`);
const tail = "WHERE p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL AND (c.redeemed <> 0 OR c.expires_at IS NOT NULL)";
const bare = `SELECT p.id FROM comp_codes c INNER JOIN organisation_plans p ON p.licence_code_id = json_extract(c.notes, '$.venue_issuance.licenseCodeId') ${tail}`;
const guarded = `SELECT p.id FROM comp_codes c INNER JOIN organisation_plans p ON p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END ${tail}`;
try { await c.execute({ sql: bare, args: ["org_1"] }); console.log("bare: ok"); } catch (e) { console.log("bare:", e.message); }
const r = await c.execute({ sql: guarded, args: ["org_1"] }); console.log("guarded:", r.rows.map(x => x.id));
const plan = await c.execute({ sql: "EXPLAIN QUERY PLAN " + guarded, args: ["org_1"] }); console.log("plan:", plan.rows.map(x => x.detail).join(" | "));
