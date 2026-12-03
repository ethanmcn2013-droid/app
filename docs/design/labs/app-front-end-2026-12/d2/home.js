/*
 * d2 Home: the front door. One spine of Master 4 across the top, then the next big
 * day as one numeral alone on the sheet, with the greeting folded into its eyebrow
 * and one sentence and two actions under it. Then this week, four figures, what
 * needs a look, what is coming up, a year of activity.
 * Every fact comes from Lab.derive.
 */
(function () {
  "use strict";

  var Lab = window.Lab;

  function arrowFor(direction) {
    if (direction === "up") return '<svg class="h-chg-i" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 8.25V1.75M2.25 4.5 5 1.75 7.75 4.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    if (direction === "down") return '<svg class="h-chg-i" viewBox="0 0 10 10" aria-hidden="true"><path d="M5 1.75v6.5M2.25 5.5 5 8.25 7.75 5.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return '<svg class="h-chg-i" viewBox="0 0 10 10" aria-hidden="true"><path d="M1.75 5h6.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  }

  /* An 8-week trend line. Geometry only: the values are derive's. */
  function spark(trend, key) {
    var w = 120, hgt = 36, pad = 4;
    var min = Math.min.apply(null, trend), max = Math.max.apply(null, trend);
    var span = max - min || 1;
    var pts = trend.map(function (v, i) {
      var x = (i / (trend.length - 1)) * w;
      var y = pad + (1 - (v - min) / span) * (hgt - pad * 2);
      return [x, y];
    });
    var line = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    var area = line + " L" + w + " " + hgt + " L0 " + hgt + " Z";
    var last = pts[pts.length - 1];
    return '<div class="h-spark" aria-hidden="true"><svg viewBox="0 0 ' + w + " " + hgt + '" preserveAspectRatio="none">' +
      '<path class="h-spark-area" d="' + area + '"/><path class="h-spark-line" d="' + line + '" vector-effect="non-scaling-stroke"/></svg>' +
      '<span class="h-spark-dot' + (key === "late" ? " is-warn" : "") + '" style="left:' + (last[0] / w * 100).toFixed(2) + "%;top:" + (last[1] / hgt * 100).toFixed(2) + '%"></span></div>';
  }

  Lab.views.home = function (el, ctx) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc, icon = ctx.icon;
    var rail = null;
    var off = null;
    var offSpine = null;

    ctx.bar({
      title: "Home",
      action: { label: "New task", toast: "New task opens the task form. It is outside this design round." },
    });

    function draw() {
      if (offSpine) { offSpine(); offSpine = null; }
      if (rail) { rail.destroy(); rail = null; }
      var big = D.nextBigDay();
      var p = big.project;
      var cd = big.countdown;
      var mp = D.milestoneProgress(p);
      var nm = D.nextMilestone(p);
      var kp = D.kpis();
      var today = D.today();
      var html = [];

      html.push('<div class="d2-page h-page">');

      /* 1 · The spine: Master 4's rail for the next big day, thin, across the top.
         Its pulsing Next is the view's one indigo moment; nothing else here is indigo. */
      html.push('<section class="h-spine" aria-labelledby="h-spine-name">' +
        '<div class="h-spine-head">' +
        '<a class="h-spine-name" id="h-spine-name" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '">' + esc(p.name) + "</a>" +
        '<span class="h-spine-sep" aria-hidden="true"></span>' +
        '<span class="h-spine-meta">' + esc(mp.label) + "</span>" +
        (nm ? '<span class="h-spine-next"><span class="h-next-word">Next</span>' + esc(nm.name) + ' <span class="h-spine-date mono">' + esc(kit.fmtDay(nm.date)) + "</span></span>" : "") +
        "</div>" +
        '<div class="h-spine-rail" id="h-spine-rail"></div>' +
        "</section>");

      /* 2 · The next big day: one numeral, alone. The greeting is folded into the
         eyebrow so the numeral is the only display-size thing in view. */
      var first = D.homeSentence().split(". ")[0].replace(/\.$/, "") + ".";
      var lede = first + (nm ? " Next up: " + nm.name + ", " + kit.relative(nm.date) + "." : "");
      html.push('<section class="h-big" aria-labelledby="h-big-names">' +
        '<p class="d2-eyebrow h-eyebrow">' + esc(D.greeting() + " · " + kit.fmtLong(kit.now()) + (ctx.isPhone ? "" : " · " + kit.fmtTime(kit.now()))) + "</p>" +
        '<h1 class="h-big-names" id="h-big-names"><span class="h-big-k">Next big day</span><span class="h-big-sep" aria-hidden="true"></span><span>' + esc(p.name) + "</span></h1>" +
        '<p class="h-big-count"><span class="h-numeral">' + esc(cd.numeral) + '</span><span class="h-unit"><span>' + esc(cd.unit) + "</span><span>" + esc(cd.noun) + "</span></span></p>" +
        '<p class="h-big-meta"><span>' + esc(cd.dateLabel) + '</span><span class="h-dot" aria-hidden="true"></span><span class="h-meta-rest"><span>' + esc(cd.timeLabel) + '</span><span class="h-dot" aria-hidden="true"></span><span>' + esc(cd.place) + "</span></span></p>" +
        '<div class="h-after">' +
        '<p class="d2-lede h-sentence">' + esc(lede) + "</p>" +
        '<div class="h-actions">' +
        '<a class="d2-btn d2-btn--line d2-btn--lg" href="' + esc(kit.href("tasks", { project: p.id })) + '" data-state-to="tasks" data-project="' + esc(p.id) + '">' + icon("tasks") + "<span>See what is due</span></a>" +
        '<a class="d2-btn d2-btn--text d2-btn--lg" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '"><span>Open ' + esc(p.name) + "’s plan</span>" + icon("arrow") + "</a>" +
        "</div></div>" +
        "</section>");

      /* 4 · This week: four figures, then the days. */
      var week = D.activityWeeks();
      week = week[week.length - 1];
      var weekEnd = D.addDays(week.start, 6);
      html.push('<section class="d2-section h-week" aria-labelledby="h-week-title">' +
        '<div class="d2-section-head"><h2 id="h-week-title">This week</h2><span class="d2-section-meta">' + esc(kit.fmtDay(week.start) + " to " + kit.fmtDay(weekEnd)) + "</span></div>");

      html.push('<div class="h-kpis d2-card">');
      ["open", "due", "late", "done"].forEach(function (k) {
        var x = kp[k];
        var tone = x.good === true ? "good" : x.good === false ? (k === "late" ? "warn" : "bad") : "same";
        html.push('<div class="h-kpi h-kpi--' + k + '">' +
          '<div class="h-kpi-label">' + (k === "late" ? '<span class="h-warn-dot" aria-hidden="true"></span>' : "") + esc(x.label) + "</div>" +
          '<div class="h-kpi-row"><span class="h-kpi-figure">' + esc(x.value) + "</span>" + spark(x.trend, k) + "</div>" +
          '<div class="h-kpi-chg h-kpi-chg--' + tone + '">' + arrowFor(x.direction) + "<span>" + esc(x.changeLabel) + "</span></div>" +
          '<span class="sr-only">Eight weeks: ' + esc(x.trend.join(", ")) + ".</span>" +
          "</div>");
      });
      html.push("</div>");

      var due = D.dueThisWeek();
      html.push('<ol class="h-days" aria-label="Day by day">');
      week.days.forEach(function (d, i) {
        var iso = D.addDays(week.start, i);
        var rel = D.daysFromToday(iso);
        var cls = rel < 0 ? "is-past" : rel === 0 ? "is-today" : "is-ahead";
        var items = due.filter(function (t) { return t.due === iso; });
        var dayName = kit.fmtWeekday(iso).slice(0, 3);
        var dayNum = kit.fmtShort(iso).split(" ")[0];
        var body = [];
        if (d && d.count) {
          var pips = "";
          for (var n = 0; n < d.count; n += 1) pips += "<i></i>";
          body.push('<p class="h-day-done"><span class="h-pips" aria-hidden="true">' + pips + "</span><span>" + d.count + " done</span></p>");
        }
        if (items.length) {
          body.push('<ul class="h-day-due">' + items.map(function (t) {
            var pr = D.project(t.projectId);
            return '<li><a href="' + esc(kit.href("tasks", { project: t.projectId })) + '" data-state-to="tasks" data-project="' + esc(t.projectId) + '"><span class="d2-swatch d2-p' + pr.colour + '"></span><span>' + esc(t.title) + "</span></a></li>";
          }).join("") + "</ul>");
        }
        if (!body.length) body.push('<p class="h-day-empty">' + (rel < 0 ? "Quiet" : "Nothing due") + "</p>");
        html.push('<li class="h-day ' + cls + '"' + (rel === 0 ? ' aria-current="date"' : "") + ">" +
          '<p class="h-day-head"><span class="h-day-name">' + esc(rel === 0 ? "Today" : dayName) + '</span><span class="h-day-num mono">' + esc(dayNum) + "</span></p>" +
          body.join("") + "</li>");
      });
      html.push("</ol></section>");

      /* 5 · Needs a look and Coming up, side by side. */
      var needs = D.needsALook();
      var kindWord = { project: "Project", late: "Late", waiting: "Waiting" };
      html.push('<div class="h-two">');
      html.push('<section class="d2-section h-needs" aria-labelledby="h-needs-title">' +
        '<div class="d2-section-head"><h2 id="h-needs-title">Needs a look</h2><span class="d2-section-meta">' + esc(D.plural(needs.length, "thing")) + "</span></div>" +
        '<ul class="d2-rows">' + needs.map(function (n) {
          var to = n.kind === "project" ? "projects" : "tasks";
          return '<li><a class="d2-rowbtn h-need" href="' + esc(kit.href(to, { project: n.projectId })) + '" data-state-to="' + to + '" data-project="' + esc(n.projectId) + '">' +
            '<span class="h-tone h-tone--' + esc(n.tone) + '" aria-hidden="true"></span>' +
            '<span class="h-need-text"><span class="h-need-title">' + esc(n.title) + '</span><span class="h-need-reason">' + esc(n.reason) + "</span></span>" +
            '<span class="h-need-kind">' + esc(kindWord[n.kind] || "") + "</span>" + icon("arrow", "d2-go") + "</a></li>";
        }).join("") + "</ul></section>");

      var cu = D.comingUp(5);
      html.push('<section class="d2-section h-coming" aria-labelledby="h-coming-title">' +
        '<div class="d2-section-head"><h2 id="h-coming-title">Coming up</h2><a class="d2-link h-more" href="' + esc(kit.href("timeline", { project: null })) + '" data-state-to="timeline">Timeline</a></div>' +
        '<ul class="d2-rows">' + cu.map(function (c) {
          return '<li><a class="d2-rowbtn h-cu" href="' + esc(kit.href("plan", { project: c.project.id })) + '" data-state-to="plan" data-project="' + esc(c.project.id) + '">' +
            '<span class="h-cu-days"><span class="n">' + esc(c.days) + '</span><span class="u">' + (c.days === 1 ? "day" : "days") + "</span></span>" +
            '<span class="h-cu-text"><span class="t">' + esc(c.milestone.name) + '</span><span class="s"><span class="d2-swatch d2-p' + c.project.colour + '"></span>' + esc(c.project.name) + "</span></span>" +
            '<span class="h-cu-date mono">' + esc(c.dateLabel) + "</span></a></li>";
        }).join("") + "</ul></section>");
      html.push("</div>");

      /* 6 · A year of activity. */
      var sum = D.activitySummary();
      var weeks = D.activityWeeks();
      if (ctx.isPhone) weeks = weeks.slice(-20);
      var months = [];
      weeks.forEach(function (w, i) {
        var m = kit.fmtMonth(w.start).slice(0, 3);
        var prev = i ? kit.fmtMonth(weeks[i - 1].start).slice(0, 3) : null;
        if (m !== prev) months.push({ i: i, m: m });
      });
      if (months.length > 1 && months[1].i - months[0].i < 3) months.shift();
      var cells = [];
      weeks.forEach(function (w) {
        w.days.forEach(function (d) {
          if (!d) { cells.push('<span class="c is-future"></span>'); return; }
          var lv = sum.level(d.count);
          var isToday = d.date === today;
          cells.push('<span class="c l' + lv + (isToday ? " is-today" : "") + '" title="' + esc(kit.fmtDay(d.date) + " · " + d.count + " done") + '"></span>');
        });
      });
      html.push('<section class="d2-section h-year" aria-labelledby="h-year-title">' +
        '<div class="d2-section-head"><h2 id="h-year-title">A year of activity</h2><span class="d2-section-meta">' + esc(sum.label) + "</span></div>" +
        '<div class="h-heat" style="--weeks:' + weeks.length + '">' +
        '<div class="h-heat-months" aria-hidden="true">' + months.map(function (m) { return '<span style="grid-column:' + (m.i + 1) + ' / span 1">' + esc(m.m) + "</span>"; }).join("") + "</div>" +
        '<div class="h-heat-days" aria-hidden="true"><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span><span></span></div>' +
        '<div class="h-heat-grid" role="img" aria-label="' + esc(sum.label + ", " + D.plural(sum.activeDays, "active day") + ". The busiest day had " + sum.max + " done.") + '">' + cells.join("") + "</div>" +
        "</div>" +
        '<div class="h-heat-foot"><span class="d2-label">' + esc(D.plural(sum.activeDays, "active day")) + ' · today is outlined</span><span class="h-legend" aria-hidden="true"><span>Less</span><i class="c l0"></i><i class="c l1"></i><i class="c l2"></i><i class="c l3"></i><i class="c l4"></i><span>More</span></span></div>' +
        "</section>");

      html.push("</div>");
      el.innerHTML = html.join("");

      /* The spine itself: Master 4's marks at their own size, labels on hover. */
      var host = el.querySelector("#h-spine-rail");
      if (host && Lab.rail) {
        rail = Lab.rail.render(host, p, {
          size: "compact",
          labels: "none",
          tips: true,
          showToday: true,
          label: p.name + "’s milestones, " + mp.label,
        });
        /* Only Next is flagged on the spine; "For guests" belongs to the plan. Every
           mark answers hover and focus with its name and date (the rail's own tip). */
        offSpine = Lab.d2.afterRail(host, function (h) {
          Array.prototype.forEach.call(h.querySelectorAll(".rl-flag:not(.rl-flag--next), .rl-today-label"), function (f) { f.remove(); });
        });
      }
    }

    draw();
    off = D.onChange(function () { draw(); });

    return function () {
      if (off) off();
      if (offSpine) offSpine();
      if (rail) rail.destroy();
    };
  };
})();
