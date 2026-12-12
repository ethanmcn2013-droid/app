/**
 * One count. The same dates go through every screen that says "N of M" or
 * marks a date late: the Timeline (Master 4 and the editor strip), the Project
 * page, Home and Analytics. They must all give the same figures.
 *
 * Run:
 *   node --import tsx --import ./src/test/register-server-only.mjs --test \
 *     src/modules/timeline/one-count.test.ts
 */

import assert from "node:assert/strict";
import test from "node:test";
import { countDates } from "@/lib/dates/date-count";
import { buildHomeBento } from "@/lib/home/home-bento";
import { computeProjectAnalytics } from "@/lib/projects/project-analytics";
import { projectPlan } from "@/lib/projects/project-page";
import { AUDIENCE_TIMELINE_DTO_VERSION, type AudienceTimelineDto } from "@/modules/timeline/lib/audience-timeline";
import { displayOrder, groupPlanNodes, isLate, planCounts, planHeaderLine, runwayRange } from "@/modules/timeline/lib/plan-view";
import { buildM4Model, passedIsDoneFor } from "./components/m4/m4-model";

const TODAY = "2026-07-16";
const NOW = Date.parse(`${TODAY}T12:00:00.000Z`);

type Row = Readonly<{ id: string; title: string; date: string | null; done: boolean; hidden?: boolean; cancelled?: boolean }>;

// Five dates on the line, and three rows that must stay out of the count.
const rows: readonly Row[] = [
  { id: "a", title: "Book the venue", date: "2026-01-10", done: true },
  { id: "b", title: "Send save the dates", date: "2026-03-01", done: false },
  { id: "c", title: "Menu tasting", date: "2026-08-01", done: false },
  { id: "d", title: "Final numbers", date: "2026-09-05", done: false },
  { id: "e", title: "The day", date: "2026-10-03", done: false },
  { id: "f", title: "Choose the music", date: null, done: false },
  { id: "g", title: "Surprise for Ivy", date: "2026-08-20", done: false, hidden: true },
  { id: "h", title: "Second tasting", date: "2026-08-22", done: false, cancelled: true },
];

const expected = countDates(rows, TODAY);
// What leaves the Timeline for the Project page and Home: shown, not cancelled.
const shown = rows.filter((row) => !row.hidden && !row.cancelled);
const dated = shown.filter((row): row is Row & { date: string } => row.date !== null);

function stateOf(row: Row): "covered" | "now" | "next" | "later" {
  if (row.done) return "covered";
  return row.id === "c" ? "now" : row.id === "d" ? "next" : "later";
}

function masterFour() {
  const states = ["covered", "now", "next", "later"] as const;
  const dto = {
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "couple",
    publicationId: "preview",
    label: "Rowan & Ivy",
    lastUpdatedAt: "2026-07-15T10:00:00.000Z",
    today: TODAY,
    sections: states
      .map((state) => ({
        state,
        label: state,
        items: shown
          .filter((row) => stateOf(row) === state)
          .map((row) => ({ publicId: row.id, title: row.title, date: row.date ?? undefined, state })),
      }))
      .filter((section) => section.items.length > 0),
  } as AudienceTimelineDto;
  return buildM4Model(dto, { viewer: "owner", hiddenCount: 1, undatedCount: 1 });
}

test("the fixture has something in every part of the count", () => {
  assert.deepEqual(expected, { total: 5, done: 1, passed: 1, toCome: 3 });
});

test("Timeline: Master 4 gives the count", () => {
  const { total, done, passed, toCome } = masterFour().counts;
  assert.deepEqual({ total, done, passed, toCome }, expected);
});

test("Timeline: the editor strip gives the same N of M", () => {
  const counts = planCounts(
    rows.map((row) => ({
      hidden: Boolean(row.hidden),
      audienceState: row.cancelled ? "cancelled" : row.done ? "covered" : "later",
      targetDate: row.date,
    })) as never,
  );
  assert.deepEqual({ total: counts.active, done: counts.done }, { total: expected.total, done: expected.done });
  // The row with no day is still known about, so the header need not call the plan empty.
  assert.equal(counts.undated, 1);
});

test("Project page: the plan gives the count", () => {
  const plan = projectPlan(
    shown.map((row) => ({ id: row.id, title: row.title, date: row.date ?? "", done: row.done })),
    TODAY,
  );
  assert.deepEqual(plan.counts, expected);
});

test("Home: the launch marks give the count", () => {
  const home = buildHomeBento({
    now: NOW,
    timeZone: "UTC",
    firstName: null,
    hasProjects: true,
    launches: [
      {
        id: "p1",
        name: "Rowan & Ivy",
        href: "/app/timeline",
        tasksHref: "/app/tasks",
        start: "2026-01-01",
        target: "2026-10-03",
        total: 10,
        complete: 4,
        completions: [],
        milestones: dated.map((row) => ({ title: row.title, date: row.date, done: row.done })),
        dueThisWeek: 0,
      },
    ],
    completions: [],
    dueThisWeek: 0,
    openTasks: 6,
    activeProjects: 1,
    finishedProjects: 0,
    filesThisMonth: 0,
    messages: null,
  });
  const stages = home.launches[0]?.stages;
  assert.ok(stages, "the Project has a target date ahead, so Home shows it");
  const count = (state: string) => stages.filter((stage) => stage.state === state).length;
  assert.deepEqual(
    { total: stages.length, done: count("done"), passed: count("late"), toCome: count("next") + count("later") },
    expected,
  );
});

test("Analytics: the late dates are the passed ones", () => {
  const analytics = computeProjectAnalytics({
    tasks: dated.map((row) => ({
      id: row.id,
      title: row.title,
      columnKey: row.done ? "done" : "todo",
      done: row.done,
      archived: false,
      priority: "p2",
      assigneeIds: [],
      createdAt: Date.parse("2026-01-01T12:00:00.000Z"),
      completedAt: row.done ? Date.parse(`${row.date}T12:00:00.000Z`) : null,
      dueAt: Date.parse(`${row.date}T12:00:00.000Z`),
      isMilestone: true,
    })),
    columns: [
      { key: "todo", name: "To do", isDone: false, tone: "neutral" },
      { key: "done", name: "Done", isDone: true, tone: "done" },
    ],
    people: [],
    now: NOW,
    timeZone: "UTC",
    range: "12w",
  });
  assert.equal(analytics.lateMilestones.count, expected.passed);
  assert.equal(analytics.lateMilestones.oldest?.id, "b");
});

// ── A school year: dates are meant to pass, so "passed is done" on every screen ──

test("School plan: a date behind today is done on the Timeline, the Project page and Home", async () => {
  const { withTimelineDatesWith } = await import("@/server/projects/project-dates");
  const { passedIsDoneFor } = await import("./components/m4/m4-model");
  const term = [
    { id: "s1", title: "Term starts", date: "2026-02-02" },
    { id: "s2", title: "Mid-term break", date: "2026-03-16" },
    { id: "s3", title: "Reports home", date: "2026-06-12" },
    { id: "s4", title: "Sports day", date: "2026-09-18" },
    { id: "s5", title: "Last day of term", date: "2026-10-23" },
  ];
  const dto = {
    version: AUDIENCE_TIMELINE_DTO_VERSION,
    audienceKind: "module",
    publicationId: "preview",
    label: "Class 4B",
    presentation: { market: "school", timezone: "UTC" },
    lastUpdatedAt: "2026-07-15T10:00:00.000Z",
    today: TODAY,
    sections: [{ state: "later", label: "later", items: term.map((row) => ({ publicId: row.id, title: row.title, date: row.date, state: "later" })) }],
  } as AudienceTimelineDto;
  const { total, done, passed, toCome } = buildM4Model(dto, { viewer: "owner" }).counts;
  const timeline = { total, done, passed, toCome };
  assert.deepEqual(timeline, { total: 5, done: 3, passed: 0, toCome: 2 });

  // The Project page and Home read through the host, which is told how the plan counts.
  const host = await withTimelineDatesWith(
    {
      clerkIdOf: async () => "clerk-teacher",
      effectiveDatesFor: async () =>
        new Map([
          [
            "p-school",
            {
              bigDay: "none" as const,
              bigDayMoved: false,
              passedIsDone: passedIsDoneFor(dto),
              dates: term.map((row) => ({ id: `ms-p-school-${row.id}`, taskId: row.id, title: row.title, date: row.date, done: false, bigDay: false })),
            },
          ],
        ]),
    },
    ["p-school"],
    "teacher",
    new Map(),
    new Map(),
    { today: TODAY },
  );
  const hostRows = host.rowsByProject.get("p-school")!;
  assert.deepEqual(projectPlan(hostRows, TODAY).counts, timeline);

  const home = buildHomeBento({
    now: NOW,
    timeZone: "UTC",
    firstName: null,
    hasProjects: true,
    launches: [{
      id: "p-school", name: "Class 4B", href: "/app/timeline", tasksHref: "/app/tasks", start: "2026-01-01", target: "2026-10-23",
      total: 10, complete: 4, completions: [], milestones: hostRows.map((row) => ({ title: row.title, date: row.date, done: row.done })), dueThisWeek: 0,
    }],
    completions: [],
    dueThisWeek: 0,
    openTasks: 6,
    activeProjects: 1,
    finishedProjects: 0,
    filesThisMonth: 0,
    messages: null,
  });
  const launch = home.launches[0]!;
  assert.equal(launch.stages.filter((stage) => stage.state === "late").length, 0, "nothing is late in a school year");
  assert.equal(launch.stages.filter((stage) => stage.state === "done").length, timeline.done);
  assert.equal(launch.standing.kind, "on-track");
});

// ── The editor: its strip and its header line ──────────────────────────────

test("Timeline: the editor strip follows the same passed-is-done rule as Master 4", () => {
  const nodes = rows.map((row) => ({
    hidden: Boolean(row.hidden),
    audienceState: row.cancelled ? "cancelled" : row.done ? "covered" : "later",
    targetDate: row.date,
  })) as never;
  // A school plan: "b" is behind today and not ticked, and counts as done.
  const school = { audienceKind: "class" as const };
  assert.equal(passedIsDoneFor(school), true);
  const counted = countDates(rows, TODAY, { passedIsDone: true });
  const strip = planCounts(nodes, { todayIso: TODAY, passedIsDone: passedIsDoneFor(school) });
  assert.deepEqual({ total: strip.active, done: strip.done }, { total: counted.total, done: counted.done });
  assert.equal(strip.done, expected.done + expected.passed);
  // Any other plan counts ticked dates only, with or without today.
  const plain = planCounts(nodes, { todayIso: TODAY, passedIsDone: passedIsDoneFor({ audienceKind: "couple" }) });
  assert.equal(plain.done, expected.done);
  // No today, no rule: a date cannot be behind a day nobody gave.
  assert.equal(planCounts(nodes, { passedIsDone: true }).done, expected.done);
});

test("Timeline: where a passed date counts as done, the editor lists it as done and calls nothing late", () => {
  const nodes = rows
    .filter((row) => !row.hidden && !row.cancelled)
    .map((row, index) => ({ id: row.id, title: row.title, hidden: false, audienceState: row.done ? "covered" : "later", targetDate: row.date, sortOrder: index })) as never as Parameters<typeof displayOrder>[0];
  const keys = (passedIsDone: boolean) => groupPlanNodes(nodes, TODAY, passedIsDone).map((group) => `${group.key}:${group.nodes.length}`);
  const passed = nodes.filter((node) => isLate(node, TODAY)).length;
  assert.equal(passed, expected.passed);
  assert.ok(keys(false).includes(`late:${expected.passed}`));
  assert.ok(keys(true).includes(`done:${expected.done + expected.passed}`));
  assert.ok(!keys(true).some((key) => key.startsWith("late:")));
  assert.equal(nodes.filter((node) => isLate(node, TODAY, true)).length, 0);
  assert.equal(displayOrder(nodes, TODAY, true).length, nodes.length);
  // A finished past folds away; an open one behind today is never folded on other plans.
  const old = [{ ...nodes[0]!, audienceState: "later", targetDate: "2026-03-01" }, { ...nodes[0]!, id: "ahead", audienceState: "later", targetDate: "2026-09-01" }] as never as typeof nodes;
  assert.equal(runwayRange(old, TODAY, false).folded.length, 0);
  assert.equal(runwayRange(old, TODAY, false, true).folded.length, 1);
});

test("Timeline: the editor header never says there are no dates while undated rows exist", () => {
  const undatedOnly = planCounts([
    { hidden: false, audienceState: "later", targetDate: null },
    { hidden: false, audienceState: "later", targetDate: null },
    { hidden: true, audienceState: "later", targetDate: "2026-09-01" },
  ] as never);
  assert.equal(undatedOnly.active, 0);
  assert.equal(undatedOnly.undated, 2);
  assert.equal(planHeaderLine(undatedOnly), "2 dates with no day yet · 1 hidden");
  assert.equal(planHeaderLine({ done: 0, active: 0, hidden: 0, undated: 1 }), "1 date with no day yet");
  assert.equal(planHeaderLine({ done: 0, active: 0, hidden: 0, undated: 0 }), "No dates yet");
  assert.equal(planHeaderLine({ done: 0, active: 0, hidden: 3, undated: 0 }), "3 hidden from guests");
  assert.equal(planHeaderLine({ done: 2, active: 9, hidden: 0, undated: 4 }), "2 of 9 dates done");
  assert.equal(planHeaderLine({ done: 0, active: 1, hidden: 2, undated: 0 }), "0 of 1 date done · 2 hidden");
});

test("Timeline: the editor is wired to that rule and that line", async () => {
  const { readFileSync } = await import("node:fs");
  const { fileURLToPath } = await import("node:url");
  const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
  const surface = read("./app/plan/[projectSlug]/_components/v3/plan-surface.tsx");
  assert.match(surface, /planCounts\(nodes, \{ todayIso, passedIsDone \}\)/);
  const header = read("./app/plan/[projectSlug]/_components/v3/plan-header.tsx");
  assert.match(header, /\{planHeaderLine\(counts\)\}/);
  assert.doesNotMatch(header, /No milestones yet/);
  const page = read("./app/plan/[projectSlug]/page.tsx");
  assert.match(page, /passedIsDone: passedIsDoneFor\(\{ audienceKind, presentation: settings\?\.presentation \}\)/);
  assert.match(page, /passedIsDone=\{passedIsDone\}/);
});

// ── The editor and the plan's own page: one count and one big day ──────────

test("Timeline: the editor counts and points at the same day as the plan's own page", async () => {
  const { ownerProjectToTimelineDto } = await import("./lib/owner-artifact");
  const { bigDayOn, countedRowId, withBigDayRow } = await import("./lib/big-day-rows");
  const { keyDate } = await import("./lib/plan-view");
  type Node = import("./server/db/timeline-queries").EffectiveNode;
  const BIG = "manual:plan:big-day";
  const node = (id: string, title: string, date: string | null, over: Partial<Node> = {}): Node => ({
    id, title, projectSlug: "plan", workspaceSlug: "ws", status: "next", targetDate: date, sourceTargetDate: date, sortOrder: 1, lane: "Next",
    audienceState: "next", sourceAudienceState: "next", audienceStateOverride: null, hidden: false, laneOverride: null, labelOverride: null,
    dateOverride: null, dateOverrideMode: "inherit", source: "manual", driftDetected: false, updatedAt: new Date(NOW), ...over,
  });
  const notes = node("manual:plan:notes", "Thank-you notes", "2026-12-01");
  const both = (nodes: Node[], target: string, finalId?: string) => {
    const page = buildM4Model(
      ownerProjectToTimelineDto({
        project: { slug: "plan", name: "The plan" }, workspace: { ownerName: null, templateId: null }, nodes, now: new Date(NOW),
        settings: { ownerDisplayLabel: null, readerTimeZone: "UTC", primaryDate: target, bigDay: { nodeId: BIG, title: "The big day" } },
        ...(finalId ? { presentationSettings: { items: { [finalId]: { final: true } } } } : {}),
      }),
      { viewer: "owner" },
    );
    const rowsNow = withBigDayRow(nodes, { nodeId: BIG, title: "The big day", targetDate: target, workspaceSlug: "ws", planSlug: "plan" });
    const key = keyDate(rowsNow, countedRowId(rowsNow, (id) => id === finalId, bigDayOn(rowsNow, BIG, target)));
    const counts = planCounts(rowsNow, { todayIso: TODAY });
    const final = page.marks.find((mark) => mark.isFinal)!;
    return { page: [final.title, final.date, page.counts.done, page.counts.total], editor: [key?.title, key?.targetDate, counts.done, counts.active] };
  };
  const agree = (got: ReturnType<typeof both>, want: unknown[]) => {
    assert.deepEqual(got.page, want);
    assert.deepEqual(got.editor, want);
  };
  // Opened straight into the editor, before the big day has a row.
  agree(both([], "2026-10-03"), ["The big day", "2026-10-03", 0, 1]);
  // The target date, not the last row.
  agree(both([node("w", "Wedding", "2026-10-03"), notes], "2026-10-03"), ["Wedding", "2026-10-03", 0, 2]);
  // The target date changed since the row was saved.
  agree(both([node(BIG, "The big day", "2026-10-03"), notes], "2026-10-10"), ["The big day", "2026-10-10", 0, 2]);
  // The owner moved it and the target date has not caught up: still the big day, where they put it.
  agree(
    both([node(BIG, "The big day", "2026-10-10", { sourceTargetDate: "2026-10-03", dateOverride: "2026-10-10", dateOverrideMode: "date" }), notes], "2026-10-03"),
    ["The big day", "2026-10-10", 0, 2],
  );
  // The owner's own final flag still comes first.
  agree(both([node("w", "Wedding", "2026-10-03"), notes], "2026-10-03", notes.id), ["Thank-you notes", "2026-12-01", 0, 2]);
});
