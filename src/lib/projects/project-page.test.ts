import { test } from "node:test";
import assert from "node:assert/strict";
import {
  countdownWords,
  doneLine,
  projectCounts,
  projectPhase,
  projectPlan,
  projectRoleLabel,
  railWindow,
  shortDate,
} from "@/lib/projects/project-page";
import { countDates } from "@/lib/dates/date-count";

const TODAY = "2026-12-11";

const m = (id: string, date: string, done = false) => ({ id, title: `Milestone ${id}`, date, done });

test("marks follow Master 4: done, passed, next and upcoming", () => {
  const plan = projectPlan(
    [m("c", "2027-01-20"), m("a", "2026-11-02", true), m("b", "2026-12-01"), m("d", "2026-12-18"), m("e", "2027-03-01")],
    TODAY,
  );
  assert.deepEqual(plan.marks.map((mark) => [mark.id, mark.state]), [
    ["a", "done"],
    ["b", "passed"],
    ["d", "next"],
    ["c", "upcoming"],
    ["e", "upcoming"],
  ]);
  assert.equal(plan.nextIndex, 2);
  assert.deepEqual(plan.counts, { total: 5, done: 1, passed: 1, toCome: 3 });
  assert.equal(plan.next?.id, "d");
  assert.equal(plan.next?.days, 7);
  assert.equal(plan.next?.countdown, "in 7 days");
  assert.equal(plan.next?.dateLabel, "Fri 18 Dec");
  assert.equal(plan.known, true);
});

test("counts equal countDates for one fixture", () => {
  // The same five dates the Master 4 model test counts, plus rows with no day.
  const rows = [
    m("a", "2026-01-10", true),
    m("b", "2026-03-01"),
    m("c", "2026-08-01"),
    m("d", "2026-09-05"),
    m("e", "2026-10-03"),
    m("f", ""),
    m("g", "soon", true),
  ];
  const plan = projectPlan(rows, "2026-07-16");
  assert.deepEqual(plan.counts, countDates(rows, "2026-07-16"));
  assert.deepEqual(plan.counts, { total: 5, done: 1, passed: 1, toCome: 3 });
});

test("a milestone dated today is today, and a done one is never next", () => {
  const plan = projectPlan([m("x", TODAY, true), m("y", TODAY), m("z", "2026-12-12")], TODAY);
  assert.deepEqual(plan.marks.map((mark) => mark.state), ["done", "today", "upcoming"]);
  assert.equal(plan.next?.countdown, "Today");
});

test("nothing ahead means no next milestone, and a failed read is not an empty plan", () => {
  const behind = projectPlan([m("a", "2026-10-01", true), m("b", "2026-11-01")], TODAY);
  assert.equal(behind.next, null);
  assert.equal(behind.nextIndex, -1);
  const unknown = projectPlan(undefined, TODAY);
  assert.equal(unknown.known, false);
  assert.equal(unknown.marks.length, 0);
  assert.equal(projectPlan([], TODAY).known, true);
});

test("undated or malformed rows stay off the rail", () => {
  const plan = projectPlan([m("a", ""), m("b", "soon"), m("c", "2026-12-20T00:00:00.000Z")], TODAY);
  assert.deepEqual(plan.marks.map((mark) => [mark.id, mark.date]), [["c", "2026-12-20"]]);
});

test("the rail keeps the next milestone in view with a little before it", () => {
  const marks = Array.from({ length: 10 }, (_, i) => m(String(i), `2027-01-${String(i + 10).padStart(2, "0")}`));
  const plan = projectPlan(marks, "2027-01-15");
  assert.equal(plan.next?.id, "5");
  const window = railWindow(plan, 6);
  assert.deepEqual(window.marks.map((mark) => mark.id), ["3", "4", "5", "6", "7", "8"]);
  assert.equal(window.before, 3);
  assert.equal(window.after, 1);
  // Short plans show whole.
  assert.equal(railWindow(projectPlan(marks.slice(0, 4), TODAY), 6).marks.length, 4);
  // All behind: the last stretch.
  const behind = railWindow(projectPlan(marks, "2027-02-01"), 6);
  assert.deepEqual(behind.marks.map((mark) => mark.id), ["4", "5", "6", "7", "8", "9"]);
  assert.equal(behind.after, 0);
});

test("phase: empty, active, ready to wrap, wrapped", () => {
  assert.equal(projectPhase({ total: 0, complete: 0, status: null, milestones: 0 }), "empty");
  assert.equal(projectPhase({ total: 0, complete: 0, status: null, milestones: 2 }), "active");
  assert.equal(projectPhase({ total: 5, complete: 3, status: "on-track", milestones: 0 }), "active");
  assert.equal(projectPhase({ total: 5, complete: 5, status: "on-track", milestones: 0 }), "ready-to-wrap");
  assert.equal(projectPhase({ total: 5, complete: 5, status: null, milestones: 0 }), "ready-to-wrap");
  assert.equal(projectPhase({ total: 5, complete: 5, status: "complete", milestones: 0 }), "wrapped");
  assert.equal(projectPhase({ total: 0, complete: 0, status: "complete", milestones: 0 }), "wrapped");
});

test("counts never go negative or over, and say the role once", () => {
  assert.deepEqual(projectCounts({ total: 5, complete: 3, overdue: 9 }), { open: 2, late: 2, done: 3, total: 5 });
  assert.deepEqual(projectCounts({ total: 0, complete: 0, overdue: 0 }), { open: 0, late: 0, done: 0, total: 0 });
  assert.equal(doneLine(projectCounts({ total: 5, complete: 5, overdue: 0 })), "All 5 done");
  assert.equal(doneLine(projectCounts({ total: 5, complete: 2, overdue: 0 })), "2 of 5 done");
  assert.equal(doneLine(projectCounts({ total: 0, complete: 0, overdue: 0 })), "No tasks yet");
  assert.equal(projectRoleLabel("primary-owner"), "You own this");
  assert.equal(projectRoleLabel("owner"), "You co-own this");
  assert.equal(projectRoleLabel("member"), "You’re a member");
  assert.equal(projectRoleLabel(null), null);
});

test("dates and countdowns read plainly", () => {
  assert.equal(shortDate("2026-10-18", TODAY), "18 Oct");
  assert.equal(shortDate("2027-01-03", TODAY), "3 Jan 2027");
  assert.equal(countdownWords(1), "Tomorrow");
  assert.equal(countdownWords(-1), "1 day late");
  assert.equal(countdownWords(-4), "4 days late");
});
