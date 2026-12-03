/**
 * Does the tenant gate actually detect anything? (E08.04)
 *
 * `tenant-scope.test.mjs` runs the detector over the real source tree and
 * asserts it finds no violations. That is necessary and it is not
 * sufficient, because a detector that has been quietly broken — a changed
 * drizzle API, a moved directory, a token list widened until it matches
 * everything — produces exactly the same green.
 *
 * This file is the other half. Every case below is a synthetic statement
 * whose correct answer is known in advance, so a green here means the
 * detector can still tell the difference. Without it, the gate is a claim.
 *
 * ── The false negative that made this file necessary ────────────────────
 *
 * A mutation probe on 2026-08-03 put this into `src/server`:
 *
 *     db.select({ title: tasks.title })
 *       .from(tasks)
 *       .innerJoin(users, eq(users.id, tasks.createdBy));
 *
 * No tenant predicate of any kind. The gate reported GREEN, because `.id`
 * was accepted as scope evidence anywhere after `.from(` and the join's ON
 * clause contains `users.id`. It is pinned below as
 * "a join ON clause is not a tenant predicate", and it is the reason the
 * token list is now split by strength.
 *
 * Run: node --test src/server/tenant-scope-rules.test.mjs
 */

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TENANT_SURFACES,
  STRONG_SCOPE_TOKENS,
  WEAK_SCOPE_TOKENS,
  statements,
  classifyRead,
  parseTables,
  driftProblems,
} from "./tenant-scope-rules.mjs";

const tasksSurface = TENANT_SURFACES.find((s) => s.id === "tasks");
const notesSurface = TENANT_SURFACES.find((s) => s.id === "notes");
const venueSurface = TENANT_SURFACES.find((s) => s.id === "organisations");

/** Classify a single synthetic statement against the Tasks surface. */
function classify(src, surface = tasksSurface) {
  const parts = statements(src).map((stmt) => classifyRead(stmt, surface));
  return parts.find((p) => p !== null) ?? null;
}

// ── The detector says NO when it should ────────────────────────────────

test("an unscoped read of a governed table is a violation", () => {
  const read = classify(`
    const rows = await db.select({ id: tasks.id }).from(tasks);
  `);
  assert.ok(read, "the detector did not recognise this as a governed read at all");
  assert.equal(read.table, "tasks");
  assert.equal(read.scoped, false, "an unscoped read was reported as scoped");
  assert.equal(read.waived, false);
});

test("a join ON clause is not a tenant predicate", () => {
  // The verified false negative. `users.id` contains ".id"; it proves
  // nothing about which workspace the rows belong to.
  const read = classify(`
    const rows = await db
      .select({ title: tasks.title })
      .from(tasks)
      .innerJoin(users, eq(users.id, tasks.createdBy));
  `);
  assert.ok(read);
  assert.equal(
    read.scoped,
    false,
    "a read whose only id reference is a join ON clause was accepted as " +
      "tenant-scoped. This is the exact defect the strong/weak split closes; " +
      "do not widen the token list to make it pass again.",
  );
});

test("scope in the projection does not count", () => {
  // Returning `tasks.workspaceId` says nothing about which rows came back.
  const read = classify(`
    const rows = await db
      .select({ ws: tasks.workspaceId })
      .from(tasks);
  `);
  assert.ok(read);
  assert.equal(
    read.scoped,
    false,
    "a SELECT that merely projects the tenant column was accepted as scoped",
  );
});

test("a weak token outside the predicate does not count", () => {
  const read = classify(`
    const rows = await db
      .select({ t: tasks.title })
      .from(tasks)
      .innerJoin(shareLinks, eq(shareLinks.token, tasks.id));
  `);
  assert.ok(read);
  assert.equal(read.scoped, false);
});

// ── The detector says YES when it should ───────────────────────────────

test("a workspace predicate is accepted, and the evidence is named", () => {
  const read = classify(`
    const rows = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.workspaceId, ws));
  `);
  assert.ok(read);
  assert.equal(read.scoped, true);
  assert.equal(read.evidence, "workspaceId");
});

test("a strong token inside a join is accepted", () => {
  // Membership joins are a legitimate way to prove scope: the join itself
  // names the tenant column.
  const read = classify(`
    const rows = await db
      .select({ id: tasks.id })
      .from(tasks)
      .innerJoin(workspaceMembers, eq(workspaceMembers.workspaceId, tasks.workspaceId));
  `);
  assert.ok(read);
  assert.equal(read.scoped, true);
});

test("a strong token inside a LEFT join is not accepted", () => {
  /**
   * The real false negative, pinned as source. This is `compileDailyDigest`
   * as it stood until 2026-08-12: it read every tenant's activities with no
   * workspace predicate, and the gate passed it on the `userId` in the left
   * join's ON clause. The digest is an outbound email path, so what the gate
   * waved through was another tenant's comment snippet in a user's inbox and
   * in their mail.
   *
   * An inner join can restrict; a LEFT join cannot, because every row of the
   * left table survives it whatever the ON clause says. Same statement, same
   * strong token, opposite answer — which is the whole distinction.
   */
  const left = classify(`
    const rows = await db
      .select({ id: activities.id })
      .from(activities)
      .leftJoin(users, eq(activities.userId, users.id))
      .where(eq(activities.kind, "commentAdd"));
  `);
  assert.ok(left, "the detector did not recognise this as a governed read at all");
  assert.equal(
    left.scoped,
    false,
    "a LEFT join's ON clause was accepted as tenant scope. It restricts " +
      "nothing — every row of the left table survives it — so this read " +
      "returns every tenant's activities.",
  );

  const inner = classify(`
    const rows = await db
      .select({ id: activities.id })
      .from(activities)
      .innerJoin(users, eq(activities.userId, users.id))
      .where(eq(activities.kind, "commentAdd"));
  `);
  assert.equal(
    inner.scoped,
    true,
    "tightening LEFT joins must not also disqualify INNER joins, which do " +
      "restrict — the membership-join case above depends on it.",
  );
});

test("a left join does not swallow the predicate that follows it", () => {
  // stripLeftJoins scans balanced parens. If it over-consumed it would eat
  // the `.where(...)` behind the join and report a properly scoped read as
  // a violation — a false positive that would get the rule reverted.
  const read = classify(`
    const rows = await db
      .select({ id: activities.id, name: users.name })
      .from(activities)
      .leftJoin(users, eq(activities.userId, users.id))
      .where(byWorkspace(activities.workspaceId, ws, eq(activities.kind, "commentAdd")));
  `);
  assert.ok(read);
  assert.equal(read.scoped, true, "a genuinely scoped read was rejected");
  assert.equal(read.evidence, "workspaceId");
});

test("the by-authorized-id model is accepted inside .where", () => {
  // This codebase's documented model: a server action resolves the
  // validated workspace through the auth choke points, then reads by an id
  // it has already authorised.
  //
  // The bound variable is deliberately named `rowId` and not `taskId`:
  // tokens are matched as substrings, so a local named `taskId` would
  // satisfy the STRONG list on its own and this case would not be
  // exercising the weak-token path at all. Pinned in the next test.
  const read = classify(`
    const [row] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.id, rowId));
  `);
  assert.ok(read);
  assert.equal(read.scoped, true);
  assert.equal(read.evidence, ".id (in .where)");
});

test("a token is matched as a substring, including in an identifier", () => {
  /**
   * A known and accepted limitation, pinned so it is a recorded property
   * rather than a surprise. The detector is a text scanner: a local
   * variable named `taskId` counts as strong evidence even though it is
   * not a column reference.
   *
   * Accepted because under this codebase's by-authorized-id model a
   * `.where` bound to a variable named `taskId` genuinely does indicate an
   * id-scoped read, and because the alternative — parsing TypeScript — is
   * a far larger mechanism than the risk warrants. It is recorded in the
   * E08.04 evidence as a limitation of the control, not hidden.
   */
  const read = classify(`
    const [row] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.id, taskId));
  `);
  assert.ok(read);
  assert.equal(read.scoped, true);
  assert.equal(read.evidence, "taskId");
});

test("an explicit written waiver is honoured, and only an explicit one", () => {
  const waived = classify(`
    // isolation-ok: Timeline has no private workspaces; this is a public count.
    const rows = await db.select({ id: tasks.id }).from(tasks);
  `);
  assert.ok(waived);
  assert.equal(waived.waived, true, "an isolation-ok waiver was not honoured");

  const notWaived = classify(`
    // this read is fine, trust me
    const rows = await db.select({ id: tasks.id }).from(tasks);
  `);
  assert.ok(notWaived);
  assert.equal(
    notWaived.waived,
    false,
    "prose in a comment was accepted as a waiver — only the isolation-ok " +
      "marker may waive, so that waivers are greppable",
  );
});

test("a semicolon inside a waiver comment cannot split it from its statement", () => {
  const read = classify(`
    // isolation-ok: public; global; no tenant exists for this table.
    const rows = await db.select({ id: tasks.id }).from(tasks);
  `);
  assert.ok(read, "the comment's semicolons split the statement from its marker");
  assert.equal(read.waived, true);
});

// ── The detector recognises the right things as reads at all ───────────

test("a non-read mention of a table name is not a governed read", () => {
  // `Array.from(workspaces.values())` where `workspaces` is a local Map.
  assert.equal(
    classify("const all = Array.from(workspaces.values());"),
    null,
    "a non-drizzle .from() was treated as a database read — false positives " +
      "teach the next reader to distrust the gate",
  );
});

test("an ungoverned table is not scanned", () => {
  assert.equal(
    classify("const rows = await db.select({ id: users.id }).from(users);"),
    null,
  );
});

test("each surface governs its own tables under its own tenant key", () => {
  // `notes` is governed on the Notes surface and unknown on Tasks.
  const src = "const rows = await db.select({ id: notes.id }).from(notes);";
  assert.equal(classify(src, tasksSurface), null);
  const onNotes = classify(src, notesSurface);
  assert.ok(onNotes, "the Notes surface did not recognise a read of notes");
  assert.equal(onNotes.scoped, false);
});

// ── The token lists stay honest ────────────────────────────────────────

test("no weak token has been promoted into the strong list", () => {
  for (const weak of WEAK_SCOPE_TOKENS) {
    assert.ok(
      !STRONG_SCOPE_TOKENS.includes(weak),
      `"${weak}" is a bare column suffix that any table satisfies. Promoting ` +
        `it to the strong list re-opens the join-ON-clause false negative.`,
    );
  }
});

test("every strong token names a tenant or an authorised row key", () => {
  // A strong token must not be a bare suffix — it has to carry a noun.
  for (const token of STRONG_SCOPE_TOKENS) {
    assert.ok(
      !token.startsWith("."),
      `strong token "${token}" is a bare column suffix; it belongs in the ` +
        `weak list, which is only honoured inside .where(`,
    );
    assert.ok(token.length >= 6, `strong token "${token}" is suspiciously broad`);
  }
});

// ── The drift guard actually detects drift ─────────────────────────────

test("a new tenant-keyed table that nobody governs is detected", () => {
  const schema = `
    export const invoices = sqliteTable("invoices", {
      id: text("id").primaryKey(),
      workspaceId: text("workspace_id").notNull(),
    });
  `;
  const problems = driftProblems(
    { ...tasksSurface, tables: [], globalTables: {} },
    parseTables(schema),
  );
  assert.equal(problems.length, 1, "the drift guard missed an ungoverned tenant table");
  assert.match(problems[0], /invoices/);
});

test("a governed table that no longer exists is detected", () => {
  const schema = `
    export const tasks = sqliteTable("tasks", {
      workspaceId: text("workspace_id").notNull(),
    });
  `;
  const problems = driftProblems(
    { ...tasksSurface, tables: ["tasks", "ghostTable"], globalTables: {} },
    parseTables(schema),
  );
  assert.equal(problems.length, 1, "the drift guard protected a table that does not exist");
  assert.match(problems[0], /ghostTable/);
});

test("a table with no tenant column is not demanded", () => {
  const schema = `
    export const meta = sqliteTable("meta", {
      key: text("key").primaryKey(),
    });
  `;
  assert.deepEqual(
    driftProblems({ ...tasksSurface, tables: [], globalTables: {} }, parseTables(schema)),
    [],
  );
});

test("the schema parser finds tables at all", () => {
  // If this ever returns nothing, both drift directions pass vacuously.
  const parsed = parseTables(`
    export const a = sqliteTable("a", { workspaceId: text("workspace_id") });
    export const b = sqliteTable("b", { id: text("id") });
  `);
  assert.deepEqual(parsed.map((t) => t.constName), ["a", "b"]);
  assert.deepEqual(parsed.map((t) => t.sqlName), ["a", "b"]);
});

// ── The venue console's surface (ADR-009, migration 0048) ──────────────
//
// The venue is resolved on the server from the session and never taken
// from the caller, so by-authorized-id is not this surface's model. The
// surface has its own scope rule: a console read is scoped by
// `inOrganisation(<table>.organisationId | organisations.id, <handle>)`, or by
// one of two named lookups, or it carries a written `isolation-ok:` reason
// (the invitation lookup by token hash is the expected one, because no venue
// is known until that row is found). Naming `organisationId` is not enough:
// a column-to-column join on it restricts nothing.

test("the venue surface governs the five console tables with its own scope rule and weak tokens off", () => {
  assert.ok(venueSurface, "the organisations surface is missing from TENANT_SURFACES");
  assert.deepEqual(venueSurface.tenantColumns, ["organisation_id"]);
  assert.deepEqual(venueSurface.roots, ["src/server", "src/app"]);
  assert.deepEqual(venueSurface.tables, [
    "organisations",
    "organisationMembers",
    "organisationInvitations",
    "organisationPlans",
    "organisationEvents",
  ]);
  assert.deepEqual(
    venueSurface.weakTokens,
    [],
    "weak tokens must stay off for the venue surface: a console read by id " +
      "alone is a read of whichever venue owns that id",
  );
  assert.ok(STRONG_SCOPE_TOKENS.includes("organisationId"));
  assert.ok(STRONG_SCOPE_TOKENS.includes("organisation_id"));
  assert.equal(venueSurface.scopeRule?.call, "inOrganisation");
  assert.deepEqual(venueSurface.scopeRule.keyColumns, ["organisationId", "organisations.id"]);
  assert.deepEqual(
    venueSurface.scopeRule.lookups.map((lookup) => [lookup.from, lookup.column]),
    [
      ["organisationMembers", "organisationMembers.userId"],
      ["organisations", "organisations.sponsorId"],
    ],
    "the only reads scoped without inOrganisation are the membership lookup and HQ's sponsor lookup",
  );
});

test("a read through inOrganisation is scoped, and so are the two named lookups", () => {
  const read = classify(`
    const rows = await db
      .select({ ref: organisationPlans.id, label: organisationPlans.label })
      .from(organisationPlans)
      .where(and(inOrganisation(organisationPlans.organisationId, scope), eq(organisationPlans.id, planRef)));
  `, venueSurface);
  assert.ok(read, "the venue surface did not recognise a read of organisationPlans");
  assert.equal(read.table, "organisationPlans");
  assert.equal(read.scoped, true);
  assert.equal(read.evidence, "inOrganisation(organisationPlans.organisationId)");

  // Extra predicates passed to the call are AND-ed with the scope.
  const withExtra = classify(`
    const [row] = await db
      .select({ ref: organisationPlans.id })
      .from(organisationPlans)
      .where(inOrganisation(organisationPlans.organisationId, scope, eq(organisationPlans.id, planRef)));
  `, venueSurface);
  assert.equal(withExtra?.scoped, true);

  // The venue's own row is keyed by its id.
  const venueRow = classify(`
    const [row] = await db
      .select({ name: organisations.name })
      .from(organisations)
      .where(inOrganisation(organisations.id, scope));
  `, venueSurface);
  assert.equal(venueRow?.scoped, true);
  assert.equal(venueRow.evidence, "inOrganisation(organisations.id)");

  // A scope call in an inner join's ON clause restricts the read to rows
  // that match a row of the venue.
  const innerScoped = classify(`
    const rows = await db
      .select({ kind: organisationEvents.kind })
      .from(organisationEvents)
      .innerJoin(organisationPlans, inOrganisation(organisationPlans.organisationId, scope, eq(organisationPlans.id, organisationEvents.planId)))
      .where(eq(organisationEvents.kind, "plan_issued"));
  `, venueSurface);
  assert.equal(innerScoped?.scoped, true);

  // The membership lookup that resolves the venue from the session.
  const member = classify(`
    const [row] = await db
      .select({ ref: organisationMembers.id, role: organisationMembers.role })
      .from(organisationMembers)
      .where(eq(organisationMembers.userId, sessionUser));
  `, venueSurface);
  assert.ok(member);
  assert.equal(member.scoped, true);
  assert.equal(member.evidence, "organisationMembers.userId (in .where)");

  // HQ's directory finds a venue by its sponsor id.
  const sponsor = classify(`
    const [row] = await db
      .select({ ref: organisations.id })
      .from(organisations)
      .where(eq(organisations.sponsorId, sponsorId));
  `, venueSurface);
  assert.equal(sponsor?.scoped, true);
  assert.equal(sponsor.evidence, "organisations.sponsorId (in .where)");
});

test("a column-to-column join on the tenant key is not scope: in an inner join, in the where, or through the members table", () => {
  // The review's read (2026-12-03): another venue's record by plan id. The
  // composite key makes the join name organisationId on both sides.
  const innerJoin = classify(`
    const rows = await db
      .select({ kind: organisationEvents.kind })
      .from(organisationEvents)
      .innerJoin(organisationPlans, and(eq(organisationPlans.organisationId, organisationEvents.organisationId), eq(organisationPlans.id, organisationEvents.planId)))
      .where(eq(organisationPlans.id, planId));
  `, venueSurface);
  assert.ok(innerJoin);
  assert.equal(
    innerJoin.scoped,
    false,
    "organisationId on both sides of an inner join restricts nothing and was accepted as venue scope",
  );

  const inWhere = classify(`
    const rows = await db
      .select({ kind: organisationEvents.kind })
      .from(organisationEvents)
      .innerJoin(organisationPlans, eq(organisationPlans.id, organisationEvents.planId))
      .where(and(eq(organisationPlans.organisationId, organisationEvents.organisationId), eq(organisationPlans.id, planId)));
  `, venueSurface);
  assert.ok(inWhere);
  assert.equal(inWhere.scoped, false, "a column-to-column organisationId equality in the where was accepted");

  const throughMembers = classify(`
    const rows = await db
      .select({ kind: organisationEvents.kind })
      .from(organisationEvents)
      .innerJoin(organisationMembers, eq(organisationMembers.userId, organisationEvents.actorUserId))
      .where(eq(organisationEvents.planId, planId));
  `, venueSurface);
  assert.ok(throughMembers);
  assert.equal(throughMembers.scoped, false, "an inner join to the members table on a user id was accepted");
});

test("a scope call that restricts nothing is not scope", () => {
  const cases = {
    "inside or(": `
      const [row] = await db
        .select({ label: organisationPlans.label })
        .from(organisationPlans)
        .where(or(inOrganisation(organisationPlans.organisationId, scope), eq(organisationPlans.id, planRef)));
    `,
    "inside notInArray(": `
      const rows = await db
        .select({ kind: organisationEvents.kind })
        .from(organisationEvents)
        .where(notInArray(organisationEvents.planId, db.select({ id: organisationPlans.id }).from(organisationPlans).where(inOrganisation(organisationPlans.organisationId, scope))));
    `,
    "only in a left join": `
      const rows = await db
        .select({ kind: organisationEvents.kind })
        .from(organisationEvents)
        .leftJoin(organisationPlans, inOrganisation(organisationPlans.organisationId, scope))
        .where(eq(organisationEvents.planId, planId));
    `,
    "only in orderBy": `
      const rows = await db
        .select({ label: organisationPlans.label })
        .from(organisationPlans)
        .orderBy(inOrganisation(organisationPlans.organisationId, scope));
    `,
    "with a column as the handle": `
      const rows = await db
        .select({ kind: organisationEvents.kind })
        .from(organisationEvents)
        .where(inOrganisation(organisationEvents.organisationId, organisationPlans.organisationId));
    `,
    "on a column that is not the tenant key": `
      const [row] = await db
        .select({ label: organisationPlans.label })
        .from(organisationPlans)
        .where(inOrganisation(organisationPlans.id, scope));
    `,
    "membership lookup compared with a column": `
      const rows = await db
        .select({ ref: organisationMembers.id })
        .from(organisationMembers)
        .innerJoin(organisationEvents, eq(organisationEvents.actorUserId, organisationMembers.userId))
        .where(eq(organisationMembers.userId, organisationEvents.subjectUserId));
    `,
    "sponsor lookup from another table": `
      const rows = await db
        .select({ label: organisationPlans.label })
        .from(organisationPlans)
        .innerJoin(organisations, eq(organisations.id, organisationPlans.organisationId))
        .where(eq(organisations.sponsorId, sponsorId));
    `,
    "a user id other than the membership lookup": `
      const rows = await db
        .select({ kind: organisationEvents.kind })
        .from(organisationEvents)
        .where(eq(organisationEvents.actorUserId, userId));
    `,
  };
  for (const [name, src] of Object.entries(cases)) {
    const read = classify(src, venueSurface);
    assert.ok(read, `${name}: the venue surface did not recognise the read`);
    assert.equal(read.scoped, false, `${name}: accepted as venue scope (evidence ${read.evidence})`);
  }
});

test("with weak tokens off, a read by id, by token hash, or scoped only inside a left join is not", () => {
  const byId = classify(`
    const [row] = await db
      .select({ label: organisationPlans.label })
      .from(organisationPlans)
      .where(eq(organisationPlans.id, planRef));
  `, venueSurface);
  assert.ok(byId);
  assert.equal(
    byId.scoped,
    false,
    "a console read by plan id alone was accepted. With weak tokens off it " +
      "must name the venue, or another venue's id would read its plan",
  );

  const byTokenHash = classify(`
    const [row] = await db
      .select({ ref: organisationInvitations.id })
      .from(organisationInvitations)
      .where(eq(organisationInvitations.tokenHash, hashed));
  `, venueSurface);
  assert.ok(byTokenHash);
  assert.equal(byTokenHash.scoped, false, "a read by token hash alone was accepted");
  assert.equal(byTokenHash.waived, false);

  const byAddress = classify(`
    const rows = await db
      .select({ ref: organisationInvitations.id })
      .from(organisationInvitations)
      .where(eq(organisationInvitations.email, typedAddress));
  `, venueSurface);
  assert.ok(byAddress);
  assert.equal(byAddress.scoped, false, "a read by address alone was accepted");

  const bySlug = classify(`
    const [row] = await db
      .select({ name: organisations.name })
      .from(organisations)
      .where(eq(organisations.slug, venueSlug));
  `, venueSurface);
  assert.ok(bySlug);
  assert.equal(bySlug.scoped, false, "a read by slug alone was accepted");

  const leftJoinOnly = classify(`
    const rows = await db
      .select({ ref: organisationEvents.id })
      .from(organisationEvents)
      .leftJoin(organisationPlans, eq(organisationPlans.organisationId, organisationEvents.organisationId))
      .where(eq(organisationEvents.kind, "plan_issued"));
  `, venueSurface);
  assert.ok(leftJoinOnly);
  assert.equal(
    leftJoinOnly.scoped,
    false,
    "organisationId inside a LEFT join's ON clause restricts nothing and was " +
      "accepted as venue scope",
  );

  // The written waiver is the one way through, and it is greppable.
  const waived = classify(`
    // isolation-ok: no venue is known until the invitation row is found by its token hash.
    const [row] = await db
      .select({ ref: organisationInvitations.id })
      .from(organisationInvitations)
      .where(eq(organisationInvitations.tokenHash, hashed));
  `, venueSurface);
  assert.ok(waived);
  assert.equal(waived.scoped, false);
  assert.equal(waived.waived, true);
});

test("a surface with no scopeRule or weakTokens key behaves as before", () => {
  const byId = `
    const [row] = await db
      .select({ label: organisationPlans.label })
      .from(organisationPlans)
      .where(eq(organisationPlans.id, planRef));
  `;
  // Without the scope rule, weakTokens: [] is the second lock: a read by id
  // is still not scoped.
  const withoutRule = { ...venueSurface };
  delete withoutRule.scopeRule;
  assert.equal(classify(byId, withoutRule)?.scoped, false);

  // The same read by id, on a copy of the venue surface with both keys
  // removed, falls back to the shared weak list and is accepted. So the
  // refusal above comes from the surface's own keys, not from anything else.
  const withoutKey = { ...withoutRule };
  delete withoutKey.weakTokens;
  assert.equal(Object.hasOwn(withoutKey, "weakTokens"), false);
  const read = classify(byId, withoutKey);
  assert.ok(read);
  assert.equal(read.scoped, true);
  assert.equal(read.evidence, ".id (in .where)");

  // The three existing surfaces carry neither key, so they keep the
  // by-authorized-id model they had.
  for (const surface of TENANT_SURFACES.filter((s) => s.id !== "organisations")) {
    assert.equal(
      Object.hasOwn(surface, "weakTokens"),
      false,
      `the ${surface.id} surface gained a weakTokens override`,
    );
    assert.equal(
      Object.hasOwn(surface, "scopeRule"),
      false,
      `the ${surface.id} surface gained a scopeRule`,
    );
  }
  const tasksById = classify(`
    const [row] = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(eq(tasks.id, rowId));
  `);
  assert.ok(tasksById);
  assert.equal(tasksById.scoped, true);
  assert.equal(tasksById.evidence, ".id (in .where)");
});

test("drift catches an ungoverned table with organisation_id and a governed name missing from the schema", () => {
  const schema = `
    export const organisations = sqliteTable("organisations", {
      id: text("id").primaryKey(),
    });
    export const organisationNotes = sqliteTable("organisation_notes", {
      id: text("id").primaryKey(),
      organisationId: text("organisation_id").notNull(),
    });
  `;
  const problems = driftProblems(
    { ...venueSurface, tables: ["organisations", "organisationGhosts"] },
    parseTables(schema),
  );
  assert.equal(problems.length, 2, `expected two drift problems, got: ${problems.join(" | ")}`);
  assert.ok(problems.some((p) => /organisation_notes/.test(p)), "an ungoverned organisation_id table was missed");
  assert.ok(problems.some((p) => /organisationGhosts/.test(p)), "a governed name with no table was missed");
});
