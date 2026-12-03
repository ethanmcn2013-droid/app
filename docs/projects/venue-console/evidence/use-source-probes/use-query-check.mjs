/* eslint-disable react-hooks/rules-of-hooks -- useByPeriod is a plain query helper here, not a React hook */
/* Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the App path was changed: it is now
 * worked out from this file's place in docs/projects/venue-console/evidence/use-source-probes/,
 * and the ESLint line above was added. The folder was renamed from use-source-scratch/ and this comment
 * no longer calls the file scratch. */
/* Probe for prove-use-source.md. INVENTED data only.
 *
 * Builds an in-memory database from the App's own migration files (through
 * the App's freshMemoryDb helper), adds a SCRATCH organisation_plans table
 * (not the 0048 design: only the columns this read needs), seeds two invented
 * venues, and runs the proposed per-venue use query.
 *
 * Nothing is written to the App checkout. Run from the App checkout:
 *   node --import tsx --import ./src/test/register-server-only.mjs <this file>
 */
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const APP = fileURLToPath(new URL("../../../../../", import.meta.url)).replace(/[\\/]$/, "");
const { freshMemoryDb } = await import(pathToFileURL(`${APP}/src/server/db/memory-test-db.ts`).href);
const { client } = await freshMemoryDb();

await client.executeMultiple(`
  CREATE TABLE organisation_plans (
    id text PRIMARY KEY NOT NULL,
    organisation_id text NOT NULL,
    issuance_id text NOT NULL,
    licence_code_id text NOT NULL,
    delivery text NOT NULL,
    made_at integer NOT NULL,
    started_on text
  );
  CREATE UNIQUE INDEX organisation_plans_licence_code ON organisation_plans (licence_code_id);
  CREATE INDEX organisation_plans_org ON organisation_plans (organisation_id, made_at);
`);

const hex = (seed, n) => seed.repeat(n).slice(0, n);
const notes = (sponsorId, issuanceId, licenceCodeId) => JSON.stringify({
  sponsor_slug: "glenmara-house", sponsor_name: "Glenmara House", source_type: "venue_edition",
  studio_tier: "wedding", studio_duration_days: 548,
  venue_issuance: { version: 1, issuanceId, sponsorId, licenseCodeId: licenceCodeId, codeFingerprint: hex("ab", 64) },
});
const ms = (iso) => Date.parse(iso);
const sec = (iso) => Math.floor(ms(iso) / 1000);

/* Two invented venues. A has five started plans, B has three. */
const plans = [
  ["A1", "org-a", "spon-a"], ["A2", "org-a", "spon-a"], ["A3", "org-a", "spon-a"],
  ["A4", "org-a", "spon-a"], ["A5", "org-a", "spon-a"],
  ["B1", "org-b", "spon-b"], ["B2", "org-b", "spon-b"], ["B3", "org-b", "spon-b"],
];
let n = 0;
for (const [ref, org, sponsor] of plans) {
  n += 1;
  const issuanceId = "vi-" + hex(String(n), 32);
  const licence = "vlc-" + hex(String(n), 32);
  const code = `VENUE-FXTR${n}-FXTR${n}`;
  await client.execute({ sql: "INSERT INTO organisation_plans (id, organisation_id, issuance_id, licence_code_id, delivery, made_at) VALUES (?,?,?,?,?,?)",
    args: [`plan-${ref}`, org, issuanceId, licence, "email", ms("2027-03-01T10:00:00Z")] });
  await client.execute({ sql: "INSERT INTO comp_codes (code, tier, duration_days, quantity, redeemed, notes) VALUES (?,?,?,?,?,?)",
    args: [code, "wedding", 548, 1, 1, notes(sponsor, issuanceId, licence)] });
  await client.execute({ sql: "INSERT INTO entitlements (id, workspace_id, user_id, tier, source, started_at, expires_at, notes) VALUES (?,?,?,?,?,?,?,?)",
    args: [`e-${ref}`, `ws-${ref}`, `user-${ref}`, "wedding", "comp", sec("2027-03-02T10:00:00Z"), sec("2028-09-01T10:00:00Z"), `comp:${code}`] });
}
/* A5's recipient declined measurement. A4's couple was erased: the grant row is gone. */
await client.execute("INSERT INTO user_preferences (user_id, sponsor_measurement_enabled) VALUES ('user-A5', 0)");
await client.execute("DELETE FROM entitlements WHERE id = 'e-A4'");

let eventNo = 0;
async function event(ref, iso) {
  eventNo += 1;
  await client.execute({ sql: "INSERT INTO sponsored_use_intents (id, kind, actor_key, entitlement_id, epoch, payload, created_at) VALUES (?,?,?,?,?,?,?)",
    args: [`ev-${eventNo}`, "event", hex("c", 64), `e-${ref}`, "abcdef12", JSON.stringify({ kind: "task_created" }), ms(iso)] });
}
/* Irish summer time is UTC+1 from 28 March 2027. */
for (const ref of ["A1", "A2", "A3"]) await event(ref, "2027-04-06T09:15:00Z");            // 6 Apr: three couples
for (const ref of ["A1", "A2"]) await event(ref, "2027-04-07T09:15:00Z");                  // 7 Apr: two
for (const ref of ["A1", "A2", "A5"]) await event(ref, "2027-04-08T09:15:00Z");            // 8 Apr: two counted, one declined
for (const ref of ["A1", "A2", "A4"]) await event(ref, "2027-04-09T09:15:00Z");            // 9 Apr: two counted, one erased
for (const ref of ["A1", "A2", "B1", "B2", "B3"]) await event(ref, "2027-04-10T09:15:00Z"); // 10 Apr: A two, B three
for (let i = 0; i < 10; i += 1) await event("A1", `2027-04-11T1${i}:00:00Z`);              // 11 Apr: one couple, ten times
for (const ref of ["A2", "A3"]) await event(ref, "2027-04-11T09:15:00Z");                  //         plus two more: three
for (const ref of ["A1", "A2"]) await event(ref, "2027-04-12T09:15:00Z");                  // 12 Apr: two by day...
await event("A3", "2027-04-11T23:30:00Z");                                                 // ...and a third at 00:30 Irish time on the 12th
/* An erasure control must never be read as use. */
await client.execute({ sql: "INSERT INTO sponsored_use_intents (id, kind, actor_key, entitlement_id, epoch, payload, created_at) VALUES (?,?,?,?,?,?,?)",
  args: ["erase:subject:x", "erase", hex("d", 64), null, "abcdef12", JSON.stringify({ subjectIdHash: hex("e", 32) }), ms("2027-04-06T09:00:00Z")] });

/* Day edges are computed in the server process, in Irish time, and passed in.
   SQLite has no time zone database, and the venue's day is the Irish day. */
const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Dublin", year: "numeric", month: "2-digit", day: "2-digit" });
function irishDayEdges(firstDay, count) {
  const out = [];
  let cursor = Date.parse(`${firstDay}T00:00:00Z`) - 14 * 3_600_000;
  const startOf = (day) => { while (dayFormat.format(new Date(cursor)) < day) cursor += 3_600_000; return cursor; };
  let day = firstDay;
  for (let i = 0; i <= count; i += 1) {
    out.push([day, startOf(day)]);
    const next = new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000);
    day = next.toISOString().slice(0, 10);
  }
  return out.slice(0, count).map(([d, from], i) => [d, from, out[i + 1][1]]);
}
const days = irishDayEdges("2027-04-06", 7);

const USE_BY_PERIOD = (rows) => `
  WITH period(label, from_ms, to_ms) AS (VALUES ${rows.map(() => "(?,?,?)").join(",")}),
  used AS (
    SELECT DISTINCT period.label AS label, p.id AS plan_ref
    FROM sponsored_use_intents i
    JOIN period ON i.created_at >= period.from_ms AND i.created_at < period.to_ms
    JOIN entitlements e ON e.id = i.entitlement_id
    JOIN comp_codes c ON c.code = substr(e.notes, 6)
    JOIN organisation_plans p
      ON p.licence_code_id = json_extract(c.notes, '$.venue_issuance.licenseCodeId')
     AND p.issuance_id = json_extract(c.notes, '$.venue_issuance.issuanceId')
    LEFT JOIN user_preferences up ON up.user_id = e.user_id
    WHERE i.kind = 'event'
      AND p.organisation_id = ?
      AND e.source = 'comp' AND e.tier = 'wedding' AND e.notes LIKE 'comp:%'
      AND json_valid(c.notes)
      AND COALESCE(up.sponsor_measurement_enabled, 1) = 1
      AND i.created_at >= e.started_at * 1000
      AND (e.expires_at IS NULL OR i.created_at < e.expires_at * 1000)
  )
  SELECT label, COUNT(*) AS couples FROM used GROUP BY label ORDER BY label`;

async function useByPeriod(organisationId, periods) {
  const result = await client.execute({ sql: USE_BY_PERIOD(periods), args: [...periods.flat(), organisationId] });
  return Object.fromEntries(result.rows.map((row) => [row.label, Number(row.couples)]));
}

const a = await useByPeriod("org-a", days);
const b = await useByPeriod("org-b", days);
console.log("venue A, couples counted by Irish day:", a);
console.log("venue B, couples counted by Irish day:", b);

assert.deepEqual(a, {
  "2027-04-06": 3, "2027-04-07": 2, "2027-04-08": 2, "2027-04-09": 2,
  "2027-04-10": 2, "2027-04-11": 3, "2027-04-12": 3,
});
assert.deepEqual(b, { "2027-04-10": 3 });

/* What may leave the server: a mark for a day, never the count behind it. */
const marks = days.map(([day]) => ({ day, inUse: (a[day] ?? 0) >= 3 }));
console.log("venue A, what the console may be sent:", marks);
assert.deepEqual(marks.filter((m) => m.inUse).map((m) => m.day), ["2027-04-06", "2027-04-11", "2027-04-12"]);

/* One week, as one period: a count, withheld under three. */
const week = await useByPeriod("org-a", [["2027-04-05", days[0][1] - 86_400_000, days[6][2]]]);
console.log("venue A, couples counted in the week:", week);
assert.deepEqual(week, { "2027-04-05": 3 });
assert.deepEqual(await useByPeriod("org-none", days), {});

const plan = await client.execute({ sql: "EXPLAIN QUERY PLAN " + USE_BY_PERIOD(days), args: [...days.flat(), "org-a"] });
console.log("query plan:");
for (const row of plan.rows) console.log("  ", row.detail);

const version = await client.execute("SELECT sqlite_version() AS v");
console.log("sqlite", version.rows[0].v);
console.log("ok");
client.close();
