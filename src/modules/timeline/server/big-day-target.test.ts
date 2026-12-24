/**
 * Moving the big day in the Timeline editor moves the Project's target date.
 * The steps run against a real libSQL file, because the promises are about
 * what is stored and what the next open of the plan does with it.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";
import type { BigDayDateEdit, FollowBigDayDeps } from "./big-day-target";

process.env.TIMELINE_DATABASE_URL = pathToFileURL(join(mkdtempSync(join(tmpdir(), "big-day-target-")), "timeline.db")).href;
delete process.env.TIMELINE_AUTH_TOKEN;
process.env.SIGNAL_ACCESS_MODE = "development";
delete process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE;
delete process.env.NEXT_PUBLIC_DEMO_MODE;
delete process.env.DEMO_MODE;

/** Invented data. */
const WS = "ws-follow";
const PROJECT = "p-wedding";
const ROW = "manual:plan:big-day";
const OLD = "2027-06-12";
const NEW = "2027-06-19";

async function harness(
  t: { after: (fn: () => void) => void },
  options: Readonly<{ target?: string | null | undefined; plans?: Awaited<ReturnType<FollowBigDayDeps["getPlans"]>>; setFails?: boolean; wedding?: boolean; dates?: ReadonlyArray<{ id: string; title: string; date: string }> }> = {},
) {
  const client = createClient({ url: process.env.TIMELINE_DATABASE_URL! });
  t.after(() => client.close());
  await client.executeMultiple("DROP TABLE IF EXISTS tasks; DROP TABLE IF EXISTS projects; DROP TABLE IF EXISTS workspaces; DROP TABLE IF EXISTS node_overlays; DROP TABLE IF EXISTS activity;");
  const wanted = /^CREATE (TABLE|UNIQUE INDEX|INDEX) `?(tasks|projects|workspaces|node_overlays|activity|idx_activity_entity)`?/;
  await client.executeMultiple(
    readFileSync("drizzle-timeline/0000_timeline_baseline.sql", "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => wanted.test(statement))
      .join(";\n") + ";",
  );
  await client.execute({ sql: "INSERT INTO workspaces (slug, name, owner_user_id) VALUES (?, 'Invented project', 'owner')", args: [WS] });
  await client.execute({ sql: "INSERT INTO projects (workspace_slug, slug, name, one_liner, accent) VALUES (?, 'plan', 'The plan', '', 'default')", args: [WS] });

  const { followBigDay, finishBigDayMove } = await import("./big-day-target");
  const { ensureBigDayRow } = await import("./big-day");
  const { upsertNodeOverlay, getNodeOverlaysForWorkspace, effectiveNodesFrom } = await import("./db/timeline-queries");

  for (const row of options.dates ?? []) {
    await upsertNodeOverlay(WS, { nodeId: row.id, source: "manual", manualTitle: row.title, manualStatus: "next", manualTargetDate: row.date, dateOverrideMode: "inherit" });
  }
  const state = { setFails: options.setFails ?? false, stampFails: false, target: "target" in options ? options.target : (OLD as string | null | undefined), writes: [] as string[], asked: [] as string[] };
  const deps: FollowBigDayDeps = {
    getPlans: async () => options.plans ?? [{ slug: "plan", sourceTasksWorkspaceId: PROJECT }, { slug: "side", sourceTasksWorkspaceId: null }],
    readTargetDate: async (userId, id) => {
      state.asked.push(`${userId}:${id}`);
      return state.target;
    },
    setTargetDate: async (isoDate, id) => {
      if (state.setFails) throw new Error("tasks down");
      state.writes.push(`${id}:${isoDate}`);
      state.target = isoDate;
    },
    isWedding: async () => options.wedding ?? false,
    stampRow: async (slug, nodeId, targetDate) => {
      if (state.stampFails) throw new Error("timeline down");
      await upsertNodeOverlay(slug, { nodeId, source: "manual", manualTargetDate: targetDate });
    },
  };
  if (state.target) await ensureBigDayRow(WS, "plan", state.target, "The wedding day");

  /** What the editor's action does: save the row, then let the target follow. */
  const rows = async () => effectiveNodesFrom(WS, [], await getNodeOverlaysForWorkspace(WS), [{ slug: "plan" }]);
  const edit = async (overlay: BigDayDateEdit, planSlug = "plan", suiteWorkspaceId: string | null = PROJECT, claimed = false, takeBack: string | null = null) => {
    const before = await rows();
    await upsertNodeOverlay(WS, overlay);
    return followBigDay(deps, { userId: "owner", workspace: { slug: WS, suiteWorkspaceId }, planSlug, edit: overlay, before, claimed, takeBack });
  };
  /** What the next open of the plan does. */
  const reopen = () => ensureBigDayRow(WS, "plan", state.target ?? null, "The wedding day");
  const day = async () =>
    effectiveNodesFrom(WS, [], await getNodeOverlaysForWorkspace(WS), [{ slug: "plan" }]).find((node) => node.id === ROW)?.targetDate;
  const finish = () =>
    finishBigDayMove({ ...deps, getNodes: rows }, { workspaceSlug: WS, planSlug: "plan", tasksWorkspaceId: PROJECT, targetDate: state.target! });
  return { state, edit, reopen, day, rows, finish };
}

test("moving the big day moves the target date, and the next open leaves it there", async (t) => {
  const h = await harness(t);
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "followed");
  assert.deepEqual(h.state.writes, [`${PROJECT}:${NEW}`]);
  assert.equal(await h.day(), NEW);
  assert.equal((await h.reopen()).outcome, "unchanged");
  assert.equal(await h.day(), NEW);
});

test("undo puts both back, and a later change on the Project page wins", async (t) => {
  const h = await harness(t);
  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: OLD });
  assert.equal(h.state.target, OLD);
  assert.equal(await h.day(), OLD);

  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  // The owner sets the first day again on the Project page: the row must not cling to its own.
  h.state.target = OLD;
  assert.equal((await h.reopen()).outcome, "redated");
  assert.equal(await h.day(), OLD);
});

test("taking the date off never clears the target date, and the row stays without a day", async (t) => {
  const h = await harness(t);
  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "undated", dateOverride: null }), "unchanged");
  assert.equal(h.state.target, NEW);
  assert.deepEqual(h.state.writes, [`${PROJECT}:${NEW}`]);
  await h.reopen();
  assert.equal(await h.day(), null);
  // Only a wedding's first day can be taken back this way.
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "undated", dateOverride: null }, "plan", PROJECT, true, NEW), "unchanged");
  assert.equal(h.state.target, NEW);
});

test("only a date edit on the big day counts: no other row, rename, hide or state change", async (t) => {
  const h = await harness(t);
  for (const edit of [
    { nodeId: "manual:plan:3f0c", dateOverrideMode: "date", dateOverride: NEW },
    { nodeId: "manual:side:big-day", dateOverrideMode: "date", dateOverride: NEW },
    { nodeId: ROW, hidden: true },
    { nodeId: ROW, labelOverride: "Our day" },
    { nodeId: ROW, audienceStateOverride: "cancelled" },
    { nodeId: ROW, dateOverrideMode: "inherit", dateOverride: null },
  ] as BigDayDateEdit[]) {
    assert.equal(await h.edit(edit), "not-big-day", JSON.stringify(edit));
  }
  assert.deepEqual(h.state.asked, []);
  assert.deepEqual(h.state.writes, []);
});

test("a plan that is not the Project's own, or a Timeline with no Project, moves nothing", async (t) => {
  const h = await harness(t);
  // "side" has its own big-day id, but the Project's big day lives on "plan".
  assert.equal(await h.edit({ nodeId: "manual:side:big-day", dateOverrideMode: "date", dateOverride: NEW }, "side"), "not-big-day");
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }, "plan", null), "not-big-day");
  assert.deepEqual(h.state.writes, []);
});

test("a cleared target date stays cleared, and an unread one is not guessed", async (t) => {
  const cleared = await harness(t, { target: null });
  assert.equal(await cleared.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "unchanged");
  assert.deepEqual(cleared.state.writes, []);
  // The row still names the day it was saved against, so the next open can finish this one.
  const unread = await harness(t);
  unread.state.target = undefined;
  assert.equal(await unread.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "failed");
  assert.deepEqual(unread.state.writes, []);
});

test("once a wedding's date is cleared, giving the wedding day a day says the date again", async (t) => {
  const h = await harness(t, { wedding: true });
  const { moveBigDayRow } = await import("./big-day");
  await moveBigDayRow(WS, "plan", null);
  h.state.target = null;
  assert.equal(await h.day(), null);
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "undated", dateOverride: null }), "unchanged");
  assert.deepEqual(h.state.writes, []);
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "followed");
  assert.deepEqual(h.state.writes, [`${PROJECT}:${NEW}`]);
  assert.equal((await h.reopen()).outcome, "unchanged");
  assert.equal(await h.day(), NEW);
});

test("a wedding's first day is saved in both places or in neither", async (t) => {
  const h = await harness(t, { wedding: true });
  const { moveBigDayRow } = await import("./big-day");
  await moveBigDayRow(WS, "plan", null);
  // This row names no day it was saved against, so nothing could finish the move later.
  h.state.target = undefined;
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "refused");
  h.state.target = null;
  h.state.setFails = true;
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "refused");
  // Nor could it from a day the row still names, once the wedding has no date.
  const left = await harness(t, { wedding: true, setFails: true });
  left.state.target = null;
  assert.equal(await left.day(), OLD);
  assert.equal(await left.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "refused");
});

test("once the date is saved it has followed, and the next open writes a stamp that was missed", async (t) => {
  for (const wedding of [true, false]) {
    const h = await harness(t, { wedding });
    if (wedding) {
      await (await import("./big-day")).moveBigDayRow(WS, "plan", null);
      h.state.target = null;
    }
    h.state.stampFails = true;
    assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "followed");
    assert.equal(h.state.target, NEW);
    assert.equal((await h.reopen()).outcome, "redated");
    assert.equal(await h.day(), NEW);
  }
});

test("undo of a wedding's first day leaves it with no date, unless the date has changed since", async (t) => {
  const h = await harness(t, { wedding: true });
  const { moveBigDayRow } = await import("./big-day");
  await moveBigDayRow(WS, "plan", null);
  h.state.target = null;
  const say = () => h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  const undo = () => h.edit({ nodeId: ROW, dateOverrideMode: "undated", dateOverride: null }, "plan", PROJECT, true, NEW);
  await say();
  h.state.setFails = true;
  assert.equal(await undo(), "refused");
  h.state.setFails = false;
  assert.equal(await undo(), "followed");
  assert.equal(h.state.target, null);

  await say();
  h.state.target = OLD;
  const saves = h.state.writes.length;
  assert.equal(await undo(), "newer");
  assert.equal(h.state.target, OLD);
  h.state.target = null;
  assert.equal(await undo(), "unchanged");
  assert.equal(h.state.writes.length, saves);
});

test("when the target date cannot be written the move still stands on the Timeline", async (t) => {
  const h = await harness(t, { setFails: true });
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "failed");
  assert.equal(h.state.target, OLD);
  await h.reopen();
  assert.equal(await h.day(), NEW);
});

test("the editor's action follows only after its owner and archive checks and a saved row", () => {
  const source = readFileSync("src/modules/timeline/server/actions/workspaces.ts", "utf8");
  const start = source.indexOf("export async function upsertNodeOverlayAction(");
  const body = source.slice(start, source.indexOf("\nexport ", start + 1));
  const order = ["workspace.ownerUserId !== userId", "if (archived) return archived;", "if (!isExistingProjectNode)", "await upsertNodeOverlay(workspaceSlug, overlay)", "await followBigDay("].map((text) => body.indexOf(text));
  assert.ok(order.every((at) => at !== -1), "every step is there");
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
  // The Tasks sync is a separate action and has no part in this.
  assert.equal(source.split("followBigDay(").length - 1, 1);
  // Undo puts a date added here back by its day, so it goes through the same step.
  const edits = readFileSync("src/modules/timeline/app/plan/[projectSlug]/_components/v3/use-milestone-edits.ts", "utf8");
  assert.match(edits, /previous\.dateOverrideMode === "inherit" && node\.source === "synced"\) return inheritDate\(node, carriedBigDay\.current\.has\(node\.id\)\);/);
});

// ── An ordinary date that stands in for the big day ─────────────────────────

const WEDDING = { id: "manual:plan:wedding", title: "Wedding", date: OLD };
const ids = (rows: ReadonlyArray<{ id: string; targetDate: string | null }>) => rows.map((row) => `${row.id}@${row.targetDate}`).sort();

test("moving the one date that sits on the target date takes the target with it, and no second big day appears", async (t) => {
  const h = await harness(t, { dates: [WEDDING] });
  assert.deepEqual(ids(await h.rows()), [`${WEDDING.id}@${OLD}`], "no big-day row: the day is covered");
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: NEW }), "followed");
  assert.equal(h.state.target, NEW);
  assert.equal((await h.reopen()).outcome, "covered");
  assert.deepEqual(ids(await h.rows()), [`${WEDDING.id}@${NEW}`]);
  // Back to its own first day, the way Undo on a date from Tasks does it.
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "inherit", dateOverride: null }), "followed");
  assert.equal(h.state.target, OLD);
});

test("a date that shares the day, or is not on it, leaves the target date alone", async (t) => {
  const cake = { id: "manual:plan:cake", title: "Cake delivery", date: OLD };
  const tasting = { id: "manual:plan:tasting", title: "Tasting", date: "2027-03-01" };
  const h = await harness(t, { dates: [WEDDING, cake, tasting] });
  assert.equal(await h.edit({ nodeId: cake.id, dateOverrideMode: "date", dateOverride: "2027-06-11" }), "not-big-day");
  assert.equal(await h.edit({ nodeId: tasting.id, dateOverrideMode: "date", dateOverride: OLD }), "not-big-day");
  assert.deepEqual(h.state.writes, []);
});

test("undo brings the target back even from a day other dates share", async (t) => {
  const h = await harness(t, { dates: [WEDDING, { id: "manual:plan:brunch", title: "Brunch", date: NEW }] });
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: NEW }), "followed");
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: OLD }, "plan", PROJECT, true), "followed");
  assert.equal(h.state.target, OLD);
  // The claim opens nothing else: a row that is not on the target date moves nothing.
  assert.equal(await h.edit({ nodeId: "manual:plan:brunch", dateOverrideMode: "date", dateOverride: "2027-06-20" }, "plan", PROJECT, true), "not-big-day");
});

test("taking a stand-in's date off, hiding it, or an unread target never touches the target date", async (t) => {
  const h = await harness(t, { dates: [WEDDING] });
  assert.equal(await h.edit({ nodeId: WEDDING.id, hidden: true } as BigDayDateEdit), "not-big-day");
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: NEW }), "not-big-day", "hidden rows stand for nothing");
  const undated = await harness(t, { dates: [WEDDING] });
  assert.equal(await undated.edit({ nodeId: WEDDING.id, dateOverrideMode: "undated", dateOverride: null }), "not-big-day");
  const unread = await harness(t, { dates: [WEDDING], target: undefined });
  assert.equal(await unread.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: NEW }), "not-big-day");
  for (const each of [h, undated, unread]) assert.deepEqual(each.state.writes, []);
});

test("beside a big-day row of its own, another date on the day is only a date", async (t) => {
  const h = await harness(t);
  await h.edit({ nodeId: "manual:plan:late", dateOverrideMode: "date", dateOverride: OLD });
  const { upsertNodeOverlay } = await import("./db/timeline-queries");
  await upsertNodeOverlay(WS, { nodeId: "manual:plan:cake", source: "manual", manualTitle: "Cake", manualStatus: "next", manualTargetDate: OLD, dateOverrideMode: "inherit" });
  assert.equal(await h.edit({ nodeId: "manual:plan:cake", dateOverrideMode: "date", dateOverride: NEW }), "not-big-day");
  assert.equal(h.state.target, OLD);
});

test("a stand-in whose target date cannot be written is refused, so the caller puts the row back", async (t) => {
  const h = await harness(t, { dates: [WEDDING], setFails: true });
  assert.equal(await h.edit({ nodeId: WEDDING.id, dateOverrideMode: "date", dateOverride: NEW }), "refused");
  const source = readFileSync("src/modules/timeline/server/actions/workspaces.ts", "utf8");
  const refused = source.slice(source.indexOf('if (bigDay === "refused" || bigDay === "newer")'), source.indexOf("// The catch above returns on failure, so reaching here"));
  assert.match(refused, /dateOverrideMode: before!\.dateOverrideMode,\s+dateOverride: before!\.dateOverride,/);
  assert.match(refused, /return \{ error: /);
});

// ── A move the target date missed ───────────────────────────────────────────

test("a move the target date missed is finished on the next open", async (t) => {
  const h = await harness(t, { setFails: true });
  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  assert.equal(await h.finish(), "failed", "still down: nothing is lost");
  h.state.setFails = false;
  assert.equal(await h.finish(), "followed");
  assert.equal(h.state.target, NEW);
  assert.equal(await h.finish(), "none");
  assert.equal((await h.reopen()).outcome, "unchanged");
});

test("a finished, undated, hidden or untouched big day has nothing to finish", async (t) => {
  const h = await harness(t);
  assert.equal(await h.finish(), "none");
  await h.edit({ nodeId: ROW, dateOverrideMode: "undated", dateOverride: null });
  assert.equal(await h.finish(), "none");
  await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW });
  // A day chosen later on the Project page is newer than the row's own.
  h.state.target = OLD;
  assert.equal(await h.finish(), "none");
  assert.deepEqual(h.state.writes, [`${PROJECT}:${NEW}`]);
});

test("a move made while there was no target date does not outrank one set afterwards", async (t) => {
  const h = await harness(t);
  h.state.target = null;
  assert.equal(await h.edit({ nodeId: ROW, dateOverrideMode: "date", dateOverride: NEW }), "unchanged");
  h.state.target = OLD;
  assert.equal(await h.finish(), "none");
  assert.equal((await h.reopen()).outcome, "redated");
  assert.equal(await h.day(), OLD);
});

test("the owner is told when the target date has not caught up, and the row is drawn where they put it", () => {
  const source = readFileSync("src/modules/timeline/server/actions/workspaces.ts", "utf8");
  assert.match(source, /bigDay === "failed" && overlay\.dateOverrideMode === "date"\s+\? \{ notice: /);
  const edits = readFileSync("src/modules/timeline/app/plan/[projectSlug]/_components/v3/use-milestone-edits.ts", "utf8");
  assert.match(edits, /if \(result\.notice\) flashError\(result\.notice, 9000\);/);
  // Opening the editor puts the big day right too, not only the plan's own page.
  assert.match(edits, /healBigDayAction\(workspaceSlug, projectSlug, healBigDay\)/);
});
