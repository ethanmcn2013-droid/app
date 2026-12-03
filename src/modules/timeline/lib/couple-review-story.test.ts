/**
 * The couple review story (NEXT_PUBLIC_SIGNAL_REVIEW_STORY=couple).
 *
 * Three things are pinned here:
 *   1. Which story and day a process resolves, including that production
 *      ignores both variables and that a bad day throws.
 *   2. That the default story is what it was when neither variable is set.
 *   3. That every state in the couple story is derived from the sample's
 *      today, and reads the way the story needs on each day it is shown.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/modules/timeline/lib/couple-review-story.test.ts
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

import { tasksPulse } from "@/components/tasks/tasks-pulse";
import { buildHomeBento, launchStatus, weekdayIndexOf } from "@/lib/home/home-bento";
import { ordinalToIsoDate } from "@/lib/projects/project-console";
import {
  COUPLE_PLAN_STARTED,
  COUPLE_SHARED_PAGE_PRESENTATION,
  COUPLE_SHARED_PAGE_PUBLISHED_AT,
  COUPLE_WEDDING_DAY,
} from "@/lib/review-couple-story";
import { resolveReviewStory, REVIEW_TODAY_ENV } from "@/lib/review-story";
import { coupleReviewSuiteFixture, coupleTimelineMilestonesAt } from "@/lib/review-suite-fixture";
import { resolveTemplateDueAt } from "@/lib/template-anchor";
import { getTemplate } from "@/lib/templates";
import { guestTotals } from "@/lib/wedding/guests";
import { coupleReviewAudienceTimelineDto } from "@/modules/timeline/lib/review-audience-fixture";
import {
  COUPLE_OWN_TASKS,
  COUPLE_TEMPLATE_STORY,
  coupleAmountTotalCents,
  coupleCompletionsAt,
  coupleOpenDueBetween,
  coupleTaskSeeds,
  coupleTasksAt,
} from "@/server/demo/couple-tasks-demo";
import { coupleDemoGuestListAt } from "@/server/wedding/guests-demo";

const DAY_MS = 86_400_000;

/** The days the story is shown on, with the days left to the wedding. */
const STOP_DAYS = [
  ["2026-07-16", 79],
  ["2026-08-01", 63],
  ["2026-08-08", 56],
  ["2026-08-15", 49],
  ["2026-08-22", 42],
  ["2026-09-05", 28],
  ["2026-09-19", 14],
  ["2026-10-02", 1],
  ["2026-10-03", 0],
] as const;

// ── 1. Which story, which day ──────────────────────────────────────────────

const DEFAULT = { story: "default", today: "2026-07-16" };

test("neither variable set resolves the default story in every access mode", () => {
  for (const accessMode of ["production", "development", "demo", "review"] as const) {
    assert.deepEqual(resolveReviewStory({ story: undefined, today: undefined, accessMode }), DEFAULT);
  }
});

test("any other story value is the default story, and the day is not read without the couple story", () => {
  // Only the exact value selects the couple story: a near miss is "any other value".
  for (const story of [undefined, "", "venue", "couples", "default", "true", "COUPLE", "Couple", " couple ", "couple\n"]) {
    // Not even a bad day throws: the day belongs to the couple story alone.
    for (const today of [undefined, "2026-09-05", "not a date", "2031-01-01"]) {
      assert.deepEqual(resolveReviewStory({ story, today, accessMode: "review" }), DEFAULT);
    }
  }
});

test("production and plain development ignore both variables entirely", () => {
  for (const accessMode of ["production", "development"] as const) {
    for (const today of [undefined, "2026-09-05", "2026-10-04", "nonsense"]) {
      assert.deepEqual(resolveReviewStory({ story: "couple", today, accessMode }), DEFAULT, `${accessMode} must not read ${String(today)}`);
    }
  }
});

test("the couple story starts 79 days out and can be set to any day up to the wedding day", () => {
  for (const accessMode of ["demo", "review"] as const) {
    assert.deepEqual(resolveReviewStory({ story: "couple", today: undefined, accessMode }), { story: "couple", today: "2026-07-16" });
    assert.deepEqual(resolveReviewStory({ story: "couple", today: "", accessMode }), { story: "couple", today: "2026-07-16" });
    for (const [today] of STOP_DAYS) {
      assert.deepEqual(resolveReviewStory({ story: "couple", today, accessMode }), { story: "couple", today });
    }
  }
});

test("a day outside the story, or one that is not a real date, throws and never falls back", () => {
  for (const today of ["2026-07-15", "2026-10-04", "2025-10-03", "2026-08-32", "2026-09-31", "2026-8-1", "16/07/2026", "tomorrow", "2026-09-05T09:00"]) {
    assert.throws(
      () => resolveReviewStory({ story: "couple", today, accessMode: "review" }),
      (error: unknown) =>
        error instanceof Error &&
        error.message.includes(REVIEW_TODAY_ENV) &&
        error.message.includes("2026-07-16") &&
        error.message.includes("2026-10-03") &&
        error.message.includes(today),
      `${today} must be refused by name`,
    );
  }
});

// ── 2. The environment, in a fresh process each time ───────────────────────

type Probe = {
  story: { story: string; today: string };
  frame: { today: string; nowIso: string };
  fixture: { user: { name: string }; workspace: { id: string; name: string }; projects: { name: string }[]; reviewToday: string; lastUpdatedAt: string };
  milestones: { title: string; state: string }[];
  audience: { today: string; lastUpdatedAt: string; presentation?: Record<string, unknown> };
  audiencePublishedAt: string;
  workspaceName: string;
  useCase: string;
  tasks: { id: string; title: string; lane: string; cents: number | null; completedAt: string | null }[];
  guestTotals: { awaiting: number; attending: number; mealsMissing: number };
  invitationsSent: number;
  portfolio: { name: string; sample: boolean; start: string | null; total: number; complete: number; overdue: number }[];
  messages: { people: { name: string }[]; conversations: unknown[]; messageCount: number; nowMs: number };
};

/** Runs the probe with exactly these variables and nothing inherited that could select a story. */
function probe(env: Record<string, string>) {
  const clean: NodeJS.ProcessEnv = { ...process.env };
  for (const name of [
    "NEXT_PUBLIC_SIGNAL_REVIEW_STORY",
    "NEXT_PUBLIC_SIGNAL_REVIEW_TODAY",
    "SIGNAL_ACCESS_MODE",
    "NEXT_PUBLIC_SIGNAL_ACCESS_MODE",
    "NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV",
    "NEXT_PUBLIC_DEMO_MODE",
    "DEMO_MODE",
    // NODE_ENV=production with no deployment env turns explicit review into production.
    "NODE_ENV",
    "NODE_TEST_CONTEXT",
  ]) delete clean[name];
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--import", "./src/test/register-server-only.mjs", "src/modules/timeline/lib/review-story-probe.ts"],
    { cwd: process.cwd(), env: { ...clean, ...env }, encoding: "utf8" },
  );
  return {
    status: result.status,
    stderr: result.stderr,
    stdout: result.stdout,
    read: () => JSON.parse(result.stdout) as Probe,
  };
}

const COUPLE_ENV = { SIGNAL_ACCESS_MODE: "review", NEXT_PUBLIC_SIGNAL_REVIEW_STORY: "couple" };

test("with both variables unset the default story is what it always was", () => {
  const run = probe({ SIGNAL_ACCESS_MODE: "review" });
  assert.equal(run.status, 0, run.stderr);
  const got = run.read();
  assert.deepEqual(got.story, DEFAULT);
  assert.equal(got.frame.today, "2026-07-16");
  assert.equal(got.frame.nowIso, "2026-07-16T08:00:00.000Z");
  assert.equal(got.fixture.user.name, "Orla");
  assert.equal(got.fixture.workspace.name, "The Orchard, events");
  assert.deepEqual(got.fixture.projects.map((project) => project.name), ["Mara & Finn", "Nora & Cian", "Aisling & Tom"]);
  assert.equal(got.fixture.lastUpdatedAt, "2026-07-15T18:30:00.000Z");
  assert.deepEqual(got.milestones.map((m) => m.state), ["covered", "covered", "now", "next", "next", "next", "later", "later", "later", "cancelled"]);
  assert.equal(got.audience.presentation, undefined, "the default shared page carries no presentation settings");
  assert.equal(got.useCase, "venue");
  assert.equal(got.tasks.length, 13);
  assert.equal(got.tasks[0]!.id, "demo-t-01");
  assert.equal(got.guestTotals.awaiting, 12);
  assert.equal(got.portfolio.length, 7, "the review Project and six labelled samples");
  assert.equal(got.portfolio[0]!.start, "2026-01-01");
  assert.equal(got.messages.conversations.length, 7);
  assert.equal(got.audiencePublishedAt, "2026-07-15T18:30:00.000Z", "the default page went live when it was last updated");

  // A near miss on the story's name is the default story, byte for byte, and its day is never read.
  const nearMiss = probe({ SIGNAL_ACCESS_MODE: "review", NEXT_PUBLIC_SIGNAL_REVIEW_STORY: "Couple", NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: "2031-01-01" });
  assert.equal(nearMiss.status, 0, nearMiss.stderr);
  assert.equal(nearMiss.stdout, run.stdout);
});

test("a production process resolves the default story whatever the two variables say", () => {
  const baseline = probe({ SIGNAL_ACCESS_MODE: "production" });
  assert.equal(baseline.status, 0, baseline.stderr);
  for (const env of [
    // Explicit production mode, a valid day and a day that would throw in review.
    { SIGNAL_ACCESS_MODE: "production", NEXT_PUBLIC_SIGNAL_REVIEW_STORY: "couple", NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: "2026-09-05" },
    { SIGNAL_ACCESS_MODE: "production", NEXT_PUBLIC_SIGNAL_REVIEW_STORY: "couple", NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: "2031-01-01" },
    // A production deployment with the review flag mis-set still resolves production.
    { ...COUPLE_ENV, NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV: "production", NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: "2026-09-05" },
  ]) {
    const run = probe(env);
    assert.equal(run.status, 0, `production must not throw on the review variables: ${run.stderr}`);
    assert.equal(run.stdout, baseline.stdout, "byte for byte what production resolves with neither variable set");
    assert.deepEqual(run.read().story, DEFAULT);
    assert.deepEqual(run.read().portfolio, [], "and production has no sample Project at all");
  }
});

test("the couple story runs on one clock: frame, fixture, shared page and tasks agree on the day", () => {
  for (const today of ["2026-09-05", "2026-10-03"]) {
    const run = probe({ ...COUPLE_ENV, NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: today });
    assert.equal(run.status, 0, run.stderr);
    const got = run.read();
    assert.deepEqual(got.story, { story: "couple", today });
    assert.equal(got.frame.today, today);
    assert.equal(got.frame.nowIso, `${today}T08:00:00.000Z`);
    assert.equal(got.fixture.reviewToday, today);
    assert.equal(got.audience.today, today);
    assert.equal(got.messages.nowMs, Date.parse(got.frame.nowIso));
    // Timeline's milestones and the guest list are the ones that day derives.
    assert.deepEqual(got.milestones.map((m) => m.state), coupleTimelineMilestonesAt(today).map((m) => m.state));
    assert.equal(
      got.invitationsSent,
      coupleDemoGuestListAt(today).households.filter((household) => household.invitation === "sent").length,
    );
    // Nothing is stamped in the future of that clock.
    assert.ok(got.fixture.lastUpdatedAt.slice(0, 10) < today);
    assert.equal(got.audience.lastUpdatedAt, got.fixture.lastUpdatedAt);
    // The page went live once, before the story opens: "Live since" does not move with the day.
    assert.equal(got.audiencePublishedAt, COUPLE_SHARED_PAGE_PUBLISHED_AT);
    assert.ok(got.audiencePublishedAt < "2026-07-16T08:00:00.000Z", "live before the story's first morning");
    for (const task of got.tasks) {
      if (task.completedAt) assert.ok(task.completedAt <= got.frame.nowIso, `${task.title} is finished after now`);
    }
    // And the process serves the couple's plan, not the venue team's.
    assert.equal(got.fixture.user.name, "Mara Doyle");
    assert.equal(got.workspaceName, "Mara Doyle");
    assert.deepEqual(got.fixture.projects.map((project) => project.name), ["Mara & Finn"]);
    assert.equal(got.useCase, "wedding");
    assert.equal(got.tasks.length, 26);
    assert.equal(got.portfolio.length, 1, "one Project, no samples");
    assert.equal(got.portfolio[0]!.sample, false);
    assert.equal(got.portfolio[0]!.start, COUPLE_PLAN_STARTED);
    assert.deepEqual(got.messages.people.map((person) => person.name), ["Mara Doyle"]);
    assert.equal(got.messages.messageCount, 0);
    assert.deepEqual(got.audience.presentation, COUPLE_SHARED_PAGE_PRESENTATION);
    assert.equal(got.guestTotals.awaiting, 0);
  }
});

test("the couple story with no day set is 79 days out, and a bad day stops the process", () => {
  const first = probe(COUPLE_ENV);
  assert.equal(first.status, 0, first.stderr);
  assert.deepEqual(first.read().story, { story: "couple", today: "2026-07-16" });
  assert.equal(first.read().frame.today, "2026-07-16");
  assert.equal(first.read().invitationsSent, 0);

  for (const today of ["2026-10-04", "soon"]) {
    const run = probe({ ...COUPLE_ENV, NEXT_PUBLIC_SIGNAL_REVIEW_TODAY: today });
    assert.notEqual(run.status, 0, `${today} must not render a sample`);
    assert.equal(run.stdout, "");
    assert.match(run.stderr, /NEXT_PUBLIC_SIGNAL_REVIEW_TODAY must be a calendar date \(YYYY-MM-DD\) from 2026-07-16 to 2026-10-03/);
  }
});

// ── 3. The couple's tasks ──────────────────────────────────────────────────

test("the first eighteen tasks are the wedding template's own, as applying it writes them", () => {
  const template = getTemplate("wedding-planning-workspace");
  const seeds = coupleTaskSeeds();
  assert.equal(template.tasks.length, 18);
  // Every template task has a story, and no story is left over from a renamed task.
  assert.deepEqual(Object.keys(COUPLE_TEMPLATE_STORY).sort(), template.tasks.map((task) => task.title).sort());
  template.tasks.forEach((task, index) => {
    const seed = seeds[index]!;
    assert.equal(seed.title, task.title);
    assert.equal(seed.priority, task.priority);
    assert.deepEqual(seed.tags, task.tags ?? []);
    assert.equal(seed.milestone === true, task.milestone === true);
    const resolved = resolveTemplateDueAt({ anchorDate: COUPLE_WEDDING_DAY, dueOffsetDays: task.dueOffsetDays });
    // The one date the story moves: final numbers are due four weeks out, not three.
    if (task.title === "Confirm final guest numbers") assert.equal(seed.due, "2026-09-05");
    else if (resolved) assert.equal(seed.due, resolved.toISOString().slice(0, 10), `${task.title} keeps the template's date`);
    // A task the template starts in Review passes through Review in the story.
    if (task.lane === "review") assert.equal(COUPLE_TEMPLATE_STORY[task.title]!.via, "review");
  });
  // The two the template writes as already done are done the day the plan was set up.
  const onDayOne = coupleTasksAt(COUPLE_PLAN_STARTED);
  template.tasks.forEach((task, index) => {
    if (task.lane === "done") assert.equal(onDayOne[index]!.lane, "done", task.title);
  });
  assert.equal(onDayOne.filter((task) => task.lane === "done").length, 2);
});

test("the couple add eight tasks of their own, with no duplicates and a date on everything", () => {
  const seeds = coupleTaskSeeds();
  assert.equal(COUPLE_OWN_TASKS.length, 8);
  assert.equal(seeds.length, 26);
  assert.equal(new Set(seeds.map((seed) => seed.id)).size, 26);
  assert.equal(new Set(seeds.map((seed) => seed.title.toLowerCase())).size, 26);
  for (const seed of seeds) {
    assert.match(seed.due ?? "", /^2026-\d{2}-\d{2}$/, `${seed.title} has a due date`);
    assert.ok(seed.finished, `${seed.title} is finished inside the story`);
    if (seed.started) assert.ok(seed.started <= seed.finished!, `${seed.title} starts before it finishes`);
  }
  // The dated moments the plan's milestones name each have exactly one task.
  const dueOf = (title: string) => seeds.find((seed) => seed.title === title)?.due;
  assert.equal(dueOf("Menu tasting at The Orchard"), "2026-08-01");
  assert.equal(dueOf("Send the invitations"), "2026-08-08");
  assert.equal(dueOf("Final dress fitting"), "2026-08-22");
  assert.equal(dueOf("Choose the evening music"), "2026-08-29");
  assert.equal(dueOf("Confirm final guest numbers"), "2026-09-05");
  assert.equal(dueOf("Venue walk-through"), "2026-09-19");
});

test("sample text keeps the voice: no exclamation marks, no em dashes, and the venue is never a person", () => {
  for (const task of coupleTasksAt("2026-10-03")) {
    for (const text of [task.title, task.description ?? "", task.externalContactName ?? ""]) {
      assert.doesNotMatch(text, /[!—]/, text);
    }
    // The venue is a sponsor and a supplier contact, never a member with tasks.
    assert.deepEqual(task.assignees, []);
  }
  for (const value of Object.values(COUPLE_SHARED_PAGE_PRESENTATION)) {
    if (typeof value === "string") assert.doesNotMatch(value, /[!—]/);
  }
});

test("the amounts are the same on every day and add up to the sum of the sample amounts", () => {
  const expected = 320_000 + 285_000 + 220_000 + 42_000 + 95_000 + 38_000 + 165_000 + 180_000;
  assert.equal(expected, 1_345_000);
  assert.equal(coupleAmountTotalCents(), expected);
  for (const [today] of STOP_DAYS) {
    const tasks = coupleTasksAt(today);
    assert.equal(tasks.filter((task) => (task.cents ?? 0) > 0).length, 8);
    assert.equal(tasks.reduce((sum, task) => sum + (task.cents ?? 0), 0), expected, `${today}: the list total is stable`);
  }
});

// ── 4. The story on each day it is shown ───────────────────────────────────

/** Home's own model, fed the way the review Project row and the Home read feed it. */
function homeAt(today: string) {
  const tasks = coupleTasksAt(today);
  const now = Date.parse(`${today}T09:00:00.000Z`);
  const complete = tasks.filter((task) => task.lane === "done").length;
  const completions = coupleCompletionsAt(today, now);
  const ordinal = Math.floor(now / DAY_MS);
  const monday = ordinal - weekdayIndexOf(ordinal);
  const dueThisWeek = coupleOpenDueBetween(today, ordinalToIsoDate(monday), ordinalToIsoDate(monday + 6));
  const home = buildHomeBento({
    now,
    timeZone: "UTC",
    greetingHour: 9,
    firstName: "Mara",
    hasProjects: true,
    launches: [{
      id: "demo-ws",
      name: "Mara Doyle",
      href: "/app/timeline",
      tasksHref: "/app/tasks",
      start: COUPLE_PLAN_STARTED,
      target: COUPLE_WEDDING_DAY,
      total: tasks.length,
      complete,
      completions,
      milestones: coupleTimelineMilestonesAt(today)
        .filter((m) => m.date !== null && m.state !== "cancelled")
        .map((m) => ({ title: m.title, date: m.date as string, done: m.state === "covered" })),
      dueThisWeek,
    }],
    completions,
    dueThisWeek,
    openTasks: tasks.length - complete,
    activeProjects: 1,
    finishedProjects: 0,
    filesThisMonth: 0,
    messages: { available: true, unread: 0, conversations: 0 },
  });
  const overdue = tasks.filter((task) => task.lane !== "done" && task.dueAt && task.dueAt.getTime() < Date.parse(`${today}T00:00:00.000Z`));
  return { tasks, complete, completions, home, launch: home.launches[0]!, overdue };
}

test("Home counts down to the wedding day on every day of the story", () => {
  for (const [today, daysLeft] of STOP_DAYS) {
    const { home, launch, complete, completions } = homeAt(today);
    assert.equal(home.greeting, "Good morning, Mara");
    assert.equal(home.launches.length, 1);
    assert.equal(launch.daysLeft, daysLeft, today);
    assert.equal(launch.target, "2026-10-03");
    // The finish history is the tasks' own: one finish per done task, none in the future.
    assert.equal(completions.length, complete);
    assert.equal(home.activity.yearTotal, complete);
    assert.ok(completions.every((ms) => ms <= Date.parse(`${today}T09:00:00.000Z`)));
    // No milestone is ever shown late: each is finished by the day after its date.
    assert.deepEqual(launch.stages.filter((stage) => stage.state === "late"), [], today);
  }
});

test("behind plan: four tasks at 79 days, at most one at 63, and nothing from 56 days in", () => {
  const read = (today: string) => {
    const { launch, overdue, complete } = homeAt(today);
    return { status: launchStatus(launch), overdue: overdue.length, complete };
  };
  assert.deepEqual(read("2026-07-16"), { status: "4 tasks behind plan", overdue: 4, complete: 10 });
  assert.deepEqual(homeAt("2026-07-16").overdue.map((task) => task.title).sort(), [
    "Confirm flowers with the florist",
    "Order the wedding cake",
    "Review ceremony order with officiant",
    "Share draft day-of timeline with suppliers",
  ]);
  assert.deepEqual(read("2026-08-01"), { status: "1 task behind plan", overdue: 0, complete: 15 });
  assert.deepEqual(read("2026-08-08"), { status: "On track", overdue: 0, complete: 17 });
  assert.deepEqual(read("2026-08-15"), { status: "On track", overdue: 0, complete: 18 });
  assert.deepEqual(read("2026-08-22"), { status: "On track", overdue: 0, complete: 19 });
  assert.deepEqual(read("2026-09-05"), { status: "On track", overdue: 0, complete: 21 });
  assert.deepEqual(read("2026-09-19"), { status: "On track", overdue: 0, complete: 23 });
  assert.deepEqual(read("2026-10-02"), { status: "On track", overdue: 0, complete: 25 });
  assert.deepEqual(read("2026-10-03"), { status: "On track", overdue: 0, complete: 26 });
});

test("a few tasks are done this week at 79 days, and the day before the wedding only the day's own task is left", () => {
  assert.equal(homeAt("2026-07-16").home.week.thisSum, 3);
  for (const [today] of STOP_DAYS) {
    const { week } = homeAt(today).home;
    assert.ok(week.thisSum >= 1, `${today}: the week is under way`);
    assert.notEqual(week.tone, "behind", `${today}: the week is level with or ahead of the last one`);
  }
  assert.deepEqual(
    homeAt("2026-10-02").tasks.filter((task) => task.lane !== "done").map((task) => task.title),
    ["Prepare wedding morning kit list"],
  );
  assert.equal(homeAt("2026-10-03").tasks.filter((task) => task.lane !== "done").length, 0);
});

test("the Tasks header agrees: three started tasks are stuck at 79 days, and none on any later day shown", () => {
  // The header's own model, fed the board's own fields.
  const pulseAt = (today: string) =>
    tasksPulse(
      coupleTasksAt(today).map((task) => ({
        id: task.id,
        title: task.title,
        status: task.lane,
        done: task.lane === "done",
        completedAt: task.completedAt ? task.completedAt.toISOString() : undefined,
        dueOn: task.dueAt ? task.dueAt.toISOString().slice(0, 10) : null,
        updatedAt: task.updatedAt,
      })),
      "todo",
      { today, timeZone: "Europe/Dublin" },
    );
  const first = pulseAt("2026-07-16");
  assert.equal(first.late, 4);
  assert.equal(first.doneThisWeek, 3);
  assert.equal(first.open, 16);
  // Stuck is the started work that has slipped; the fourth late task was never started.
  assert.deepEqual(first.stuck.map((fact) => fact.title), [
    "Order the wedding cake",
    "Confirm flowers with the florist",
    "Review ceremony order with officiant",
  ]);
  for (const [today] of STOP_DAYS.slice(1)) {
    const pulse = pulseAt(today);
    assert.deepEqual(pulse.stuck, [], `${today}: nothing in hand has sat still`);
    assert.equal(pulse.late, 0, today);
    assert.equal(pulse.undated, 0, today);
    assert.ok(pulse.doneThisWeek >= 1, today);
  }
});

test("the day's own task is open on its day: tasting at 63, final numbers at 28, walk-through at 14", () => {
  const laneOf = (today: string, title: string) => coupleTasksAt(today).find((task) => task.title === title)!.lane;
  assert.equal(laneOf("2026-08-01", "Menu tasting at The Orchard"), "doing");
  assert.equal(laneOf("2026-08-02", "Menu tasting at The Orchard"), "done");
  assert.equal(laneOf("2026-08-07", "Send the invitations"), "doing");
  assert.equal(laneOf("2026-08-08", "Send the invitations"), "done");
  assert.equal(laneOf("2026-09-05", "Confirm final guest numbers"), "doing");
  assert.equal(laneOf("2026-09-06", "Confirm final guest numbers"), "done");
  assert.equal(laneOf("2026-09-19", "Venue walk-through"), "doing");
  assert.equal(laneOf("2026-09-20", "Venue walk-through"), "done");
});

test("the ten milestones are derived from the day, and the cancelled one stays cancelled", () => {
  const states = (today: string) => coupleTimelineMilestonesAt(today).map((m) => m.state);
  // At 79 days the plan reads exactly as the approved one does.
  assert.deepEqual(states("2026-07-16"), ["covered", "covered", "now", "next", "next", "next", "later", "later", "later", "cancelled"]);
  assert.deepEqual(states("2026-08-01"), ["covered", "covered", "now", "now", "next", "next", "next", "later", "later", "cancelled"]);
  assert.deepEqual(states("2026-08-08"), ["covered", "covered", "covered", "covered", "next", "next", "next", "later", "later", "cancelled"]);
  assert.deepEqual(states("2026-08-15"), ["covered", "covered", "covered", "covered", "next", "now", "now", "next", "next", "cancelled"]);
  assert.deepEqual(states("2026-08-22"), ["covered", "covered", "covered", "covered", "now", "covered", "now", "next", "next", "cancelled"]);
  assert.deepEqual(states("2026-09-05"), ["covered", "covered", "covered", "covered", "covered", "covered", "now", "next", "next", "cancelled"]);
  assert.deepEqual(states("2026-09-19"), ["covered", "covered", "covered", "covered", "covered", "covered", "covered", "now", "next", "cancelled"]);
  assert.deepEqual(states("2026-10-02"), ["covered", "covered", "covered", "covered", "covered", "covered", "covered", "covered", "next", "cancelled"]);
  assert.deepEqual(states("2026-10-03"), ["covered", "covered", "covered", "covered", "covered", "covered", "covered", "covered", "now", "cancelled"]);
  for (const [today] of STOP_DAYS) {
    const milestones = coupleTimelineMilestonesAt(today);
    assert.equal(milestones.length, 10);
    assert.equal(milestones.at(-1)!.title, "City hotel shortlist");
    assert.equal(milestones.at(-1)!.state, "cancelled");
  }
});

test("a milestone that is also a task is told once: the task is done exactly when the milestone is complete", () => {
  for (const [today] of STOP_DAYS) {
    const tasks = new Map(coupleTasksAt(today).map((task) => [task.id, task]));
    for (const milestone of coupleTimelineMilestonesAt(today)) {
      const task = tasks.get(milestone.sourceId);
      if (!task) continue;
      assert.equal(task.lane === "done", milestone.state === "covered", `${today}: ${milestone.title}`);
      assert.equal(task.lane === "doing" || task.lane === "review", milestone.state === "now", `${today}: ${milestone.title}`);
    }
  }
});

// ── 5. The guest list ──────────────────────────────────────────────────────

test("no invitation is sent before 8 August, and replies arrive over the four weeks after", () => {
  const read = (today: string) => {
    const { households } = coupleDemoGuestListAt(today);
    const totals = guestTotals(households);
    return {
      sent: households.filter((household) => household.invitation === "sent").length,
      replied: households.filter((household) => household.guests.every((guest) => guest.rsvp !== "awaiting")).length,
      attending: totals.attending,
      awaiting: totals.awaiting,
      notAttending: totals.notAttending,
      mealsMissing: totals.mealsMissing,
      dietary: totals.dietaryAlerts,
    };
  };
  const nothingYet = { sent: 0, replied: 0, attending: 0, awaiting: 38, notAttending: 0, mealsMissing: 0, dietary: 0 };
  assert.deepEqual(read("2026-07-16"), nothingYet);
  assert.deepEqual(read("2026-08-01"), nothingYet);
  assert.deepEqual(read("2026-08-07"), nothingYet);
  // The invitations go out; nobody has replied.
  assert.deepEqual(read("2026-08-08"), { ...nothingYet, sent: 17 });
  // About a third of the nineteen households, then about two thirds.
  assert.deepEqual(read("2026-08-15"), { sent: 19, replied: 6, attending: 9, awaiting: 28, notAttending: 1, mealsMissing: 0, dietary: 1 });
  assert.deepEqual(read("2026-08-22"), { sent: 19, replied: 13, attending: 20, awaiting: 15, notAttending: 3, mealsMissing: 0, dietary: 3 });
  // Final numbers: everyone has replied, every attending guest has a meal.
  const final = { sent: 19, replied: 19, attending: 33, awaiting: 0, notAttending: 5, mealsMissing: 0, dietary: 3 };
  assert.deepEqual(read("2026-09-05"), final);
  assert.deepEqual(read("2026-09-19"), final);
  assert.deepEqual(read("2026-10-03"), final);
});

test("a meal and a dietary note arrive with the reply, never before it", () => {
  for (const today of ["2026-07-16", "2026-08-08", "2026-08-15", "2026-08-22", "2026-09-05"]) {
    for (const household of coupleDemoGuestListAt(today).households) {
      for (const guest of household.guests) {
        if (guest.rsvp === "awaiting") {
          assert.equal(guest.meal, "not_provided");
          assert.equal(guest.dietary, null);
        }
        if (guest.rsvp === "attending") assert.notEqual(guest.meal, "not_provided", `${today}: an attending guest has chosen a meal`);
      }
      if (household.invitation === "not_sent") assert.ok(household.guests.every((guest) => guest.rsvp === "awaiting"));
    }
  }
  // The people are the default sample's own: same households, same names, on every day.
  const names = (today: string) => coupleDemoGuestListAt(today).households.map((household) => [household.name, ...household.guests.map((guest) => guest.firstName)]);
  assert.deepEqual(names("2026-07-16"), names("2026-10-03"));
  assert.equal(names("2026-07-16").length, 19);
});

// ── 6. The shared page ─────────────────────────────────────────────────────

test("the shared page carries the venue's credit, the place and both notes, through the page's own validator", () => {
  for (const [today] of STOP_DAYS) {
    const dto = coupleReviewAudienceTimelineDto(today);
    assert.equal(dto.today, today);
    assert.equal(dto.today, coupleReviewSuiteFixture(today).reviewToday);
    assert.equal(dto.label, "Mara & Finn");
    assert.deepEqual(dto.primaryDate, { label: "Wedding day", date: "2026-10-03" });
    assert.deepEqual(dto.presentation, {
      giftName: "The Orchard",
      place: "The Orchard",
      address: "Orchard Lane, Kilkenny",
      locationConsent: true,
      onDayNote: "Ceremony at 2pm in the orchard. Come as you are.",
      venueNote: "Parking is in the lower field. Step-free access is by the side gate.",
    });
    // No link on the credit, and the default lead: "Gifted by The Orchard".
    assert.deepEqual(Object.keys(dto.presentation ?? {}).filter((key) => key.startsWith("gift")), ["giftName"]);
    assert.equal(dto.sections.flatMap((section) => section.items).length, 10);
  }
});
