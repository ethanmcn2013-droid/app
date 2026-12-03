/*
 * d1 Home: the front door as a control panel.
 * Greeting and two actions; one strip of figures (the next big day's countdown
 * with its Master 4 rail, then open, due this week, late and done this week,
 * each with eight weeks of trend); Coming up as the rail stack (every project's
 * Master 4 marks on one time axis, today as one line); Needs a look; This week
 * as pixel columns; a year of activity as a pixel map.
 * Every figure comes from Lab.derive. Figures tick when a fact changes.
 */
(function () {
  "use strict";

  var Lab = window.Lab;
  var D = Lab.derive;
  var K = Lab.kit;
  var d1 = Lab.d1;
  var esc = d1.esc;
  var icon = d1.icon;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  var KPI_ORDER = ["open", "due", "late", "done"];
  var KPI_HINT = { open: "Tasks not done yet", due: "Due by Sunday", late: "Past their due date", done: "Ticked off since Monday" };

  function arrowFor(k) {
    if (k.direction === "up") return '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 9.5v-7M3 5.5l3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (k.direction === "down") return '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 2.5v7M3 6.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 6h7" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  }
  function changeTone(k) { return k.direction === "same" ? "is-same" : "is-moved"; }
  /* Done this week compares like with like (Monday to today against the same days last
     week), so "behind" or "ahead of" last week says it in one line. */
  function changeWords(key, k) {
    if (key !== "done" || k.direction === "same") return k.changeLabel.replace(/ this time last week$/, " last week");
    return Math.abs(k.change) + (k.direction === "down" ? " behind last week" : " ahead of last week");
  }

  /* ── greeting ──────────────────────────────────────────────────── */

  function greetHTML() {
    var k = D.kpis();
    var big = D.nextBigDay();
    return '<section class="hm-greet" aria-labelledby="hm-hello">' +
      '<div class="hm-greet-text">' +
        '<p class="hm-eyebrow d1-fig-xs">' + esc(K.fmtLong(D.today()).replace(/ \d{4}$/, "")) + " · " + esc(D.format.time(D.nowTime())) + "</p>" +
        '<h1 class="d1-h1" id="hm-hello">' + esc(D.greeting()) + "</h1>" +
        '<p class="d1-lede hm-sentence" id="hm-sentence">' + esc(D.homeSentence()) + "</p>" +
      "</div>" +
      '<div class="hm-greet-actions">' +
        '<a class="d1-btn" href="' + esc(K.href("tasks", { filter: "late" })) + '" data-to id="hm-late-btn">' + icon("warn") + "<span>Catch up on late</span>" + '<span class="d1-count hm-count-warn">' + d1.fig(k.late.value) + "</span></a>" +
        bigAction(big.project) +
      "</div></section>";
  }

  /* The second action is the next real act on the next big day: share its guest page
     (copy the link) when it is live; otherwise open its plan to share it. */
  function bigAction(p) {
    var sh = D.share(p);
    if (sh.live) return '<button type="button" class="d1-btn" id="hm-big-btn" data-copy="' + esc(sh.url) + '">' + icon("link") + "<span>" + esc("Share " + p.name + "’s page") + "</span></button>";
    return '<a class="d1-btn" href="' + esc(K.href("plan", { project: p.id })) + '" data-to id="hm-big-btn">' + icon("timeline") + "<span>" + esc("Open " + p.name + "’s plan") + "</span></a>";
  }

  /* ── the strip: the countdown and four figures ─────────────────── */

  function stripHTML() {
    var big = D.nextBigDay();
    var p = big.project; var cd = big.countdown;
    var mp = D.milestoneProgress(p);
    var bp = D.boardProgress(p.id);
    var k = D.kpis();
    var cdAria = p.eventTitle + ": " + cd.numeral + " " + cd.unit + " " + cd.noun + ", " + cd.dateLabel + ", " + cd.timeLabel + ", " + cd.place + ". " + mp.label + ". " + bp.label + ".";
    var html = '<section class="hm-strip" aria-label="This week in numbers">' +
      '<a class="hm-cell hm-cd" href="' + esc(K.href("plan", { project: p.id })) + '" data-to aria-label="' + esc(cdAria) + '">' +
        '<span class="hm-cell-head"><span class="d1-label">Next big day</span><span class="hm-cd-go">Open plan' + icon("arrow") + "</span></span>" +
        '<span class="hm-cd-main" aria-hidden="true">' +
          '<span class="d1-display hm-cd-num">' + esc(cd.numeral) + "</span>" +
          '<span class="hm-cd-words"><span class="hm-cd-unit">' + esc(cd.unit) + " " + esc(cd.noun) + '</span><b class="hm-cd-name">' + esc(p.eventTitle) + "</b></span>" +
        "</span>" +
        '<span class="hm-cd-rail" aria-hidden="true"></span>' +
        '<span class="hm-cd-meta" aria-hidden="true">' +
          '<span><span class="hm-k">Date</span><span class="d1-fig-xs">' + esc(K.fmtDay(cd.date)) + "</span></span>" +
          '<span><span class="hm-k">Time</span><span class="d1-fig-xs">' + esc(cd.timeLabel) + "</span></span>" +
          '<span><span class="hm-k">Milestones</span><span class="d1-fig-xs">' + mp.done + "/" + mp.total + "</span></span>" +
          '<span><span class="hm-k">Tasks</span><span class="d1-fig-xs">' + bp.done + "/" + bp.total + "</span></span>" +
        "</span>" +
      "</a>";
    KPI_ORDER.forEach(function (key) {
      var x = k[key];
      var warn = key === "late" && x.value > 0;
      html += '<div class="hm-cell hm-kpi' + (warn ? " is-warn" : "") + '" data-kpi="' + key + '" role="group" aria-label="' + esc(x.label + ": " + x.value + ". " + x.changeLabel + ".") + '">' +
        '<span class="hm-cell-head"><span class="d1-label">' + esc(x.label) + "</span></span>" +
        '<span class="hm-kpi-fig d1-fig-l" aria-hidden="true">' + d1.fig(x.value) + "</span>" +
        '<span class="hm-kpi-hint" aria-hidden="true">' + esc(KPI_HINT[key]) + "</span>" +
        '<span class="hm-kpi-spark">' + d1.spark(x.trend, { height: 28, warn: warn, zero: true }) + "</span>" +
        '<span class="hm-kpi-change ' + changeTone(x) + '" aria-hidden="true">' + arrowFor(x) + "<span>" + esc(changeWords(key, x)) + "</span></span>" +
        "</div>";
    });
    return html + '<span class="hm-strip-cap" aria-hidden="true">Lines show the last 8 weeks</span></section>';
  }

  /* ── Coming up: the rail stack ─────────────────────────────────── */

  function comingHTML() {
    var n = D.timelineOrder().length;
    return '<section class="d1-panel hm-coming" aria-labelledby="hm-coming-h">' +
      '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="hm-coming-h">Coming up <span class="d1-fig-xs d1-muted">' + n + " projects</span></h2>" +
      '<p class="d1-sub">Every project on one timeline, soonest big day first. The line is today.</p></div><span class="hm-range"></span></div>' +
      '<div class="hm-stack"></div></section>';
  }

  /* ── Needs a look ──────────────────────────────────────────────── */

  function needsRows() {
    return D.needsALook().map(function (it) {
      var p = D.project(it.projectId);
      var lead = "", body = "", act = "";
      var reason = esc(it.reason);
      if (it.kind === "project") {
        var st = D.standing(p);
        lead = '<span class="hm-need-lead"><span class="d1-tile" data-pc="' + p.colour + '">' + esc(p.name.charAt(0)) + "</span></span>";
        body = '<span class="hm-need-title"><a href="' + esc(K.href("plan", { project: p.id })) + '" data-to class="hm-need-link">' + esc(it.title) + '</a><span class="d1-chip d1-chip--warn">' + esc(st.label) + "</span></span>" +
          '<span class="hm-need-why">' + esc(st.reason) + "</span>";
        act = '<a class="d1-btn d1-btn--sm d1-btn--ghost" href="' + esc(K.href("plan", { project: p.id })) + '" data-to aria-label="Open ' + esc(p.name) + '">Open' + icon("chev") + "</a>";
      } else {
        var parts = String(it.reason).split(" · ");
        var first = parts.shift();
        reason = '<span class="' + (it.kind === "late" ? "d1-warn" : "") + '">' + esc(first) + "</span>" + (parts.length ? " · " + esc(parts.join(" · ")) : "");
        lead = '<span class="hm-need-lead ' + (it.kind === "late" ? "is-late" : "is-wait") + '">' + icon(it.kind === "late" ? "warn" : "wait") + "</span>";
        body = '<span class="hm-need-title"><a href="' + esc(K.href("tasks", { project: it.projectId, task: it.taskId })) + '" data-to class="hm-need-link">' + esc(it.title) + "</a></span>" +
          '<span class="hm-need-why"><span class="d1-swatch" data-pc="' + p.colour + '"></span>' + reason + "</span>";
        act = it.kind === "late"
          ? '<button type="button" class="d1-btn d1-btn--sm hm-done" data-task="' + esc(it.taskId) + '" aria-label="Mark ' + esc(it.title) + ' done">' + icon("check") + "<span>Done</span></button>"
          : '<a class="d1-btn d1-btn--sm d1-btn--ghost" href="' + esc(K.href("tasks", { project: it.projectId, task: it.taskId })) + '" data-to aria-label="Open ' + esc(it.title) + '">Open' + icon("chev") + "</a>";
      }
      return '<li class="hm-need" data-id="' + esc(it.id) + '"><div class="hm-need-in">' + lead + '<span class="hm-need-body">' + body + "</span>" + act + "</div></li>";
    }).join("");
  }

  function needsHTML() {
    var list = D.needsALook();
    return '<section class="d1-panel hm-needs" aria-labelledby="hm-needs-h">' +
      '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="hm-needs-h">Needs a look <span class="d1-fig-xs d1-muted" id="hm-needs-n">' + list.length + "</span></h2>" +
      '<p class="d1-sub">Projects off course first, then late work, then what you are waiting on.</p></div></div>' +
      (list.length ? '<ul class="hm-needs-list" id="hm-needs-list">' + needsRows() + "</ul>" : '<p class="hm-clear">Nothing needs a look. Everything is on time.</p>') +
      "</section>";
  }

  /* ── This week: pixel columns ──────────────────────────────────── */

  function weekParts() {
    var k = D.kpis();
    return [
      { key: "done", value: k.done.value, label: "done" },
      { key: "due", value: k.due.value, label: "due" },
      { key: "late", value: k.late.value, label: "late" }
    ];
  }

  function weekDays() {
    var weeks = D.activityWeeks();
    return weeks[weeks.length - 1];
  }

  /* This week as a small table: one column a day, done, due and late on shared
     baselines, the day under them. Zero is a quiet dot so the counts stand out. */
  var WEEK_ROWS = [{ k: "done", label: "Done" }, { k: "due", label: "Due" }, { k: "late", label: "Late" }];
  function weekCells() {
    var wk = weekDays();
    var due = D.dueThisWeek();
    var late = D.lateTasks();
    return wk.days.map(function (day, i) {
      var date = day ? day.date : D.addDays(wk.start, i);
      return {
        date: date, future: !day, today: date === D.today(),
        done: day ? day.count : 0,
        due: due.filter(function (t) { return t.due === date; }).length,
        late: late.filter(function (t) { return t.due === date; }).length
      };
    });
  }
  function weekColsHTML(fresh) {
    var cells = weekCells();
    var head = '<span class="hm-wt-k" aria-hidden="true"></span>' + cells.map(function (c) {
      var aria = K.fmtLong(c.date).replace(/ \d{4}$/, "") + ": " + D.plural(c.done, "task") + " done, " + c.due + " due, " + c.late + " late";
      return '<span class="hm-wt-col' + (c.today ? " is-today" : "") + (c.future ? " is-future" : "") + '" role="img" aria-label="' + esc(aria) + '"></span>';
    }).join("");
    var rows = WEEK_ROWS.map(function (r) {
      return '<span class="hm-wt-k" aria-hidden="true">' + esc(r.label) + "</span>" + cells.map(function (c) {
        var n = c[r.k];
        var isNew = fresh && r.k === "done" && c.today;
        return '<span class="hm-wt-n' + (c.today ? " is-today" : "") + (n ? "" : " is-zero") + (r.k === "late" && n ? " d1-warn" : "") + '" data-k="' + r.k + '" data-date="' + c.date + '" aria-hidden="true">' + (n ? (isNew ? d1.fig(n) : esc(n)) : "·") + "</span>";
      }).join("");
    }).join("");
    var days = '<span class="hm-wt-k" aria-hidden="true"></span>' + cells.map(function (c) {
      return '<span class="hm-wt-day' + (c.today ? " is-today" : "") + (c.future ? " is-future" : "") + '" aria-hidden="true"><b>' + esc(K.fmtWeekday(c.date).slice(0, 3)) + '</b><span class="d1-fig-xs">' + esc(Number(c.date.slice(8))) + "</span></span>";
    }).join("");
    return head + rows + days;
  }

  function weekHTML() {
    var wk = weekDays();
    var end = D.addDays(wk.start, 6);
    var parts = weekParts();
    var due = D.dueThisWeek();
    return '<section class="d1-panel hm-week" aria-labelledby="hm-week-h">' +
      '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="hm-week-h">This week</h2>' +
      '<p class="d1-sub"><span class="mono">' + esc(K.fmtDay(wk.start) + " to " + K.fmtDay(end)) + "</span></p></div>" +
        '<div class="hm-week-figs">' + parts.map(function (p) {
          return '<span class="hm-wf" data-k="' + p.key + '"><span class="d1-fig-m' + (p.key === "late" && p.value ? " d1-warn" : "") + '">' + d1.fig(p.value) + '</span><span class="hm-wf-label">' + esc(p.label) + "</span></span>";
        }).join("") + "</div></div>" +
      '<div class="hm-week-body">' +
        '<div class="hm-wt" id="hm-days" role="group" aria-label="Each day this week">' + weekColsHTML(false) + "</div>" +
        '<div class="hm-due"><span class="d1-label">Due next</span><ul>' + due.slice(0, 3).map(function (t) {
          var p = D.project(t.projectId);
          return '<li><a class="hm-due-row" href="' + esc(K.href("tasks", { project: t.projectId, task: t.id })) + '" data-to><span class="d1-swatch" data-pc="' + p.colour + '"></span><span class="hm-due-t">' + esc(t.title) + '</span><span class="hm-due-d">' + esc(D.dueLabel(t)) + "</span></a></li>";
        }).join("") + "</ul></div>" +
      "</div></section>";
  }

  /* ── a year of activity: the pixel map ─────────────────────────── */

  function yearHTML(phone) {
    var weeks = D.activityWeeks();
    if (phone) weeks = weeks.slice(-18);
    var sum = D.activitySummary();
    var today = D.today();
    var months = [];
    var lastM = -1;
    weeks.forEach(function (w, i) {
      var m = Number(w.start.slice(5, 7));
      if (m !== lastM) { if (i > 0 || phone) months.push({ i: i, label: K.fmtMonth(w.start).slice(0, 3) }); lastM = m; }
    });
    var cols = weeks.map(function (w) {
      return '<span class="hm-yc">' + w.days.map(function (d) {
        if (!d) return '<span class="hm-yd is-none"></span>';
        return '<span class="hm-yd" data-l="' + sum.level(d.count) + '" data-date="' + d.date + '" data-n="' + d.count + '"' + (d.date === today ? ' data-today="true"' : "") + "></span>";
      }).join("") + "</span>";
    }).join("");
    return '<section class="d1-panel hm-year" aria-labelledby="hm-year-h">' +
      '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="hm-year-h">A year of activity</h2>' +
      '<p class="d1-sub">Each square is a day. The stronger the square, the more got done.</p></div>' +
      '<div class="hm-year-figs">' +
        '<span><span class="d1-fig-m">' + d1.fig(sum.total) + '</span><span class="hm-wf-label">things done</span></span>' +
        '<span><span class="d1-fig-m">' + sum.activeDays + '</span><span class="hm-wf-label">days with work</span></span>' +
        '<span><span class="d1-fig-m">' + sum.max + '</span><span class="hm-wf-label">most in a day</span></span>' +
      "</div></div>" +
      '<div class="hm-year-body"><div class="hm-year-map" style="--weeks:' + weeks.length + '" role="img" aria-label="' + esc(sum.label + ", " + sum.activeDays + " days with work, " + K.fmtDay(sum.from) + " to today.") + '">' +
        '<span class="hm-year-months">' + months.map(function (m) { return '<span style="grid-column:' + (m.i + 1) + '">' + esc(m.label) + "</span>"; }).join("") + "</span>" +
        '<span class="hm-year-wd"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></span>' +
        '<span class="hm-year-grid">' + cols + "</span>" +
        '<span class="hm-year-end" aria-hidden="true">' + [0, 1, 2, 3, 4, 5, 6].map(function (i) { return "<span>" + (i === D.weekdayIndex(today) ? "Today" : "") + "</span>"; }).join("") + "</span>" +
      '</div><span class="hm-year-tip" aria-hidden="true"></span></div></section>';
  }

  /* ── render ────────────────────────────────────────────────────── */

  function render(host, ctx) {
    var phone = ctx.isPhone;
    var root = document.createElement("div");
    root.className = "hm";
    root.innerHTML = greetHTML() + stripHTML() + comingHTML() +
      '<div class="hm-pair">' + needsHTML() + weekHTML() + "</div>" + yearHTML(phone);
    host.appendChild(root);

    /* The next big day's own Master 4 rail, marks only, with today. */
    var big = D.nextBigDay();
    var railInst = Lab.rail.render($(".hm-cd-rail", root), big.project, { size: "mini", showToday: true, label: big.project.eventTitle + " milestones" });

    /* The rail stack, on one axis, with a range control. */
    var range = ctx.param("range", phone ? "quarter" : "half");
    var stack = d1.stack.render($(".hm-stack", root), D.timelineOrder(), {
      range: range, size: "mini", labels: "next", dense: true, caption: "Projects by next big day"
    });
    $(".hm-range", root).appendChild(d1.stack.rangeControl(range, function (id) {
      stack.setRange(id);
      K.announce("Showing " + d1.stack.RANGES.filter(function (r) { return r.id === id; })[0].aria.toLowerCase());
    }));

    /* Needs a look: tick a late task off right here. Share: copy the guest link. */
    root.addEventListener("click", function (e) {
      var cp = e.target.closest && e.target.closest("#hm-big-btn[data-copy]");
      if (cp) {
        var url = cp.getAttribute("data-copy"); var label = $("span", cp); var was = label.textContent;
        var done = function () { label.textContent = "Link copied"; K.announce(D.nextBigDay().project.name + "’s guest link copied"); setTimeout(function () { label.textContent = was; }, 1600); };
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done(); } catch (err) { done(); }
        return;
      }
      var b = e.target.closest && e.target.closest(".hm-done");
      if (!b) return;
      var id = b.getAttribute("data-task");
      var t = D.task(id);
      var li = b.closest(".hm-need");
      if (li) li.classList.add("is-leaving");
      b.disabled = true;
      D.setTaskStatus(id, "done");
      K.announce("Marked done: " + (t ? t.title : "task") + ". " + D.homeSentence());
    });

    /* Heat map tip. */
    var map = $(".hm-year-body", root); var tip = $(".hm-year-tip", root);
    map.addEventListener("mouseover", function (e) {
      var c = e.target.closest && e.target.closest(".hm-yd[data-date]");
      if (!c) { tip.removeAttribute("data-open"); return; }
      var n = Number(c.getAttribute("data-n"));
      tip.textContent = K.fmtDay(c.getAttribute("data-date")) + " · " + (n ? D.plural(n, "thing") + " done" : "nothing done");
      var br = map.getBoundingClientRect(); var cr = c.getBoundingClientRect();
      tip.style.left = Math.min(Math.max(60, cr.left - br.left + cr.width / 2), br.width - 60) + "px";
      tip.style.top = cr.top - br.top - 6 + "px";
      tip.setAttribute("data-open", "true");
    });
    map.addEventListener("mouseleave", function () { tip.removeAttribute("data-open"); });

    /* When a fact changes, figures tick and segments grow; nothing redraws from zero. */
    function update() {
      var k = D.kpis();
      KPI_ORDER.forEach(function (key) {
        var cell = $('[data-kpi="' + key + '"]', root); if (!cell) return;
        var x = k[key];
        d1.tickTo($(".hm-kpi-fig .d1-tick", cell), x.value);
        var warn = key === "late" && x.value > 0;
        cell.classList.toggle("is-warn", warn);
        cell.setAttribute("aria-label", x.label + ": " + x.value + ". " + x.changeLabel + ".");
        $(".hm-kpi-spark", cell).innerHTML = d1.spark(x.trend, { height: 28, warn: warn, zero: true });
        var ch = $(".hm-kpi-change", cell);
        ch.className = "hm-kpi-change " + changeTone(x);
        ch.innerHTML = arrowFor(x) + "<span>" + esc(changeWords(key, x)) + "</span>";
      });
      $("#hm-sentence", root).textContent = D.homeSentence();
      d1.tickTo($("#hm-late-btn .d1-tick", root), k.late.value);
      var parts = weekParts();
      parts.forEach(function (p) {
        var f = $('.hm-wf[data-k="' + p.key + '"]', root);
        d1.tickTo($(".d1-tick", f), p.value);
        if (p.key === "late") $(".d1-fig-m", f).classList.toggle("d1-warn", p.value > 0);
      });
      var prevDone = $('.hm-wt-n[data-k="done"].is-today', root);
      var was = prevDone ? (Number(prevDone.textContent) || 0) : 0;
      $("#hm-days", root).innerHTML = weekColsHTML(true);
      var nowDone = $('.hm-wt-n[data-k="done"].is-today .d1-tick', root);
      if (nowDone) { var to = nowDone.getAttribute("data-v"); nowDone.setAttribute("data-v", String(was)); nowDone.innerHTML = '<span class="d1-tick-d"><span>' + was + "</span></span>"; d1.tickTo(nowDone, to); }
      var sum = D.activitySummary();
      d1.tickTo($(".hm-year-figs .d1-tick", root), sum.total);
      var tc = $('.hm-yd[data-today="true"]', root);
      if (tc) { var td = D.activity().slice(-1)[0]; tc.setAttribute("data-l", sum.level(td.count)); tc.setAttribute("data-n", td.count); }
      var n = D.needsALook().length;
      setTimeout(function () {
        var list = $("#hm-needs-list", root);
        if (list) list.innerHTML = needsRows();
        $("#hm-needs-n", root).textContent = String(n);
        stack.setProjects(D.timelineOrder());
      }, 240);
    }
    var off = D.onChange(update);

    return function () { off(); stack.destroy(); if (railInst && railInst.destroy) railInst.destroy(); };
  }

  Lab.views.home = {
    title: "Home",
    nav: "home",
    crumbs: function () { return [{ label: D.workspace().name, to: "home" }, { label: "Home" }]; },
    action: { label: "New task", short: "New task", icon: "plus", key: "N", to: "tasks", params: { compose: "1" } },
    render: render
  };
})();
