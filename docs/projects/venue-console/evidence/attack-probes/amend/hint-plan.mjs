// Probe: the CROSS JOIN reconcile hint keeps comp_codes outer, before and after ANALYZE.
// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). The absolute import path was rewritten,
// and the relative path to DESIGN.md now points at the committed design beside this folder.
// hint-plan.out.txt is its output from 3 December 2026, against the draft of that day.
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";

const doc = readFileSync(new URL("../../../DESIGN.md", import.meta.url), "utf8");
const start = doc.indexOf("### 2.1 The SQL, complete");
const open = doc.indexOf("```sql", start) + 6;
const close = doc.indexOf("```", open);
const c = createClient({ url: ":memory:" });
for (const chunk of doc.slice(open, close).split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean)) await c.execute(chunk);
await c.execute("CREATE TABLE comp_codes (code text PRIMARY KEY, tier text, duration_days integer, quantity integer, redeemed integer NOT NULL DEFAULT 0, notes text, expires_at integer)");
const hint = "SELECT p.id, p.issuance_id, p.licence_code_id FROM comp_codes c CROSS JOIN organisation_plans p WHERE p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END AND p.organisation_id = ? AND p.start_observed_at IS NULL AND p.withdrawn_at IS NULL AND (c.redeemed <> 0 OR c.expires_at IS NOT NULL) ORDER BY p.created_at, p.id LIMIT 25";
const inner = hint.replace("CROSS JOIN organisation_plans p WHERE p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END AND", "INNER JOIN organisation_plans p ON p.licence_code_id = CASE WHEN json_valid(c.notes) THEN json_extract(c.notes, '$.venue_issuance.licenseCodeId') END WHERE");
const show = async (label, sql) => console.log(label, (await c.execute({ sql: "EXPLAIN QUERY PLAN " + sql, args: ["org_000000000000000000000001"] })).rows.map((r) => r.detail).join(" | "));
await c.execute("INSERT INTO comp_codes (code, notes, redeemed) VALUES ('X1', 'typed note', 0)");
await show("cross, unanalysed:", hint);
await show("inner, unanalysed:", inner);
await c.execute("ANALYZE");
await show("cross, analysed:  ", hint);
await show("inner, analysed:  ", inner);
await c.execute({ sql: hint, args: ["org_000000000000000000000001"] });
console.log("hint ran with a free-text note present: ok");
