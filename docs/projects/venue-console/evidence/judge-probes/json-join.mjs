// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root, and the free-text note in GIFT-1 was reworded to name no
// one (it is still free text, which is all the probe needs). In-memory database, invented rows; judge-correctness.md cites it.
import { createRequire } from "node:module";
const require = createRequire(new URL("../../../../../package.json", import.meta.url));
const { createClient } = require("@libsql/client");
const c = createClient({ url: ":memory:" });
await c.executeMultiple(`
CREATE TABLE comp_codes(code text primary key, notes text);
CREATE TABLE entitlements(id text primary key, source text, notes text, started_at integer);
CREATE TABLE organisation_plans(id text primary key, organisation_id text, licence_code_id text, issuance_id text, start_observed_at integer, withdrawn_at integer);
INSERT INTO comp_codes VALUES('GIFT-1','student promo for an invented person');
INSERT INTO comp_codes VALUES('VENUE-A', json_object('venue_issuance', json_object('licenseCodeId','vlc-1','issuanceId','vi-1')));
INSERT INTO entitlements VALUES('e1','comp','comp:VENUE-A',100);
INSERT INTO organisation_plans VALUES('p1','o1','vlc-1','vi-1',NULL,NULL);
`);
const unguarded = `SELECT p.id AS plan_id, MIN(e.started_at) AS started_at FROM organisation_plans p
JOIN comp_codes c ON json_extract(c.notes, '$.venue_issuance.licenseCodeId') = p.licence_code_id
                 AND json_extract(c.notes, '$.venue_issuance.issuanceId') = p.issuance_id
JOIN entitlements e ON e.source = 'comp' AND e.notes = 'comp:' || c.code
WHERE p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL GROUP BY p.id`;
try { console.log("unguarded:", (await c.execute({ sql: unguarded, args: ["o1"] })).rows); } catch (e) { console.log("unguarded error:", e.message); }
const guarded = unguarded.replaceAll("json_extract(c.notes,", "json_extract(CASE WHEN json_valid(c.notes) THEN c.notes END,");
try { console.log("guarded:", (await c.execute({ sql: guarded, args: ["o1"] })).rows); } catch (e) { console.log("guarded error:", e.message); }
console.log((await c.execute("select sqlite_version() v")).rows);
