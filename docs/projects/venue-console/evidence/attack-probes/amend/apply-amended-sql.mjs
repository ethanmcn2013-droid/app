// Probe: apply the amended section 2.1 SQL block from DESIGN.md to an empty in-memory database.
// Proof-folder copy (committed 3 December 2026, DESIGN.md 14.5). The absolute import path was
// rewritten, and the relative path to DESIGN.md now points at the committed design beside this folder.
// apply-amended-sql.out.txt is its output from 3 December 2026, against the draft of that day.
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const doc = readFileSync(new URL("../../../DESIGN.md", import.meta.url), "utf8");
const start = doc.indexOf("### 2.1 The SQL, complete");
const open = doc.indexOf("```sql", start) + "```sql".length;
const close = doc.indexOf("```", open);
const chunks = doc.slice(open, close).split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
const c = createClient({ url: ":memory:" });
for (const chunk of chunks) await c.execute(chunk);
const idx = await c.execute("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_autoindex%' ORDER BY name");
const cols = {};
for (const t of ["organisations", "organisation_members", "organisation_invitations", "organisation_plans", "organisation_events"]) {
  cols[t] = (await c.execute(`SELECT count(*) AS n FROM pragma_table_info('${t}')`)).rows[0].n;
}
console.log("chunks", chunks.length);
console.log("indexes", idx.rows.length, idx.rows.map((r) => r.name).join(","));
console.log("columns", JSON.stringify(cols));
// A plan_withdrawn twice for one plan is refused; a second plan_redeemed is refused.
await c.execute("INSERT INTO organisations VALUES ('org_000000000000000000000001','venue','s1','the-orchard','The Orchard','internal_test','active',80,'standard',1,2,1,'" + "a".repeat(64) + "','2027-01-01',1,1)");
await c.execute("INSERT INTO organisation_plans (id,organisation_id,issuance_id,licence_code_id,request_key,request_ordinal,request_hash,label,delivery,created_at) VALUES ('op_000000000000000000000001','org_000000000000000000000001','vi-" + "0".repeat(32) + "','vlc-" + "0".repeat(32) + "','" + "k".repeat(16) + "',0,'" + "b".repeat(64) + "','Aoife and Liam','code',1)");
const ev = (id) => c.execute(`INSERT INTO organisation_events (id,organisation_id,kind,actor_kind,plan_id,payload,created_at) VALUES ('${id}','org_000000000000000000000001','plan_withdrawn','hq','op_000000000000000000000001','{}',2)`);
await ev("oe_000000000000000000000001");
try { await ev("oe_000000000000000000000002"); console.log("second plan_withdrawn: accepted"); } catch { console.log("second plan_withdrawn: refused"); }
