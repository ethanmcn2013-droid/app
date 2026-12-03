/*
 * d4 Timeline: every project as a countdown on one spine of time, the calendar for overlaps,
 * one plan as the coordinator's Master 4 (edited in place), and the exact page guests see.
 *
 * One registered view ("timeline") answers five states: timeline (countdowns, the default),
 * calendar, plan, edit and guest. Every fact comes from Lab.derive; every date is formatted by
 * Lab.kit; every timeline is Lab.rail (or Lab.m4 for the guest page). Read d4/CONTRACT.md.
 *
 * Delight verdicts (also in the d4 write-up):
 * - The countdown rails draw in once per sub-view per session; later arrivals are settled.
 * - The plan's numeral rolls from yesterday's figure on first arrival, and again when a saved
 *   date moves the big day. It never counts.
 * - Next pulses twice and holds (Master 4's own pulse, in Lab.rail).
 * - Adding a milestone: it drops onto the rail (12px fall, 400ms ease-out) while its neighbours
 *   glide to their new places (400ms on the travel curve). Moving a date glides the same way.
 *   Animate: the rail re-spaces itself on every change, and without the glide a mark would
 *   jump under the pointer and the coordinator would lose the thing she just placed.
 * - The editor opens anchored to its mark with no scale or bounce (a 140ms fade and 4px rise).
 * - Under reduced motion nothing moves: no draw, pulse, roll, glide or drop.
 */
(function () {
  "use strict";
  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};

  var SUB = { timeline: "list", calendar: "cal", plan: "plan", edit: "plan", guest: "guest" };
  var seen = {};     /* sub-views already drawn this session: rails draw in once */
  var rolled = {};   /* projects whose numeral already rolled this session */
  var plan = null;   /* the live plan controller while plan or edit is on screen */

  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Corporate day", launch: "Launch" };
  var MINUS = '<svg class="ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M4.5 10h11"/></svg>';
  var CHEV_DOWN = '<svg class="ic" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 8 4 4 4-4"/></svg>';

  function D() { return Lab.derive; }
  function K() { return Lab.kit; }
  function esc(s) { return Lab.d4.esc(s); }
  function icon(n, c) { return Lab.d4.icon(n, c); }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }

  function projectOf(ctx) {
    var d = D();
    var p = null;
    try { p = d.project(ctx && ctx.project ? ctx.project : Lab.kit.param("project", "mara-finn")); } catch (e) { p = null; }
    return p || d.project("mara-finn");
  }
  function setParam(k, v) {
    try {
      var u = new URL(window.location.href);
      if (v == null) u.searchParams.delete(k); else u.searchParams.set(k, v);
      window.history.replaceState({ lab: true }, "", u.href);
    } catch (e) { /* file:// may refuse; the state still moves */ }
  }
  function mark(state, cls) {
    return '<span class="rl ' + (cls || "") + '" aria-hidden="true">' + Lab.rail.markHTML(state) + "</span>";
  }

  /* The countdown figure for any project, past ones included ("4 days since"). */
  function count(p) {
    var d = D(), cd = d.countdown(p);
    if (!cd.past) return { value: cd.numeral, days: cd.days, unit: cd.unit, noun: cd.noun };
    var since = -d.daysFromToday(cd.date);
    return { value: String(since), days: since, unit: since === 1 ? "day since" : "days since", noun: cd.noun };
  }

  /* The linked task of a milestone: an explicit taskId wins (null means none), else a task
     that names the milestone. A lookup in derive's list, not a count. */
  function linkedTask(p, m) {
    var d = D();
    if (!m) return null;
    if (Object.prototype.hasOwnProperty.call(m, "taskId")) return m.taskId ? d.task(m.taskId) : null;
    return d.tasks({ projectId: p.id }).filter(function (t) { return t.milestoneId === m.id; })[0] || null;
  }
  function sameName(a, b) { return String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase(); }
  function taskLine(t) {
    if (!t) return "";
    var who = t.assignee ? D().person(t.assignee) : null;
    return D().columnName(t.status) + (who ? " · " + who.name.split(" ")[0] : "");
  }

  /* ── the shared head: today, the statement, the switch ─────────────── */
  function headHTML(ctx, sub, cal) {
    var d = D(), k = K();
    var n = d.timelineOrder().length;
    var statement = sub === "cal" ? "Every date, side by side" : k.plural(n, "big day") + " ahead";
    /* the calendar's head is a working head: a title, one line, and its controls, so the grid starts high */
    var lead = sub === "cal"
      ? cal.range + " · " + k.plural(n, "project") + ". Read down a column to compare one week."
      : "Every live project, counted down to its big day, soonest first.";
    function tab(id, label, ic) {
      var on = (id === "timeline" && sub === "list") || (id === "calendar" && sub === "cal");
      return '<a class="tl-switch__opt" href="' + k.href(id) + '" data-go="' + id + '"' + (on ? ' aria-current="page"' : "") + ">" + icon(ic) + "<span>" + label + "</span></a>";
    }
    return '<header class="tl-head">' +
      '<div class="tl-head__text">' +
        '<p class="tl-today"><span class="tl-today__tick" aria-hidden="true"></span>Today is ' + esc(k.fmtLong(k.today())) + "</p>" +
        '<h1 class="' + (sub === "cal" ? "t-title" : "t-headline") + ' tl-head__title"' + (sub === "cal" ? ' id="cal-h"' : "") + ">" + esc(statement) + "</h1>" +
        '<p class="t-lead tl-head__lead">' + esc(lead) + "</p>" +
      "</div>" +
      '<div class="tl-head__ctl">' + (sub === "cal" ? cal.rangeSwitch : "") +
      '<nav class="tl-switch" aria-label="Timeline views">' + tab("timeline", "Countdowns", "timeline") + tab("calendar", "Calendar", "calendar") + "</nav></div>" +
    "</header>";
  }

  /* ── 1. countdowns: a spine of time with a small stage per project ─── */
  function renderList(root, ctx, first) {
    var d = D(), k = K();
    var order = d.timelineOrder();
    var phone = ctx.isPhone;
    var items = [];

    d.wrappedProjects().forEach(function (w) {
      var fin = d.finalMilestone(w);
      items.push('<li class="tl-entry tl-entry--past">' +
        '<div class="tl-when" aria-hidden="true"><span class="tl-when__wd">' + esc(k.fmtWeekday(fin.date)) + '</span><span class="tl-when__d">' + esc(k.fmtShort(fin.date)) + "</span>" + mark(d.milestoneState(fin, w), "tl-node") + "</div>" +
        '<a class="tl-past" href="' + k.href("plan", { project: w.id }) + '" data-go="plan" data-project="' + w.id + '">' +
          '<span class="tl-past__name">' + esc(w.name) + '</span><span class="tl-past__meta">' + esc(d.countdown(w).label + " · " + d.milestoneProgress(w).label) + "</span>" + icon("chevron", "tl-past__chev") +
        "</a></li>");
    });

    items.push('<li class="tl-entry tl-entry--today">' +
      '<div class="tl-when"><span class="tl-when__wd">Today</span><span class="tl-when__d">' + esc(k.fmtShort(k.today())) + '</span><span class="tl-node tl-node--today" aria-hidden="true"></span></div>' +
      '<div class="tl-nowline" aria-hidden="true"></div></li>');

    var prev = null;
    order.forEach(function (p, i) {
      var fin = d.finalMilestone(p), cd = d.countdown(p), c = count(p), st = d.standing(p);
      var nx = d.nextMilestone(p), mp = d.milestoneProgress(p), sh = d.share(p);
      var gap = prev ? d.daysBetween(prev.date, fin.date) : null;
      prev = fin;
      var tag = st.tone === "warn" ? '<span class="tag tag--warn">' + esc(st.label) + "</span>" : '<span class="tag">' + esc(st.label) + "</span>";
      var sub = [KIND[p.kind] || cap(p.kind), k.fmtLong(cd.date), cd.timeLabel, p.place].filter(Boolean).join(" · ");
      var foot = '<span class="tl-card__fact">' + esc(mp.label) + "</span>" +
        (nx && nx.id !== fin.id ? '<span class="tl-card__fact"><span class="tl-card__k">Next</span><b>' + esc(nx.name) + "</b><span class=\"t-mono\">" + esc(k.fmtDay(nx.date) + " · " + k.relative(nx.date)) + "</span></span>" : "") +
        (sh.live ? '<span class="tl-card__fact">' + icon("eye") + esc(sh.followersText) + "</span>" : "");
      items.push('<li class="tl-entry' + (i === 0 ? " tl-entry--first" : "") + '" style="--i:' + i + '">' +
        (gap != null ? '<div class="tl-gap" aria-hidden="true"><span>' + esc(k.plural(gap, "day") + " later") + "</span></div>" : "") +
        '<div class="tl-when" aria-hidden="true"><span class="tl-when__wd">' + esc(k.fmtWeekday(fin.date)) + '</span><span class="tl-when__d">' + esc(k.fmtShort(fin.date, { year: fin.date.slice(0, 4) !== k.iso(k.today()).slice(0, 4) })) + "</span>" + mark(d.milestoneState(fin, p), "tl-node") + "</div>" +
        '<article class="stage stage--card tl-card" data-ground="floor" aria-labelledby="tl-n-' + p.id + '">' +
          '<div class="tl-card__count">' +
            '<p class="tl-card__num">' + Lab.d4.numeralHTML(c.value, "t-num-m") + "</p>" +
            '<p class="tl-card__unit">' + esc(c.unit) + "<br>" + esc(c.noun) + "</p>" +
          "</div>" +
          '<div class="tl-card__body">' +
            '<div class="tl-card__top">' +
              '<h2 class="tl-card__name" id="tl-n-' + p.id + '"><a class="tl-card__link" href="' + k.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">' +
                '<span class="swatch c-' + p.colour + '" aria-hidden="true"></span>' + esc(p.name) + '<span class="sr-only">, ' + esc(cd.label) + ". Open the plan</span></a></h2>" +
              tag + '<span class="tl-card__go" aria-hidden="true">' + icon("arrow") + "</span>" +
            "</div>" +
            '<p class="tl-card__sub">' + esc(sub) + "</p>" +
            '<div class="tl-card__rail" data-rail="' + p.id + '"></div>' +
            '<p class="tl-card__foot">' + foot + "</p>" +
          "</div>" +
        "</article></li>");
    });

    root.innerHTML = '<div class="page tl' + (first && !ctx.reduced ? " is-arriving" : "") + '">' + headHTML(ctx, "list") +
      '<ol class="tl-spine" aria-label="Big days, soonest first">' + items.join("") + "</ol></div>";

    var rails = [];
    Array.prototype.forEach.call(root.querySelectorAll("[data-rail]"), function (el) {
      var p = d.project(el.getAttribute("data-rail"));
      rails.push(Lab.rail.render(el, p, {
        size: phone ? "mini" : "compact", labels: "none", showToday: true,
        animate: first && !ctx.reduced ? "draw" : "none", label: p.name + " milestones"
      }));
    });
    return function () { rails.forEach(function (r) { r.destroy(); }); };
  }

  /* ── 2. calendar: months across, each project on its own line ──────── */
  function renderCalendar(root, ctx, first) {
    var d = D(), k = K();
    var order = d.timelineOrder();
    var range = k.param("range", "six") === "all" ? "all" : "six";
    var t0 = k.today();
    var start = k.iso(new Date(t0.getFullYear(), t0.getMonth(), 1));
    var endMonth;
    if (range === "six") endMonth = new Date(t0.getFullYear(), t0.getMonth() + 6, 0);
    else {
      var last = order.length ? k.toDate(d.finalMilestone(order[order.length - 1]).date) : t0;
      endMonth = new Date(last.getFullYear(), last.getMonth() + 1, 0);
    }
    var end = k.iso(endMonth);
    var span = d.daysBetween(start, end) + 1;
    function pct(day) { return (d.daysBetween(start, day) + 0.5) / span * 100; }
    function inside(day) { return day >= start && day <= end; }

    /* months: one column each, alternate washes */
    var months = [], cursor = new Date(t0.getFullYear(), t0.getMonth(), 1), mi = 0;
    while (k.iso(cursor) <= end) {
      var mStart = k.iso(cursor);
      var next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
      var mEnd = d.addDays(k.iso(next), -1);
      var left = d.daysBetween(start, mStart) / span * 100;
      var width = (d.daysBetween(mStart, mEnd > end ? end : mEnd) + 1) / span * 100;
      var label = k.fmtMonth(mStart);
      var short = range === "all" ? label.slice(0, 3) : label.split(" ")[0] + (cursor.getMonth() === 0 || mi === 0 ? " " + cursor.getFullYear() : "");
      var year = range === "all" && cursor.getMonth() === 0 && mi > 0 ? String(cursor.getFullYear()) : "";
      months.push({ left: left, width: width, label: short, year: year, odd: mi % 2 === 1 });
      cursor = next; mi++;
    }
    var todayX = pct(d.today());

    var head = '<div class="cal__head" aria-hidden="true">' +
      months.map(function (m) { return '<span class="cal__month" style="left:' + m.left + "%;width:" + m.width + '%">' + esc(m.label) + (m.year ? '<span class="cal__yr t-mono">' + m.year + "</span>" : "") + "</span>"; }).join("") +
      '<span class="cal__todaylabel" style="left:' + todayX + '%">Today</span>' +
      '<span class="cal__probelabel" id="cal-probe-label"></span>' +
      "</div>";
    var bands = months.map(function (m) { return '<span class="cal__band' + (m.odd ? " is-odd" : "") + '" style="left:' + m.left + "%;width:" + m.width + '%"></span>'; }).join("");

    var rows = order.map(function (p) {
      var rl = d.rail(p), fin = d.finalMilestone(p), cd = d.countdown(p);
      var shown = rl.filter(function (r) { return inside(r.milestone.date); });
      var firstDay = rl.length ? rl[0].milestone.date : start;
      var lastDay = fin.date;
      var lo = firstDay < start ? 0 : pct(firstDay);
      var hi = lastDay > end ? 100 : pct(lastDay);
      var doneEnd = Math.min(hi, todayX);
      var marks = shown.map(function (r) {
        var m = r.milestone, x = pct(m.date);
        var isNext = r.state === "next" || r.state === "finalNext";
        var isFinal = m.id === fin.id;
        var name = m.name + ", " + k.fmtLong(m.date) + ", " + r.status.toLowerCase();
        var edge = x > 82 ? " is-end" : x < 12 ? " is-start" : "";
        return '<button type="button" class="cal__mk' + (isNext ? " is-next" : "") + edge + '" style="left:' + x + '%" data-ms="' + esc(m.id) + '" data-project="' + p.id + '" data-day="' + m.date + '" aria-label="' + esc(name) + '">' +
          '<span class="rl cal__mark">' + Lab.rail.markHTML(r.state) + "</span>" +
          (isNext ? '<span class="cal__flag">' + esc(r.status) + "</span>" : "") +
          (isNext || isFinal ? '<span class="cal__day' + (isNext ? " is-next" : "") + '" aria-hidden="true">' + esc(k.fmtShort(m.date)) + "</span>" : "") +
          '<span class="cal__tip" aria-hidden="true">' + esc(m.name + " · " + k.fmtDay(m.date)) + "</span></button>";
      }).join("");
      var beyond = lastDay > end
        ? '<span class="cal__beyond">' + esc(cap(cd.noun) + " " + k.fmtDay(lastDay, { year: true })) + icon("arrow") + "</span>" : "";
      return '<li class="cal__row">' +
        '<a class="cal__label" href="' + k.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">' +
          '<span class="swatch c-' + p.colour + '" aria-hidden="true"></span>' +
          '<span class="cal__name"><span class="cal__pname">' + esc(p.name) + '</span><span class="cal__psub t-mono">' + esc(cd.label) + "</span></span></a>" +
        '<div class="cal__lane' + (range === "all" ? " is-dense" : "") + '" role="group" aria-label="' + esc(p.name + ", milestones from " + k.fmtMonth(start) + " to " + k.fmtMonth(end)) + '">' +
          '<span class="cal__track" style="left:' + lo + "%;width:" + (lastDay > end ? "calc(" + Math.max(0, hi - lo) + "% - 236px)" : Math.max(0, hi - lo) + "%") + '"></span>' +
          (doneEnd > lo ? '<span class="cal__done" style="left:' + lo + "%;width:" + (doneEnd - lo) + '%"></span>' : "") +
          marks + beyond +
        "</div></li>";
    }).join("");

    var rangeSwitch = '<div class="cal__range" role="group" aria-label="How far ahead">' +
      '<button type="button" class="cal__rbtn" data-range="six" aria-pressed="' + (range === "six") + '">Six months</button>' +
      '<button type="button" class="cal__rbtn" data-range="all" aria-pressed="' + (range === "all") + '">Every big day</button></div>';

    var rangeText = (start.slice(0, 4) === end.slice(0, 4) ? k.fmtMonth(start).split(" ")[0] : k.fmtMonth(start)) + " to " + k.fmtMonth(end);
    root.innerHTML = '<div class="page tl tl--cal">' + headHTML(ctx, "cal", { range: rangeText, rangeSwitch: rangeSwitch }) +
      '<section class="cal" aria-labelledby="cal-h">' +
        '<div class="cal__scroll"><div class="cal__grid' + (first && !ctx.reduced ? " is-arriving" : "") + '">' +
          '<div class="cal__corner" aria-hidden="true"></div>' + head +
          '<div class="cal__bands" aria-hidden="true">' + bands +
            '<span class="cal__todayline" style="left:' + todayX + '%"></span><span class="cal__probe" id="cal-probe"></span></div>' +
          '<ol class="cal__rows">' + rows + "</ol>" +
        "</div></div>" +
      "</section></div>";

    var grid = root.querySelector(".cal__grid");
    var probe = root.querySelector("#cal-probe"), plabel = root.querySelector("#cal-probe-label");
    function showProbe(btn) {
      if (!btn) { grid.classList.remove("is-probing"); return; }
      var x = btn.style.left;
      probe.style.left = x; plabel.style.left = x;
      plabel.textContent = k.fmtDay(btn.getAttribute("data-day"));
      grid.classList.add("is-probing");
    }
    function onOver(e) { showProbe(e.target.closest && e.target.closest(".cal__mk")); }
    function onOut(e) { if (!e.relatedTarget || !(e.relatedTarget.closest && e.relatedTarget.closest(".cal__mk"))) showProbe(null); }
    function onClick(e) {
      var mk = e.target.closest && e.target.closest(".cal__mk");
      if (mk) { ctx.navigate("edit", { project: mk.getAttribute("data-project"), milestone: mk.getAttribute("data-ms") }); return; }
      var rb = e.target.closest && e.target.closest(".cal__rbtn");
      if (rb) {
        var r = rb.getAttribute("data-range");
        if (r === range) return;
        setParam("range", r === "all" ? "all" : null);
        ctx.navigate("calendar");
        ctx.announce(r === "all" ? "Showing every big day" : "Showing six months");
        var again = document.querySelector('.cal__rbtn[data-range="' + r + '"]'); if (again) again.focus();
      }
    }
    grid.addEventListener("mouseover", onOver);
    grid.addEventListener("mouseout", onOut);
    grid.addEventListener("focusin", onOver);
    grid.addEventListener("focusout", onOut);
    root.addEventListener("click", onClick);
    return function () {
      grid.removeEventListener("mouseover", onOver); grid.removeEventListener("mouseout", onOut);
      grid.removeEventListener("focusin", onOver); grid.removeEventListener("focusout", onOut);
      root.removeEventListener("click", onClick);
    };
  }

  /* ── 3 and 4. one plan, edited in place ────────────────────────────── */
  function renderPlan(root, ctx, first) {
    var d = D(), k = K();
    var p = projectOf(ctx);
    var phone = ctx.isPhone;
    var arrive = first && !ctx.reduced;
    var c = { projectId: p.id, ed: null, showDone: false, lastDays: null };

    var band =
      '<section class="stage stage--band pstage" data-ground="floor" aria-labelledby="pl-name">' +
        '<div class="pstage__hero">' +
          '<div class="pstage__count">' +
            '<p class="pstage__eyebrow"><span class="swatch c-' + p.colour + '" aria-hidden="true"></span><span id="pl-eyebrow"></span></p>' +
            '<h1 class="t-headline pstage__names" id="pl-name">' + esc(p.name) + "</h1>" +
            '<p class="pstage__num" id="pl-num"></p>' +
          "</div>" +
          '<div class="pstage__facts" id="pl-facts"></div>' +
        "</div>" +
        (phone ? "" :
          '<div class="pstage__railwrap" id="pl-railwrap"><div class="pstage__rail" id="pl-rail"></div></div>' +
          '<div class="ped" id="pl-ed"><div class="ped__in" id="pl-ed-in"></div></div>' +
          '<p class="pstage__hint" aria-hidden="true"><span>Select a mark to change it</span><span id="pl-hint-add">' + addHint() + '</span><span><span class="kbd">←</span><span class="kbd">→</span> move</span><span><span class="kbd">Enter</span> open</span><span><span class="kbd">Esc</span> cancel</span></p>') +
      "</section>";

    var work = phone
      ? '<div class="pwork">' +
          '<section class="sec" aria-labelledby="pl-ms-h"><div class="sec__head"><h2 class="t-section" id="pl-ms-h">Milestones</h2><span class="t-mono" id="pl-ms-count"></span></div>' +
            '<div class="pwork__vrail" id="pl-rail"></div></section>' +
          '<section class="sec" id="pl-share" aria-labelledby="pl-share-h"></section>' +
          '<section class="sec" id="pl-cancel"></section>' +
        "</div>"
      : '<div class="pwork pwork--desk">' +
          '<div class="pwork__main">' +
            '<section class="sec" aria-labelledby="pl-up-h"><div class="sec__head"><h2 class="t-section" id="pl-up-h">Coming up</h2><span class="t-mono" id="pl-up-count"></span></div><ol class="ups" id="pl-up"></ol></section>' +
            '<section class="sec" id="pl-done"></section>' +
            '<section class="sec" id="pl-cancel"></section>' +
          "</div>" +
          '<aside class="pwork__side">' +
            '<section class="card share" id="pl-share" aria-labelledby="pl-share-h"></section>' +
            '<section class="card board" id="pl-board" aria-labelledby="pl-board-h"></section>' +
          "</aside>" +
        "</div>";

    root.innerHTML = '<div class="tl-plan' + (arrive ? " is-arriving" : "") + '">' + band + work + "</div>";
    var $ = function (id) { return root.querySelector("#" + id); };
    var railEl = $("pl-rail"), wrap = $("pl-railwrap");
    var shown = { days: null };

    function railOpts(extra) {
      return Object.assign(phone
        ? { size: "full", orientation: "vertical", interactive: true, showToday: true, label: p.name + " milestones" }
        : { size: "full", showToday: true, interactive: true, insert: true, label: p.name + " milestones" },
        { onSelect: function (m) { openEditor(m.id); }, onInsert: function (a, b) { openNew(a, b); } }, extra || {});
    }
    /* The coordinator's rail: every name kept (d4/rail-labels.js), and under each date still to come
       who holds its linked task and where that task stands. Late reads amber. */
    function taskExtra(m, entry) {
      if (!entry || entry.state === "done" || entry.state === "finalDone") return null;
      var t = linkedTask(p, m);
      if (!t) return null;
      var who = t.assignee ? d.person(t.assignee) : null;
      var late = d.isLate(t);
      return {
        html: (who ? '<i class="lrl__face" title="' + esc(who.name) + '">' + esc(who.initials) + "</i>" : "") + esc(late ? d.dueLabel(t) : d.columnName(t.status)),
        warn: late
      };
    }

    /* ── painting the facts (all derive) ── */
    function paintHero(fromSave) {
      var cd = d.countdown(p), cn = count(p), st = d.standing(p), mp = d.milestoneProgress(p), nx = d.nextMilestone(p);
      $("pl-eyebrow").textContent = (KIND[p.kind] || cap(p.kind)) + " · " + st.label;
      var numHost = $("pl-num");
      var old = shown.days;
      numHost.innerHTML = Lab.d4.numeralHTML(cn.value, "t-num-xl") + '<span class="pstage__unit">' + esc(cn.unit) + "<br>" + esc(cn.noun) + "</span>";
      shown.days = cn.days;
      var numEl = numHost.querySelector(".numeral");
      if (fromSave && old != null && old !== cn.days && !cd.past) Lab.d4.roll(numEl, old);
      else if (!fromSave && arrive && !rolled[p.id] && !cd.past && cn.days > 1) { rolled[p.id] = true; Lab.d4.dayRoll(numEl, cn.days, "t-num-xl"); }
      var pct = mp.total ? Math.round(mp.done / mp.total * 100) : 0;
      $("pl-facts").innerHTML =
        '<p class="pstage__daylabel">' + esc(cap(cd.noun) + " · " + cd.weekday) + "</p>" +
        '<p class="pstage__date">' + esc(k.fmtLong(cd.date).replace(/^\w+ /, "")) + "</p>" +
        '<p class="pstage__place">' + esc([cd.timeLabel, cd.place].filter(Boolean).join(" · ")) + "</p>" +
        '<div class="pstage__prog"><span>' + esc(mp.label) + '</span><span class="pstage__bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span></div>' +
        (nx && phone ? '<p class="pstage__next"><span class="tag tag--next">' + esc(d.milestoneStatus(nx, p)) + '</span><span class="pstage__nextname">' + esc(nx.name) + '</span><span class="t-mono">' + esc(k.fmtDay(nx.date) + " · " + k.relative(nx.date)) + "</span></p>" : "") +
        '<div class="pstage__acts">' +
          '<a class="btn btn--quiet' + (phone ? "" : " btn--sm") + '" href="' + k.href("guest", { project: p.id }) + '" data-go="guest" data-project="' + p.id + '">' + icon("eye") + "<span>See it as a guest</span></a>" +
          (phone ? "" : '<a class="btn btn--ghost btn--sm" href="' + k.href("tasks", { project: p.id }) + '" data-go="tasks" data-project="' + p.id + '">' + icon("tasks") + "<span>Open the board</span></a>") +
        "</div>";
      if (phone && $("pl-ms-count")) $("pl-ms-count").textContent = mp.label;
    }

    function upRow(r) {
      var m = r.milestone, t = linkedTask(p, m);
      var isNext = r.state === "next" || r.state === "finalNext";
      var passed = r.state === "passed";
      var tags = (isNext ? '<span class="tag tag--next">' + esc(r.status) + "</span>" : "") +
        (passed ? '<span class="tag tag--warn">Deadline passed</span>' : "") +
        (m.forYou && !passed ? '<span class="tag">For guests</span>' : "") +
        (m.forGuests === false ? '<span class="tag tag--done">Team only</span>' : "");
      var note = m.ownerNote || m.note;
      var days = r.days === 0 ? '<span class="up__n">Today</span>' : r.days < 0 ? '<span class="up__n up__n--past">' + esc(k.plural(-r.days, "day")) + '</span><span class="up__u">ago</span>' : '<span class="up__n">' + r.days + '</span><span class="up__u">' + (r.days === 1 ? "day" : "days") + "</span>";
      return '<li><button type="button" class="up' + (c.ed && c.ed.id === m.id ? " is-open" : "") + '" data-ms="' + esc(m.id) + '" aria-label="' + esc(m.name + ", " + k.fmtLong(m.date) + ", " + r.status + ". Edit") + '">' +
        '<span class="up__mark" aria-hidden="true">' + mark(r.state, "up__rl") + "</span>" +
        '<span class="up__days" aria-hidden="true">' + days + "</span>" +
        '<span class="up__body" aria-hidden="true"><span class="up__title"><span class="up__name">' + esc(m.name) + "</span>" + tags + "</span>" +
          (note ? '<span class="up__note">' + esc(note) + "</span>" : "") +
          (t ? '<span class="up__task">' + icon("tasks") + (sameName(t.title, m.name) ? "" : '<span class="up__tname">' + esc(t.title) + "</span>") + '<span class="up__tstat' + (d.isLate(t) ? " is-warn" : "") + '">' + esc(taskLine(t)) + "</span></span>" : "") +
        "</span>" +
        '<span class="up__date t-mono" aria-hidden="true">' + esc(k.fmtDay(m.date) + (m.time ? " · " + d.format.time(m.time) : "")) + "</span>" +
        '<span class="up__edit" aria-hidden="true">' + icon("pencil") + "</span>" +
      "</button></li>";
    }

    function paintWork() {
      var rl = d.rail(p);
      var DONE = { done: 1, finalDone: 1 };
      var ahead = rl.filter(function (r) { return !DONE[r.state]; });
      var done = rl.filter(function (r) { return DONE[r.state]; });
      var mp = d.milestoneProgress(p);
      if (!phone) {
        $("pl-up-count").textContent = mp.label;
        $("pl-up").innerHTML = ahead.length ? ahead.map(upRow).join("") : '<li class="ups__empty">Every milestone is done.</li>';
        $("pl-done").innerHTML = done.length
          ? '<div class="fold"><button type="button" class="fold__btn" aria-expanded="' + c.showDone + '" aria-controls="pl-done-list">' + mark("done", "fold__mark") +
              '<span class="fold__text">' + esc(k.plural(done.length, "milestone") + " done") + '</span><span class="fold__act">' + (c.showDone ? "Hide" : "Show") + "</span></button>" +
              '<ol class="ups ups--done" id="pl-done-list"' + (c.showDone ? "" : " hidden") + ">" + done.map(function (r) {
                var m = r.milestone;
                return '<li><button type="button" class="up up--done" data-ms="' + esc(m.id) + '" aria-label="' + esc(m.name + ", done " + k.fmtLong(m.doneOn || m.date) + ". Edit") + '">' +
                  '<span class="up__mark" aria-hidden="true">' + mark(r.state, "up__rl") + "</span>" +
                  '<span class="up__days" aria-hidden="true"><span class="up__u">Done</span></span>' +
                  '<span class="up__body" aria-hidden="true"><span class="up__title"><span class="up__name">' + esc(m.name) + "</span></span></span>" +
                  '<span class="up__date t-mono" aria-hidden="true">' + esc(k.fmtDay(m.doneOn || m.date)) + "</span>" +
                  '<span class="up__edit" aria-hidden="true">' + icon("pencil") + "</span></button></li>";
              }).join("") + "</ol></div>"
          : "";
      }
      var cancelled = d.cancelledMilestones(p);
      $("pl-cancel").innerHTML = cancelled.length
        ? '<div class="sec__head"><h2 class="t-section" id="pl-cancel-h">Not going ahead</h2></div><ul class="nga" aria-labelledby="pl-cancel-h">' + cancelled.map(function (m) {
            return '<li class="nga__row"><span class="nga__mark" aria-hidden="true"></span><span class="nga__body"><span class="nga__name">' + esc(m.name) + '</span><span class="nga__why">' + esc(m.date ? "Was " + k.fmtDay(m.date) + ". Off the guest page." : "Dropped before it had a date. Guests never saw it.") + "</span></span></li>";
          }).join("") + "</ul>"
        : "";
    }

    function paintShare() {
      var s = d.share(p), host = $("pl-share");
      var lead = s.followersText.replace(/^\d+\s/, "");
      if (s.live) {
        host.innerHTML =
          '<div class="share__head"><h2 class="t-section" id="pl-share-h">Sharing</h2><span class="tag share__live"><i aria-hidden="true"></i>Live</span></div>' +
          '<p class="share__lead">The page guests follow. It changes as you tick milestones off.</p>' +
          '<div class="share__link"><span class="share__url t-mono" title="' + esc(s.url) + '">' + esc(String(s.url).replace(/^https?:\/\//, "")).replace(/\.ie\//, ".ie/<wbr>") + '</span><button type="button" class="btn btn--quiet btn--sm" data-copy="' + esc(s.url) + '">Copy link</button></div>' +
          '<div class="share__facts">' +
            '<p class="share__fact"><span class="t-num-xs">' + s.following + '</span><span class="share__k">' + esc(lead) + "</span></p>" +
            (s.nextEmail
              ? '<p class="share__fact share__fact--mail"><span class="share__kicker">Next update email</span><span class="share__v">' + esc(k.fmtDay(s.nextEmail)) + '</span><span class="share__k">' + esc(s.nextEmailWhat) + '</span><span class="share__rel t-mono">' + esc(k.relative(s.nextEmail)) + "</span></p>"
              : '<p class="share__fact share__fact--mail"><span class="share__kicker">Next update email</span><span class="share__k">' + esc(s.nextEmailLabel) + "</span></p>") +
          "</div>" +
          '<a class="btn btn--quiet share__guest" href="' + k.href("guest", { project: p.id }) + '" data-go="guest" data-project="' + p.id + '">' + icon("eye") + "<span>See it as a guest</span></a>";
      } else {
        host.innerHTML =
          '<div class="share__head"><h2 class="t-section" id="pl-share-h">Sharing</h2><span class="tag tag--done">Not shared</span></div>' +
          '<p class="share__lead">Only your team sees this plan. Share it and guests get a page that keeps itself up to date, with a reminder before anything they need to do.</p>' +
          '<a class="btn btn--quiet share__guest" href="' + k.href("guest", { project: p.id }) + '" data-go="guest" data-project="' + p.id + '">' + icon("eye") + "<span>Preview the guest page</span></a>";
      }
      if (phone) host.classList.add("card", "share");
      var b = $("pl-board");
      if (b) {
        var bp = d.boardProgress(p);
        b.innerHTML = '<div class="share__head"><h2 class="t-section" id="pl-board-h">On the board</h2></div>' +
          '<p class="board__label">' + esc(bp.label) + "</p>" +
          '<span class="board__bar" aria-hidden="true">' + ["done", "check", "waiting", "doing", "todo"].map(function (st) {
            var n = bp.byStatus.filter(function (s) { return s.status === st; })[0];
            return n && n.count ? '<i class="board__seg board__seg--' + st + '" style="flex:' + n.count + '"></i>' : "";
          }).join("") + "</span>" +
          '<a class="link" href="' + k.href("tasks", { project: p.id }) + '" data-go="tasks" data-project="' + p.id + '">Open the board' + icon("arrow") + "</a>";
      }
    }

    function addHint() { return d.rail(p).length > 1 ? "Hover between two marks to add one" : "New milestone adds the first step"; }
    paintHero(false);
    paintWork();
    paintShare();
    /* Desk: Lab.rail inside d4's label layer. Phone: Master 4's vertical list, as it is. */
    var lr = phone ? null : Lab.d4.railLabels(railEl, p, { rail: railOpts({ animate: arrive ? "draw" : "none" }), extra: taskExtra });
    var rail = phone ? Lab.rail.render(railEl, p, railOpts({ animate: arrive ? "draw" : "none" })) : lr.rail;
    var railBox = phone ? railEl : lr.el;
    function railUpdate(proj, o) { if (lr) lr.update(proj, o); else rail.update(proj, o); }

    /* ── the world changed: everything derived repaints; the rail glides ── */
    function positions() {
      var map = {}, ms = rail.model.ms;
      Array.prototype.forEach.call(railBox.querySelectorAll(".rl-item"), function (li) {
        var x = ms[+li.getAttribute("data-i")]; if (x) map[x.m.id] = parseFloat(li.style.left);
      });
      return map;
    }
    function glide(before, addedId) {
      if (phone || ctx.reduced || Lab.kit.reducedMotion()) return;
      var ms = rail.model.ms;
      Array.prototype.forEach.call(railBox.querySelectorAll(".rl-item"), function (li) {
        var x = ms[+li.getAttribute("data-i")]; if (!x) return;
        if (x.m.id === addedId) { li.classList.add("is-dropping"); var lb = railEl.querySelector('.lrl[data-ms="' + addedId + '"]'); if (lb) lb.classList.add("is-dropping"); return; }
        var was = before[x.m.id], now = parseFloat(li.style.left);
        if (was == null || Math.abs(was - now) < 0.5) return;
        li.style.transition = "none";
        li.style.transform = "translateX(" + (was - now) + "px)";
        li.getBoundingClientRect();
        li.style.transition = "transform var(--dur-4) var(--ease-in-out)";
        li.style.transform = "";
      });
    }
    var lastAdded = null;
    /* Two listeners, in this order: the first learns the new milestone's id, the second repaints. */
    var offAdd = d.onChange(function (what) {
      if (lastAdded === "pending" && what && what.kind === "milestone" && what.projectId === p.id) lastAdded = what.id;
    });
    var off = d.onChange(function (what) {
      if (what && what.projectId && what.projectId !== p.id) return;
      var before = phone ? null : positions();
      railUpdate(p, c.ed ? {} : { selected: null, insertShown: null });
      glide(before, lastAdded && lastAdded !== "pending" ? lastAdded : null);
      lastAdded = null;
      paintHero(true);
      paintWork();
      var hint = $("pl-hint-add"); if (hint) hint.textContent = addHint();
      paintShare();
    });

    /* ── the editor ── */
    function indexOf(id) {
      var ms = rail.model.ms;
      for (var i = 0; i < ms.length; i++) if (ms[i].m.id === id) return i;
      return -1;
    }
    function markX(i) {
      var li = railBox.querySelector('.rl-item[data-i="' + i + '"]');
      return li ? parseFloat(li.style.left) + 14 : 0;
    }
    function markBtn(id) {
      var i = indexOf(id);
      return i < 0 ? null : railBox.querySelector('.rl-hit[data-i="' + i + '"]');
    }

    function formHTML(draft) {
      var s = d.share(p);
      var m = draft.id ? d.milestone(p, draft.id) : null;
      var isFinal = !!(m && (m.final || d.finalMilestone(p) === m));
      var state = m ? d.milestoneState(m, p) : "upcoming";
      var status = m ? d.milestoneStatus(m, p) + " · " + k.relative(m.date) : "New";
      var t = draft.taskId ? d.task(draft.taskId) : null;
      var sees = s.live ? "On the page " + s.followersText.replace(/ get email updates$/, " follow").replace(/ gets email updates$/, " follows") : "On the guest page once you share it";
      if (!phone) return deskFormHTML(draft, m, isFinal, state, status, t, s);
      return '' +
        (phone ? "" : '<span class="ed__caret" aria-hidden="true"></span>') +
        '<div class="ed__head">' +
          (phone ? "" : '<span class="ed__mark" aria-hidden="true">' + mark(draft.id ? state : "upcoming", "ed__rl") + "</span>") +
          '<div class="ed__titles"><h2 class="ed__kicker" id="ed-title">' + (draft.id ? "Edit milestone" : "New milestone") + '</h2><p class="ed__status" id="ed-status">' + esc(status) + "</p></div>" +
          (phone ? "" : '<button type="button" class="iconbtn ed__x" data-ed="cancel" aria-label="Cancel and close">' + icon("close") + "</button>") +
        "</div>" +
        '<label class="fld"><span class="fld__label">Name</span><input class="fld__input" id="ed-name" name="name" type="text" maxlength="80" autocomplete="off" spellcheck="false" placeholder="Name the milestone" value="' + esc(draft.name) + '"></label>' +
        '<div class="fld"><span class="fld__label" id="ed-date-l">Date</span>' +
          '<div class="fld__date">' +
            '<button type="button" class="iconbtn fld__step" data-step="-1" aria-label="One day earlier">' + MINUS + "</button>" +
            '<span class="fld__dval"><span class="fld__dtext" id="ed-dtext"></span><span class="fld__drel t-mono" id="ed-drel"></span>' +
              '<input class="fld__native" id="ed-date" type="date" aria-labelledby="ed-date-l" value="' + esc(draft.date) + '"></span>' +
            '<button type="button" class="iconbtn fld__step" data-step="1" aria-label="One day later">' + icon("plus") + "</button>" +
          "</div></div>" +
        '<div class="fld fld--switch"><button type="button" class="sw" role="switch" id="ed-guests" aria-checked="' + draft.forGuests + '" aria-labelledby="ed-guests-l" aria-describedby="ed-guests-d"><i aria-hidden="true"></i></button>' +
          '<span class="sw__text"><span class="sw__label" id="ed-guests-l">Guests see it</span><span class="sw__sub" id="ed-guests-d">' + esc(sees) + "</span></span></div>" +
        '<div class="fld"><span class="fld__label" id="ed-task-l">Linked task</span>' +
          '<button type="button" class="fld__pick" id="ed-task" aria-haspopup="menu" aria-expanded="false" aria-labelledby="ed-task-l ed-task-v">' +
            '<span class="fld__pickv" id="ed-task-v">' + (t ? '<span class="fld__pt">' + esc(t.title) + '</span><span class="fld__ps">' + esc(taskLine(t)) + "</span>" : '<span class="fld__pt fld__pt--none">No linked task</span>') + "</span>" + CHEV_DOWN +
          "</button></div>" +
        '<p class="ed__err" id="ed-err" role="alert" hidden></p>' +
        '<div class="ed__foot">' +
          (m && !isFinal ? '<button type="button" class="btn btn--ghost btn--sm ed__done" data-ed="done">' + icon(m.done ? "close" : "check") + "<span>" + (m.done ? "Not done yet" : "Mark done") + "</span></button>" : "") +
          '<span class="ed__sp"></span>' +
          '<button type="button" class="btn btn--quiet btn--sm" data-ed="cancel">Cancel</button>' +
          '<button type="submit" class="btn btn--primary btn--sm">' + (draft.id ? "Save" : "Add milestone") + "</button>" +
        "</div>";
    }

    /* Desk: the editor is a row inside the stage, under the rail. Every label stays visible. */
    function guestsSub(on, s) { return on ? (s.live ? "On the page" : "Once shared") : "Team only"; }
    function pickHTML(t) {
      return t ? '<span class="fld__pt">' + esc(t.title) + '</span><span class="fld__ps">' + esc(taskLine(t)) + "</span>" : '<span class="fld__pt fld__pt--none">No linked task</span>';
    }
    function deskFormHTML(draft, m, isFinal, state, status, t, s) {
      return '<span class="ed__caret" aria-hidden="true"></span>' +
        '<div class="ed__head">' +
          '<span class="ed__mark" aria-hidden="true">' + mark(draft.id ? state : "upcoming", "ed__rl") + "</span>" +
          '<h2 class="ed__kicker" id="ed-title">' + (draft.id ? "Edit milestone" : "New milestone") + '</h2><p class="ed__status" id="ed-status">' + esc(status) + "</p>" +
          '<span class="ed__sp"></span>' +
          (m && !isFinal ? '<button type="button" class="btn btn--ghost btn--sm ed__done" data-ed="done">' + icon(m.done ? "close" : "check") + "<span>" + (m.done ? "Not done yet" : "Mark done") + "</span></button>" : "") +
          '<button type="button" class="iconbtn ed__x" data-ed="cancel" aria-label="Cancel and close">' + icon("close") + "</button>" +
        "</div>" +
        '<div class="ed__row">' +
          '<label class="fld fld--name"><span class="fld__label">Name</span><input class="fld__input" id="ed-name" name="name" type="text" maxlength="80" autocomplete="off" spellcheck="false" placeholder="Name the milestone" value="' + esc(draft.name) + '"></label>' +
          '<div class="fld fld--date"><span class="fld__label" id="ed-date-l">Date</span>' +
            '<div class="fld__date">' +
              '<button type="button" class="iconbtn fld__step" data-step="-1" aria-label="One day earlier">' + MINUS + "</button>" +
              '<span class="fld__dval"><span class="fld__dtext" id="ed-dtext"></span><span class="fld__drel t-mono" id="ed-drel"></span>' +
                '<input class="fld__native" id="ed-date" type="date" aria-labelledby="ed-date-l" value="' + esc(draft.date) + '"></span>' +
              '<button type="button" class="iconbtn fld__step" data-step="1" aria-label="One day later">' + icon("plus") + "</button>" +
            "</div></div>" +
          '<div class="fld fld--guests"><span class="fld__label" id="ed-guests-l">Guests see it</span>' +
            '<div class="fld__swrow"><button type="button" class="sw" role="switch" id="ed-guests" aria-checked="' + draft.forGuests + '" aria-labelledby="ed-guests-l" aria-describedby="ed-guests-d"><i aria-hidden="true"></i></button>' +
            '<span class="sw__sub" id="ed-guests-d">' + esc(guestsSub(draft.forGuests, s)) + "</span></div></div>" +
          '<div class="fld fld--task"><span class="fld__label" id="ed-task-l">Linked task</span>' +
            '<button type="button" class="fld__pick" id="ed-task" aria-haspopup="menu" aria-expanded="false" aria-labelledby="ed-task-l ed-task-v">' +
              '<span class="fld__pickv" id="ed-task-v">' + pickHTML(t) + "</span>" + CHEV_DOWN +
            "</button></div>" +
          '<div class="ed__acts">' +
            '<button type="button" class="btn btn--quiet btn--sm" data-ed="cancel">Cancel</button>' +
            '<button type="submit" class="btn btn--primary btn--sm">' + (draft.id ? "Save" : "Add milestone") + "</button>" +
          "</div>" +
        "</div>" +
        '<p class="ed__err" id="ed-err" role="alert" hidden></p>';
    }

    function wireForm(form, draft, done) {
      var name = form.querySelector("#ed-name"), native = form.querySelector("#ed-date");
      function paintDate() {
        form.querySelector("#ed-dtext").textContent = k.fmtDay(draft.date, { year: phone || draft.date.slice(0, 4) !== d.today().slice(0, 4) });
        form.querySelector("#ed-drel").textContent = k.relative(draft.date, { past: "ago" });
        if (native.value !== draft.date) native.value = draft.date;
      }
      paintDate();
      function onClick(e) {
        var b = e.target.closest && e.target.closest("button, .fld__dval");
        if (!b || !form.contains(b)) return;
        if (b.hasAttribute("data-step")) { draft.date = d.addDays(draft.date, +b.getAttribute("data-step")); paintDate(); return; }
        if (b.classList.contains("fld__dval")) { try { native.showPicker(); } catch (err) { native.focus(); } return; }
        if (b.id === "ed-guests") {
          draft.forGuests = !draft.forGuests; b.setAttribute("aria-checked", String(draft.forGuests));
          if (!phone) { var gs = form.querySelector("#ed-guests-d"); if (gs) gs.textContent = guestsSub(draft.forGuests, d.share(p)); }
          return;
        }
        if (b.id === "ed-task") { pickTask(b, draft); return; }
        var act = b.getAttribute("data-ed");
        if (act === "cancel") done("cancel");
        else if (act === "done") done("toggleDone");
      }
      function onInput(e) {
        if (e.target === name) { draft.name = name.value; var er = form.querySelector("#ed-err"); if (!er.hidden && draft.name.trim()) er.hidden = true; }
        if (e.target === native && native.value) { draft.date = native.value; paintDate(); }
      }
      function onSubmit(e) { e.preventDefault(); done("save"); }
      function onKey(e) {
        if (e.target === native && (e.key === "Enter")) { e.preventDefault(); done("save"); }
      }
      form.addEventListener("click", onClick);
      form.addEventListener("input", onInput);
      form.addEventListener("change", onInput);
      form.addEventListener("submit", onSubmit);
      form.addEventListener("keydown", onKey);
      return name;
    }

    function pickTask(btn, draft) {
      var list = d.tasks({ projectId: p.id });
      var html = '<div class="menu__label">Link a task</div>' +
        '<button class="menu__item" type="button" role="menuitemradio" aria-checked="' + (!draft.taskId) + '" data-task="">' + '<span class="menu__text"><span>No linked task</span></span>' + (!draft.taskId ? icon("check", "menu__check") : "") + "</button>" +
        list.map(function (t) {
          var on = draft.taskId === t.id;
          return '<button class="menu__item" type="button" role="menuitemradio" aria-checked="' + on + '" data-task="' + esc(t.id) + '"><span class="menu__text"><span>' + esc(t.title) + '</span><span class="menu__sub">' + esc(taskLine(t)) + "</span></span>" + (on ? icon("check", "menu__check") : "") + "</button>";
        }).join("");
      var r = btn.getBoundingClientRect();
      var m = Lab.d4.openMenu({ anchor: btn, label: "Linked task", html: html, place: r.top > window.innerHeight / 2 ? "above" : "below", width: Math.max(300, r.width), maxHeight: Math.min(380, Math.round(window.innerHeight * 0.56)) }).el;
      if (!m) return;
      m.addEventListener("click", function (e) {
        var it = e.target.closest && e.target.closest("[data-task]");
        if (!it) return;
        draft.taskId = it.getAttribute("data-task") || null;
        var t = draft.taskId ? d.task(draft.taskId) : null;
        var v = document.getElementById("ed-task-v");
        if (v) v.innerHTML = pickHTML(t);
        Lab.d4.closeMenu(true);
      });
    }

    function finish(draft, how) {
      var m = draft.id ? d.milestone(p, draft.id) : null;
      if (how === "save") {
        var nm = String(draft.name || "").trim();
        if (!nm) {
          var er = document.getElementById("ed-err");
          if (er) { er.textContent = "Give the milestone a name, so the team and guests know what it is."; er.hidden = false; }
          var n = document.getElementById("ed-name"); if (n) n.focus();
          return;
        }
        var patch = { name: nm, date: draft.date, forGuests: !!draft.forGuests, taskId: draft.taskId || null };
        var id = draft.id;
        /* Close first without redrawing, so the world change redraws the rail once and glides. */
        closeEditor({ deferRail: true });
        if (m) {
          var moved = m.date !== draft.date;
          d.setMilestone(p.id, m.id, patch);
          ctx.announce("Saved. " + nm + (moved ? " moves to " + k.fmtLong(draft.date) + "." : "."));
        } else {
          lastAdded = "pending";
          var added = d.addMilestone(p.id, patch);
          id = added.id;
          ctx.announce(nm + " added on " + k.fmtLong(draft.date) + ".");
        }
        focusMark(id);
        return;
      }
      if (how === "toggleDone" && m) {
        closeEditor({ deferRail: true });
        d.setMilestone(p.id, m.id, { done: !m.done });
        ctx.announce(m.name + (m.done ? " marked done." : " is not done yet."));
        focusMark(m.id);
        return;
      }
      closeEditor({ focusId: draft.id || draft.afterId });
    }
    function focusMark(id) {
      if (phone) return;
      var b = markBtn(id);
      if (b) b.focus({ preventScroll: true });
    }

    function openEditor(id, opts) {
      opts = opts || {};
      var m = id ? d.milestone(p, id) : null;
      if (id && (!m || m.cancelled || !m.date)) return;
      var t = m ? linkedTask(p, m) : null;
      var draft = m
        ? { id: m.id, name: m.name, date: m.date, forGuests: m.forGuests !== false, taskId: t ? t.id : null }
        : { id: null, name: "", date: opts.date, forGuests: true, taskId: null, afterId: opts.afterId };
      closeEditor({ silent: true });
      c.ed = { id: draft.id, draft: draft };
      setParam("milestone", draft.id || "new");
      if (Lab.kit.state() !== "edit") Lab.kit.setState("edit");

      if (phone) {
        var opener = document.activeElement;
        c.ed.closeSheet = Lab.d4.openSheet({
          title: draft.id ? "Edit milestone" : "New milestone", label: draft.id ? "Edit " + draft.name : "New milestone", opener: opener,
          render: function (body, close) {
            var f = document.createElement("form");
            f.className = "ed ed--sheet"; f.setAttribute("novalidate", "");
            f.innerHTML = formHTML(draft);
            body.appendChild(f);
            wireForm(f, draft, function (how) { finish(draft, how); });
            return null;
          },
          onClose: function () { if (c.ed && c.ed.closeSheet) { c.ed = null; setParam("milestone", null); if (Lab.kit.state() === "edit") Lab.kit.setState("plan"); } }
        });
        return;
      }

      var i = draft.id ? indexOf(draft.id) : -1;
      var x = draft.id ? markX(i) : (markX(opts.afterIdx) + markX(opts.afterIdx + 1)) / 2;
      railUpdate(null, { selected: draft.id || null, insertShown: draft.id ? (opts.insertShown || null) : null });
      var ped = $("pl-ed"), pin = $("pl-ed-in");
      Array.prototype.forEach.call(pin.querySelectorAll("form"), function (f) { f.remove(); });
      var form = document.createElement("form");
      form.className = "ed ed--row";
      form.setAttribute("novalidate", "");
      form.setAttribute("role", "group");
      form.setAttribute("aria-labelledby", "ed-title");
      form.innerHTML = formHTML(draft);
      pin.appendChild(form);
      /* the caret points at the mark being edited (the rail and the row share a left edge) */
      var off = railBox.getBoundingClientRect().left - form.getBoundingClientRect().left;
      form.querySelector(".ed__caret").style.left = Math.max(18, Math.min(form.clientWidth - 18, x + off)) + "px";
      if (!draft.id) {
        var ghost = document.createElement("span");
        ghost.className = "ed-ghost"; ghost.setAttribute("aria-hidden", "true");
        ghost.style.left = (x + railBox.getBoundingClientRect().left - wrap.getBoundingClientRect().left) + "px";
        ghost.style.top = (railBox.getBoundingClientRect().top - wrap.getBoundingClientRect().top + 37) + "px";
        wrap.appendChild(ghost);
        c.ed.ghost = ghost;
      }
      ped.classList.add("is-open");
      var nameEl = wireForm(form, draft, function (how) { finish(draft, how); });
      c.ed.form = form;
      c.ed.release = Lab.kit.trap(form, { opener: draft.id ? markBtn(draft.id) : null, onClose: function () { finish(draft, "cancel"); }, initial: opts.focus === false ? null : nameEl, focus: opts.focus !== false });
      if (opts.focus !== false && !draft.id) nameEl.focus({ preventScroll: true });
      if (opts.reveal) { var top = root.querySelector(".pstage"); if (top && ctx.scroller.scrollTop > top.offsetTop + 120) ctx.scroller.scrollTo({ top: 0, behavior: ctx.reduced ? "auto" : "smooth" }); }
      paintWork();
    }

    function openNew(after, before) {
      var ms = rail.model.ms;
      var ai = -1;
      if (!after && ms.length < 2) {
        /* a new project holds only its big day: the first milestone lands halfway between today and it */
        var fin = ms.length ? ms[0].m : d.finalMilestone(p);
        var lead = Math.max(1, d.daysBetween(d.today(), fin.date));
        var dd = d.addDays(d.today(), Math.max(1, Math.round(lead / 2)));
        openEditor(null, { date: dd, afterId: null, afterIdx: -1, reveal: true });
        return;
      }
      if (!after) {
        ai = rail.model.nextIdx > -1 && rail.model.nextIdx < ms.length - 1 ? rail.model.nextIdx : Math.max(0, ms.length - 2);
        after = ms[ai].m; before = ms[ai + 1] ? ms[ai + 1].m : null;
      } else ai = indexOf(after.id);
      var gap = before ? d.daysBetween(after.date, before.date) : 14;
      var date = d.addDays(after.date, Math.max(1, Math.round(gap / 2)));
      openEditor(null, { date: date, afterId: after.id, afterIdx: ai, reveal: true });
    }

    function closeEditor(o) {
      o = o || {};
      var ed = c.ed;
      if (!ed) return;
      c.ed = null;
      if (ed.closeSheet) { ed.closeSheet(false); }
      if (ed.release) ed.release(false);
      if (ed.mo) ed.mo.disconnect();
      if (ed.form && !phone && !o.silent && !ctx.reduced && !Lab.kit.reducedMotion()) {
        /* the row folds away under the rail, then goes */
        var f = ed.form, ped = $("pl-ed");
        if (ped) ped.classList.remove("is-open");
        setTimeout(function () { if (!c.ed || c.ed.form !== f) f.remove(); }, 260);
      } else if (ed.form) {
        ed.form.remove();
        if (!o.silent && $("pl-ed")) $("pl-ed").classList.remove("is-open");
      }
      if (ed.ghost) ed.ghost.remove();
      if (o.silent) return;
      setParam("milestone", null);
      if (Lab.kit.state() === "edit") Lab.kit.setState("plan");
      if (o.deferRail) return;
      if (!phone) railUpdate(null, { selected: null, insertShown: null });
      paintWork();
      if (o.focusId) focusMark(o.focusId);
    }
    /* rows in Coming up and Done open the same editor */
    function onRoot(e) {
      var row = e.target.closest && e.target.closest(".up[data-ms]");
      if (row) { openEditor(row.getAttribute("data-ms"), { reveal: true }); return; }
      var fold = e.target.closest && e.target.closest(".fold__btn");
      if (fold) { c.showDone = !c.showDone; paintWork(); var again = root.querySelector(".fold__btn"); if (again) again.focus(); return; }
      var cp = e.target.closest && e.target.closest("[data-copy]");
      if (cp) {
        var url = cp.getAttribute("data-copy");
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).catch(function () {}); } catch (err) { /* no clipboard on file:// */ }
        cp.textContent = "Copied";
        ctx.announce("Link copied");
        setTimeout(function () { if (cp.isConnected) cp.textContent = "Copy link"; }, 1600);
      }
    }
    root.addEventListener("click", onRoot);

    /* a press outside the editor (and outside its menu and the rail's marks) cancels it */
    function onDown(e) {
      if (!c.ed || phone) return;
      var t = e.target;
      if (!t.closest) return;
      if (t.closest(".ed") || t.closest(".ped") || t.closest(".menu") || t.closest(".lrl") || t.closest(".rl-hit") || t.closest(".rl-insert") || t.closest(".up")) return;
      finish(c.ed.draft, "cancel");
    }
    document.addEventListener("pointerdown", onDown, true);

    c.sync = function (state) {
      if (state === "plan" && c.ed) closeEditor({});
      if (state === "edit" && !c.ed) openFromParam(true);
    };
    c.openNew = function () { openNew(); };
    function openFromParam(focus) {
      var want = Lab.kit.param("milestone", "");
      if (want === "new") { openNew(); return; }
      var m = want ? d.milestone(p, want) : null;
      if (!m || m.cancelled || !m.date) {
        /* the edit frame: the next-but-one milestone, so the "+" after its neighbour stays visible */
        var r = rail.model, idx = Math.min(r.ms.length - 2, Math.max(0, r.nextIdx + 1));
        m = r.ms[idx] ? r.ms[idx].m : null;
      }
      if (!m) return;
      var i = indexOf(m.id), ms = rail.model.ms;
      var show = ms[i + 2] && i + 2 < ms.length - 1 ? ms[i + 2].m.id : null;
      openEditor(m.id, { focus: focus, insertShown: show });
    }
    plan = c;
    if (ctx.state === "edit") openFromParam(true);

    return function () {
      if (c.ed) closeEditor({ silent: true });
      off(); offAdd();
      document.removeEventListener("pointerdown", onDown, true);
      root.removeEventListener("click", onRoot);
      rail.destroy();
      if (plan === c) plan = null;
    };
  }

  /* ── 5. the exact page guests see ──────────────────────────────────── */
  function renderGuestView(root, ctx) {
    var d = D(), k = K();
    var p = projectOf(ctx), s = d.share(p);
    var say = s.live
      ? "This is the page " + s.followersText.replace(/ get email updates$/, " follow").replace(/ gets email updates$/, " follows") + ", exactly as they see it."
      : "A private preview. Guests see nothing until you share the page.";
    root.innerHTML = '<div class="gv">' +
      '<div class="gbar" data-ground="floor">' +
        '<span class="gbar__icon" aria-hidden="true">' + icon("eye") + "</span>" +
        '<p class="gbar__text"><b>Guest view</b><span>' + esc(say) + "</span></p>" +
        (s.live ? '<span class="gbar__url t-mono">' + esc(String(s.url).replace(/^https?:\/\//, "")).replace(/\.ie\//, ".ie/<wbr>") + "</span>" : "") +
        '<span class="gbar__today t-mono"><span class="sr-only">Today is </span>' + esc(k.fmtDay(k.now()) + " · " + d.nowTime()) + "</span>" +
        '<a class="btn btn--primary btn--sm gbar__back" href="' + k.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">' + icon("pencil") + "<span>Back to editing</span></a>" +
      "</div>" +
      '<div class="gv__page" id="gv-page"></div></div>';
    var host = root.querySelector("#gv-page");
    var g = ctx.m4.renderGuest(host, p, { theme: k.theme() === "light" ? "light" : "dark" });
    var offTheme = k.onTheme(function (th) { g.update(null, { theme: th === "light" ? "light" : "dark" }); });
    return function () { offTheme(); g.destroy(); };
  }

  /* The list and calendar's one main action: choose a project, then add a milestone to it. */
  function pickProject() {
    var d = D(), k = K();
    var a = document.getElementById(Lab.d4.isPhone() ? "pb-act" : "main-act");
    if (!a) return;
    var html = '<div class="menu__label">Add a milestone to</div>' + d.timelineOrder().map(function (p) {
      return '<button class="menu__item" type="button" role="menuitem" data-pick="' + p.id + '"><span class="tile c-' + p.colour + '" style="width:28px;height:28px" aria-hidden="true">' + esc(p.name.charAt(0)) + '</span><span class="menu__text"><span>' + esc(p.name) + '</span><span class="menu__sub">' + esc(d.countdown(p).label + " · " + k.fmtDay(d.finalMilestone(p).date)) + "</span></span></button>";
    }).join("");
    var m = Lab.d4.openMenu({ anchor: a, label: "Add a milestone to", html: html, place: "below", width: 300 }).el;
    if (!m) return;
    m.addEventListener("click", function (e) {
      var it = e.target.closest && e.target.closest("[data-pick]");
      if (!it) return;
      Lab.d4.closeMenu(false);
      Lab.d4.navigate("edit", { project: it.getAttribute("data-pick"), milestone: "new" });
    });
  }

  Lab.views.timeline = {
    title: function (ctx) {
      var sub = SUB[ctx.state] || "list";
      if (sub === "plan") return projectOf(ctx).name;
      if (sub === "guest") return "Guest view";
      return "Timeline";
    },
    crumbs: function (ctx) {
      var ws = { label: ctx.derive.workspace().name, go: "home" };
      var sub = SUB[ctx.state] || "list";
      if (sub === "cal") return [ws, { label: "Timeline", go: "timeline" }, { label: "Calendar" }];
      if (sub === "plan") return [ws, { label: "Timeline", go: "timeline" }, { label: projectOf(ctx).name }];
      return [ws, { label: "Timeline" }];
    },
    action: function (ctx) {
      var sub = SUB[ctx.state] || "list";
      if (sub === "guest" || ctx.state === "edit") return null;
      if (sub === "plan") return { label: "New milestone", icon: "plus", onClick: function () { if (plan) plan.openNew(); } };
      return { label: "New milestone", icon: "plus", onClick: pickProject };
    },
    chrome: function (ctx) { return ctx.state === "guest" ? "bare" : "full"; },
    render: function (root, ctx) {
      var sub = SUB[ctx.state] || "list";
      var first = !seen[sub];
      seen[sub] = true;
      if (sub === "guest") return renderGuestView(root, ctx);
      if (sub === "plan") return renderPlan(root, ctx, first);
      if (sub === "cal") return renderCalendar(root, ctx, first);
      return renderList(root, ctx, first);
    },
    update: function (root, ctx) {
      var a = SUB[ctx.state], b = SUB[ctx.prev];
      if (!a || a !== b) return false;
      if (a === "plan" && plan && plan.projectId === projectOf(ctx).id) { plan.sync(ctx.state); return true; }
      return false;
    }
  };
})();
