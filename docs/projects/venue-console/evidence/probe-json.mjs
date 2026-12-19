import { createRequire } from "node:module"; const { createClient } = createRequire(new URL("../../../../package.json", import.meta.url))("@libsql/client");
// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute path given to
// createRequire was rewritten, as a path to the App root. In-memory database, invented rows; judge-safety.md cites it.
const c = createClient({ url: ":memory:" });
await c.execute("create table comp_codes(code text, notes text, redeemed int)");
await c.execute("create table organisation_plans(id text, licence_code_id text, issuance_id text)");
await c.execute("insert into comp_codes values ('GIFT-1','for an invented couple',1)");
await c.execute(`insert into comp_codes values ('VENUE-1','{"venue_issuance":{"licenseCodeId":"vlc-1","issuanceId":"vi-1"}}',1)`);
await c.execute("insert into organisation_plans values ('p1','vlc-1','vi-1')");
const q = (sql) => c.execute(sql).then(r => "ok rows=" + r.rows.length, e => "error: " + e.message);
console.log("unguarded:", await q(`select p.id from organisation_plans p join comp_codes c on json_extract(c.notes,'$.venue_issuance.licenseCodeId') = p.licence_code_id and json_extract(c.notes,'$.venue_issuance.issuanceId') = p.issuance_id where c.redeemed=1`));
console.log("guarded:", await q(`select p.id from comp_codes c join organisation_plans p on p.licence_code_id = case when json_valid(c.notes) then json_extract(c.notes,'$.venue_issuance.licenseCodeId') end where c.redeemed=1`));
const v = await c.execute("select sqlite_version() v"); console.log("sqlite", v.rows[0].v);
