// Throwaway check for design-invariants.md section 2: run the 0048 SQL exactly as written in the
// document on a temp libSQL file (chunk by chunk with foreign keys on, as the runner does), run every
// receipt proof from the document's table, and try the writes the CHECKs exist to refuse.
//
// Proof-folder copy (committed 3 December 2026 by the WP-DB review fix, DESIGN.md 14.5). It ran on
// 2 December 2026 in the design session's scratch folder against the draft `_part2.md`, which is not
// committed (D59). Only the absolute path given to createRequire was rewritten. Do not run it inside
// the repository: it writes a temporary database beside itself. The migration test that copies its
// cases is scripts/db/venue-console-migration.test.mjs; decisions.md records the comparison.
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { createClient } = require("@libsql/client");
const here = dirname(fileURLToPath(import.meta.url));
const doc = readFileSync(join(here, process.argv[2] ?? "_part2.md"), "utf8");
const sqlText = /```sql\n([\s\S]*?)\n```/.exec(doc)[1];
const proofs = [...doc.matchAll(/^\| `([a-z-]+)` \| `(SELECT [^`]+)` \| (.+?) \|$/gm)]
  .map(([, id, sql, expected]) => ({ id, sql, expected: expected.replace(/[`"]/g, "") }));

const dir = mkdtempSync(join(here, "spike-db-"));
const client = createClient({ url: pathToFileURL(join(dir, "spike.db")).href });
const out = { chunks: 0, proofs: {}, refused: {}, accepted: {} };
const refuses = async (name, sql, args = []) => {
  try { await client.execute({ sql, args }); out.refused[name] = "NOT REFUSED"; } catch { out.refused[name] = "refused"; }
};
const accepts = async (name, sql, args = []) => {
  try { await client.execute({ sql, args }); out.accepted[name] = "ok"; } catch (e) { out.accepted[name] = "FAILED " + String(e.message).slice(0, 90); }
};
try {
  await client.execute("PRAGMA foreign_keys=ON");
  for (const chunk of sqlText.split("--> statement-breakpoint")) { await client.execute(chunk); out.chunks++; }
  for (const proof of proofs) {
    const value = (await client.execute(proof.sql)).rows[0].value;
    out.proofs[proof.id] = String(value) === proof.expected ? "pass" : `FAIL got ${value} want ${proof.expected}`;
  }
  const hex = (n, c = "a") => c.repeat(n);
  const org = "org_" + hex(24), org2 = "org_" + hex(24, "b");
  const orgSql = "INSERT INTO organisations (id,sponsor_id,slug,name,environment,standing,allowance,eligibility_kind,eligibility_starts_at,eligibility_ends_at,terms_revision,provision_hash,joined_on,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
  await accepts("organisation", orgSql, [org, "s_glenmara-1", "glenmara-house", "Glenmara House", "internal_test", "active", 80, "standard", 1000, 2000, 1, hex(64), "2027-03-01", 1000, 1000]);
  await accepts("second organisation", orgSql, [org2, "s_two", "second-house", "Second House", "internal_test", "active", 80, "standard", 1000, 2000, 1, hex(64), "2027-03-01", 1000, 1000]);
  await refuses("organisation without allowance", orgSql.replace("allowance,", "").replace("?,?,?,?,?,?,?,", "?,?,?,?,?,?,"), [ "org_" + hex(24, "c"), "s_three", "third", "Third", "internal_test", "active", "standard", 1000, 2000, 1, hex(64), "2027-03-01", 1000, 1000]);
  await refuses("standing outside the list", orgSql, ["org_" + hex(24, "d"), "s_four", "fourth", "Fourth", "internal_test", "paused", 80, "standard", 1000, 2000, 1, hex(64), "2027-03-01", 1000, 1000]);

  const member = "INSERT INTO organisation_members (id,organisation_id,user_id,role,created_at) VALUES (?,?,?,?,?)";
  await accepts("member", member, ["om_" + hex(24), org, "user-a", "owner", 1000]);
  await refuses("same person in a second venue", member, ["om_" + hex(24, "b"), org2, "user-a", "viewer", 1000]);
  await refuses("project role as a venue role", member, ["om_" + hex(24, "c"), org, "user-c", "member", 1000]);

  const inv = "INSERT INTO organisation_invitations (id,organisation_id,email,role,token_hash,invited_by_kind,invited_by_user_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)";
  await accepts("invitation", inv, ["oi_" + hex(24), org, "aoife@example.com", "coordinator", hex(64, "1"), "member", "user-a", 1000, 2000]);
  await refuses("plaintext token in token_hash", inv, ["oi_" + hex(24, "b"), org, "tom@example.com", "viewer", "org-" + "A".repeat(43), "member", "user-a", 1000, 2000]);
  await refuses("hq invitation with a user id", inv, ["oi_" + hex(24, "c"), org, "una@example.com", "owner", hex(64, "2"), "hq", "user-a", 1000, 2000]);
  await refuses("address not lowercased", inv, ["oi_" + hex(24, "d"), org, "Una@Example.com", "owner", hex(64, "3"), "hq", null, 1000, 2000]);

  const plan = "INSERT INTO organisation_plans (id,organisation_id,issuance_id,licence_code_id,request_key,request_ordinal,request_hash,label,wedding_date,delivery,recipient_email,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)";
  const p1 = "op_" + hex(24), p2 = "op_" + hex(24, "b");
  await accepts("plan", plan, [p1, org, "vi-" + hex(32), "vlc-" + hex(32), "request-key-0001", 0, hex(64), "Orla and Sean", "2028-06-10", "email", "orla@example.com", 1000]);
  await accepts("plan in second venue", plan, [p2, org2, "vi-" + hex(32, "b"), "vlc-" + hex(32, "b"), "request-key-0001", 0, hex(64), "Niamh and Cian", null, "code", null, 1000]);
  await refuses("same request key and ordinal again", plan, ["op_" + hex(24, "c"), org, "vi-" + hex(32, "c"), "vlc-" + hex(32, "c"), "request-key-0001", 0, hex(64), "Again", null, "code", null, 1000]);
  await refuses("a code as the plan id", plan, ["VENUE-ABCDE-FGHJK", org, "vi-" + hex(32, "d"), "vlc-" + hex(32, "d"), "request-key-0002", 0, hex(64), "X", null, "code", null, 1000]);
  await refuses("a code inside the label", plan, ["op_" + hex(24, "d"), org, "vi-" + hex(32, "d"), "vlc-" + hex(32, "d"), "request-key-0002", 0, hex(64), "Orla VENUE-ABCDE-FGHJK", null, "code", null, 1000]);
  await refuses("an address on a handed-over plan", plan, ["op_" + hex(24, "e"), org, "vi-" + hex(32, "e"), "vlc-" + hex(32, "e"), "request-key-0003", 0, hex(64), "X", null, "code", "x@example.com", 1000]);
  await refuses("two plans on one issuance", plan, ["op_" + hex(24, "f"), org, "vi-" + hex(32), "vlc-" + hex(32, "f"), "request-key-0004", 0, hex(64), "X", null, "code", null, 1000]);
  await refuses("a start time in started_on", "UPDATE organisation_plans SET start_observed_at=2000, started_on='2027-04-02T10:15:00Z' WHERE id=?", [p1]);
  await refuses("a start day with no observation", "UPDATE organisation_plans SET started_on='2027-04-02' WHERE id=?", [p1]);
  await accepts("start recorded", "UPDATE organisation_plans SET start_observed_at=2000, started_on='2027-04-02' WHERE id=?", [p1]);
  await refuses("withdrawing a started plan row", "UPDATE organisation_plans SET withdrawn_at=3000 WHERE id=?", [p1]);
  await accepts("address removed later", "UPDATE organisation_plans SET recipient_email=NULL WHERE id=?", [p1]);

  const ev = "INSERT INTO organisation_events (id,organisation_id,kind,actor_kind,actor_user_id,subject_user_id,plan_id,payload,occurred_on,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)";
  let n = 0; const eid = () => "oe_" + String(++n).padStart(24, "0");
  await accepts("issued entry", ev, [eid(), org, "plan_issued", "member", "user-a", null, p1, '{"delivery":"email","batchSize":25}', null, 1000]);
  await accepts("started entry", ev, [eid(), org, "plan_redeemed", "couple", null, null, p1, "{}", "2027-04-02", 2000]);
  await refuses("second started entry for one plan", ev, [eid(), org, "plan_redeemed", "couple", null, null, p1, "{}", "2027-04-02", 2001]);
  await refuses("started entry with a user id", ev, [eid(), org, "plan_redeemed", "couple", "user-couple", null, p1, "{}", "2027-04-02", 2000]);
  await refuses("started entry written as a member", ev, [eid(), org, "plan_redeemed", "member", "user-couple", null, p1, "{}", "2027-04-02", 2000]);
  await refuses("started entry with no day", ev, [eid(), org, "plan_redeemed", "couple", null, null, p1, "{}", null, 2000]);
  await refuses("a day on another kind", ev, [eid(), org, "plan_sent", "member", "user-a", null, p1, "{}", "2027-04-02", 2000]);
  await refuses("an address in a payload", ev, [eid(), org, "plan_sent", "member", "user-a", null, p1, '{"to":"orla@example.com"}', null, 2000]);
  await refuses("a code in a payload", ev, [eid(), org, "plan_sent", "member", "user-a", null, p1, '{"x":"VENUE-ABCDE-FGHJK"}', null, 2000]);
  await refuses("a 64 character hash in a payload", ev, [eid(), org, "plan_sent", "member", "user-a", null, p1, JSON.stringify({ a: hex(64) }), null, 2000]);
  await refuses("a plan entry with no plan", ev, [eid(), org, "plan_sent", "member", "user-a", null, null, "{}", null, 2000]);
  await refuses("another venue's plan on an entry (foreign keys on)", ev, [eid(), org, "plan_sent", "member", "user-a", null, p2, "{}", null, 2000]);
  await refuses("a subject on a plan entry", ev, [eid(), org, "plan_sent", "member", "user-a", "user-b", p1, "{}", null, 2000]);
  await accepts("role change with subject", ev, [eid(), org, "staff_role_changed", "member", "user-a", "user-b", null, '{"from":"coordinator","to":"owner"}', null, 2000]);
  await accepts("longest payload the writer can make", ev, [eid(), org, "standing_changed", "hq", null, null, null, JSON.stringify({ from: "a".repeat(24), to: "b".repeat(24) }), null, 2000]);
  await accepts("erasure: actor nulled", "UPDATE organisation_events SET actor_user_id=NULL WHERE actor_user_id='user-a'");
  await accepts("erasure: sole owner deleted", "DELETE FROM organisation_members WHERE user_id='user-a'");
  for (const proof of proofs.filter(p => ["integrity", "foreign-key-check", "no-triggers"].includes(p.id))) {
    const value = (await client.execute(proof.sql)).rows[0].value;
    out.proofs[proof.id + " (populated)"] = String(value) === proof.expected ? "pass" : `FAIL got ${value}`;
  }
} finally {
  client.close();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* Windows may hold the handle briefly */ }
}
const bad = [...Object.entries(out.proofs), ...Object.entries(out.refused), ...Object.entries(out.accepted)]
  .filter(([, v]) => v !== "pass" && v !== "refused" && v !== "ok");
console.log(JSON.stringify({ chunks: out.chunks, proofs: Object.keys(out.proofs).length, refused: Object.keys(out.refused).length, accepted: Object.keys(out.accepted).length, problems: bad }, null, 2));
