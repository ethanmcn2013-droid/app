/**
 * E05.08 — the unpublished-Timeline boundary.
 *
 * The authenticated planning Timeline and the published artifact are two
 * different objects. A couple curates in private; publishing is a separate,
 * explicit act that mints a token. Nothing that has not been published may
 * ever resolve for a bearer, and a sponsoring venue holds no route to a
 * couple's Timeline at all.
 *
 * One deliberate exception since 14 Dec 2026 (the founder's "Yes, show it"):
 * a PUBLISHED page names the venue that gifted its Project, in `giftedBy`,
 * by display name only. Every other sponsor detail stays off, and an
 * unpublished page still carries nothing, the venue's name included.
 *
 * These are behavioural tests, not source-text assertions: the real
 * `resolveAudienceTimeline` runs against a real libSQL database created from
 * the committed Timeline baseline migration. Env is set before the dynamic
 * import because the Timeline client builds its connection at module load.
 *
 * Run:
 *   node --import tsx --test \
 *     src/modules/timeline/server/unpublished-timeline-boundary.test.ts
 */

import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { before, test } from "node:test";
import { pathToFileURL } from "node:url";

process.env.SIGNAL_ACCESS_MODE = "development";
// A file, not ":memory:": libSQL gives a memory database a new, empty
// connection after its first transaction, and switching a date on is one.
process.env.TIMELINE_DATABASE_URL = pathToFileURL(
  join(mkdtempSync(join(tmpdir(), "timeline-boundary-")), "timeline.db"),
).href;
delete process.env.TIMELINE_AUTH_TOKEN;
delete process.env.NEXT_PUBLIC_DEMO_MODE;
delete process.env.DEMO_MODE;
// The optional distributed limiter is deliberately unconfigured: with either
// Upstash var present the resolver fails closed and every case below would
// pass for the wrong reason.
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;

type TimelineModule = typeof import("./audience-timeline");
type SchemaModule = typeof import("./db/timeline-client");

let audience: TimelineModule;
let dbModule: SchemaModule;
let generateAudienceToken: () => string;
/** Project ids the gift reader was asked about. An unpublished page asks nothing. */
const giftReads: string[] = [];
/** What the Tasks side holds for the fixture's Project: a full venue grant. */
const GRANT = {
  code: "BEECHAVE-K7Q2M",
  sponsorSlug: "beech-avenue-house",
  sponsorName: "Beech Avenue House",
  sourceType: "venue_edition",
  contact: "events@beechavenue.example",
  startedAt: "2026-03-01T09:00:00.000Z",
  expiresAt: "2028-09-01T00:00:00.000Z",
  durationDays: 548,
} as const;
let hashAudienceToken: (raw: string) => string;

const PUBLICATION_ID = "pub-wedding-0001";
const WORKSPACE_SLUG = "mara-and-finn";

async function run(sql: string): Promise<void> {
  const { sql: raw } = await import("drizzle-orm");
  await dbModule.db.run(raw.raw(sql));
}

/** Reset the publication to a known state without touching the share row. */
async function setPublicationState(
  state: "draft" | "published" | "unpublished",
): Promise<void> {
  await run(
    `UPDATE timeline_publications SET state = '${state}' WHERE id = '${PUBLICATION_ID}'`,
  );
}

before(async () => {
  dbModule = await import("./db/timeline-client");
  audience = await import("./audience-timeline");
  // Stands in for the Tasks read (`readCurrentVenueGiftName`), which returns
  // the grant's display name and nothing else. No Tasks database is opened.
  (await import("./gifted-by")).setGiftNameReaderForTests(async (projectId) => {
    giftReads.push(projectId);
    return projectId === "ws-tasks-1" ? GRANT.sponsorName : null;
  });
  const lib = await import("../lib/audience-timeline");
  generateAudienceToken = lib.generateAudienceToken;
  hashAudienceToken = lib.hashAudienceToken;

  const baseline = readFileSync(
    new URL("../../../../drizzle-timeline/0000_timeline_baseline.sql", import.meta.url),
    "utf8",
  );
  // The baseline file is one DDL batch. Drizzle's statement breakpoint is the
  // documented split marker for this repo's runner; semicolons are not.
  for (const statement of baseline.split("--> statement-breakpoint")) {
    const trimmed = statement.trim();
    if (!trimmed) continue;
    await run(trimmed);
  }
});

test("the Timeline baseline gives us the three tables the boundary depends on", async () => {
  const tables = await dbModule.db.all<{ name: string }>(
    (await import("drizzle-orm")).sql`
      SELECT name FROM sqlite_master WHERE type = 'table'
    `,
  );
  const names = new Set(tables.map((row) => row.name));
  for (const required of [
    "timeline_publications",
    "timeline_publication_items",
    "audience_shares",
  ]) {
    assert.ok(names.has(required), `missing table: ${required}`);
  }
});

test("an unpublished planning Timeline never resolves, even to a valid token holder", async () => {
  const rawToken = generateAudienceToken();
  const tokenHash = hashAudienceToken(rawToken);

  await run(`
    INSERT INTO timeline_publications
      (id, workspace_slug, source_workspace_id, source_object_id, source_revision,
       source_digest, label, primary_date_label, primary_date, audience_kind,
       timezone, owner_display_label, state, last_updated_at, created_at, updated_at)
    VALUES
      ('${PUBLICATION_ID}', '${WORKSPACE_SLUG}', 'ws-tasks-1', 'selection:1', 1,
       'digest-1', 'Our wedding', 'The day', '2027-06-19', 'couple',
       'Europe/Dublin', 'Mara and Finn', 'draft',
       unixepoch(), unixepoch(), unixepoch())
  `);
  await run(`
    INSERT INTO timeline_publication_items
      (public_id, publication_id, title, calendar_date, state, sort_order,
       source_relation, source_digest, copied_at, updated_at)
    VALUES
      ('item-1', '${PUBLICATION_ID}', 'Book the celebrant', '2026-11-02', 'next', 0,
       'ms-ws-tasks-1-t1', 'digest-item-1', unixepoch(), unixepoch())
  `);
  // A share row that is active and unexpired in every respect. The only thing
  // standing between the bearer and the couple's private plan is the
  // publication state, which is exactly what this test exists to pin.
  await run(`
    INSERT INTO audience_shares
      (id, publication_id, token_hash, state, version, created_at, visit_count)
    VALUES
      ('share-1', '${PUBLICATION_ID}', '${tokenHash}', 'active', 1, unixepoch(), 0)
  `);

  giftReads.length = 0;
  const result = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(result.kind, "unpublished");
  assert.ok(!("dto" in result), "an unpublished publication must carry no DTO");
  // Not even the venue's name: the gift is never looked up for a closed page.
  assert.deepEqual(giftReads, [], "an unpublished page must not read the gift");
  assert.ok(!JSON.stringify(result).includes(GRANT.sponsorName));
});

test("publishing is the only thing that opens the boundary", async () => {
  const rawToken = generateAudienceToken();
  await run(
    `UPDATE audience_shares SET token_hash = '${hashAudienceToken(rawToken)}' WHERE id = 'share-1'`,
  );
  await setPublicationState("published");

  const result = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(result.kind, "ok");
  assert.ok("dto" in result);
});

test("unpublishing closes it again for the same token", async () => {
  const rawToken = generateAudienceToken();
  await run(
    `UPDATE audience_shares SET token_hash = '${hashAudienceToken(rawToken)}' WHERE id = 'share-1'`,
  );
  await setPublicationState("published");
  assert.equal((await audience.resolveAudienceTimeline(rawToken)).kind, "ok");

  await setPublicationState("unpublished");
  giftReads.length = 0;
  const closed = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(closed.kind, "unpublished");
  assert.ok(!("dto" in closed));
  assert.deepEqual(giftReads, [], "a page closed again stops naming the venue");
  assert.ok(!JSON.stringify(closed).includes(GRANT.sponsorName));
});

test("the published projection carries presentation fields only", async () => {
  const rawToken = generateAudienceToken();
  await run(
    `UPDATE audience_shares SET token_hash = '${hashAudienceToken(rawToken)}' WHERE id = 'share-1'`,
  );
  await setPublicationState("published");

  const result = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(result.kind, "ok");
  if (result.kind !== "ok") return;

  // The one venue-identifying value a guest receives: the display name, in
  // `giftedBy`, on a published page.
  assert.equal(result.dto.giftedBy, GRANT.sponsorName);
  assert.ok(!("sponsor" in result.dto), "`sponsor` stays a forbidden key");
  const serialised = JSON.stringify(result.dto);
  assert.equal(
    serialised.split(GRANT.sponsorName).length - 1,
    1,
    "the venue's name appears once, as giftedBy, and nowhere else",
  );
  // Nothing else that identifies the couple's private plan, its source
  // workspace, its provenance, or the sponsoring venue may cross.
  for (const forbidden of [
    "sourceWorkspaceId",
    "source_workspace_id",
    "sourceRelation",
    "source_relation",
    "sourceDigest",
    "workspaceSlug",
    "workspace_slug",
    "ownerUserId",
    "ownerEmail",
    "sponsor",
    "ws-tasks-1",
    WORKSPACE_SLUG,
    "ms-ws-tasks-1-t1",
    "digest-item-1",
    GRANT.code,
    GRANT.sponsorSlug,
    GRANT.sourceType,
    GRANT.contact,
    GRANT.startedAt,
    GRANT.expiresAt,
    "2028-09-01",
    "comp:",
    "entitlement",
  ]) {
    assert.ok(
      !serialised.includes(forbidden),
      `the audience DTO leaked "${forbidden}"`,
    );
  }

  const item = result.dto.sections[0]?.items[0];
  assert.ok(item, "expected at least one published item");
  assert.deepEqual(
    Object.keys(item).sort(),
    ["date", "publicId", "state", "title"],
    "an audience item may carry exactly these four keys",
  );
});

test("a revoked share cannot re-open a published Timeline", async () => {
  const rawToken = generateAudienceToken();
  await run(
    `UPDATE audience_shares SET token_hash = '${hashAudienceToken(rawToken)}', state = 'revoked' WHERE id = 'share-1'`,
  );
  await setPublicationState("published");

  const result = await audience.resolveAudienceTimeline(rawToken);
  assert.notEqual(result.kind, "ok");
  assert.ok(!("dto" in result));

  await run(`UPDATE audience_shares SET state = 'active' WHERE id = 'share-1'`);
});

/** A fresh bearer on the published copy, for the say-the-day cases below. */
async function publishedToken(): Promise<string> {
  const rawToken = generateAudienceToken();
  await run(
    `UPDATE audience_shares SET token_hash = '${hashAudienceToken(rawToken)}', state = 'active' WHERE id = 'share-1'`,
  );
  await setPublicationState("published");
  return rawToken;
}

/** The owner says the day and adds a date, through the real writers. */
async function sayTheDayOnThePlan(): Promise<string[]> {
  const queries = await import("./db/timeline-queries");
  const { ensureBigDayRow } = await import("./big-day");
  await run(`
    INSERT OR IGNORE INTO workspaces (slug, name, owner_user_id)
    VALUES ('${WORKSPACE_SLUG}', 'Mara and Finn', 'user-owner')
  `);
  await run(`
    INSERT OR IGNORE INTO projects (workspace_slug, slug, name, one_liner, accent)
    VALUES ('${WORKSPACE_SLUG}', 'plan', 'The plan', '', 'default')
  `);
  await queries.upsertNodeOverlay(WORKSPACE_SLUG, {
    nodeId: "manual:plan:cake-tasting",
    source: "manual",
    manualTitle: "Cake tasting",
    manualStatus: "next",
    manualTargetDate: "2027-02-14",
    dateOverrideMode: "inherit",
  });
  await ensureBigDayRow(WORKSPACE_SLUG, "plan", "2027-06-19", "The wedding day");
  return (await queries.getEffectiveNodesForWorkspace(WORKSPACE_SLUG)).map((node) => node.title);
}

test("a Timeline-added date is absent from /s/[token] until published", async () => {
  const rawToken = await publishedToken();

  const ownerTitles = await sayTheDayOnThePlan();
  // The owner sees both new dates on the plan, so their absence below is the
  // boundary holding and not a write that never landed.
  assert.ok(ownerTitles.includes("Cake tasting"));
  assert.ok(ownerTitles.includes("The wedding day"));

  const result = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(result.kind, "ok");
  if (result.kind !== "ok") return;
  const titles = result.dto.sections.flatMap((section) => section.items.map((item) => item.title));
  assert.deepEqual(titles, ["Book the celebrant"]);
  const serialised = JSON.stringify(result.dto);
  for (const unpublished of ["Cake tasting", "The wedding day", "2027-02-14", "big-day"]) {
    assert.ok(!serialised.includes(unpublished), `the guest page carried unpublished "${unpublished}"`);
  }
});

test("a token resolves the same items before and after", async () => {
  const rawToken = await publishedToken();
  const before = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(before.kind, "ok");
  if (before.kind !== "ok") return;

  await sayTheDayOnThePlan();
  // The published item's milestone is not in the plan's mirror, as when an
  // archived milestone is reconciled away. The owner is told; guests keep
  // the copy they were given.
  const diverged = await audience.refreshAudienceDivergence(PUBLICATION_ID, WORKSPACE_SLUG);
  assert.equal(diverged, 1, "the owner is told the published date left the plan");

  const after = await audience.resolveAudienceTimeline(rawToken);
  assert.equal(after.kind, "ok");
  if (after.kind !== "ok") return;
  assert.deepEqual(after.dto.sections, before.dto.sections);
  assert.deepEqual(after.dto, before.dto);
});

test("a date opens to guests only while its own switch is on, and undo is exact", async () => {
  const sharedPage = await import("./shared-page");
  const rawToken = await publishedToken();
  await sayTheDayOnThePlan();
  // This page was made before pages named their plan, and its one milestone
  // has left the mirror, so say which plan it is for, as a new page does.
  await run(`UPDATE timeline_publications SET source_object_id = 'plan:plan', source_workspace_id = 'timeline:${WORKSPACE_SLUG}' WHERE id = '${PUBLICATION_ID}'`);
  const plan = { workspaceSlug: WORKSPACE_SLUG, projectSlug: "plan", nodeId: "manual:plan:cake-tasting" };
  const defaults = { audienceKind: "couple", timezone: "Europe/Dublin" } as const;
  const authority = { kind: "manual-local", sourceWorkspaceId: `timeline:${WORKSPACE_SLUG}` } as const;
  const dates = async () => {
    const result = await audience.resolveAudienceTimeline(rawToken);
    assert.equal(result.kind, "ok");
    return result.kind === "ok" ? result.dto.sections.flatMap((section) => section.items) : [];
  };

  const before = await dates();
  await sharedPage.setDateVisibility({ ...plan, visible: true, authority, defaults });
  const shown = await dates();
  assert.deepEqual(shown.map((item) => item.title).sort(), ["Book the celebrant", "Cake tasting"]);
  const added = shown.find((item) => item.title === "Cake tasting")!;
  assert.deepEqual(Object.keys(added).sort(), ["date", "publicId", "state", "title"]);
  assert.ok(!JSON.stringify(shown).includes("manual:"), "the private node id never reaches a guest");

  await sharedPage.setDateVisibility({ ...plan, visible: false, defaults });
  assert.deepEqual(await dates(), before, "hiding it leaves the page as it was");
  await sharedPage.setDateVisibility({ ...plan, visible: true, authority, defaults });
  assert.deepEqual(await dates(), shown, "undo puts back the same date, under the same id");
  await sharedPage.setDateVisibility({ ...plan, visible: false, defaults });
});

test("no venue-facing egress in this app reads any Timeline table", () => {
  // The one production route a sponsoring venue's data reaches the app
  // through. If a Timeline read ever appears here, the boundary is gone.
  const partnerStats = readFileSync(
    new URL("../../../app/api/internal/partner-stats/route.ts", import.meta.url),
    "utf8",
  );
  for (const forbidden of [
    "timeline",
    "Timeline",
    "publication",
    "audienceShares",
    "workspaceSlug",
    "tasks",
  ]) {
    assert.ok(
      !partnerStats.includes(forbidden),
      `partner-stats referenced "${forbidden}"`,
    );
  }
  // Positive statement of what it does return, so a future widening is loud.
  for (const allowed of [
    "codesRedeemed",
    "redeemed30d",
    "reachedBoard",
    "mostRecentRedemptionAt",
  ]) {
    assert.ok(partnerStats.includes(allowed));
  }
});
