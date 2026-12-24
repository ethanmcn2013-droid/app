/**
 * The big day is one row with a fixed id. These run against a real libSQL
 * file, because the promises are about what is stored: one row, never
 * unhidden, never deleted.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";

const SCRATCH_DIR = mkdtempSync(join(tmpdir(), "big-day-"));
process.env.TIMELINE_DATABASE_URL = pathToFileURL(join(SCRATCH_DIR, "timeline.db")).href;
delete process.env.TIMELINE_AUTH_TOKEN;
process.env.SIGNAL_ACCESS_MODE = "development";
delete process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE;
delete process.env.NEXT_PUBLIC_DEMO_MODE;
delete process.env.DEMO_MODE;

const WS = "ws-big-day";
const PLAN = "plan";
const ROW = "manual:plan:big-day";

async function load() {
  return {
    ...(await import("./big-day")),
    ...(await import("./wedding-day-port")),
    ...(await import("./db/timeline-queries")),
  };
}

async function reset(client: Client): Promise<void> {
  await client.executeMultiple(`
    DROP TABLE IF EXISTS activity;
    DROP TABLE IF EXISTS tasks;
    DROP TABLE IF EXISTS projects;
    DROP TABLE IF EXISTS workspaces;
    DROP TABLE IF EXISTS node_overlays;
  `);
  const baseline = readFileSync("drizzle-timeline/0000_timeline_baseline.sql", "utf8");
  const wanted =
    /^CREATE (TABLE|UNIQUE INDEX|INDEX) `?(tasks|projects|workspaces|node_overlays|activity|idx_activity_entity)`?/;
  await client.executeMultiple(
    baseline
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => wanted.test(statement))
      .join(";\n") + ";",
  );
  await client.execute({
    sql: "INSERT INTO workspaces (slug, name, owner_user_id) VALUES (?, 'Invented project', 'owner')",
    args: [WS],
  });
  await client.execute({
    sql: `INSERT INTO projects (workspace_slug, slug, name, one_liner, accent)
          VALUES (?, ?, 'The plan', '', 'default')`,
    args: [WS, PLAN],
  });
}

async function harness(t: { after: (fn: () => void) => void }) {
  const client = createClient({ url: process.env.TIMELINE_DATABASE_URL! });
  t.after(() => client.close());
  await reset(client);
  return { client, ...(await load()) };
}

type OverlayRow = {
  node_id: string;
  hidden: number;
  manual_title: string | null;
  manual_target_date: string | null;
  date_override: string | null;
  lane_override: string | null;
  label_override: string | null;
};

async function overlays(client: Client): Promise<OverlayRow[]> {
  const res = await client.execute({
    sql: `SELECT node_id, hidden, manual_title, manual_target_date, date_override,
                 lane_override, label_override
          FROM node_overlays WHERE workspace_slug = ? ORDER BY node_id`,
    args: [WS],
  });
  return res.rows as unknown as OverlayRow[];
}

test.after(() => {
  try {
    rmSync(SCRATCH_DIR, { recursive: true, force: true });
  } catch {
    /* left for the OS */
  }
});

test("created once", async (t) => {
  const h = await harness(t);

  const first = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  const again = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  // Two tabs submitting at once must still end with one row.
  await Promise.all([
    h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day"),
    h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day"),
  ]);

  assert.deepEqual(first, { nodeId: ROW, outcome: "created" });
  assert.equal(again.outcome, "unchanged");
  const rows = await overlays(h.client);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].node_id, ROW);
  assert.equal(rows[0].manual_title, "The wedding day");
  assert.equal(rows[0].manual_target_date, "2027-06-12");

  // It reads back as an ordinary dated row on the plan, so it can be edited
  // and published like any other date.
  const nodes = (await h.getEffectiveNodesForWorkspace(WS)).filter((node) => node.id === ROW);
  assert.equal(nodes.length, 1);
  assert.equal(nodes[0].projectSlug, PLAN);
  assert.equal(nodes[0].targetDate, "2027-06-12");
  assert.equal(nodes[0].source, "manual");
  assert.equal(nodes[0].hidden, false);
});

test("not created when a row sits on the day", async (t) => {
  const h = await harness(t);
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:plan:ceremony",
    source: "manual",
    manualTitle: "Ceremony",
    manualStatus: "next",
    manualTargetDate: "2027-06-12",
    dateOverrideMode: "inherit",
  });

  const result = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");

  assert.equal(result.outcome, "covered");
  assert.deepEqual(
    (await overlays(h.client)).map((row) => row.node_id),
    ["manual:plan:ceremony"],
  );
});

test("a hidden or cancelled row on the day does not count as covering it", async (t) => {
  const h = await harness(t);
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:plan:hidden",
    source: "manual",
    manualTitle: "Private",
    manualStatus: "next",
    manualTargetDate: "2027-06-12",
    dateOverrideMode: "inherit",
    hidden: true,
  });
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:plan:cancelled",
    source: "manual",
    manualTitle: "Called off",
    manualStatus: "refused",
    manualTargetDate: "2027-06-12",
    dateOverrideMode: "inherit",
    audienceStateOverride: "cancelled",
  });

  const result = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");

  assert.equal(result.outcome, "created");
  assert.equal((await overlays(h.client)).length, 3);
});

test("follows the target date", async (t) => {
  const h = await harness(t);
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  // The owner renamed it and moved it on the Timeline in the meantime.
  await h.upsertNodeOverlay(WS, {
    nodeId: ROW,
    labelOverride: "Our day",
    dateOverrideMode: "date",
    dateOverride: "2027-06-13",
  });

  const moved = await h.ensureBigDayRow(WS, PLAN, "2027-07-03", "The wedding day");

  assert.equal(moved.outcome, "redated");
  const rows = await overlays(h.client);
  assert.equal(rows.length, 1, "re-dating moves the one row, it never adds a second");
  assert.equal(rows[0].manual_target_date, "2027-07-03");
  assert.equal(rows[0].label_override, "Our day", "the owner's name for it stays");
  const [node] = (await h.getEffectiveNodesForWorkspace(WS)).filter((n) => n.id === ROW);
  assert.equal(node.targetDate, "2027-07-03", "the new target date wins over the older edit");
  assert.equal(node.title, "Our day");
});

test("re-dates even when another row already sits on the new day", async (t) => {
  const h = await harness(t);
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "Opening day");
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:plan:other",
    source: "manual",
    manualTitle: "Other",
    manualStatus: "next",
    manualTargetDate: "2027-07-03",
    dateOverrideMode: "inherit",
  });

  const moved = await h.ensureBigDayRow(WS, PLAN, "2027-07-03", "Opening day");

  assert.equal(moved.outcome, "redated");
  assert.equal((await overlays(h.client)).length, 2);
});

test("hidden stays hidden", async (t) => {
  const h = await harness(t);
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  await h.upsertNodeOverlay(WS, { nodeId: ROW, hidden: true });

  const same = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  const moved = await h.ensureBigDayRow(WS, PLAN, "2027-07-03", "The wedding day");

  assert.equal(same.outcome, "unchanged");
  assert.equal(moved.outcome, "redated");
  const rows = await overlays(h.client);
  assert.equal(rows.length, 1, "a hidden big day is never replaced by a fresh one");
  assert.equal(rows[0].hidden, 1);
  assert.equal(rows[0].manual_target_date, "2027-07-03");
});

test("a cancelled big day stays cancelled when the date moves", async (t) => {
  const h = await harness(t);
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  await h.upsertNodeOverlay(WS, { nodeId: ROW, audienceStateOverride: "cancelled" });

  await h.ensureBigDayRow(WS, PLAN, "2027-07-03", "The wedding day");

  const [node] = (await h.getEffectiveNodesForWorkspace(WS)).filter((n) => n.id === ROW);
  assert.equal(node.audienceState, "cancelled");
});

test("clearing the target date leaves the row as an ordinary date", async (t) => {
  const h = await harness(t);
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");

  const cleared = await h.ensureBigDayRow(WS, PLAN, null, "The wedding day");

  assert.equal(cleared.outcome, "no-date");
  const rows = await overlays(h.client);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].manual_target_date, "2027-06-12");
});

test("a wedding date saved elsewhere moves its own Timeline's day, a cleared one takes it off, and the next puts it back", async (t) => {
  const h = await harness(t);
  // A second wedding's Timeline, on the same day, bound to its own Project.
  await h.client.executeMultiple(`
    INSERT INTO workspaces (slug, name, owner_user_id, suite_workspace_id) VALUES ('ws-other', 'Another wedding', 'owner', 'p-other');
    INSERT INTO projects (workspace_slug, slug, name, one_liner, accent) VALUES ('ws-other', 'plan', 'The plan', '', 'default');
    UPDATE workspaces SET suite_workspace_id = 'p-own' WHERE slug = '${WS}';
  `);
  const day = async (slug: string) => (await h.getEffectiveNodesForWorkspace(slug)).find((node) => node.id === ROW)?.targetDate;
  await h.ensureBigDayRow("ws-other", PLAN, "2027-06-12", "The wedding day");

  // Made from the wedding date, then the same row once the couple has moved it themselves.
  for (const moved of [false, true]) {
    await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
    await h.upsertNodeOverlay(WS, { nodeId: ROW, labelOverride: "Our day", ...(moved ? { dateOverride: "2027-06-12", dateOverrideMode: "date" as const } : {}) });

    await h.moveWeddingDay("p-own", "2027-08-21");
    assert.equal(await day(WS), "2027-08-21");
    await h.moveWeddingDay("p-own", null);
    assert.equal(await day(WS), null);
    assert.equal(await day("ws-other"), "2027-06-12");

    // The very day it had must count as a new one, or the row would stay without a day.
    assert.equal((await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day")).outcome, "redated");
    assert.equal(await day(WS), "2027-06-12");
    assert.equal((await overlays(h.client))[0].label_override, "Our day");
  }

  // Never said on the Timeline: there is no row, and this makes none.
  await h.client.execute({ sql: "DELETE FROM node_overlays WHERE workspace_slug = ?", args: [WS] });
  for (const said of ["2027-08-21", null]) await h.moveWeddingDay("p-own", said);
  assert.equal((await overlays(h.client)).length, 0);
});

test("no target date and no row writes nothing", async (t) => {
  const h = await harness(t);
  const result = await h.ensureBigDayRow(WS, PLAN, null, "The wedding day");
  assert.equal(result.outcome, "no-date");
  assert.equal((await overlays(h.client)).length, 0);
});

test("a date on another plan does not cover this plan's day", async (t) => {
  const h = await harness(t);
  await h.client.execute({
    sql: `INSERT INTO projects (workspace_slug, slug, name, one_liner, accent, sort_order)
          VALUES (?, 'second', 'Second', '', 'default', 1)`,
    args: [WS],
  });
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:second:thing",
    source: "manual",
    manualTitle: "Elsewhere",
    manualStatus: "next",
    manualTargetDate: "2027-06-12",
    dateOverrideMode: "inherit",
  });

  const result = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");

  assert.equal(result.outcome, "created");
  assert.equal(result.nodeId, ROW);
});

test("titles by project type, else the big day, never the Project name", async () => {
  const { bigDayTitle, bigDayNodeId } = await load();
  assert.equal(bigDayTitle("wedding", "Invented project"), "The wedding day");
  assert.equal(bigDayTitle("launch", "Invented project"), "Opening day");
  assert.equal(bigDayTitle("school", "Invented project"), "Last day of term");
  assert.equal(bigDayTitle("plain", "Invented project"), "The big day");
  assert.equal(bigDayTitle(undefined, "Invented project"), "The big day");
  assert.equal(bigDayTitle(null), "The big day");
  assert.equal(bigDayNodeId("plan"), ROW);
});

test("registers as added, never removed, against an existing publication", async (t) => {
  const h = await harness(t);
  const { digestSourceFields } = await import("../lib/audience-timeline");
  const { refreshAudienceDivergence } = await import("./audience-timeline");

  // A plan with one date, already shared.
  await h.upsertNodeOverlay(WS, {
    nodeId: "manual:plan:tasting",
    source: "manual",
    manualTitle: "Menu tasting",
    manualStatus: "next",
    manualTargetDate: "2027-03-01",
    dateOverrideMode: "inherit",
  });
  const [tasting] = await h.getEffectiveNodesForWorkspace(WS);
  await h.client.executeMultiple(`
    DROP TABLE IF EXISTS timeline_publication_items;
    DROP TABLE IF EXISTS timeline_publications;
  `);
  const baseline = readFileSync("drizzle-timeline/0000_timeline_baseline.sql", "utf8");
  await h.client.executeMultiple(
    baseline
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => /^CREATE TABLE `timeline_publication(s|_items)`/.test(statement))
      // Parent first, so the item table's foreign key has something to name.
      .sort((a, b) => Number(b.includes("`timeline_publications` (")) - Number(a.includes("`timeline_publications` (")))
      .join(";\n") + ";",
  );
  await h.client.execute({
    sql: `INSERT INTO timeline_publications
            (id, workspace_slug, source_workspace_id, source_digest, label, audience_kind, timezone, state)
          VALUES ('pub-1', ?, 'ws-tasks-1', 'digest', 'Invented plan', 'couple', 'Europe/Dublin', 'published')`,
    args: [WS],
  });
  await h.client.execute({
    sql: `INSERT INTO timeline_publication_items
            (public_id, publication_id, title, calendar_date, state, sort_order, source_relation, source_digest)
          VALUES ('item-1', 'pub-1', ?, ?, ?, 0, ?, ?)`,
    args: [
      tasting.title,
      tasting.targetDate,
      tasting.audienceState,
      tasting.id,
      digestSourceFields({
        title: tasting.title,
        date: tasting.targetDate,
        completionState: tasting.audienceState,
      }),
    ],
  });

  const created = await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  assert.equal(created.outcome, "created");

  // Nothing the guests already have reads as changed or gone.
  assert.equal(await refreshAudienceDivergence("pub-1", WS), 0);
  const items = await h.client.execute(
    "SELECT source_relation, diverged_at FROM timeline_publication_items WHERE publication_id = 'pub-1'",
  );
  assert.deepEqual(
    items.rows.map((row) => [row.source_relation, row.diverged_at]),
    [["manual:plan:tasting", null]],
    "the frozen copy is untouched: the big day is not on the guest page until it is published",
  );
  // And it is on the plan, ready to be added to the next publish.
  const ids = (await h.getEffectiveNodesForWorkspace(WS)).map((node) => node.id).sort();
  assert.deepEqual(ids, [ROW, "manual:plan:tasting"].sort());
});

test("the big day lives on the Project's own plan", async () => {
  const { primaryPlanSlug } = await load();
  const plans = [
    { slug: "other", sourceTasksWorkspaceId: "tasks-other" },
    { slug: "loose", sourceTasksWorkspaceId: null },
    { slug: "plan", sourceTasksWorkspaceId: "tasks-1" },
  ];
  assert.equal(primaryPlanSlug(plans, "tasks-1"), "plan");
  // No plan names the Project yet: the first unbound one is the one a sync would bind.
  assert.equal(primaryPlanSlug(plans.slice(0, 2), "tasks-1"), "loose");
  assert.equal(primaryPlanSlug(plans.slice(0, 1), "tasks-1"), null);
  assert.equal(primaryPlanSlug(plans, null), null);
});

// ── healBigDay: the order of the checks, with no Next or Clerk ──────────────

type HealDeps = import("./big-day").HealBigDayDeps;

function healDeps(over: Partial<HealDeps> = {}) {
  const calls: string[] = [];
  const deps: HealDeps = {
    requireUser: async () => "owner",
    allow: async () => true,
    getWorkspace: async (slug) =>
      slug === WS
        ? { slug: WS, name: "Invented project", ownerUserId: "owner", suiteWorkspaceId: "tasks-1" }
        : null,
    getPlans: async () => [{ slug: PLAN, sourceTasksWorkspaceId: "tasks-1" }, { slug: "second", sourceTasksWorkspaceId: null }],
    archiveState: async () => ({ kind: "active" }),
    readTargetDate: async () => "2027-06-12",
    ensureBigDayRow: async (_ws, planSlug, date, title) => {
      calls.push(`ensure:${planSlug}:${date}:${title}`);
      return { nodeId: ROW, outcome: "created" };
    },
    archivedRefusal: "archived copy",
    revalidate: (slug) => void calls.push(`revalidate:${slug}`),
    ...over,
  };
  return { deps, calls };
}

test("heal writes the row for the owner and says the page changed", async () => {
  const { healBigDay } = await load();
  const { deps, calls } = healDeps();
  assert.deepEqual(await healBigDay(deps, WS, PLAN, "wedding"), { ok: true, changed: true });
  assert.deepEqual(calls, ["ensure:plan:2027-06-12:The wedding day", "revalidate:plan"]);
});

test("heal that finds the row already right changes nothing and revalidates nothing", async () => {
  const { healBigDay } = await load();
  const { deps, calls } = healDeps({
    ensureBigDayRow: async () => ({ nodeId: ROW, outcome: "unchanged" }),
  });
  assert.deepEqual(await healBigDay(deps, WS, PLAN), { ok: true, changed: false });
  assert.deepEqual(calls, []);
});

test("heal refuses a non-owner and an unknown Timeline with the same answer, before any write", async () => {
  const { healBigDay } = await load();
  for (const over of [
    { requireUser: async () => "someone-else" },
    { getWorkspace: async () => null },
  ] satisfies Partial<HealDeps>[]) {
    const { deps, calls } = healDeps(over);
    const result = await healBigDay(deps, WS, PLAN);
    assert.ok("error" in result && result.reason === "unavailable");
    assert.deepEqual(calls, []);
  }
});

test("heal refuses an archived Project, and writes nothing when membership is not proved", async () => {
  const { healBigDay } = await load();
  const archived = healDeps({ archiveState: async () => ({ kind: "archived" }) });
  assert.deepEqual(await healBigDay(archived.deps, WS, PLAN), { error: "archived copy", reason: "archived" });
  assert.deepEqual(archived.calls, []);

  const unknown = healDeps({ archiveState: async () => ({ kind: "unknown" }) });
  const result = await healBigDay(unknown.deps, WS, PLAN);
  assert.ok("error" in result && result.reason === "unavailable");
  assert.deepEqual(unknown.calls, []);
});

test("heal writes nothing with no target date, an unreadable one, or on another plan", async () => {
  const { healBigDay } = await load();
  const none = healDeps({ readTargetDate: async () => null });
  assert.deepEqual(await healBigDay(none.deps, WS, PLAN), { ok: true, changed: false });

  const unreadable = healDeps({ readTargetDate: async () => undefined });
  const failed = await healBigDay(unreadable.deps, WS, PLAN);
  assert.ok("error" in failed && failed.reason === "unavailable");

  const second = healDeps();
  assert.deepEqual(await healBigDay(second.deps, WS, "second"), { ok: true, changed: false });
  const missing = healDeps();
  const gone = await healBigDay(missing.deps, WS, "not-a-plan");
  assert.ok("error" in gone && gone.reason === "unavailable");

  const unbound = healDeps({
    getWorkspace: async () => ({ slug: WS, name: "Invented project", ownerUserId: "owner", suiteWorkspaceId: null }),
  });
  assert.deepEqual(await healBigDay(unbound.deps, WS, PLAN), { ok: true, changed: false });

  for (const h of [none, unreadable, second, missing, unbound]) assert.deepEqual(h.calls, []);
});

test("heal is rate limited before any read", async () => {
  const { healBigDay } = await load();
  let reads = 0;
  const { deps, calls } = healDeps({
    allow: async () => false,
    getWorkspace: async () => {
      reads += 1;
      return null;
    },
  });
  const result = await healBigDay(deps, WS, PLAN);
  assert.ok("error" in result && result.reason === "rate-limited");
  assert.equal(reads, 0);
  assert.deepEqual(calls, []);
});

test("heal finishes a move the target date missed before it looks at the row, and never re-dates over it", async () => {
  const { healBigDay } = await load();
  const seen: unknown[] = [];
  const followed = healDeps({ finishMove: async (input) => { seen.push(input); return "followed"; } });
  assert.deepEqual(await healBigDay(followed.deps, WS, PLAN), { ok: true, changed: true });
  assert.deepEqual(seen, [{ workspaceSlug: WS, planSlug: PLAN, tasksWorkspaceId: "tasks-1", targetDate: "2027-06-12" }]);
  assert.deepEqual(followed.calls, ["revalidate:plan"]);

  const failed = healDeps({ finishMove: async () => "failed" });
  const result = await healBigDay(failed.deps, WS, PLAN);
  assert.ok("error" in result && result.reason === "unavailable");
  assert.deepEqual(failed.calls, []);

  const none = healDeps({ finishMove: async () => "none" });
  await healBigDay(none.deps, WS, PLAN);
  assert.equal(none.calls[0], "ensure:plan:2027-06-12:The big day");
});

test("the row a screen draws before it is saved is the row that gets saved", async (t) => {
  const h = await harness(t);
  const { withBigDayRow } = await import("../lib/big-day-rows");
  const drawn = (nodes: Awaited<ReturnType<typeof h.getEffectiveNodesForWorkspace>>, targetDate: string) =>
    withBigDayRow(nodes, { nodeId: ROW, title: "The wedding day", targetDate, workspaceSlug: WS, planSlug: PLAN }).map((row) => ({ ...row, updatedAt: null }));
  const saved = async () => (await h.getEffectiveNodesForWorkspace(WS)).map((row) => ({ ...row, updatedAt: null }));

  const first = drawn(await h.getEffectiveNodesForWorkspace(WS), "2027-06-12");
  await h.ensureBigDayRow(WS, PLAN, "2027-06-12", "The wedding day");
  assert.deepEqual(first, await saved());

  // And again when the target date changes after the owner had taken the day off.
  await h.upsertNodeOverlay(WS, { nodeId: ROW, dateOverrideMode: "undated", dateOverride: null });
  const second = drawn(await h.getEffectiveNodesForWorkspace(WS), "2027-07-03");
  await h.ensureBigDayRow(WS, PLAN, "2027-07-03", "The wedding day");
  assert.deepEqual(second, await saved());
});
