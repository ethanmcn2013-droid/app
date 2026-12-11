import { test } from "node:test";
import assert from "node:assert/strict";
import { answerQuestion, answerText } from "@/lib/projects/project-analytics-questions";
import { buildWall } from "@/lib/projects/project-analytics-wall";
import { buildConsole, type ConsoleProjectInput } from "@/lib/projects/project-console";
import { FORMER_MEMBERS_ID, computeProjectAnalytics, mostInClause, type ProjectAnalytics } from "@/lib/projects/project-analytics";
import type { ProjectStatus } from "@/lib/projects/project-hub";

/**
 * "Which projects are in the worst shape?" across every project, and the
 * plural and tie wording beside it. Invented Projects only.
 */

const TODAY = "2026-12-10";

function input(
  id: string,
  name: string,
  opts: {
    status?: ProjectStatus;
    target?: string | null;
    complete?: number;
    total?: number;
    late?: number;
    bigDate?: { title: string; date: string } | null;
    doneThisWeek?: number;
  } = {},
): ConsoleProjectInput {
  const total = opts.total ?? 4;
  const complete = opts.complete ?? 1;
  return {
    id,
    name,
    role: "primary-owner",
    selectable: true,
    blockedReason: null,
    openCount: total - complete,
    stats: { status: opts.status ?? null, targetDate: opts.target ?? null, purpose: null, complete, total, overdue: opts.late ?? 0 },
    facts: {
      lead: null,
      nextDate: opts.bigDate ?? null,
      oldestLate: null,
      nudge: null,
      doneByDay: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, opts.doneThisWeek ?? 0],
    },
  };
}

// The shape answer reads only the wall; the analytics argument is unused.
const NO_ANALYTICS = {} as ProjectAnalytics;

function shape(projects: ConsoleProjectInput[]): string {
  return answerText(answerQuestion("shape", NO_ANALYTICS, { kind: "all", wall: buildWall(projects, TODAY) }));
}

test("a project whose big date has passed is not reported as fine above a row drawn late", () => {
  const text = shape([
    input("p-harbour", "Harbour gala", { late: 2, bigDate: { title: "Venue walk-through", date: "2026-11-20" } }),
    input("p-orchard", "Orchard menu", { late: 1, bigDate: { title: "Tasting", date: "2026-11-20" } }),
    input("p-loft", "Loft refit", { late: 2 }),
    input("p-quiet", "Quiet project"),
  ]);
  assert.doesNotMatch(text, /None of the/);
  assert.match(text, /^2 of 4 active projects need a look\./);
  assert.match(text, /Harbour gala is 20 days late on a big date \(Venue walk-through · Fri 20 Nov\) with 2 late/);
  assert.match(text, /Orchard menu is 20 days late on a big date \(Tasting · Fri 20 Nov\) with 1 late/);
});

test("the headline counts the same rows the wall draws late", () => {
  const projects = [
    input("p-harbour", "Harbour gala", { bigDate: { title: "Walk-through", date: "2026-11-20" } }),
    input("p-loft", "Loft refit", { status: "at-risk" }),
    input("p-quiet", "Quiet project", { bigDate: { title: "Launch", date: "2026-12-20" } }),
  ];
  const wall = buildWall(projects, TODAY);
  const drawnLate = wall.cards.filter((card) => card.tone !== "calm" || card.next?.late).length;
  assert.equal(drawnLate, 2);
  assert.match(shape(projects), /^2 of 3 active projects need a look\./);
});

test("with nothing at risk and no date passed it still says none", () => {
  const text = shape([
    input("p-a", "Alder", { bigDate: { title: "Launch", date: "2026-12-24" } }),
    input("p-b", "Birch"),
  ]);
  assert.match(text, /^None of the 2 active projects is marked at risk or past a date\. Nothing is late in any of them\.$/);
});

test("a tie for most late tasks names every leader instead of crowning one", () => {
  const text = shape([
    input("p-personal", "Errands", { late: 2 }),
    input("p-release", "Spring release", { late: 2 }),
    input("p-other", "Website copy", { late: 1 }),
  ]);
  assert.match(text, /5 tasks are late across them, most in Errands and Spring release, 2 each\./);
  assert.doesNotMatch(text, /most in Errands \(2\)/);
});

test("a single leader keeps the short form", () => {
  const text = shape([input("p-a", "Alder", { late: 3 }), input("p-b", "Birch", { late: 1 })]);
  assert.match(text, /4 tasks are late across them, most in Alder \(3\)\./);
});

test("mostInClause wording", () => {
  assert.equal(mostInClause([{ name: "A", count: 3 }, { name: "B", count: 1 }]), ", most in A (3)");
  assert.equal(mostInClause([{ name: "B", count: 2 }, { name: "A", count: 2 }, { name: "C", count: 1 }]), ", most in A and B, 2 each");
  assert.equal(mostInClause([{ name: "A", count: 1 }, { name: "B", count: 1 }, { name: "C", count: 0 }]), ", 1 each in A and B");
  assert.equal(mostInClause([{ name: "A", count: 1 }, { name: "B", count: 1 }, { name: "C", count: 1 }, { name: "D", count: 1 }]), "");
  assert.equal(mostInClause([{ name: "A", count: 5 }]), "");
  assert.equal(mostInClause([{ name: "A", count: 0 }, { name: "B", count: 0 }]), "");
});

test("the wall's week line names a tie honestly", () => {
  const wall = buildWall([
    input("p-a", "Alder", { doneThisWeek: 2 }),
    input("p-b", "Birch", { doneThisWeek: 2 }),
  ], TODAY);
  assert.equal(wall.weekLine, "4 tasks finished across these projects in the last 7 days, 2 each in Alder and Birch. The week before: 0.");
});

test("the Projects console drops 'most in' on a tie", () => {
  const model = buildConsole([
    input("p-a", "Alder", { doneThisWeek: 2 }),
    input("p-b", "Birch", { doneThisWeek: 2 }),
  ], TODAY);
  assert.equal(model.cards.week?.busiest, null);
});

test("one open task is singular", () => {
  const model = buildConsole([input("p-a", "Alder", { complete: 3, total: 4 })], TODAY);
  const row = model.rows[0]!;
  assert.equal(row.markLabel, "1 task open");
  // The line under the name leaves the count to the Done cell (live QA P7).
  assert.match(row.sub, /^No status set/);
  assert.equal(row.done.caption, "1 still open");
  const many = buildConsole([input("p-b", "Birch", { complete: 1, total: 4 })], TODAY).rows[0]!;
  assert.equal(many.markLabel, "3 tasks open");
});

test("people who have left share one row and are named once in a sentence", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const day = 86_400_000;
  const task = (id: string, assigneeIds: string[], dueAt: number | null) => ({
    id,
    title: id,
    columnKey: "todo",
    done: false,
    archived: false,
    priority: "p2" as const,
    assigneeIds,
    createdAt: now - 30 * day,
    completedAt: null,
    dueAt,
  });
  const a = computeProjectAnalytics({
    tasks: [
      task("Book the florist", ["gone-1", "gone-2"], now - 20 * day),
      task("Seat plan", ["gone-3"], now - 2 * day),
      task("Menu cards", ["aoife"], now + 3 * day),
      task("Ceremony music", ["aoife"], null),
    ],
    columns: [
      { key: "todo", name: "To do", isDone: false, tone: "neutral" },
      { key: "done", name: "Done", isDone: true, tone: "done" },
    ],
    people: [{ id: "aoife", name: "Aoife Kelly" }],
    now,
    timeZone: "UTC",
    range: "4w",
  });
  const former = a.people.filter((person) => person.id === FORMER_MEMBERS_ID);
  assert.equal(former.length, 1);
  assert.equal(former[0]!.name, "People who have left");
  assert.equal(former[0]!.open, 2, "a task held by two people who left counts once");
  assert.equal(a.people[0]!.name, "Aoife Kelly", "named people come first");

  assert.deepEqual(a.late[0]!.owners, ["2 former members"]);
  const late = answerText(answerQuestion("late", a));
  assert.doesNotMatch(late, /Former member and Former member/);
  const who = answerText(answerQuestion("who", a));
  assert.match(who, /^Aoife Kelly holds the most: 2 of the 4 open tasks/);
  assert.match(who, /2 are still with people who have left/);
});
