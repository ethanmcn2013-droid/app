import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildHomeBento, launchStatus, launchStatusTone, type HomeLaunchFact, type LaunchView } from "@/lib/home/home-bento";
import { computeProjectAnalytics } from "@/lib/projects/project-analytics";
import { answerQuestion, answerText } from "@/lib/projects/project-analytics-questions";
import type { ProjectStatus } from "@/lib/projects/project-hub";
import { trackStanding, type TrackFacts, type TrackKind } from "@/lib/projects/project-track";

/** One verdict for "Are we on track?", read by Home and Analytics. Invented Projects only. */

const TODAY = "2026-12-10";
const NOW = Date.parse(`${TODAY}T11:00:00.000Z`);
const DAY = 86_400_000;
const iso = (inDays: number) => new Date(NOW + inDays * DAY).toISOString().slice(0, 10);

const BASE: TrackFacts = { status: null, targetDate: null, today: TODAY, lateDates: 0, lateTasks: 0, openTasks: 3, datedOpenTasks: 0 };
const kind = (facts: Partial<TrackFacts>): TrackKind => trackStanding({ ...BASE, ...facts }).kind;

test("a target date still ahead counts as a date", () => {
  assert.equal(kind({}), "no-dates");
  assert.equal(kind({ targetDate: "2027-03-01" }), "on-track");
  assert.equal(kind({ targetDate: "2027-03-01T00:00:00.000Z" }), "on-track");
  assert.equal(kind({ datedOpenTasks: 1 }), "on-track");
});

test("the verdict follows dates first, then the owner's status", () => {
  assert.equal(kind({ targetDate: "2026-12-01", datedOpenTasks: 2 }), "not-on-track");
  assert.equal(kind({ lateDates: 1, status: "on-track", datedOpenTasks: 2 }), "not-on-track");
  assert.equal(kind({ lateTasks: 1, datedOpenTasks: 1 }), "at-risk");
  assert.equal(kind({ status: "at-risk", targetDate: "2027-03-01" }), "at-risk");
  assert.equal(kind({ status: "paused", lateDates: 4 }), "paused");
  // A finished Project whose date has passed is simply finished.
  const complete = trackStanding({ ...BASE, status: "complete", targetDate: "2026-12-01" });
  assert.equal(complete.kind, "complete");
  assert.equal(complete.targetPassed, false);
  assert.equal(kind({ openTasks: 0, targetDate: "2027-03-01" }), "no-open-work");
});

test("every verdict has plain words for both screens", () => {
  const facts: Partial<TrackFacts>[] = [
    {}, { targetDate: "2027-03-01" }, { targetDate: "2026-12-01" }, { lateTasks: 1 }, { openTasks: 0 }, { status: "paused" }, { status: "complete" },
  ];
  for (const f of facts) {
    const v = trackStanding({ ...BASE, ...f });
    assert.match(v.sentence, /^[A-Z].*\.$/);
    assert.doesNotMatch(`${v.sentence}${v.short}`, /!|milestone/i);
    assert.equal(v.short.endsWith("."), false);
  }
});

// ── Home chip and Analytics, from the same Project ─────────────────────────

type Task = { title: string; dueIn: number | null; isMilestone?: boolean; done?: boolean };
type Project = { tasks: readonly Task[]; targetIn: number; status?: ProjectStatus };

function analyticsSays({ tasks, targetIn, status = null }: Project): string {
  const analytics = computeProjectAnalytics({
    tasks: tasks.map((task, index) => ({
      id: `t-${index}`, title: task.title, columnKey: task.done ? "done" : "todo", done: !!task.done, archived: false, priority: "p2", assigneeIds: [],
      createdAt: NOW - 40 * DAY, completedAt: task.done ? NOW - 2 * DAY : null,
      dueAt: task.dueIn === null ? null : NOW + task.dueIn * DAY,
      isMilestone: task.isMilestone,
    })),
    columns: [{ key: "todo", name: "To do", isDone: false, tone: "neutral" }, { key: "done", name: "Done", isDone: true, tone: "neutral" }],
    people: [], now: NOW, timeZone: "UTC", range: "12w",
  });
  return answerText(answerQuestion("shape", analytics, { kind: "one", standing: { status, targetDate: iso(targetIn) } }));
}

function homeLaunch({ tasks, targetIn, status = null }: Project): LaunchView {
  const open = tasks.filter((t) => !t.done);
  const fact: HomeLaunchFact = {
    id: "p-1", name: "Harbour Cafe opening", href: "/app/timeline", tasksHref: "/app/tasks",
    start: iso(-40), target: iso(targetIn),
    total: tasks.length, complete: tasks.length - open.length, completions: [],
    milestones: tasks.filter((t) => t.isMilestone && t.dueIn !== null).map((t) => ({ title: t.title, date: iso(t.dueIn!), done: !!t.done })),
    dueThisWeek: 0,
    status,
    lateTasks: open.filter((t) => t.dueIn !== null && t.dueIn < 0).length,
  };
  const home = buildHomeBento({
    now: NOW, timeZone: "UTC", firstName: null, hasProjects: true, launches: [fact], completions: [], dueThisWeek: 0,
    openTasks: open.length, activeProjects: 1, finishedProjects: 0, filesThisMonth: 0, messages: null,
  });
  assert.equal(home.launches.length, 1);
  return home.launches[0]!;
}

const homeSays = (project: Project): string => launchStatus(homeLaunch(project));

test("Home chip and Analytics agree, including target date with no dated task", () => {
  const onTrack = /^On track so far\./;
  const cases: ReadonlyArray<readonly [string, Project, RegExp, RegExp]> = [
    // Half the work done at the halfway point, so the pace does not speak.
    ["target date, no dated task", { tasks: [{ title: "Book the band", dueIn: null }, { title: "Paint", dueIn: null, done: true }], targetIn: 40 }, /^On track/, onTrack],
    ["a date ahead", { tasks: [{ title: "Soft opening", dueIn: 9, isMilestone: true }, { title: "Paint", dueIn: null, done: true }], targetIn: 40 }, /^On track/, onTrack],
    ["a late date", { tasks: [{ title: "Soft opening", dueIn: -3, isMilestone: true }, { title: "Paint", dueIn: null, done: true }], targetIn: 40 }, /^Not on track$/, /^Not on track\./],
    ["a late task", { tasks: [{ title: "Order chairs", dueIn: -3 }, { title: "Paint", dueIn: null, done: true }], targetIn: 40 }, /^At risk$/, /^At risk\./],
    ["marked at risk", { tasks: [{ title: "Order chairs", dueIn: 5 }, { title: "Paint", dueIn: null, done: true }], targetIn: 40, status: "at-risk" }, /^At risk$/, /^At risk\./],
    ["paused", { tasks: [{ title: "Order chairs", dueIn: 5 }, { title: "Paint", dueIn: null, done: true }], targetIn: 40, status: "paused" }, /^Paused$/, /^This project is paused\./],
    ["all done", { tasks: [{ title: "Paint", dueIn: null, done: true }], targetIn: 40 }, /^No open work$/, /^There is no open work to judge this by\./],
  ];
  for (const [name, project, home, analytics] of cases) {
    assert.match(homeSays(project), home, `Home: ${name}`);
    assert.match(analyticsSays(project), analytics, `Analytics: ${name}`);
  }
});

test("Home never says on track when the verdict does not, however far ahead the tasks are", () => {
  const project: Project = {
    tasks: [{ title: "Soft opening", dueIn: -3, isMilestone: true }, ...Array.from({ length: 8 }, (_, i) => ({ title: `Done ${i}`, dueIn: null, done: true }))],
    targetIn: 40,
  };
  assert.equal(homeSays(project), "Not on track");
});

test("on track, Home still reports the pace", () => {
  const behind: Project = { tasks: Array.from({ length: 6 }, (_, i) => ({ title: `Task ${i}`, dueIn: null })), targetIn: 40 };
  assert.match(homeSays(behind), /^3 tasks behind plan$/);
  const ahead: Project = { tasks: [{ title: "Last one", dueIn: null }, ...Array.from({ length: 5 }, (_, i) => ({ title: `Done ${i}`, dueIn: null, done: true }))], targetIn: 40 };
  assert.match(homeSays(ahead), /^On track · 2 tasks ahead$/);
});

test("Analytics judges by the Project's one list of dates when it is given their late count", () => {
  // "Send invitations" was added on the Timeline for last week: it is not a Tasks milestone.
  const tasks = [{ title: "Order chairs", dueIn: 5 }, { title: "Paint", dueIn: null, done: true }].map((task, index) => ({
    id: `t-${index}`, title: task.title, columnKey: task.done ? "done" : "todo", done: !!task.done, archived: false, priority: "p2" as const, assigneeIds: [],
    createdAt: NOW - 40 * DAY, completedAt: task.done ? NOW - 2 * DAY : null, dueAt: task.dueIn === null ? null : NOW + task.dueIn * DAY, isMilestone: false,
  }));
  const analytics = computeProjectAnalytics({
    tasks,
    columns: [{ key: "todo", name: "To do", isDone: false, tone: "neutral" }, { key: "done", name: "Done", isDone: true, tone: "neutral" }],
    people: [], now: NOW, timeZone: "UTC", range: "12w",
  });
  const says = (lateDates?: number) =>
    answerText(answerQuestion("shape", analytics, { kind: "one", standing: { status: null, targetDate: iso(40), ...(lateDates === undefined ? {} : { lateDates }) } }));
  assert.match(says(1), /^Not on track\./);
  // A late Tasks milestone the owner marked done on the Timeline is no longer late.
  assert.match(says(0), /^On track so far\./);
  assert.match(says(), /^On track so far\./);
});

test("the Home chip is never drawn calm when it says at risk, not on track or behind plan", () => {
  const done = { title: "Paint", dueIn: null, done: true };
  const tone = (project: Project) => launchStatusTone(homeLaunch(project));
  assert.equal(tone({ tasks: [{ title: "Soft opening", dueIn: -3, isMilestone: true }, done], targetIn: 40 }), "late");
  assert.equal(tone({ tasks: [{ title: "Order chairs", dueIn: -3 }, done], targetIn: 40 }), "risk");
  assert.equal(tone({ tasks: [{ title: "Order chairs", dueIn: 5 }, done], targetIn: 40, status: "at-risk" }), "risk");
  assert.equal(tone({ tasks: Array.from({ length: 6 }, (_, i) => ({ title: `Task ${i}`, dueIn: null })), targetIn: 40 }), "behind");
  // Calm words keep the calm chip, even when the pace alone would be behind.
  assert.equal(tone({ tasks: [{ title: "Soft opening", dueIn: 9, isMilestone: true }, done], targetIn: 40 }), null);
  assert.equal(tone({ tasks: Array.from({ length: 6 }, (_, i) => ({ title: `Task ${i}`, dueIn: null })), targetIn: 40, status: "paused" }), null);
});

test("the launch card draws that tone with the tokens the card already has", () => {
  const read = (relative: string) => readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");
  const card = read("../../components/app/home/bento/launch-card.tsx");
  assert.match(card, /data-status-tone=\{launchStatusTone\(launch\) \?\? undefined\}/);
  assert.doesNotMatch(card, /data-behind/);
  const css = read("../../components/app/home/bento/home-bento.module.css");
  const rule = css.match(/\.status\[data-status-tone\] \{([^}]*)\}/)?.[1] ?? "";
  assert.match(rule, /color: var\(--hb-warn-ink\);/);
  assert.match(rule, /background: var\(--hb-warn\);/);
  assert.doesNotMatch(css, /\.status\[data-behind\]/);
});

test("a partial read of the dates claims neither late nor on track, but keeps what is known", () => {
  assert.equal(kind({ datesPartial: true, lateDates: 2, datedOpenTasks: 2 }), "dates-missing");
  assert.equal(kind({ datesPartial: true, status: "on-track", datedOpenTasks: 2 }), "dates-missing");
  assert.equal(kind({ datesPartial: true, lateTasks: 1, datedOpenTasks: 2 }), "at-risk");
  assert.equal(kind({ datesPartial: true, status: "paused" }), "paused");
  assert.equal(kind({ datesPartial: true, targetDate: "2020-01-01" }), "not-on-track");
});

test("Home passes its partial read on to the chip", () => {
  const source = readFileSync("src/server/home/home-bento-read.ts", "utf8");
  assert.match(source, /facts\.lateTasks\.get\(row\.id\) \?\? 0 : undefined, datesPartial\)/);
  assert.match(source, /\.\.\.\(datesPartial \? \{ datesPartial \} : \{\}\)/);
});
