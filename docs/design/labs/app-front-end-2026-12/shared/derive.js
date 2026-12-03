/*
 * The one accessor (window.Lab.derive). Every count, state and sentence a view
 * shows comes from here, read live from Lab.world, so no two screens can
 * disagree about the same fact. Views never count, filter by date or compare
 * days themselves.
 *
 * Dates are local calendar days ('YYYY-MM-DD') on the pinned clock
 * (Lab.world.today, Thursday 16 July 2026, 09:10, Europe/Dublin). Day maths is
 * done on UTC midnights so no daylight-saving change can move a day.
 *
 * Classic script. Load after shared/world.js.
 */
(function (root) {
  "use strict";
  var Lab = (root.Lab = root.Lab || {});
  var DAY = 86400000;
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var STATUS_ORDER = ["todo", "doing", "check", "waiting", "done"];

  function W() {
    if (!Lab.world) throw new Error("Lab.derive needs shared/world.js loaded first.");
    return Lab.world;
  }

  // ── Calendar days ─────────────────────────────────────────────────────────
  function ms(day) {
    return Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10));
  }
  function iso(t) {
    return new Date(t).toISOString().slice(0, 10);
  }
  function today() {
    return W().today.slice(0, 10);
  }
  function nowTime() {
    return W().today.slice(11, 16);
  }
  function daysBetween(a, b) {
    return Math.round((ms(b) - ms(a)) / DAY);
  }
  function addDays(day, n) {
    return iso(ms(day) + n * DAY);
  }
  /** Monday is 0, Sunday is 6. */
  function weekdayIndex(day) {
    return (new Date(ms(day)).getUTCDay() + 6) % 7;
  }
  function weekStart(day) {
    return addDays(day, -weekdayIndex(day));
  }
  function isDay(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && iso(ms(value)) === value;
  }
  function daysFromToday(day) {
    return daysBetween(today(), day);
  }

  function parts(day) {
    var d = new Date(ms(day));
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() };
  }
  var format = {
    /** "Saturday 3 October 2026" */
    long: function (day) { var p = parts(day); return DAYS[p.w] + " " + p.d + " " + MONTHS[p.m] + " " + p.y; },
    /** "Thursday 16 July" */
    longDay: function (day) { var p = parts(day); return DAYS[p.w] + " " + p.d + " " + MONTHS[p.m]; },
    /** "Sat 3 Oct", with the year added when it is not this year */
    short: function (day) { var p = parts(day); return DY[p.w] + " " + p.d + " " + MON[p.m] + (p.y !== parts(today()).y ? " " + p.y : ""); },
    /** "3 Oct" */
    dm: function (day) { var p = parts(day); return p.d + " " + MON[p.m]; },
    /** "3 October 2026" */
    dmy: function (day) { var p = parts(day); return p.d + " " + MONTHS[p.m] + " " + p.y; },
    weekday: function (day) { return DAYS[parts(day).w]; },
    month: function (day) { return MONTHS[parts(day).m]; },
    /** "14:00" to "2pm", "12:30" to "12:30pm" (Master 4's time words) */
    time: function (hhmm) {
      if (!hhmm) return "";
      var a = String(hhmm).split(":").map(Number);
      var h = a[0] || 0;
      var mi = a[1] || 0;
      var ap = h >= 12 ? "pm" : "am";
      h = h % 12;
      if (h === 0) h = 12;
      return h + (mi ? ":" + (mi < 10 ? "0" : "") + mi : "") + ap;
    },
    /** "today", "tomorrow", "yesterday", "in 8 days", "3 days ago" */
    relative: function (day) {
      var n = daysFromToday(day);
      if (n === 0) return "today";
      if (n === 1) return "tomorrow";
      if (n === -1) return "yesterday";
      return n > 0 ? "in " + n + " days" : -n + " days ago";
    },
  };

  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : many || one + "s");
  }

  // ── People and workspaces ─────────────────────────────────────────────────
  function person(id) {
    return W().people.filter(function (p) { return p.id === id; })[0] || null;
  }
  function me() {
    return person(W().me);
  }
  function colleagues() {
    return W().people.filter(function (p) { return p.id !== W().me; });
  }
  /** Colleagues online now (the reader is not counted). */
  function online() {
    return colleagues().filter(function (p) { return p.online; });
  }
  function workspace() {
    var id = W().workspace;
    return W().workspaces.filter(function (w) { return w.id === id; })[0];
  }
  function workspaces() {
    return W().workspaces.slice();
  }
  function greeting() {
    var h = +nowTime().slice(0, 2);
    var word = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
    return word + ", " + me().name.split(" ")[0];
  }

  // ── Projects and milestones ───────────────────────────────────────────────
  function project(id) {
    if (id && typeof id === "object") return id;
    return W().projects.filter(function (p) { return p.id === id; })[0] || null;
  }
  /** Every project, active first in world order, the wrapped one last. */
  function projects() {
    return activeProjects().concat(wrappedProjects());
  }
  function activeProjects() {
    return W().projects.filter(function (p) { return !p.wrapped; });
  }
  function wrappedProjects() {
    return W().projects.filter(function (p) { return p.wrapped; });
  }
  function pinned() {
    return W().projects.filter(function (p) { return p.pinned; });
  }

  /** The milestones a view draws: cancelled ones dropped, in date order. */
  function milestones(p) {
    p = project(p);
    return p.milestones
      .filter(function (m) { return !m.cancelled; })
      .slice()
      .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  /** The world project that holds a milestone (when a caller passes none). */
  function projectOf(m) {
    var hit = W().projects.filter(function (p) { return p.milestones.indexOf(m) >= 0 || p.milestones.some(function (x) { return x.id === m.id; }); })[0];
    if (!hit) throw new Error("Lab.derive.milestoneState(milestone, project): pass the project; this milestone is not in Lab.world.");
    return hit;
  }
  /** Milestones that are not going ahead (Mara & Finn's hotel shortlist). */
  function cancelledMilestones(p) {
    return project(p).milestones.filter(function (m) { return m.cancelled; });
  }
  function milestone(p, id) {
    return project(p).milestones.filter(function (m) { return m.id === id; })[0] || null;
  }
  function finalMilestone(p) {
    var list = milestones(p);
    return list.filter(function (m) { return m.final; })[0] || list[list.length - 1] || null;
  }
  /** Master 4: next is the first milestone not done whose date is today or later. */
  function nextMilestone(p) {
    var t = today();
    return milestones(p).filter(function (m) { return !m.done && m.date >= t; })[0] || null;
  }

  /**
   * Master 4's marks (reference/master4/M4-Core.dc.html), for a coordinator
   * who also ticks milestones off:
   * - final: the last date (flag). finalNext when it is the next one (indigo
   *   ring with a flag), finalDone once done or past (filled ink).
   * - passed: a deadline gone by. Master 4 greys a "for you" date once its day
   *   has passed ("Deadline passed", grey, no tick); a coordinator's milestone
   *   whose day passed without a tick reads the same way.
   * - done: ticked (14px grey with a tick).
   * - next: the first not done whose date is today or later (indigo ring and dot).
   * - forYou: a guest action still ahead (ink ring with a flag above).
   * - upcoming: everything else ahead (12px ring).
   * Cancelled milestones are never drawn; they return "cancelled".
   */
  function milestoneState(m, p) {
    p = p ? project(p) : projectOf(m);
    if (m.cancelled) return "cancelled";
    var t = today();
    var past = m.date < t;
    var next = nextMilestone(p);
    var isNext = !!next && next.id === m.id;
    if (finalMilestone(p) === m || m.final) {
      if (m.done || past) return "finalDone";
      return isNext ? "finalNext" : "final";
    }
    if (m.forYou && past) return "passed";
    if (m.done) return "done";
    if (past) return "passed";
    if (isNext) return "next";
    if (m.forYou) return "forYou";
    return "upcoming";
  }
  /** Master 4's status words. `owner` uses the coordinator's "For guests". */
  function milestoneStatus(m, p, owner) {
    var s = milestoneState(m, p);
    if (s === "next" || s === "finalNext") return m.date === today() ? "Today" : "Next";
    if (s === "done" || s === "finalDone") return "Done";
    if (s === "passed") return "Deadline passed";
    if (s === "forYou") return owner === false ? "For you" : "For guests";
    if (s === "cancelled") return "Not going ahead";
    return "Upcoming";
  }
  /** Each drawn milestone with its state, days away and label: what a rail needs. */
  function rail(p) {
    p = project(p);
    return milestones(p).map(function (m) {
      return { milestone: m, state: milestoneState(m, p), status: milestoneStatus(m, p), days: daysFromToday(m.date), when: format.relative(m.date) };
    });
  }
  /** How many drawn milestones are done (ticked, or a final that has happened). */
  function milestoneProgress(p) {
    var r = rail(p);
    var done = r.filter(function (x) { return x.state === "done" || x.state === "finalDone"; }).length;
    return { done: done, total: r.length, label: done + " of " + r.length + " milestones done" };
  }

  /** The countdown to a project's final milestone (Master 4's hero). */
  function countdown(p) {
    p = project(p);
    var f = finalMilestone(p);
    var days = daysFromToday(f.date);
    var label;
    if (days < 0) label = "Wrapped " + format.relative(f.date);
    else if (days === 0) label = "Today";
    else if (days === 1) label = "Tomorrow";
    else label = days + " days away";
    return {
      days: days,
      label: label,
      numeral: days > 0 ? String(days) : days === 0 ? "Today" : "",
      unit: days === 1 ? "day until" : days > 1 ? "days until" : days === 0 ? "is" : "",
      noun: p.dayNoun,
      sentence: days > 1 ? days + " days until " + p.dayNoun + "." : days === 1 ? "1 day until " + p.dayNoun + "." : days === 0 ? "Today is " + p.dayNoun + "." : cap(p.dayNoun) + " was " + format.long(f.date) + ".",
      date: f.date,
      dateLabel: format.long(f.date),
      weekday: format.weekday(f.date),
      time: f.time || p.time || null,
      timeLabel: format.time(f.time || p.time),
      place: p.place,
      past: days < 0,
      lastDays: days >= 0 && days <= 1,
      milestone: f,
    };
  }
  function cap(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ── Tasks ─────────────────────────────────────────────────────────────────
  function isOpen(task) {
    return task.status !== "done";
  }
  function isLate(task) {
    return isOpen(task) && !!task.due && task.due < today();
  }
  /** Tasks, optionally filtered: { projectId, status, assignee, open }. */
  function tasks(filter) {
    filter = filter || {};
    return W().tasks.filter(function (t) {
      if (filter.projectId && t.projectId !== filter.projectId) return false;
      if (filter.status && t.status !== filter.status) return false;
      if (filter.assignee && t.assignee !== filter.assignee) return false;
      if (filter.open === true && !isOpen(t)) return false;
      if (filter.open === false && isOpen(t)) return false;
      return true;
    });
  }
  function task(id) {
    return W().tasks.filter(function (t) { return t.id === id; })[0] || null;
  }
  function byDue(a, b) {
    return (a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : 0;
  }
  /** Open tasks whose due day is before today, most overdue first. */
  function lateTasks(projectId) {
    return onActive(tasks({ projectId: projectId }), projectId).filter(isLate).sort(byDue);
  }
  function waitingTasks(projectId) {
    return onActive(tasks({ projectId: projectId, status: "waiting" }), projectId).sort(byDue);
  }
  /** Without a project, workspace-wide lists hold active projects only (as Open does). */
  function onActive(list, projectId) {
    if (projectId) return list;
    var active = activeIds();
    return list.filter(function (t) { return active[t.projectId]; });
  }
  /**
   * Due this week: open tasks due from today to Sunday. Late tasks are counted
   * once, as late, never twice.
   */
  function dueThisWeek(projectId) {
    var t = today();
    var sunday = addDays(weekStart(t), 6);
    return onActive(tasks({ projectId: projectId, open: true }), projectId).filter(function (x) { return x.due && x.due >= t && x.due <= sunday; }).sort(byDue);
  }
  /** Done this week: tasks moved to Done from Monday to today. The board says the same. */
  function doneThisWeek(projectId) {
    var monday = weekStart(today());
    return tasks({ projectId: projectId, status: "done" }).filter(function (x) { return x.doneOn && x.doneOn >= monday && x.doneOn <= today(); });
  }
  function activeIds() {
    var map = {};
    activeProjects().forEach(function (p) { map[p.id] = true; });
    return map;
  }
  /** "Due today", "Due tomorrow", "2 days late", "Due Fri 24 Jul", "Done 14 Jul". */
  function dueLabel(t) {
    if (t.status === "done") return t.doneOn ? "Done " + format.dm(t.doneOn) : "Done";
    if (!t.due) return "";
    var n = daysFromToday(t.due);
    if (n === 0) return "Due today";
    if (n === 1) return "Due tomorrow";
    if (n < 0) return plural(-n, "day") + " late";
    return "Due " + format.short(t.due);
  }

  // ── Columns and progress ──────────────────────────────────────────────────
  function boardColumns() {
    return W().boardColumns.slice();
  }
  function columnName(status) {
    var c = W().boardColumns.filter(function (x) { return x.status === status; })[0];
    return c ? c.name : status;
  }
  /** { done, total, byStatus: { todo, doing, check, waiting, done } } */
  function progress(p) {
    p = project(p);
    var list = tasks({ projectId: p.id });
    var by = {};
    STATUS_ORDER.forEach(function (s) { by[s] = 0; });
    list.forEach(function (t) { by[t.status] += 1; });
    return { done: by.done, total: list.length, left: list.length - by.done, pct: list.length ? Math.round((by.done / list.length) * 100) : 0, byStatus: by };
  }
  /** The Tasks board's header: "5 of 13 done · 8 to go", split in the board's column order. */
  function boardProgress(projectId) {
    var pr = progress(projectId);
    return {
      done: pr.done,
      total: pr.total,
      left: pr.left,
      pct: pr.pct,
      byStatus: boardColumns().map(function (c) {
        return { status: c.status, key: c.key, name: c.name, count: pr.byStatus[c.status] };
      }),
      label: pr.done + " of " + pr.total + " done · " + pr.left + " to go",
    };
  }

  /**
   * Standing, derived, never typed. The rule:
   * - off track: three or more late tasks, or late tasks and a passed
   *   milestone together, or two or more passed milestones;
   * - at risk: any late task or any passed milestone;
   * - on track: nothing late and no milestone passed.
   * A passed milestone is the coordinator's own date gone by without a tick;
   * a guest's "for you" deadline that has passed does not count against the team.
   * A wrapped project has no standing ("wrapped").
   */
  function standing(p) {
    p = project(p);
    if (p.wrapped) return { id: "wrapped", label: "Wrapped", tone: "done", late: 0, passed: [], reason: "Wrapped on " + format.dm(finalMilestone(p).date) + "." };
    var late = lateTasks(p.id);
    var passed = milestones(p).filter(function (m) { return !m.forYou && milestoneState(m, p) === "passed"; });
    var id = late.length >= 3 || (late.length >= 1 && passed.length >= 1) || passed.length >= 2 ? "off-track" : late.length >= 1 || passed.length >= 1 ? "at-risk" : "on-track";
    var bits = [];
    if (late.length) bits.push(plural(late.length, "task") + (late.length === 1 ? " is late" : " are late"));
    passed.forEach(function (m) { bits.push(m.name + " passed on " + format.dm(m.date) + " without a tick"); });
    return {
      id: id,
      label: id === "on-track" ? "On track" : id === "at-risk" ? "At risk" : "Off track",
      tone: id === "on-track" ? "neutral" : "warn",
      late: late.length,
      passed: passed,
      reason: bits.length ? cap(bits.join("; ")) + "." : "Nothing is late.",
    };
  }

  // ── Across projects ───────────────────────────────────────────────────────
  /** The soonest final milestone among active projects. */
  function nextBigDay() {
    var first = timelineOrder()[0];
    if (!first) return null;
    return { project: first, milestone: finalMilestone(first), countdown: countdown(first) };
  }
  /** Active projects by their next big day (the final milestone), soonest first. */
  function timelineOrder() {
    return activeProjects()
      .filter(function (p) { return finalMilestone(p).date >= today(); })
      .sort(function (a, b) {
        var x = finalMilestone(a).date;
        var y = finalMilestone(b).date;
        return x < y ? -1 : x > y ? 1 : a.name < b.name ? -1 : 1;
      });
  }
  /** The next n milestones across active projects, from today on, not done. */
  function comingUp(n) {
    var out = [];
    activeProjects().forEach(function (p) {
      milestones(p).forEach(function (m) {
        if (!m.done && m.date >= today()) {
          out.push({ project: p, milestone: m, state: milestoneState(m, p), status: milestoneStatus(m, p), days: daysFromToday(m.date), when: format.relative(m.date), dateLabel: format.short(m.date) });
        }
      });
    });
    out.sort(function (a, b) { return a.milestone.date < b.milestone.date ? -1 : a.milestone.date > b.milestone.date ? 1 : a.project.name < b.project.name ? -1 : 1; });
    return typeof n === "number" ? out.slice(0, n) : out;
  }
  /**
   * What needs a look, each with a one-line reason: off-track then at-risk
   * projects, then late tasks (most overdue first), then waiting tasks.
   * tone "warn" is amber (late or at risk); "neutral" is waiting.
   */
  function needsALook() {
    var out = [];
    ["off-track", "at-risk"].forEach(function (want) {
      activeProjects().forEach(function (p) {
        var s = standing(p);
        if (s.id === want) out.push({ kind: "project", id: p.id, projectId: p.id, title: p.name, standing: s.id, reason: s.label + ". " + s.reason, tone: "warn" });
      });
    });
    lateTasks().forEach(function (t) {
      var n = -daysFromToday(t.due);
      out.push({ kind: "late", id: t.id, projectId: t.projectId, taskId: t.id, title: t.title, reason: plural(n, "day") + " late · was due " + format.short(t.due) + " · " + project(t.projectId).name, tone: "warn" });
    });
    waitingTasks().forEach(function (t) {
      out.push({ kind: "waiting", id: t.id, projectId: t.projectId, taskId: t.id, title: t.title, reason: "Waiting on " + (t.waitingOn || "a reply") + (t.due ? " · due " + format.short(t.due) : "") + " · " + project(t.projectId).name, tone: "neutral" });
    });
    return out;
  }

  // ── Activity and KPIs ─────────────────────────────────────────────────────
  function doneOnCounts() {
    var map = {};
    W().tasks.forEach(function (t) {
      if (t.status === "done" && t.doneOn) map[t.doneOn] = (map[t.doneOn] || 0) + 1;
    });
    return map;
  }
  /**
   * A year of things done, by day, ending today. Before this week: the seeded
   * history, never fewer than the tasks the world records as done that day.
   * This week (Monday to today): exactly the tasks done each day.
   */
  function activity() {
    var counts = doneOnCounts();
    var monday = weekStart(today());
    var out = [];
    W().activityHistory.forEach(function (d) {
      if (d.date < monday) out.push({ date: d.date, count: Math.max(d.count, counts[d.date] || 0) });
    });
    for (var day = monday; day <= today(); day = addDays(day, 1)) out.push({ date: day, count: counts[day] || 0 });
    return out;
  }
  /** The activity map as weeks (Monday to Sunday); days after today are null. */
  function activityWeeks() {
    var list = activity();
    var byDay = {};
    list.forEach(function (d) { byDay[d.date] = d.count; });
    var weeks = [];
    for (var start = weekStart(list[0].date); start <= today(); start = addDays(start, 7)) {
      var week = [];
      for (var i = 0; i < 7; i++) {
        var day = addDays(start, i);
        week.push(day > today() ? null : { date: day, count: byDay[day] || 0 });
      }
      weeks.push({ start: start, days: week });
    }
    return weeks;
  }
  /** Activity totals and a 0 to 4 level for each count (for the map's shades). */
  function activitySummary() {
    var list = activity();
    var total = 0;
    var active = 0;
    var max = 0;
    list.forEach(function (d) { total += d.count; if (d.count) active += 1; if (d.count > max) max = d.count; });
    return {
      total: total,
      activeDays: active,
      max: max,
      from: list[0].date,
      to: list[list.length - 1].date,
      label: total + " things done in the last year",
      level: function (count) { return count <= 0 ? 0 : count <= 1 ? 1 : count <= 3 ? 2 : count <= 5 ? 3 : 4; },
    };
  }
  /** Things done from a Monday through the same weekday as today. */
  function doneToWeekday(monday) {
    var stop = addDays(monday, weekdayIndex(today()));
    var sum = 0;
    activity().forEach(function (d) { if (d.date >= monday && d.date <= stop) sum += d.count; });
    return sum;
  }
  function changeWords(diff, lowerIsBetter, basis) {
    if (diff === 0) return { change: 0, direction: "same", good: null, label: "Same as " + basis };
    var up = diff > 0;
    return {
      change: diff,
      direction: up ? "up" : "down",
      good: lowerIsBetter ? !up : up,
      label: Math.abs(diff) + (up ? " more than " : " fewer than ") + basis,
    };
  }
  /**
   * Home's four cards: value, an eight-week trend (oldest first, this week
   * last) and the change from last week. Done this week compares like with
   * like: Monday to today against Monday to the same day last week.
   */
  function kpis() {
    var h = W().kpiHistory;
    var open = tasks({ open: true }).filter(function (t) { return activeIds()[t.projectId]; }).length;
    var due = dueThisWeek().length;
    var late = lateTasks().length;
    var done = doneThisWeek().length;
    var monday = weekStart(today());
    var doneTrend = [];
    for (var i = 7; i >= 0; i--) doneTrend.push(doneToWeekday(addDays(monday, -7 * i)));
    function card(key, label, value, trend, lowerIsBetter, basis) {
      var c = changeWords(value - trend[trend.length - 2], lowerIsBetter, basis);
      return { key: key, label: label, value: value, trend: trend, change: c.change, direction: c.direction, good: c.good, changeLabel: c.label };
    }
    return {
      open: card("open", "Open", open, h.open.concat([open]), true, "last week"),
      due: card("due", "Due this week", due, h.due.concat([due]), true, "last week"),
      late: card("late", "Late", late, h.late.concat([late]), true, "last week"),
      done: card("done", "Done this week", done, doneTrend, false, "this time last week"),
    };
  }

  // ── Sidebar, trial, sharing, Home's words ─────────────────────────────────
  function sidebarCounts() {
    var chat = 0;
    W().chat.forEach(function (c) { chat += c.unread; });
    return {
      chat: chat,
      online: online().length,
    };
  }
  function trial() {
    var t = W().trial;
    var left = daysBetween(today(), t.ends);
    return { plan: t.plan, days: t.days, daysLeft: left, ends: t.ends, label: t.plan + " · " + left + " of " + t.days + " days left", action: "Upgrade" };
  }
  /**
   * Master 4's email rule (M4-Core.dc.html, "Email rules"): a reminder 7 days
   * before each "for you" date still ahead, and 30, 7 and 1 days before the
   * final milestone; the next email is the soonest of those from today on.
   * Only a live page that someone follows sends anything.
   */
  function nextEmail(p) {
    p = project(p);
    var s = p.share || {};
    if (!s.live || !s.following) return null;
    var t = today();
    var list = milestones(p);
    var fin = finalMilestone(p);
    var rem = [];
    list.forEach(function (m) {
      if (m.forYou && m.date >= t) rem.push({ date: addDays(m.date, -7), what: (m.guestName || m.name) + " reminder" });
    });
    if (fin) [[30, "One month to go"], [7, "One week to go"], [1, "One day to go"]].forEach(function (r) {
      rem.push({ date: addDays(fin.date, -r[0]), what: r[1] });
    });
    rem = rem.filter(function (r) { return r.date >= t; }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    return rem[0] || null;
  }
  function share(p) {
    p = project(p);
    var s = p.share || { live: false, following: 0 };
    var noun = s.followerNoun || ["person", "people"];
    var n = s.following || 0;
    var next = nextEmail(p);
    return {
      live: !!s.live,
      url: s.url || null,
      following: n,
      followersText: n === 1 ? "1 " + noun[0] + " gets email updates" : n ? n + " " + noun[1] + " get email updates" : "No " + noun[1] + " follow yet",
      nextEmail: next ? next.date : null,
      nextEmailWhat: next ? next.what : null,
      nextEmailLabel: next ? "Next email: " + next.what + ", " + format.short(next.date) + "." : "No more emails are scheduled.",
    };
  }
  /** One plain sentence for Home's greeting. */
  function homeSentence() {
    var due = dueThisWeek().length;
    var late = lateTasks().length;
    var first = (due ? due + " due this week" : "Nothing due this week") + ", " + (late ? late + " late" : "nothing late") + ".";
    var big = nextBigDay();
    if (!big) return first;
    var d = big.countdown.days;
    var when = d === 0 ? "is today" : d === 1 ? "is tomorrow" : "is " + d + " days away";
    return first + " " + big.project.eventTitle + " " + when + ".";
  }

  // ── Changes (so a view can really move a card or edit a milestone) ────────
  var listeners = [];
  function emit(what) {
    listeners.forEach(function (fn) { try { fn(what); } catch (e) { /* a view's listener never breaks another */ } });
  }
  function onChange(fn) {
    listeners.push(fn);
    return function () { listeners = listeners.filter(function (x) { return x !== fn; }); };
  }
  /** Move a task to a column; landing in Done records today. */
  function setTaskStatus(taskId, status) {
    var t = task(taskId);
    if (!t || STATUS_ORDER.indexOf(status) < 0) return null;
    var was = t.status;
    t.status = status;
    if (status === "done") { if (was !== "done" || !t.doneOn) t.doneOn = today(); }
    else delete t.doneOn;
    emit({ kind: "task", id: taskId });
    return t;
  }
  function setMilestone(projectId, milestoneId, patch) {
    var m = milestone(projectId, milestoneId);
    if (!m) return null;
    Object.keys(patch || {}).forEach(function (k) { m[k] = patch[k]; });
    if (patch && patch.done === true && !m.doneOn) m.doneOn = today();
    if (patch && patch.done === false) delete m.doneOn;
    emit({ kind: "milestone", id: milestoneId, projectId: projectId });
    return m;
  }
  function addMilestone(projectId, m) {
    var p = project(projectId);
    var n = p.milestones.length + 1;
    var taken = function (id) { return W().projects.some(function (q) { return q.milestones.some(function (x) { return x.id === id; }); }); };
    while (taken(p.id + "-m" + n)) n += 1;
    var added = Object.assign({ id: p.id + "-m" + n }, m);
    p.milestones.push(added);
    emit({ kind: "milestone", id: added.id, projectId: projectId });
    return added;
  }

  Lab.derive = {
    // calendar
    today: today,
    nowTime: nowTime,
    daysBetween: daysBetween,
    daysFromToday: daysFromToday,
    addDays: addDays,
    weekdayIndex: weekdayIndex,
    weekStart: weekStart,
    isDay: isDay,
    format: format,
    plural: plural,
    // people
    me: me,
    person: person,
    colleagues: colleagues,
    online: online,
    workspace: workspace,
    workspaces: workspaces,
    greeting: greeting,
    // projects
    project: project,
    projects: projects,
    activeProjects: activeProjects,
    wrappedProjects: wrappedProjects,
    pinned: pinned,
    milestones: milestones,
    cancelledMilestones: cancelledMilestones,
    milestone: milestone,
    finalMilestone: finalMilestone,
    nextMilestone: nextMilestone,
    milestoneState: milestoneState,
    milestoneStatus: milestoneStatus,
    milestoneProgress: milestoneProgress,
    rail: rail,
    countdown: countdown,
    standing: standing,
    progress: progress,
    // tasks
    tasks: tasks,
    task: task,
    isLate: isLate,
    lateTasks: lateTasks,
    waitingTasks: waitingTasks,
    dueThisWeek: dueThisWeek,
    doneThisWeek: doneThisWeek,
    dueLabel: dueLabel,
    boardColumns: boardColumns,
    columnName: columnName,
    boardProgress: boardProgress,
    // across projects
    nextBigDay: nextBigDay,
    timelineOrder: timelineOrder,
    comingUp: comingUp,
    needsALook: needsALook,
    kpis: kpis,
    activity: activity,
    activityWeeks: activityWeeks,
    activitySummary: activitySummary,
    // shell
    sidebarCounts: sidebarCounts,
    trial: trial,
    share: share,
    nextEmail: nextEmail,
    homeSentence: homeSentence,
    // changes
    onChange: onChange,
    setTaskStatus: setTaskStatus,
    setMilestone: setMilestone,
    addMilestone: addMilestone,
  };
})(typeof window !== "undefined" ? window : globalThis);
