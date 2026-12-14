/**
 * "Say the day" end to end, minus Next and Clerk.
 *
 * The plan and the big-day row are written to a real libSQL file through the
 * real `ensurePrimaryPlan` and `ensureBigDayRow`, because "one plan, one row,
 * and a retry changes nothing" is a claim about what is stored. Identity, the
 * rate limiter and the Project's target date are stand-ins: the action file
 * only wires the real ones in, and the last test pins that wiring.
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient, type Client } from "@libsql/client";
import type { SayTheDayDeps } from "@/modules/timeline/server/say-the-day";

const SCRATCH_DIR = mkdtempSync(join(tmpdir(), "say-the-day-"));
process.env.TIMELINE_DATABASE_URL = pathToFileURL(join(SCRATCH_DIR, "timeline.db")).href;
delete process.env.TIMELINE_AUTH_TOKEN;
process.env.TASKS_DATABASE_URL = pathToFileURL(join(SCRATCH_DIR, "tasks.db")).href;
process.env.TASKS_AUTH_TOKEN = "test-token";
process.env.SIGNAL_ACCESS_MODE = "development";
delete process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE;
delete process.env.NEXT_PUBLIC_DEMO_MODE;
delete process.env.DEMO_MODE;

const OWNER = "user_owner";
const TIMELINE = "invented-wedding";
const PROJECT = "ws_invented";
const TODAY = "2027-01-10";

async function load() {
  return {
    ...(await import("@/modules/timeline/server/say-the-day")),
    ...(await import("@/modules/timeline/server/big-day")),
    ...(await import("@/modules/timeline/server/provision-workspace")),
    ...(await import("@/modules/timeline/server/db/timeline-queries")),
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
    /^CREATE (TABLE|UNIQUE INDEX|INDEX) `?(tasks|projects|workspaces|node_overlays|activity|idx_activity_entity|uq_workspaces_suite_workspace_id|idx_workspaces_owner)`?/;
  await client.executeMultiple(
    baseline
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => wanted.test(statement))
      .join(";\n") + ";",
  );
  // A Timeline bound to its Project, with no plan yet.
  await client.execute({
    sql: `INSERT INTO workspaces (slug, name, owner_user_id, suite_workspace_id)
          VALUES (?, 'Invented wedding', ?, ?)`,
    args: [TIMELINE, OWNER, PROJECT],
  });
}

type World = {
  userId: string;
  member: boolean;
  archived: boolean;
  /** The Project's target date, as the Tasks side would hold it. */
  targetDate: string | null;
  setTargetDateFails: boolean;
  /** Calls allowed per bucket before the limiter says no. */
  limits: Record<string, number>;
  calls: string[];
  revalidated: string[];
};

async function harness(t: { after: (fn: () => void) => void }) {
  const client = createClient({ url: process.env.TIMELINE_DATABASE_URL! });
  t.after(() => client.close());
  await reset(client);
  const mod = await load();

  const world: World = {
    userId: OWNER,
    member: true,
    archived: false,
    targetDate: null,
    setTargetDateFails: false,
    limits: {},
    calls: [],
    revalidated: [],
  };
  const used: Record<string, number> = {};

  const deps: SayTheDayDeps = {
    requireUser: async () => {
      world.calls.push("requireUser");
      return world.userId;
    },
    clientIp: async () => "203.0.113.7",
    allow: async (bucket, key, limit, seconds) => {
      world.calls.push(`allow:${bucket}:${limit}/${seconds}`);
      const name = `${bucket}:${key}`;
      used[name] = (used[name] ?? 0) + 1;
      return used[name] <= (world.limits[bucket] ?? limit);
    },
    getWorkspace: async (slug) => {
      world.calls.push("getWorkspace");
      return mod.getWorkspace(slug);
    },
    resolveContext: async (_userId, tasksWorkspaceId) => {
      world.calls.push("resolveContext");
      if (!world.member) return null;
      return { workspace: { slug: TIMELINE }, workspaceId: tasksWorkspaceId, archived: world.archived };
    },
    today: async () => TODAY,
    setTargetDate: async (isoDate) => {
      world.calls.push("setTargetDate");
      if (world.setTargetDateFails) throw new Error("tasks database unreachable");
      world.targetDate = isoDate;
    },
    ensurePrimaryPlan: async (slug, tasksWorkspaceId) => {
      world.calls.push("ensurePrimaryPlan");
      return mod.ensurePrimaryPlan(slug, tasksWorkspaceId, { kind: "inherits-workspace-binding" });
    },
    ensureBigDayRow: async (...args) => {
      world.calls.push("ensureBigDayRow");
      return mod.ensureBigDayRow(...args);
    },
    revalidate: (planSlug) => {
      world.revalidated.push(planSlug);
    },
  };

  const stored = async () => {
    const plans = await client.execute({
      sql: "SELECT slug, source_tasks_workspace_id FROM projects WHERE workspace_slug = ?",
      args: [TIMELINE],
    });
    const rows = await client.execute({
      sql: `SELECT node_id, manual_title, manual_target_date FROM node_overlays
            WHERE workspace_slug = ? ORDER BY node_id`,
      args: [TIMELINE],
    });
    return {
      plans: plans.rows.map((row) => ({ ...row })),
      rows: rows.rows.map((row) => ({ ...row })),
    };
  };

  return { client, world, deps, stored, say: mod.sayTheDay };
}

test.after(() => {
  try {
    rmSync(SCRATCH_DIR, { recursive: true, force: true });
  } catch {
    /* left for the OS */
  }
});

test("writes date, binds one plan, one big-day row", async (t) => {
  const h = await harness(t);

  const result = await h.say(h.deps, TIMELINE, "2027-06-12", { variant: "wedding" });

  assert.deepEqual(result, { ok: true, planSlug: "plan" });
  assert.equal(h.world.targetDate, "2027-06-12");
  assert.deepEqual(await h.stored(), {
    plans: [{ slug: "plan", source_tasks_workspace_id: PROJECT }],
    rows: [
      {
        node_id: "manual:plan:big-day",
        manual_title: "The wedding day",
        manual_target_date: "2027-06-12",
      },
    ],
  });
  assert.deepEqual(h.world.revalidated, ["plan"]);
  // Who you are and how often come first; nothing is written before every check passes.
  assert.deepEqual(h.world.calls, [
    "requireUser",
    "allow:say-the-day:20/3600",
    "allow:say-the-day-user:10/60",
    "getWorkspace",
    "resolveContext",
    "setTargetDate",
    "ensurePrimaryPlan",
    "ensureBigDayRow",
  ]);
});

test("the big day is called just that when the type has no word for it, never the Project name", async (t) => {
  const h = await harness(t);
  await h.say(h.deps, TIMELINE, "2027-06-12");
  assert.equal((await h.stored()).rows[0].manual_title, "The big day");

  const other = await harness(t);
  await other.say(other.deps, TIMELINE, "2027-06-12", { variant: "<b>" as never });
  assert.equal((await other.stored()).rows[0].manual_title, "The big day");
});

test("retry is idempotent", async (t) => {
  const h = await harness(t);

  const first = await h.say(h.deps, TIMELINE, "2027-06-12", { variant: "launch" });
  const before = await h.stored();
  const second = await h.say(h.deps, TIMELINE, "2027-06-12", { variant: "launch" });
  const [third, fourth] = await Promise.all([
    h.say(h.deps, TIMELINE, "2027-06-12", { variant: "launch" }),
    h.say(h.deps, TIMELINE, "2027-06-12", { variant: "launch" }),
  ]);

  for (const result of [first, second, third, fourth]) {
    assert.deepEqual(result, { ok: true, planSlug: "plan" });
  }
  assert.deepEqual(await h.stored(), before);
  assert.equal(before.plans.length, 1);
  assert.equal(before.rows.length, 1);
});

test("a retry after a half-finished run completes it", async (t) => {
  const h = await harness(t);
  // First run: the date saved, then the Timeline database dropped out.
  const broken: SayTheDayDeps = {
    ...h.deps,
    ensurePrimaryPlan: async () => {
      throw new Error("timeline database unreachable");
    },
  };
  const first = await h.say(broken, TIMELINE, "2027-06-12");
  assert.equal("reason" in first && first.reason, "failed");
  assert.equal(h.world.targetDate, "2027-06-12");
  assert.deepEqual(await h.stored(), { plans: [], rows: [] });

  const second = await h.say(h.deps, TIMELINE, "2027-06-12");
  assert.deepEqual(second, { ok: true, planSlug: "plan" });
  const stored = await h.stored();
  assert.equal(stored.plans.length, 1);
  assert.equal(stored.rows.length, 1);
});

test("saying a different day moves the one row", async (t) => {
  const h = await harness(t);
  await h.say(h.deps, TIMELINE, "2027-06-12", { variant: "wedding" });
  await h.say(h.deps, TIMELINE, "2027-07-03", { variant: "wedding" });

  assert.equal(h.world.targetDate, "2027-07-03");
  const stored = await h.stored();
  assert.equal(stored.rows.length, 1);
  assert.equal(stored.rows[0].manual_target_date, "2027-07-03");
});

test("a big-day row that fails to write does not fail the countdown", async (t) => {
  const h = await harness(t);
  const errors = t.mock.method(console, "error", () => {});
  const result = await h.say(
    {
      ...h.deps,
      ensureBigDayRow: async () => {
        throw new Error("write failed");
      },
    },
    TIMELINE,
    "2027-06-12",
  );
  assert.deepEqual(result, { ok: true, planSlug: "plan" });
  assert.equal(h.world.targetDate, "2027-06-12");
  assert.equal(errors.mock.callCount(), 1);
});

test("past date needs confirm", async (t) => {
  const h = await harness(t);

  const asked = await h.say(h.deps, TIMELINE, "2027-01-09");
  assert.deepEqual(asked, { needsConfirm: true });
  assert.equal(h.world.targetDate, null, "nothing is saved until the owner says so");
  assert.deepEqual(await h.stored(), { plans: [], rows: [] });
  assert.ok(!h.world.calls.includes("setTargetDate"));

  // Only a real `true` confirms.
  assert.deepEqual(
    await h.say(h.deps, TIMELINE, "2027-01-09", { confirmPast: "yes" as never }),
    { needsConfirm: true },
  );

  const confirmed = await h.say(h.deps, TIMELINE, "2027-01-09", { confirmPast: true });
  assert.deepEqual(confirmed, { ok: true, planSlug: "plan" });
  assert.equal(h.world.targetDate, "2027-01-09");
});

test("today is not the past", async (t) => {
  const h = await harness(t);
  assert.deepEqual(await h.say(h.deps, TIMELINE, TODAY), { ok: true, planSlug: "plan" });
});

test("a date that is not a real day is refused before anything is written", async (t) => {
  const h = await harness(t);
  for (const bad of ["2027-02-30", "12/06/2027", "", "2027-6-1", null, 20270612]) {
    const result = await h.say(h.deps, TIMELINE, bad as never);
    assert.equal("reason" in result && result.reason, "invalid-date", String(bad));
  }
  assert.equal(h.world.targetDate, null);
  assert.deepEqual(await h.stored(), { plans: [], rows: [] });
});

test("rate limited", async (t) => {
  const byIp = await harness(t);
  byIp.world.limits["say-the-day"] = 0;
  const first = await byIp.say(byIp.deps, TIMELINE, "2027-06-12");
  // The hourly limit does not clear in a minute, so it does not say it will.
  assert.deepEqual(first, {
    error: "Too many tries. Try again a little later.",
    reason: "rate-limited",
  });
  // Refused before the workspace is even read.
  assert.deepEqual(byIp.world.calls, ["requireUser", "allow:say-the-day:20/3600"]);

  const byUser = await harness(t);
  byUser.world.limits["say-the-day-user"] = 1;
  assert.ok("ok" in (await byUser.say(byUser.deps, TIMELINE, "2027-06-12")));
  const second = await byUser.say(byUser.deps, TIMELINE, "2027-07-03");
  assert.deepEqual(second, {
    error: "Too many tries. Wait a minute and try again.",
    reason: "rate-limited",
  });
  assert.equal(byUser.world.targetDate, "2027-06-12", "the refused call changed nothing");
});

test("non-owner and non-member refused", async (t) => {
  // Signed in, but the Timeline is somebody else's.
  const stranger = await harness(t);
  stranger.world.userId = "user_stranger";
  const refused = await stranger.say(stranger.deps, TIMELINE, "2027-06-12");
  assert.equal("reason" in refused && refused.reason, "unavailable");
  assert.ok(!stranger.world.calls.includes("resolveContext"));

  // Owns the Timeline, but is no longer a member of the Project behind it.
  const lapsed = await harness(t);
  lapsed.world.member = false;
  const lapsedResult = await lapsed.say(lapsed.deps, TIMELINE, "2027-06-12");
  assert.equal("reason" in lapsedResult && lapsedResult.reason, "unavailable");

  // A Timeline that does not exist reads exactly like one that is not yours.
  const missing = await harness(t);
  const missingResult = await missing.say(missing.deps, "no-such-timeline", "2027-06-12");
  assert.deepEqual(missingResult, refused);

  for (const h of [stranger, lapsed, missing]) {
    assert.equal(h.world.targetDate, null);
    assert.deepEqual(await h.stored(), { plans: [], rows: [] });
    assert.ok(!h.world.calls.includes("setTargetDate"));
  }
});

test("a Timeline bound to no Project, or resolving to another Timeline, is refused", async (t) => {
  const unbound = await harness(t);
  await unbound.client.execute({
    sql: "UPDATE workspaces SET suite_workspace_id = NULL WHERE slug = ?",
    args: [TIMELINE],
  });
  const first = await unbound.say(unbound.deps, TIMELINE, "2027-06-12");
  assert.equal("reason" in first && first.reason, "unavailable");

  const elsewhere = await harness(t);
  const second = await elsewhere.say(
    {
      ...elsewhere.deps,
      resolveContext: async (_userId, workspaceId) => ({
        workspace: { slug: "another-timeline" },
        workspaceId,
        archived: false,
      }),
    },
    TIMELINE,
    "2027-06-12",
  );
  assert.equal("reason" in second && second.reason, "unavailable");
  assert.equal(elsewhere.world.targetDate, null);
});

test("an archived Project is read-only", async (t) => {
  const h = await harness(t);
  h.world.archived = true;
  const result = await h.say(h.deps, TIMELINE, "2027-06-12");
  assert.equal("reason" in result && result.reason, "archived");
  assert.equal(h.world.targetDate, null);
  assert.deepEqual(await h.stored(), { plans: [], rows: [] });
});

test("a failed save says so and writes no plan", async (t) => {
  const h = await harness(t);
  h.world.setTargetDateFails = true;
  const result = await h.say(h.deps, TIMELINE, "2027-06-12");
  assert.deepEqual(result, {
    error: "That didn’t save. Your date is still here. Try again.",
    reason: "failed",
  });
  assert.deepEqual(await h.stored(), { plans: [], rows: [] });
  assert.deepEqual(h.world.revalidated, []);
});

test("a Timeline whose plans all belong to other Projects gets no second binding", async (t) => {
  const h = await harness(t);
  await h.client.execute({
    sql: `INSERT INTO projects (workspace_slug, slug, name, one_liner, accent, source_tasks_workspace_id)
          VALUES (?, 'theirs', 'Theirs', '', 'default', 'ws_other')`,
    args: [TIMELINE],
  });
  const result = await h.say(h.deps, TIMELINE, "2027-06-12");
  assert.equal("reason" in result && result.reason, "no-plan");
  const stored = await h.stored();
  assert.deepEqual(stored.plans, [{ slug: "theirs", source_tasks_workspace_id: "ws_other" }]);
  assert.deepEqual(stored.rows, []);
});

test("the action wires the real checks in, and nothing else", () => {
  const source = readFileSync("src/modules/timeline/server/actions/say-the-day.ts", "utf8");
  assert.ok(source.startsWith('"use server";'));
  for (const wired of [
    "requireUser,",
    "clientIp: getClientIp,",
    "checkRateLimit(bucket, key, limit, seconds)",
    "getWorkspace,",
    "resolveContext: resolveTimelineContext,",
    "setTargetDate: setProjectTargetDateAction,",
    'ensurePrimaryPlan(slug, tasksWorkspaceId, { kind: "inherits-workspace-binding" })',
    "ensureBigDayRow,",
  ]) {
    assert.ok(source.includes(wired), `missing wiring: ${wired}`);
  }
  // Owner routes only: saying the day never touches a shared page's cache.
  const paths = [...source.matchAll(/revalidatePath\(([^)]*)\)/g)].map((match) => match[1]);
  assert.deepEqual(paths, ['"/app/timeline"', "`/app/timeline/${planSlug}`"]);
  // A "use server" file may only export async functions.
  const exported = [...source.matchAll(/^export\s+(.*)$/gm)].map((match) => match[1]);
  assert.equal(exported.length, 1);
  assert.ok(exported[0].startsWith("async function sayTheDayAction("));
});
