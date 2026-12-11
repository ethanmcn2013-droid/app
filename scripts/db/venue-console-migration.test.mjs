/**
 * Migration 0048, the venue console (ADR-009, option 1).
 *
 * DESIGN.md section 9.4. The migration is applied the only way this
 * repository applies one: through the receipt runner, from the prior head,
 * on throwaway local file databases in a temporary folder outside the
 * repository. Nothing here opens a remote database, reads an environment
 * variable for a target, or runs drizzle-kit.
 *
 * What the tables must refuse is the point of most of these checks: a code, a
 * fingerprint, an address in the record, a second venue for one person, the
 * account that started a plan. Each refusal names the CHECK, index or key that
 * must do the refusing, so a refusal for the wrong reason fails.
 *
 * Every name, address and code below is invented.
 *
 * Runs with plain `node --test`, as `db:contract` runs its files:
 *   node --test scripts/db/venue-console-migration.test.mjs
 */
import assert from "node:assert/strict";
import test from "node:test";
import { createClient } from "@libsql/client";
import { canonicalText, loadAndValidateLedger, sha256 } from "./migration-ledger.mjs";
import { migrationStatus, runMigrations, verifyProofs } from "./migrate.mjs";
import { testDatabaseUrl, withTempDatabaseDir } from "./test-temp-database.mjs";

// A renumber (DESIGN.md 2.5, "If 0048 is taken") changes this one string.
const MIGRATION_ID = "0048_venue_console";
const ORDINAL = Number(MIGRATION_ID.slice(0, 4));

const TABLES = [
  "organisations",
  "organisation_members",
  "organisation_invitations",
  "organisation_plans",
  "organisation_events",
];

const CONTINUOUS = [
  "tables",
  "allowance-required",
  "request-key-unique",
  "one-venue-per-person",
  "no-user-foreign-keys",
  "no-cascade",
  "no-triggers",
  "token-hash-check",
  "plan-checks",
  "event-checks",
  "integrity",
  "foreign-key-check",
];

const NOW = 1796169600000; // 2 December 2026 00:00 UTC, in milliseconds
const DAY_MS = 86_400_000;
const ORG_A = "org_" + "a".repeat(24);
const ORG_B = "org_" + "b".repeat(24);
const ORG_C = "org_" + "c".repeat(24);
const VENUE_CODE = "VENUE-ABCDE-FGHJK";

/** The ledger as it stands, cut to `limit` (inclusive, or exclusive with `before`). */
function contextThrough(limit, { before = false } = {}) {
  const context = loadAndValidateLedger();
  const keep = (entry) => (before ? entry.ordinal < limit : entry.ordinal <= limit);
  context.forward = context.forward.filter(keep);
  context.entries = context.entries.filter(keep);
  return context;
}

/**
 * A test-only migration after 0048, built the way migration-ledger.test.mjs
 * builds its forward probe. It never touches the repository's ledger.
 */
function withLaterMigration(context, id, sql) {
  const last = context.forward.at(-1);
  const later = {
    ordinal: last.ordinal + 1,
    id,
    file: `drizzle/${id}.sql`,
    when: last.when + 1,
    sha256: sha256(canonicalText(sql)),
    policy: "forward",
    sql,
    receipt: {
      document: { id: `${id}-review` },
      sha256: "a".repeat(64),
      record: {
        proofs: [{ id: "integrity", sql: "SELECT integrity_check AS value FROM pragma_integrity_check", expected: "ok" }],
      },
    },
  };
  return { ...context, entries: [...context.entries, later], forward: [...context.forward, later] };
}

async function scalar(client, sql, args = []) {
  const result = await client.execute({ sql, args });
  return result.rows[0]?.[result.columns[0]];
}

async function tableCount(client) {
  return Number(await scalar(
    client,
    `SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN (${TABLES.map(() => "?").join(",")})`,
    TABLES,
  ));
}

async function assertHealthy(client) {
  assert.equal(await scalar(client, "SELECT integrity_check FROM pragma_integrity_check"), "ok");
  assert.equal((await client.execute("SELECT * FROM pragma_foreign_key_check")).rows.length, 0);
}

/** Rows that existed before 0048, read back whole, in a stable order. */
async function dumpExistingRows(client) {
  const out = {};
  for (const [table, key] of [["users", "id"], ["workspaces", "id"], ["comp_codes", "code"], ["meta", "key"], ["entitlements", "id"]]) {
    const result = await client.execute(`SELECT * FROM ${table} ORDER BY ${key}`);
    out[table] = result.rows.map((row) => result.columns.map((column) => row[column]));
  }
  return JSON.stringify(out);
}

async function refuses(client, sql, args, pattern, message) {
  await assert.rejects(client.execute({ sql, args }), pattern, message);
}

async function accepts(client, sql, args, message) {
  try {
    await client.execute({ sql, args });
  } catch (error) {
    assert.fail(`${message}: ${error.message}`);
  }
}

const insertOrganisation =
  "INSERT INTO organisations (id,sponsor_id,slug,name,environment,standing,allowance,eligibility_kind,eligibility_starts_at,eligibility_ends_at,terms_revision,provision_hash,joined_on,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)";
const organisationRow = (id, sponsorId, slug, name, overrides = {}) => {
  const row = {
    id, sponsorId, slug, name,
    environment: "internal_test", standing: "active", allowance: 80, eligibilityKind: "standard",
    startsAt: NOW, endsAt: NOW + 548 * DAY_MS, termsRevision: 1,
    provisionHash: "c".repeat(64), joinedOn: "2026-12-02", createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
  return [row.id, row.sponsorId, row.slug, row.name, row.environment, row.standing, row.allowance, row.eligibilityKind,
    row.startsAt, row.endsAt, row.termsRevision, row.provisionHash, row.joinedOn, row.createdAt, row.updatedAt];
};

const insertMember = "INSERT INTO organisation_members (id,organisation_id,user_id,role,created_at) VALUES (?,?,?,?,?)";
const insertInvitation =
  "INSERT INTO organisation_invitations (id,organisation_id,email,role,token_hash,invited_by_kind,invited_by_user_id,created_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?)";
const insertPlan =
  "INSERT INTO organisation_plans (id,organisation_id,issuance_id,licence_code_id,request_key,request_ordinal,request_hash,label,wedding_date,delivery,recipient_email,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)";
const planRow = (id, organisationId, n, overrides = {}) => {
  const row = {
    issuanceId: "vi-" + n.repeat(32), licenceCodeId: "vlc-" + n.repeat(32), requestKey: "request-key-0001", ordinal: 0,
    requestHash: "d".repeat(64), label: "Orla and Sean", weddingDate: null, delivery: "code", recipient: null, createdAt: NOW,
    ...overrides,
  };
  return [id, organisationId, row.issuanceId, row.licenceCodeId, row.requestKey, row.ordinal, row.requestHash, row.label,
    row.weddingDate, row.delivery, row.recipient, row.createdAt];
};
const insertEvent =
  "INSERT INTO organisation_events (id,organisation_id,kind,actor_kind,actor_user_id,subject_user_id,plan_id,payload,occurred_on,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)";
let eventCounter = 0;
const eventId = () => "oe_" + String(++eventCounter).padStart(24, "0");

const P1 = "op_" + "1".repeat(24); // venue A, given by email, later started
const P2 = "op_" + "2".repeat(24); // venue B, handed over as a code
const P3 = "op_" + "3".repeat(24); // venue A, handed over, later withdrawn

test("0048 rehearses from the prior head with foreign keys on, proves its receipt, refuses what its checks exist to refuse, and replays as a no-op", async (t) => {
  const ledger = loadAndValidateLedger();
  const entry = ledger.entries.find((candidate) => candidate.id === MIGRATION_ID);
  assert.ok(entry, `${MIGRATION_ID} is not in drizzle/migration-ledger.json`);
  assert.equal(entry.ordinal, ORDINAL, "the ledger ordinal differs from the number in the id");
  const receiptProofs = entry.receipt.record.proofs;

  await withTempDatabaseDir(async (dir) => {
    const client = createClient({ url: testDatabaseUrl(dir, "venue-console.db") });
    try {
      // ── The prior head, then a populated database, with foreign keys on ──
      const prior = await runMigrations({ client, context: contextThrough(ORDINAL, { before: true }), releaseSha: "synthetic-before-venue-console" });
      assert.equal(prior.status, "applied");
      assert.ok(!prior.applied.includes(MIGRATION_ID));
      assert.equal(await tableCount(client), 0, "a console table exists before 0048");

      await client.execute("PRAGMA foreign_keys=ON");
      assert.equal(Number(await scalar(client, "PRAGMA foreign_keys")), 1);

      // Seeded by plain SQL, as db:contract runs this file with no TypeScript loader.
      await client.execute("INSERT INTO users (id,clerk_id,email,color,initials) VALUES ('user-couple','clerk_couple_test','couple@example.com','#2a2a2a','OS')");
      await client.execute("INSERT INTO users (id,clerk_id,email,color,initials) VALUES ('user-staff-a','clerk_staff_a_test','aoife@example.com','#3a3a3a','AO')");
      await client.execute("INSERT INTO workspaces (id,slug,name,owner_user_id) VALUES ('ws-couple','orla-and-sean','Our wedding','user-couple')");
      await client.execute({
        sql: "INSERT INTO comp_codes (code,tier,duration_days,quantity,notes) VALUES (?,?,?,?,?)",
        args: ["OPEN-EVENING-GIFT", "wedding", 365, 1, "Given at the open evening; call after five, ask for the back room"],
      });
      await client.execute({
        sql: "INSERT INTO comp_codes (code,tier,duration_days,quantity,notes) VALUES (?,?,?,?,?)",
        args: [VENUE_CODE, "wedding", 548, 1, JSON.stringify({
          sponsor_slug: "glenmara-house", sponsor_name: "Glenmara House", source_type: "venue_edition", studio_tier: "wedding", studio_duration_days: 548,
          venue_issuance: { version: 1, issuanceId: "vi-" + "e".repeat(32), sponsorId: "glenmara-test", licenseCodeId: "vlc-" + "e".repeat(32), codeFingerprint: "f".repeat(64) },
        })],
      });
      await client.execute({
        sql: "INSERT INTO meta (key,value) VALUES (?,?)",
        args: ["venue-issuance:v1:vi-" + "e".repeat(32), JSON.stringify({ issuanceId: "vi-" + "e".repeat(32), sponsorId: "glenmara-test", codes: 1 })],
      });
      await client.execute({
        sql: "INSERT INTO entitlements (id,workspace_id,user_id,tier,source,started_at,expires_at,notes) VALUES (?,?,?,?,?,?,?,?)",
        args: ["grant-venue-test", "ws-couple", "user-couple", "wedding", "comp", 1796256000, 1796256000 + 548 * 86_400, "comp:" + VENUE_CODE],
      });
      await assertHealthy(client);
      const before = await dumpExistingRows(client);

      // ── Apply 0048 through the receipt runner ──
      const through = contextThrough(ORDINAL);
      const applied = await runMigrations({ client, context: through, releaseSha: "synthetic-venue-console" });

      await t.test("applied is exactly 0048, with foreign keys on, and every receipt proof returns its expected value", async () => {
        assert.deepEqual(applied.applied, [MIGRATION_ID]);
        assert.deepEqual(applied.proofs.map((proof) => proof.id), receiptProofs.map((proof) => proof.id));
        assert.equal(Number(await scalar(client, "PRAGMA foreign_keys")), 1, "foreign keys were not on when 0048 applied");
        assert.equal(await tableCount(client), 5);
        const proved = await verifyProofs(client, receiptProofs);
        assert.equal(proved.length, 19);
        await assertHealthy(client);
      });

      await t.test("0048 applies to a populated database and leaves its rows unchanged", async () => {
        assert.equal(await dumpExistingRows(client), before, "0048 changed a row that existed before it");
      });

      await t.test("a second run applies nothing and the status is current", async () => {
        assert.deepEqual(await runMigrations({ client, context: through, releaseSha: "synthetic-venue-console-replay" }), { status: "no-op", applied: [] });
        assert.equal((await migrationStatus({ client, context: through })).state, "current");
      });

      // ── Rows a venue would make ──
      await accepts(client, insertOrganisation, organisationRow(ORG_A, "glenmara-test", "glenmara-house", "Glenmara House"), "venue A");
      await accepts(client, insertOrganisation, organisationRow(ORG_B, "second-house-test", "second-house", "Second House"), "venue B");
      await accepts(client, insertMember, ["om_" + "a".repeat(24), ORG_A, "user-staff-a", "owner", NOW], "the owner of venue A");
      await accepts(client, insertMember, ["om_" + "b".repeat(24), ORG_B, "user-staff-b", "owner", NOW], "the owner of venue B");
      await accepts(client, insertMember, ["om_" + "c".repeat(24), ORG_A, "user-staff-c", "coordinator", NOW], "a coordinator of venue A");

      await t.test("an organisation without an allowance is refused, and a standing outside the list", async () => {
        await refuses(client,
          "INSERT INTO organisations (id,sponsor_id,slug,name,environment,standing,eligibility_kind,eligibility_starts_at,eligibility_ends_at,terms_revision,provision_hash,joined_on,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          organisationRow("org_" + "d".repeat(24), "no-allowance-test", "no-allowance", "No Allowance").filter((_, index) => index !== 6),
          /NOT NULL constraint failed: organisations\.allowance/, "an organisation was stored with no allowance");
        await refuses(client, insertOrganisation, organisationRow("org_" + "d".repeat(24), "paused-test", "paused", "Paused", { standing: "paused" }),
          /organisation_standing/, "a standing outside the four was stored");
      });

      await t.test("a slug with a leading, trailing or doubled hyphen is refused", async () => {
        let n = 0;
        for (const slug of ["-bad--slug", "a-", "a--b", "-a"]) {
          n += 1;
          await refuses(client, insertOrganisation, organisationRow("org_" + String(n).repeat(24), `slug-test-${n}`, slug, "Slug test"),
            /organisation_slug/, `the slug ${slug} was stored`);
        }
        await accepts(client, insertOrganisation, organisationRow(ORG_C, "slug-accepted-test", "the-orchard", "Slug Test Venue"), "the slug the-orchard");
        await accepts(client, insertOrganisation, organisationRow("org_" + "f".repeat(24), "slug-one-letter-test", "a", "One Letter"), "the one-letter slug a");
      });

      await t.test("a window instant or a terms revision stored as a real is refused", async () => {
        const id = "org_" + "e".repeat(24);
        await refuses(client, insertOrganisation, organisationRow(id, "real-start", "real-start", "Real", { startsAt: NOW + 0.5 }),
          /organisation_eligibility_window/, "a real window start was stored");
        await refuses(client, insertOrganisation, organisationRow(id, "real-end", "real-end", "Real", { endsAt: NOW + 548 * DAY_MS + 0.5 }),
          /organisation_eligibility_window/, "a real window end was stored");
        await refuses(client, insertOrganisation, organisationRow(id, "real-revision", "real-revision", "Real", { termsRevision: 1.5 }),
          /organisation_terms_revision/, "a real terms revision was stored");
        // Text digits are converted by the column's affinity before the CHECK
        // runs, so they are stored as an integer and accepted.
        const textStart = "org_" + "0".repeat(24);
        await accepts(client, insertOrganisation, organisationRow(textStart, "text-start-test", "text-start", "Text", { startsAt: String(NOW) }),
          "a window start written as text digits");
        assert.equal(await scalar(client, "SELECT typeof(eligibility_starts_at) FROM organisations WHERE id=?", [textStart]), "integer");
      });

      await t.test("a window end over 8e15 and a revision of 0 or over 2,147,483,647 are refused", async () => {
        const id = "org_" + "e".repeat(24);
        await refuses(client, insertOrganisation, organisationRow(id, "far-end", "far-end", "Far", { endsAt: 8_000_000_000_000_001 }),
          /organisation_eligibility_window/, "a window end past 8e15 was stored");
        await refuses(client, insertOrganisation, organisationRow(id, "zero-revision", "zero-revision", "Zero", { termsRevision: 0 }),
          /organisation_terms_revision/, "a revision of 0 was stored");
        await refuses(client, insertOrganisation, organisationRow(id, "big-revision", "big-revision", "Big", { termsRevision: 2_147_483_648 }),
          /organisation_terms_revision/, "a revision past 2,147,483,647 was stored");
        await accepts(client, insertOrganisation, organisationRow(id, "edge-test", "edge-test", "Edge", { endsAt: 8_000_000_000_000_000, termsRevision: 2_147_483_647 }),
          "the largest window end and revision");
      });

      await t.test("the same person cannot be in two venues", async () => {
        await refuses(client, insertMember, ["om_" + "d".repeat(24), ORG_B, "user-staff-a", "viewer", NOW],
          /UNIQUE constraint failed: organisation_members\.user_id/, "one person was stored in two venues");
        await refuses(client, insertMember, ["om_" + "e".repeat(24), ORG_A, "user-staff-e", "member", NOW],
          /organisation_member_role/, "a project role was stored as a venue role");
      });

      await t.test("a plaintext token cannot be stored", async () => {
        await accepts(client, insertInvitation,
          ["oi_" + "a".repeat(24), ORG_A, "una@example.com", "viewer", sha256("invented-invitation-token"), "member", "user-staff-a", NOW, NOW + 7 * DAY_MS],
          "an invitation with a hashed token");
        await refuses(client, insertInvitation,
          ["oi_" + "b".repeat(24), ORG_A, "tom@example.com", "viewer", "org-" + "A".repeat(43), "member", "user-staff-a", NOW, NOW + 7 * DAY_MS],
          /organisation_invitation_token_hash/, "a plaintext invitation token was stored");
        await refuses(client, insertInvitation,
          ["oi_" + "b".repeat(24), ORG_A, "tom@example.com", "viewer", "A".repeat(64), "member", "user-staff-a", NOW, NOW + 7 * DAY_MS],
          /organisation_invitation_token_hash/, "an uppercase token hash was stored");
        await refuses(client, insertInvitation,
          ["oi_" + "b".repeat(24), ORG_A, "Tom@Example.com", "viewer", sha256("another-invented-token"), "hq", null, NOW, NOW + 7 * DAY_MS],
          /organisation_invitation_email/, "an address that is not lowercased was stored");
        await refuses(client, insertInvitation,
          ["oi_" + "b".repeat(24), ORG_A, "tom@example.com", "viewer", sha256("another-invented-token"), "hq", "user-staff-a", NOW, NOW + 7 * DAY_MS],
          /organisation_invitation_inviter/, "an invitation from HQ carried a user id");
      });

      await t.test("a code cannot be a plan id or sit in a label, in upper, lower or mixed case", async () => {
        await accepts(client, insertPlan, planRow(P1, ORG_A, "1", { label: "Orla and Sean", weddingDate: "2028-06-10", delivery: "email", recipient: "orla@example.com" }), "a plan given by email");
        await accepts(client, insertPlan, planRow(P2, ORG_B, "2", { label: "Niamh and Cian" }), "the same request key in another venue");
        await accepts(client, insertPlan, planRow(P3, ORG_A, "3", { requestKey: "request-key-0002", label: "Ciara and Dónal, Venue hall" }), "a label that says Venue");
        await refuses(client, insertPlan, planRow(VENUE_CODE, ORG_A, "4", { requestKey: "request-key-0003" }),
          /organisation_plan_id_shape/, "a code was stored as a plan id");
        for (const label of ["Orla VENUE-ABCDE-FGHJK", "orla venue-abcde-fghjk", "Orla Venue-AbCdE-FgHjK"]) {
          await refuses(client, insertPlan, planRow("op_" + "4".repeat(24), ORG_A, "4", { requestKey: "request-key-0003", label }),
            /organisation_plan_label/, `a code was stored in the label ${label}`);
        }
      });

      await t.test("every id is its prefix and 24 lowercase hex, so a code cannot ride inside one", async () => {
        // Plan and event ids travel in URLs (the plan path and the record's
        // cursor). Every generator emits hex, so the rule refuses nothing real.
        const holdingCode = (prefix) => prefix + VENUE_CODE + "0".repeat(7);
        assert.equal(holdingCode("op_").length, 27);
        await refuses(client, insertPlan, planRow(holdingCode("op_"), ORG_A, "7", { requestKey: "request-key-0007" }),
          /organisation_plan_id_shape/, "a plan id holding a code was stored");
        await refuses(client, insertPlan, planRow("op_" + "g".repeat(24), ORG_A, "7", { requestKey: "request-key-0007" }),
          /organisation_plan_id_shape/, "a plan id with a tail that is not hex was stored");
        await refuses(client, insertPlan, planRow("op_" + "A".repeat(24), ORG_A, "7", { requestKey: "request-key-0007" }),
          /organisation_plan_id_shape/, "a plan id with uppercase hex was stored");
        await refuses(client, insertEvent, [holdingCode("oe_"), ORG_A, "staff_invited", "member", "user-staff-a", null, null, "{}", null, NOW],
          /organisation_event_id_shape/, "an event id holding a code was stored");
        await refuses(client, insertOrganisation, organisationRow("org_" + "g".repeat(24), "hex-test", "hex-test", "Hex"),
          /organisation_id_shape/, "an organisation id with a tail that is not hex was stored");
        await refuses(client, insertMember, ["om_" + "g".repeat(24), ORG_A, "user-staff-g", "viewer", NOW],
          /organisation_member_id_shape/, "a member id with a tail that is not hex was stored");
        await refuses(client, insertInvitation,
          ["oi_" + "g".repeat(24), ORG_A, "gail@example.com", "viewer", sha256("hex-test-token"), "member", "user-staff-a", NOW, NOW + 7 * DAY_MS],
          /organisation_invitation_id_shape/, "an invitation id with a tail that is not hex was stored");
      });

      await t.test("an address cannot sit on a handed-over plan", async () => {
        await refuses(client, insertPlan, planRow("op_" + "5".repeat(24), ORG_A, "5", { requestKey: "request-key-0004", delivery: "code", recipient: "x@example.com" }),
          /organisation_plan_recipient/, "an address was stored on a plan handed over as a code");
        await refuses(client, insertPlan, planRow("op_" + "5".repeat(24), ORG_A, "5", { requestKey: "request-key-0004", delivery: "email", recipient: "X@Example.com" }),
          /organisation_plan_recipient/, "an address that is not lowercased was stored");
      });

      await t.test("two plans cannot share an issuance, and a retry cannot mint a second plan", async () => {
        await refuses(client, insertPlan, planRow("op_" + "6".repeat(24), ORG_A, "6", { requestKey: "request-key-0005", issuanceId: "vi-" + "1".repeat(32) }),
          /UNIQUE constraint failed: organisation_plans\.issuance_id/, "two plans were stored on one issuance");
        await refuses(client, insertPlan, planRow("op_" + "6".repeat(24), ORG_A, "6"),
          /UNIQUE constraint failed: organisation_plans\.organisation_id, organisation_plans\.request_key, organisation_plans\.request_ordinal/,
          "the same request key and position minted a second plan");
      });

      await t.test("a start time cannot be stored in started_on, and a start day needs an observation", async () => {
        await refuses(client, "UPDATE organisation_plans SET start_observed_at=?, started_on='2027-04-02T10:15:00Z' WHERE id=?", [NOW + 1, P1],
          /organisation_plan_started/, "a start time was stored in started_on");
        await refuses(client, "UPDATE organisation_plans SET started_on='2027-04-02' WHERE id=?", [P1],
          /organisation_plan_started/, "a start day was stored with no observation");
        await accepts(client, "UPDATE organisation_plans SET start_observed_at=?, started_on='2027-04-02' WHERE id=?", [NOW + 1, P1], "a start day with its observation");
      });

      await t.test("a started plan's row cannot also be withdrawn", async () => {
        await refuses(client, "UPDATE organisation_plans SET withdrawn_at=? WHERE id=?", [NOW + 2, P1],
          /organisation_plan_one_end/, "a started plan was also marked withdrawn");
        await accepts(client, "UPDATE organisation_plans SET withdrawn_at=? WHERE id=?", [NOW + 2, P3], "withdrawing an unstarted plan");
      });

      await t.test("a typed address can be removed from a started plan", async () => {
        await accepts(client, "UPDATE organisation_plans SET recipient_email=NULL WHERE id=?", [P1], "removing the typed address");
        assert.equal(await scalar(client, "SELECT recipient_email FROM organisation_plans WHERE id=?", [P1]), null);
      });

      await t.test("a redeemed entry with a user id is refused by the table, and a redeemed entry written as a member is refused", async () => {
        await accepts(client, insertEvent, [eventId(), ORG_A, "plan_issued", "member", "user-staff-a", null, P1, '{"delivery":"email","batchSize":1}', null, NOW], "an issued entry");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_redeemed", "couple", "user-couple", null, P1, "{}", "2027-04-02", NOW + 1],
          /organisation_event_actor/, "the redeeming account was stored on a started entry");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_redeemed", "member", "user-couple", null, P1, "{}", "2027-04-02", NOW + 1],
          /organisation_event_couple/, "a started entry was written as a member");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_redeemed", "couple", null, null, P1, "{}", null, NOW + 1],
          /organisation_event_day/, "a started entry was stored with no day");
        await accepts(client, insertEvent, [eventId(), ORG_A, "plan_redeemed", "couple", null, null, P1, "{}", "2027-04-02", NOW + 1], "a started entry");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_redeemed", "couple", null, null, P1, "{}", "2027-04-02", NOW + 2],
          /UNIQUE constraint failed: organisation_events\.plan_id/, "a plan was given two started entries");
      });

      await t.test("one plan has at most one withdrawn entry", async () => {
        await accepts(client, insertEvent, [eventId(), ORG_A, "plan_withdrawn", "member", "user-staff-a", null, P3, "{}", null, NOW + 2], "a withdrawn entry");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_withdrawn", "member", "user-staff-c", null, P3, "{}", null, NOW + 3],
          /UNIQUE constraint failed: organisation_events\.plan_id/, "a plan was given two withdrawn entries");
      });

      await t.test("only a started entry carries a day", async () => {
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_sent", "member", "user-staff-a", null, P1, "{}", "2027-04-02", NOW + 3],
          /organisation_event_day/, "a day was stored on an entry that is not a start");
      });

      await t.test("a payload holds only the characters the writer makes: no address, code, token or hash, escaped or split", async () => {
        const staffEntry = (payload) => [eventId(), ORG_A, "staff_invited", "member", "user-staff-a", null, null, payload, null, NOW + 4];
        const hash = "a".repeat(64);
        const bare66 = JSON.stringify(hash);
        const object = (length) => JSON.stringify({ h: "x".repeat(length - 8) });
        assert.equal(bare66.length, 66);
        for (const length of [67, 69, 70, 71]) assert.equal(object(length).length, length);
        const writerWidest = JSON.stringify({ from: "a".repeat(24), to: "b".repeat(24) });
        assert.equal(writerWidest.length, 67);

        await refuses(client, insertEvent, staffEntry('{"to":"orla@example.com"}'), /organisation_event_payload/, "an address was stored in a payload");
        for (const code of [VENUE_CODE, "venue-abcde-fghjk", "Venue-AbCdE-FgHjK", "venue-x"]) {
          await refuses(client, insertEvent, staffEntry(JSON.stringify({ x: code })), /organisation_event_payload/, `${code} was stored in a payload`);
        }

        // A JSON escape is decoded by every JSON reader. Built from the
        // character code so no tool rewrites the backslash on the way here.
        const backslash = String.fromCharCode(92);
        const escaped = [
          [`{"x":"VENUE${backslash}u002dABCDE${backslash}u002dFGHJK"}`, "x", VENUE_CODE, "a code with escaped hyphens"],
          [`{"x":"${backslash}u0056ENUE-ABCDE-FGHJK"}`, "x", VENUE_CODE, "a code with an escaped V"],
          [`{"to":"orla${backslash}u0040example.com"}`, "to", "orla@example.com", "an address with an escaped @"],
          [`{"x":"${backslash}u0041"}`, "x", "A", "a backslash escape and nothing else"],
        ];
        for (const [payload, key, decoded, what] of escaped) {
          assert.equal(JSON.parse(payload)[key], decoded, `${what} does not decode to what it claims`);
          assert.ok(payload.length <= 69, `${what} would be refused for its length, not its characters`);
          await refuses(client, insertEvent, staffEntry(payload), /organisation_event_payload/, `${what} was stored in a payload`);
        }

        // Without any escape: the code's body alone, a code split across two
        // keys, and an invitation token.
        const token = JSON.stringify({ t: "org-" + "A".repeat(43) });
        assert.equal(token.length, 55);
        for (const [payload, what] of [
          ['{"x":"ABCDE-FGHJK"}', "the code's body without its prefix"],
          ['{"a":"VENUE","b":"-ABCDE-FGHJK"}', "a code split across two keys"],
          [token, "an invitation token"],
        ]) {
          await refuses(client, insertEvent, staffEntry(payload), /organisation_event_payload/, `${what} was stored in a payload`);
        }
        await refuses(client, insertEvent, staffEntry(JSON.stringify({ a: hash })), /organisation_event_payload/, "a 64-character hash was stored in a payload");
        await refuses(client, insertEvent, staffEntry(bare66), /organisation_event_payload/, "a 66-character bare string was stored");
        await refuses(client, insertEvent, staffEntry('["a"]'), /organisation_event_payload/, "an array was stored as a payload");
        await refuses(client, insertEvent, staffEntry(object(70)), /organisation_event_payload/, "a 70-character object was stored");
        await refuses(client, insertEvent, staffEntry(object(71)), /organisation_event_payload/, "a 71-character object was stored");
        await accepts(client, insertEvent, [eventId(), ORG_A, "standing_changed", "hq", null, null, null, writerWidest, null, NOW + 4], "the widest payload the writer makes (67)");
        await accepts(client, insertEvent, staffEntry(object(69)), "a 69-character object");
        await accepts(client, insertEvent, staffEntry("{}"), "an empty payload");
        await accepts(client, insertEvent, staffEntry('{"role":"coordinator"}'), "a role");
        await accepts(client, insertEvent, [eventId(), ORG_A, "plan_issued", "member", "user-staff-a", null, P1, '{"delivery":"email","batchSize":25}', null, NOW + 4],
          "a delivery and the largest batch");
      });

      await t.test("an entry cannot point at another venue's plan (foreign keys on)", async () => {
        assert.equal(Number(await scalar(client, "PRAGMA foreign_keys")), 1);
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_sent", "member", "user-staff-a", null, P2, "{}", null, NOW + 5],
          /FOREIGN KEY constraint failed/, "an entry in venue A pointed at venue B's plan");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_sent", "member", "user-staff-a", null, null, "{}", null, NOW + 5],
          /organisation_event_plan/, "a plan entry was stored with no plan");
        await refuses(client, insertEvent, [eventId(), ORG_A, "plan_sent", "member", "user-staff-a", "user-staff-c", P1, "{}", null, NOW + 5],
          /organisation_event_subject/, "a plan entry carried a subject");
        await accepts(client, insertEvent, [eventId(), ORG_A, "staff_role_changed", "member", "user-staff-a", "user-staff-c", null, '{"from":"coordinator","to":"owner"}', null, NOW + 5],
          "a role change naming its subject");
      });

      await t.test("the erasure statements are accepted: an actor nulled, a sole owner deleted", async () => {
        // The staff member's account goes first, as account erasure removes
        // it: nothing in 0048 references users, so nothing can block it.
        await accepts(client, "DELETE FROM users WHERE id=?", ["user-staff-a"], "deleting the sole owner's account");
        await accepts(client, "UPDATE organisation_events SET actor_user_id=NULL WHERE actor_user_id=?", ["user-staff-a"], "nulling the actor");
        await accepts(client, "UPDATE organisation_events SET subject_user_id=NULL WHERE subject_user_id=?", ["user-staff-a"], "nulling the subject");
        await accepts(client, "UPDATE organisation_invitations SET invited_by_user_id=NULL WHERE invited_by_user_id=?", ["user-staff-a"], "nulling the inviter");
        await accepts(client, "DELETE FROM organisation_members WHERE user_id=?", ["user-staff-a"], "deleting the sole owner's membership");
        assert.equal(Number(await scalar(client, "SELECT COUNT(*) FROM organisation_members WHERE organisation_id=? AND role='owner'", [ORG_A])), 0);
        assert.equal(Number(await scalar(client, "SELECT COUNT(*) FROM organisation_events WHERE actor_user_id=? OR subject_user_id=?", ["user-staff-a", "user-staff-a"])), 0);
        assert.equal(Number(await scalar(client, "SELECT COUNT(*) FROM organisations WHERE id=?", [ORG_A])), 1, "erasure removed the venue itself");
      });

      await t.test("with rows in every table, the proofs still pass, the checks are clean and a replay is a no-op", async () => {
        for (const table of TABLES) {
          assert.ok(Number(await scalar(client, `SELECT COUNT(*) FROM ${table}`)) > 0, `${table} is empty`);
        }
        await verifyProofs(client, receiptProofs);
        await assertHealthy(client);
        assert.deepEqual(await runMigrations({ client, context: through, releaseSha: "synthetic-venue-console-populated" }), { status: "no-op", applied: [] });
        assert.equal((await migrationStatus({ client, context: through })).state, "current");
      });
    } finally {
      client.close();
    }

    await t.test("the proofs that stay continuous are the twelve in continuousProofIds", async () => {
      assert.deepEqual(entry.continuousProofIds, CONTINUOUS);
      const base = contextThrough(ORDINAL);

      // A reviewed later migration that adds a nullable column leaves the
      // status current, because the exact-shape proofs ran once, at apply.
      const widened = createClient({ url: testDatabaseUrl(dir, "later-column.db") });
      try {
        await runMigrations({ client: widened, context: base, releaseSha: "synthetic-venue-console" });
        const later = withLaterMigration(base, "0049_test_plan_note", "ALTER TABLE organisation_plans ADD COLUMN test_note text");
        assert.deepEqual((await runMigrations({ client: widened, context: later, releaseSha: "synthetic-later" })).applied, ["0049_test_plan_note"]);
        assert.equal((await migrationStatus({ client: widened, context: later })).state, "current");
        // Without continuousProofIds every proof would be re-run, and the
        // column count would fail it. This is why the key is there.
        const everyProof = {
          ...later,
          forward: later.forward.map((candidate) => (candidate.id === MIGRATION_ID ? { ...candidate, continuousProofIds: undefined } : candidate)),
        };
        await assert.rejects(migrationStatus({ client: widened, context: everyProof }), /proof plan-columns expected 20 but received 21/);
      } finally {
        widened.close();
      }

      // One that drops the one-venue-per-person index fails the status.
      const dropped = createClient({ url: testDatabaseUrl(dir, "later-drop.db") });
      try {
        await runMigrations({ client: dropped, context: base, releaseSha: "synthetic-venue-console" });
        const later = withLaterMigration(base, "0049_test_drop_one_venue", "DROP INDEX organisation_members_user_unique");
        assert.deepEqual((await runMigrations({ client: dropped, context: later, releaseSha: "synthetic-later" })).applied, ["0049_test_drop_one_venue"]);
        await assert.rejects(migrationStatus({ client: dropped, context: later }), /proof one-venue-per-person expected 1 but received 0/);
        await assert.rejects(runMigrations({ client: dropped, context: later, releaseSha: "synthetic-later-replay" }), /proof one-venue-per-person expected 1 but received 0/);
      } finally {
        dropped.close();
      }
    });
  });
});
