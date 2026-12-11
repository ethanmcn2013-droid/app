// Probe: the amended CHECKs refuse and accept what section 14 says they do.
// Proof-folder copy (committed 3 December 2026, DESIGN.md 14.5). Only the absolute import path was
// rewritten. It holds the payload CHECK as it stood before the WP-DB review replaced its `@` and
// `VENUE-` patterns with a character allowlist; checks.out.txt is its output from 3 December 2026.
import { createClient } from "@libsql/client";

const c = createClient({ url: ":memory:" });
await c.executeMultiple(`
CREATE TABLE t_slug (slug text NOT NULL,
  CONSTRAINT organisation_slug CHECK(length(slug) BETWEEN 1 AND 48 AND slug NOT GLOB '*[^a-z0-9-]*' AND slug NOT GLOB '-*' AND slug NOT GLOB '*-' AND slug NOT GLOB '*--*'));
CREATE TABLE t_label (label text NOT NULL,
  CONSTRAINT organisation_plan_label CHECK(length(label) BETWEEN 1 AND 80 AND upper(label) NOT GLOB '*VENUE-?????-?????*'));
CREATE TABLE t_payload (payload text NOT NULL,
  CONSTRAINT organisation_event_payload CHECK(json_valid(payload) AND json_type(payload)='object' AND length(payload) <= 69 AND payload NOT LIKE '%@%' AND upper(payload) NOT GLOB '*VENUE-*'));
CREATE TABLE t_window (s integer NOT NULL, e integer NOT NULL, r integer NOT NULL,
  CONSTRAINT w CHECK(typeof(s)='integer' AND typeof(e)='integer' AND s > 0 AND e > s AND e <= 8000000000000000),
  CONSTRAINT r CHECK(typeof(r)='integer' AND r BETWEEN 1 AND 2147483647));
`);

async function attempt(sql, args) {
  try { await c.execute({ sql, args }); return "accepted"; } catch (e) { return "refused"; }
}
const out = [];
for (const s of ["-bad--slug", "a-", "a--b", "-a", "the-orchard", "a"]) out.push(["slug", s, await attempt("INSERT INTO t_slug VALUES (?)", [s])]);
for (const l of ["venue-abcde-fghjk", "Venue-AbCdE-FgHjK", "VENUE-ABCDE-FGHJK", "Ciara and D\u00f3nal, Venue hall", "Aoife and Liam"]) out.push(["label", l, await attempt("INSERT INTO t_label VALUES (?)", [l])]);
// note: SQLite upper() folds ASCII only; the ligature case is caught in validateGiveInput, not here
out.push(["label-ligature-sql", "ve\ufb00ue? n/a", "see policy test"]);
const hash = "a".repeat(64);
const payloads = {
  bareString66: JSON.stringify(hash),
  obj68: JSON.stringify({ h: hash.slice(0, 59) }),
  obj70: JSON.stringify({ h: hash.slice(0, 61) }),
  obj71: JSON.stringify({ h: hash.slice(0, 62) }),
  objWithHash: JSON.stringify({ h: hash }),
  writerMax67: JSON.stringify({ from: "x".repeat(24), to: "y".repeat(24) }),
  lowerVenue: JSON.stringify({ a: "venue-x" }),
  array: JSON.stringify(["a"]),
};
for (const [k, p] of Object.entries(payloads)) out.push(["payload", `${k} len=${p.length}`, await attempt("INSERT INTO t_payload VALUES (?)", [p])]);
for (const [s, e, r] of [[1, 2, 1], [1.5, 2, 1], [1, 8000000000000001, 1], [1, 2, 0], [1, 2, 2147483648], [1, 2, 1.5], ["1", 2, 1]]) out.push(["window", `${s},${e},${r}`, await attempt("INSERT INTO t_window VALUES (?,?,?)", [s, e, r])]);
for (const row of out) console.log(row.join(" | "));
