/**
 * "Are we on track?" reads its late dates from the Project's one list of
 * dates, so Home's chip and the Analytics answer cannot disagree.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { freshMemoryDb } from "../db/memory-test-db";
import { meta, tasks, users, workspaces } from "../db/schema";
import { buildHomeBento } from "@/lib/home/home-bento";
import { computeProjectAnalytics, type AnalyticsTask } from "@/lib/projects/project-analytics";
import { answerQuestion, answerText, type ProjectStanding } from "@/lib/projects/project-analytics-questions";
import { projectColumnsMetaKey, projectStatusMetaKey, projectTargetDateMetaKey } from "@/lib/projects/project-hub";
import { assemblePortfolioRows } from "@/lib/projects/project-portfolio";
import { trackStanding } from "@/lib/projects/project-track";
import { withTimelineDatesWith, type ProjectDateRow, type ProjectDatesDeps, type TimelineDatesReader } from "./project-dates";
import { lateDatesOf, readProjectStandingWith, reviewProjectStanding } from "./project-standing";

/** Invented data. The Timeline side is a stand-in: the port has its own test. */
const TODAY = "2026-10-05";
const NOW = Date.parse(`${TODAY}T10:00:00Z`);
const TARGET = "2026-11-14";
const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

type TaskSeed = Partial<typeof tasks.$inferInsert> & { id: string };
type Port = ProjectDatesDeps["effectiveDatesFor"];

const noTimeline: Port = async () => new Map();
const reader = (port: Port, seen?: (rows: readonly ProjectDateRow[]) => void): TimelineDatesReader =>
  async (...args) => {
    const dates = await withTimelineDatesWith({ clerkIdOf: async () => "clerk-orla", effectiveDatesFor: port }, ...args);
    seen?.(dates.rowsByProject.get("p-a") ?? []);
    return dates;
  };

async function seeded(seeds: readonly TaskSeed[], extraMeta: ReadonlyArray<{ key: string; value: string }> = []) {
  const local = await freshMemoryDb();
  await local.db.insert(users).values({ id: "orla", clerkId: "clerk-orla", handle: "orla", name: "Orla Byrne", email: "orla@example.test", initials: "OB", color: "fixture" });
  await local.db.insert(workspaces).values([
    { id: "p-a", slug: "p-a", name: "p-a", ownerUserId: "orla" },
    { id: "p-other", slug: "p-other", name: "p-other", ownerUserId: "orla" },
  ]);
  await local.db.insert(meta).values([
    { key: projectStatusMetaKey("p-a"), value: "on-track" },
    { key: projectTargetDateMetaKey("p-a"), value: TARGET },
    ...extraMeta,
  ]);
  for (const seed of seeds) {
    await local.db.insert(tasks).values({ workspaceId: "p-a", title: seed.id, lane: "todo", priority: "p2", assignees: [], ...seed });
  }
  // Another Project's late date must never reach this one.
  await local.db.insert(tasks).values({ id: "other-late", workspaceId: "p-other", title: "PRIVATE", lane: "todo", priority: "p2", assignees: [], isMilestone: true, dueAt: day("2026-09-01") });
  return local;
}

/** The two screens, fed the same Project: Home's chip and the Analytics answer. */
function bothVerdicts(standing: ProjectStanding, rows: readonly ProjectDateRow[], openTasks: ReadonlyArray<{ id: string; due: string | null; isMilestone?: boolean }>) {
  const analyticsTasks: AnalyticsTask[] = openTasks.map((task) => ({
    id: task.id, title: task.id, columnKey: "todo", done: false, archived: false, priority: "p2", assigneeIds: [],
    createdAt: NOW - 40 * 86_400_000, completedAt: null,
    dueAt: task.due ? day(task.due).getTime() : null,
    isMilestone: task.isMilestone,
  }));
  const analytics = computeProjectAnalytics({
    tasks: analyticsTasks,
    columns: [{ key: "todo", name: "To do", isDone: false, tone: "neutral" }],
    people: [], now: NOW, timeZone: "UTC", range: "12w",
  });
  const answer = answerText(answerQuestion("shape", analytics, { kind: "one", standing }));

  // Home reads the same list through the portfolio row.
  const [row] = assemblePortfolioRows(
    [{ id: "p-a", name: "p-a", monogram: "P", role: "owner", selectable: true, blockedReason: null, archived: false }],
    {
      stats: new Map([["p-a", { status: standing.status, targetDate: standing.targetDate, purpose: null, total: openTasks.length, complete: 0, overdue: 0 }]]),
      starts: new Map(),
      milestones: new Map([["p-a", rows]]),
      statsAvailable: true,
      today: TODAY,
    },
  );
  const home = buildHomeBento({
    now: NOW, timeZone: "UTC", firstName: null, hasProjects: true,
    launches: [{
      id: "p-a", name: "p-a", href: "/p-a/timeline", tasksHref: "/p-a/tasks",
      start: "2026-08-01", target: row.target!, total: row.total, complete: 0, completions: [],
      milestones: row.milestones.map((m) => ({ title: m.title, date: m.date, done: m.done })),
      lateDates: row.lateDates,
      datesPartial: standing.datesPartial,
      dueThisWeek: 0,
      status: row.status,
      lateTasks: openTasks.filter((task) => task.due !== null && task.due < TODAY).length,
    }],
    completions: [], dueThisWeek: 0, openTasks: openTasks.length, activeProjects: 1, finishedProjects: 0, filesThisMonth: 0, messages: null,
  });
  const chip = home.launches[0]!.standing;
  return { answer, chip };
}

test("a late date that lives only on the Timeline makes both screens say not on track", async () => {
  const local = await seeded([{ id: "t-menu", title: "Menu tasting", isMilestone: true, dueAt: day("2026-10-20") }]);
  const port: Port = async (_viewer, live) =>
    new Map([["p-a", {
      bigDay: "none" as const, bigDayMoved: false, passedIsDone: false,
      dates: [
        ...live.get("p-a")!.map((r) => ({ id: `ms-p-a-${r.id}`, taskId: r.id, title: r.title, date: r.date, done: r.done, bigDay: false })),
        { id: "manual:plan:fitting", taskId: null, title: "Dress fitting", date: "2026-09-30", done: false, bigDay: false },
      ],
    }]]);
  let rows: readonly ProjectDateRow[] = [];
  const standing = await readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW, timelineDates: reader(port, (r) => (rows = r)) });
  assert.deepEqual(standing, {
    status: "on-track",
    targetDate: TARGET,
    lateDates: 1,
    // No task to open: the date is the Timeline's own.
    oldestLateDate: { id: null, title: "Dress fitting", daysLate: 5 },
  });
  const { answer, chip } = bothVerdicts(standing, rows, [{ id: "t-menu", due: "2026-10-20", isMilestone: true }]);
  assert.equal(chip.kind, "not-on-track");
  assert.match(answer, /^Not on track\. The date Dress fitting is 5 days late\. No tasks are late\./);
});

test("a milestone the owner moved ahead on the Timeline is not a late date on either screen", async () => {
  const local = await seeded([{ id: "t-menu", title: "Menu tasting", isMilestone: true, dueAt: day("2026-10-01") }]);
  const port: Port = async (_viewer, live) =>
    new Map([["p-a", {
      bigDay: "none" as const, bigDayMoved: false, passedIsDone: false,
      dates: live.get("p-a")!.map((r) => ({ id: `ms-p-a-${r.id}`, taskId: r.id, title: r.title, date: "2026-10-12", done: r.done, bigDay: false })),
    }]]);
  let rows: readonly ProjectDateRow[] = [];
  const standing = await readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW, timelineDates: reader(port, (r) => (rows = r)) });
  assert.equal(standing.lateDates, 0);
  assert.equal(standing.oldestLateDate, null);
  // The task itself is still past its due day in Tasks, which both screens call at risk.
  const { answer, chip } = bothVerdicts(standing, rows, [{ id: "t-menu", due: "2026-10-01", isMilestone: true }]);
  assert.equal(chip.kind, "at-risk");
  assert.match(answer, /^At risk\. 1 task is late/);
  assert.doesNotMatch(answer, /milestone|The date /);
});

test("a late Tasks milestone is counted, named and linked to its task; done and archived ones are not", async () => {
  const local = await seeded(
    [
      { id: "t-walk", title: "Venue walk-through", isMilestone: true, dueAt: day("2026-09-15") },
      { id: "t-tasting", title: "Tasting", isMilestone: true, dueAt: day("2026-10-04") },
      { id: "t-signed", title: "Contract signed", isMilestone: true, dueAt: day("2026-09-01"), lane: "doing", boardColumnKey: "signed-off" },
      { id: "t-old", title: "Old idea", isMilestone: true, dueAt: day("2026-08-01"), archivedAt: day("2026-08-02") },
      { id: "t-sub", title: "A subtask", isMilestone: true, dueAt: day("2026-08-01"), parentTaskId: "t-walk" },
      { id: "t-plain", title: "Not a milestone", dueAt: day("2026-08-01") },
      { id: "t-someday", title: "Someday", isMilestone: true },
    ],
    [{ key: projectColumnsMetaKey("p-a"), value: JSON.stringify({ custom: [{ key: "signed-off", name: "Signed off" }], doneKeys: ["done", "signed-off"] }) }],
  );
  const standing = await readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW, timelineDates: reader(noTimeline) });
  assert.equal(standing.lateDates, 2);
  assert.deepEqual(standing.oldestLateDate, { id: "t-walk", title: "Venue walk-through", daysLate: 20 });
});

test("the reader's time zone decides the day: late in New York only once the day is over there", async () => {
  // Due at 02:00 UTC on 5 October, which is still 4 October in New York.
  const local = await seeded([{ id: "t-call", title: "Supplier call", isMilestone: true, dueAt: new Date("2026-10-05T02:00:00Z") }]);
  const at = (timeZone: string) =>
    readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone, now: NOW, timelineDates: reader(noTimeline) });
  assert.equal((await at("UTC")).lateDates, 0);
  assert.equal((await at("America/New_York")).lateDates, 1);
});

test("a Timeline that cannot be read never turns the Tasks dates into a verdict or a count", async () => {
  const local = await seeded([{ id: "t-walk", title: "Venue walk-through", isMilestone: true, dueAt: day("2026-09-15") }]);
  const down: Port = async () => {
    throw new Error("timeline down");
  };
  const standing = await readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW, timelineDates: reader(down) });
  assert.equal(standing.lateDates, 1);
  assert.equal(standing.status, "on-track");
  // The owner may have ticked or moved that date on the Timeline, so neither screen calls it late.
  assert.equal(standing.datesPartial, true);
  const rows: ProjectDateRow[] = [{ id: "t-walk", title: "Venue walk-through", date: "2026-09-15", done: false }];
  const { answer, chip } = bothVerdicts(standing, rows, [{ id: "t-open", due: "2026-10-20" }]);
  assert.equal(chip.kind, "dates-missing");
  assert.match(answer, /^Some dates couldn’t be loaded, so there is no way to tell\. No tasks are late\./);
  assert.doesNotMatch(answer, /Venue walk-through|Not on track|On track so far/);
  // What is known for sure is still said, with the gap named.
  const late = bothVerdicts(standing, rows, [{ id: "t-open", due: "2026-10-01" }]);
  assert.equal(late.chip.kind, "at-risk");
  assert.match(late.answer, /^At risk\. Some dates couldn’t be loaded\. 1 task is late/);
  const read = await readProjectStandingWith(local.db, { workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW, timelineDates: reader(noTimeline) });
  assert.equal("datesPartial" in read, false);
});

test("a dates read that fails outright leaves the late dates out, never an error", async () => {
  const local = await seeded([{ id: "t-walk", title: "Venue walk-through", isMilestone: true, dueAt: day("2026-09-15") }]);
  const standing = await readProjectStandingWith(local.db, {
    workspaceId: "p-a", viewerId: "orla", timeZone: "UTC", now: NOW,
    timelineDates: async () => {
      throw new Error("boom");
    },
  });
  assert.deepEqual(standing, { status: "on-track", targetDate: TARGET });
});

test("Home counts late dates over the whole list, not only the twelve it draws", () => {
  const rows: ProjectDateRow[] = [
    ...Array.from({ length: 12 }, (_, i) => ({ id: `d-${i}`, title: `Done ${i}`, date: `2026-08-${String(i + 1).padStart(2, "0")}`, done: true })),
    { id: "late", title: "Thirteenth", date: "2026-09-20", done: false },
  ];
  const standing: ProjectStanding = { status: null, targetDate: TARGET, ...lateDatesOf(rows, TODAY) };
  const { answer, chip } = bothVerdicts(standing, rows, [{ id: "t-open", due: "2026-10-20" }]);
  assert.equal(standing.lateDates, 1);
  assert.equal(chip.kind, "not-on-track");
  assert.match(answer, /^Not on track\. The date Thirteenth is 15 days late\./);
});

test("the verdict from a standing is the shared one", () => {
  const rows: ProjectDateRow[] = [{ id: "manual:plan:x", title: "Fitting", date: "2026-10-04", done: false }];
  const late = lateDatesOf(rows, TODAY);
  assert.deepEqual(late, { lateDates: 1, oldestLateDate: { id: null, title: "Fitting", daysLate: 1 } });
  assert.equal(
    trackStanding({ status: "on-track", targetDate: TARGET, today: TODAY, lateDates: late.lateDates, lateTasks: 0, openTasks: 3, datedOpenTasks: 0 }).kind,
    "not-on-track",
  );
});

test("review: Analytics counts the same late dates its Home card does", async () => {
  const previous = process.env.SIGNAL_ACCESS_MODE;
  process.env.SIGNAL_ACCESS_MODE = "review";
  try {
    const { reviewPortfolioRows } = await import("./project-portfolio-review");
    const row = reviewPortfolioRows()[0]!;
    const standing = reviewProjectStanding();
    assert.equal(typeof row.lateDates, "number");
    assert.equal(standing.lateDates, row.lateDates);
    assert.equal(standing.status, row.status);
    assert.equal(standing.targetDate, row.target);
  } finally {
    if (previous === undefined) delete process.env.SIGNAL_ACCESS_MODE;
    else process.env.SIGNAL_ACCESS_MODE = previous;
  }
});

test("review: Home's chip and the Analytics answer are the same verdict, end to end", async () => {
  const previous = process.env.SIGNAL_ACCESS_MODE;
  process.env.SIGNAL_ACCESS_MODE = "review";
  try {
    const [{ loadHomeBento }, { loadProjectAnalytics, loadProjectStanding }, { DEMO_WORKSPACE_ID }] = await Promise.all([
      import("../home/home-bento-read"),
      import("./project-analytics"),
      import("../demo/tasks-demo"),
    ]);
    const home = await loadHomeBento(Promise.resolve(null));
    const launch = home!.launches.find((item) => item.id === DEMO_WORKSPACE_ID)!;
    assert.ok(launch, "the review Project is on Home");
    const id = DEMO_WORKSPACE_ID as Parameters<typeof loadProjectStanding>[0];
    const answer = answerText(
      answerQuestion("shape", await loadProjectAnalytics(id, "12w"), { kind: "one", standing: await loadProjectStanding(id) }),
    );
    assert.ok(answer.startsWith(launch.standing.sentence), `Home says ${launch.standing.sentence} Analytics says ${answer}`);
  } finally {
    if (previous === undefined) delete process.env.SIGNAL_ACCESS_MODE;
    else process.env.SIGNAL_ACCESS_MODE = previous;
  }
});
