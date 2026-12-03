/*
 * d4 Home: the next big day as a stage, then the working sheet (this week, four figures,
 * needs a look, coming up, a year of activity). Every fact comes from Lab.derive.
 */
(function () {
  "use strict";
  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};

  function arrows(dir) {
    if (dir === "up") return '<path d="M10 15V5M6 9l4-4 4 4"/>';
    if (dir === "down") return '<path d="M10 5v10M6 11l4 4 4-4"/>';
    return '<path d="M5 10h10"/>';
  }

  Lab.views.home = {
    title: "Home",
    crumbs: function (ctx) { return [{ label: ctx.derive.workspace().name, go: "home" }, { label: "Home" }]; },
    action: { label: "New task", icon: "plus", go: "tasks", extra: { compose: "1" } },
    render: function (root, ctx) {
      var D = ctx.derive, K = ctx.kit, esc = ctx.esc, icon = ctx.icon;
      var big = D.nextBigDay(), p = big.project, cd = big.countdown;
      var mp = D.milestoneProgress(p), nx = D.nextMilestone(p);
      var arrive = ctx.first && !ctx.reduced;
      var phone = ctx.isPhone;
      var kp = D.kpis();
      var weekStart = D.weekStart(D.today());
      var weekEnd = D.addDays(weekStart, 6);

      /* ── the stage ──
         One job: the next big day, at a glance, and the two after it. The plan is where it is worked. */
      var after = D.timelineOrder().filter(function (q) { return q.id !== p.id; }).slice(0, 2);
      var afterHTML = after.map(function (q, i) {
        var qc = D.countdown(q), qs = D.standing(q);
        var warn = qs.tone === "warn" || qs.id === "atRisk" || qs.id === "offTrack";
        return '<a class="aft a-rise" style="--i:' + (5 + i) + '" href="' + K.href("plan", { project: q.id }) + '" data-go="plan" data-project="' + q.id + '" aria-label="' + esc(q.name + ", " + qc.numeral + " " + qc.unit + " " + qc.noun + ", " + K.fmtLong(qc.date) + ". " + qs.label) + '">' +
          '<span class="aft__num" aria-hidden="true">' + Lab.d4.numeralHTML(qc.numeral, "t-num-s") + "</span>" +
          '<span class="aft__body" aria-hidden="true">' +
            '<span class="aft__name"><span class="swatch c-' + q.colour + '"></span><span class="aft__nm">' + esc(q.name) + "</span>" + (warn ? '<span class="tag tag--warn aft__tag">' + esc(qs.label) + "</span>" : "") + "</span>" +
            '<span class="aft__date">' + esc(qc.unit + " " + qc.noun + " · " + K.fmtDay(qc.date)) + "</span>" +
            '<span class="aft__rail" data-aft="' + q.id + '"></span>' +
          "</span>" +
        "</a>";
      }).join("");
      var stage =
        '<section class="stage hstage" data-ground="floor" aria-labelledby="hs-names">' +
          '<div class="hstage__greet a-rise" style="--i:0">' +
            '<h1 class="hstage__greeting">' + esc(D.greeting()) + "</h1>" +
            '<p class="hstage__sentence">' + esc(D.homeSentence()) + "</p>" +
            '<div class="hstage__acts">' +
              '<a class="btn btn--quiet btn--sm" href="' + K.href("tasks") + '" data-go="tasks">' + icon("tasks") + "<span>Open the board</span></a>" +
              '<a class="btn btn--quiet btn--sm" href="' + K.href("timeline") + '" data-go="timeline">' + icon("timeline") + "<span>All countdowns</span></a>" +
            "</div>" +
          "</div>" +
          '<div class="hstage__hero">' +
            '<div class="hstage__count">' +
              '<p class="hstage__kicker a-rise" style="--i:1"><span class="swatch c-' + p.colour + '" aria-hidden="true"></span>Next big day</p>' +
              '<h2 class="t-headline hstage__names a-rise" style="--i:1" id="hs-names">' + esc(p.name) + "</h2>" +
              '<p class="hstage__num a-rise" style="--i:2">' + Lab.d4.numeralHTML(cd.numeral, "t-num-xxl") +
                '<span class="hstage__unit">' + esc(cd.unit) + "<br>" + esc(cd.noun) + "</span></p>" +
            "</div>" +
            '<div class="hstage__facts a-rise" style="--i:3">' +
              '<div class="hstage__top">' +
                '<p class="hstage__daylabel">' + esc(cd.noun.charAt(0).toUpperCase() + cd.noun.slice(1) + " · " + cd.weekday) + "</p>" +
                '<p class="hstage__date">' + esc(K.fmtLong(cd.date).replace(/^\w+ /, "")) + "</p>" +
                '<p class="hstage__place">' + esc(cd.timeLabel + " · " + cd.place) + "</p>" +
              "</div>" +
              '<div class="hstage__bottom">' +
                '<div class="hstage__prog"><span>' + esc(mp.label) + '</span><span class="hstage__bar" aria-hidden="true"><i style="width:' + Math.round(mp.done / mp.total * 100) + '%"></i></span></div>' +
                (nx ? '<p class="hstage__next"><span class="tag tag--next">Next</span><span class="hstage__nextname">' + esc(nx.name) + '</span><span class="t-mono">' + esc(K.fmtDay(nx.date) + " · " + K.relative(nx.date)) + "</span></p>" : "") +
                '<div class="hstage__links">' +
                  '<a class="btn btn--quiet btn--sm" href="' + K.href("plan", { project: p.id }) + '" data-go="plan" data-project="' + p.id + '">Open the plan</a>' +
                  '<a class="btn btn--ghost btn--sm" href="' + K.href("guest", { project: p.id }) + '" data-go="guest" data-project="' + p.id + '">' + icon("eye") + "<span>See it as a guest</span></a>" +
                "</div>" +
              "</div>" +
            "</div>" +
          "</div>" +
          '<div class="hstage__rail a-rise" style="--i:4" id="home-rail"></div>' +
          (after.length ? '<div class="hstage__after"><p class="hstage__afterlabel">After that</p><div class="hstage__afters">' + afterHTML + "</div></div>" : "") +
        "</section>";

      /* ── this week: four figures and the seven days ── */
      var order = ["open", "due", "late", "done"];
      var kpis = order.map(function (k, i) {
        var x = kp[k];
        var max = Math.max.apply(null, x.trend.concat([1]));
        var bars = x.trend.map(function (v, j) {
          var last = j === x.trend.length - 1;
          return '<i class="' + (last ? (k === "late" ? "is-now is-warn" : "is-now") : "") + '" style="height:' + Math.max(2, Math.round(v / max * 28)) + 'px"></i>';
        }).join("");
        return '<article class="card kpi a-rise" style="--i:' + (7 + i) + '" aria-label="' + esc(x.label + ": " + x.value + ". " + x.changeLabel) + '">' +
          '<span class="t-num-s kpi__value">' + x.value + "</span>" +
          '<span class="kpi__text"><span class="kpi__top"><span class="kpi__label">' + (k === "late" && x.value ? '<span class="dot dot--warn" aria-hidden="true"></span>' : "") + esc(x.label) + "</span>" +
            '<span class="kpi__trend" aria-hidden="true" title="Eight weeks, this week last">' + bars + "</span></span>" +
          '<span class="kpi__change"><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + arrows(x.direction) + "</svg><span>" + esc(x.changeLabel) + "</span></span></span>" +
        "</article>";
      }).join("");

      var weekDays = (D.activityWeeks().slice(-1)[0] || { days: [] }).days;
      var due = D.dueThisWeek(), late = D.lateTasks();
      var days = [];
      for (var i = 0; i < 7; i++) {
        var iso = D.addDays(weekStart, i);
        var a = weekDays[i];
        var nDone = a ? a.count : 0;
        var nDue = due.filter(function (t) { return t.due === iso; }).length;
        var nLate = late.filter(function (t) { return t.due === iso; }).length;
        var rel = D.daysFromToday(iso);
        var tiles = "";
        for (var d1 = 0; d1 < nDone; d1++) tiles += '<i class="wt wt--done"></i>';
        for (var d2 = 0; d2 < nLate; d2++) tiles += '<i class="wt wt--late"></i>';
        for (var d3 = 0; d3 < nDue; d3++) tiles += '<i class="wt wt--due"></i>';
        var words = [];
        if (nDone) words.push(nDone + " done");
        if (nLate) words.push(nLate + " late");
        if (nDue) words.push(nDue + " due");
        days.push('<li class="wday' + (rel === 0 ? " is-today" : rel < 0 ? " is-past" : "") + '">' +
          '<span class="wday__name">' + esc(rel === 0 ? "Today" : K.fmtWeekday(iso).slice(0, 3)) + "</span>" +
          '<span class="wday__date">' + K.toDate(iso).getDate() + "</span>" +
          '<span class="wday__mark" aria-hidden="true"></span>' +
          '<span class="wday__tiles" aria-hidden="true">' + tiles + "</span>" +
          '<span class="wday__sum">' + esc(words.length ? words.join(" · ") : rel > 0 ? "Clear" : "Quiet") + "</span>" +
          '<span class="sr-only">' + esc(K.fmtLong(iso)) + "</span>" +
        "</li>");
      }
      var week = '<ol class="week a-rise" style="--i:11" aria-label="This week, day by day">' + days.join("") + "</ol>" +
        '<p class="week__key" aria-hidden="true"><span><i class="wt wt--done"></i>Done</span><span><i class="wt wt--late"></i>Late</span><span><i class="wt wt--due"></i>Due</span></p>';

      /* ── needs a look ── */
      var needs = D.needsALook();
      var needsHTML = needs.map(function (n) {
        var pr = D.project(n.projectId);
        var lead = n.kind === "project"
          ? '<span class="tile c-' + pr.colour + ' nl__tile" aria-hidden="true">' + esc(pr.name.charAt(0)) + "</span>"
          : '<span class="nl__icon' + (n.tone === "warn" ? " is-warn" : "") + '" aria-hidden="true">' + icon(n.kind === "late" ? "warn" : "clock") + "</span>";
        var go = n.kind === "project" ? "plan" : "tasks";
        var tag = n.kind === "project" ? '<span class="tag tag--warn">' + esc(D.standing(pr).label) + "</span>" : "";
        return '<a class="li nl" href="' + K.href(go, { project: n.projectId }) + '" data-nl="' + esc(go + "|" + n.projectId) + '">' + lead +
          '<span class="li__body"><span class="li__title">' + esc(n.title) + '</span><span class="li__sub">' + esc(n.reason) + "</span></span>" +
          '<span class="li__end">' + tag + icon("chevron", "li__chev") + "</span></a>";
      }).join("");

      /* ── coming up ── */
      var cu = D.comingUp(6).map(function (c) {
        return '<li class="cu">' +
          '<span class="cu__mark rl rl--mini" aria-hidden="true">' + Lab.rail.markHTML(c.state) + "</span>" +
          '<span class="cu__days"><span class="cu__n">' + c.days + '</span><span class="cu__u">' + (c.days === 1 ? "day" : "days") + "</span></span>" +
          '<span class="cu__body"><span class="cu__title">' + esc(c.milestone.name) + '</span><span class="cu__proj"><span class="swatch c-' + c.project.colour + '" aria-hidden="true"></span>' + esc(c.project.name + " · " + c.status) + "</span></span>" +
          '<span class="cu__date t-mono">' + esc(c.dateLabel) + "</span>" +
        "</li>";
      }).join("");

      /* ── the year ── */
      var weeks = D.activityWeeks(), sum = D.activitySummary();
      var monthRow = "", lastMonth = -1, cells = "", todayCol = 0;
      weeks.forEach(function (w, wi) {
        var m = K.toDate(w.start).getMonth();
        if (m !== lastMonth && wi < weeks.length - 1) {
          if (lastMonth !== -1 || K.toDate(w.start).getDate() <= 7) monthRow += '<span style="grid-column:' + (wi + 1) + ' / span 4">' + esc(K.fmtMonth(w.start).slice(0, 3)) + "</span>";
          lastMonth = m;
        }
        w.days.forEach(function (d, di) {
          if (!d) { cells += '<i class="yc yc--none" style="grid-column:' + (wi + 1) + ";grid-row:" + (di + 1) + '"></i>'; return; }
          var lv = sum.level(d.count);
          var isToday = d.date === D.today();
          if (isToday) todayCol = wi + 1;
          cells += '<i class="yc yc--' + lv + (isToday ? " is-today" : "") + '" style="grid-column:' + (wi + 1) + ";grid-row:" + (di + 1) + '" title="' + esc(K.fmtDay(d.date) + " · " + d.count + " done") + '"></i>';
        });
      });
      var year =
        '<div class="year" role="img" aria-label="' + esc(sum.label + ", on " + sum.activeDays + " days") + '">' +
          '<div class="year__months" aria-hidden="true" style="--cols:' + weeks.length + '">' + monthRow + "</div>" +
          '<div class="year__body"><div class="year__days" aria-hidden="true"><span>Mon</span><span>Wed</span><span>Fri</span></div>' +
          '<div class="year__grid" style="--cols:' + weeks.length + '">' + cells + "</div></div>" +
          '<div class="year__today" aria-hidden="true" style="--cols:' + weeks.length + '"><span style="grid-column:' + todayCol + '">Today</span></div>' +
        "</div>";

      root.innerHTML =
        '<div class="home' + (arrive ? " is-arriving" : "") + '">' + stage +
        '<div class="home__work">' +
          '<section class="sec" aria-labelledby="h-week">' +
            '<div class="sec__head"><h2 class="t-section" id="h-week">This week</h2><span class="t-mono">' + esc(K.fmtDay(weekStart) + " to " + K.fmtDay(weekEnd)) + "</span>" +
              '<a class="link" href="' + K.href("tasks") + '" data-go="tasks">Tasks' + icon("arrow") + "</a></div>" +
            '<div class="kpis">' + kpis + "</div>" + week +
          "</section>" +
          '<div class="home__split">' +
            '<section class="sec" aria-labelledby="h-needs">' +
              '<div class="sec__head"><h2 class="t-section" id="h-needs">Needs a look</h2><span class="t-mono">' + needs.length + "</span></div>" +
              '<div class="list">' + needsHTML + "</div>" +
            "</section>" +
            '<section class="sec" aria-labelledby="h-cu">' +
              '<div class="sec__head"><h2 class="t-section" id="h-cu">Coming up</h2><span class="t-mono">across ' + D.activeProjects().length + ' projects</span>' +
                '<a class="link" href="' + K.href("timeline") + '" data-go="timeline">Timeline' + icon("arrow") + "</a></div>" +
              '<ol class="cus">' + cu + "</ol>" +
            "</section>" +
          "</div>" +
          '<section class="sec" aria-labelledby="h-year">' +
            '<div class="sec__head"><h2 class="t-section" id="h-year">A year of activity</h2><span class="t-mono">' + esc(sum.label) + "</span>" +
              '<span class="year__key" aria-hidden="true">Less<i class="yc yc--0"></i><i class="yc yc--1"></i><i class="yc yc--2"></i><i class="yc yc--3"></i><i class="yc yc--4"></i>More</span></div>' +
            year +
          "</section>" +
        "</div></div>";

      /* needs-a-look rows keep their project for the next view */
      root.querySelectorAll("[data-nl]").forEach(function (a) {
        a.addEventListener("click", function (e) {
          if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
          e.preventDefault();
          var v = a.getAttribute("data-nl").split("|");
          ctx.navigate(v[0], { project: v[1] });
        });
      });

      /* Home reads the plan at a glance: a compact rail with its key names. Every name lives on the plan. */
      var railEl = root.querySelector("#home-rail");
      var lr = Lab.d4.railLabels(railEl, p, {
        rail: { size: "compact", showToday: true, animate: arrive ? "draw" : "none", label: p.name + " milestones" },
        only: function (x) { return x.isNext || x.isFinal || (x.forYou && !x.done); },
        today: false
      });
      var rail = { destroy: lr.destroy };
      var minis = Array.prototype.map.call(root.querySelectorAll("[data-aft]"), function (el) {
        return Lab.rail.render(el, D.project(el.getAttribute("data-aft")), { size: "mini", showToday: true, animate: arrive ? "draw" : "none" });
      });
      /* the numeral counts down only on the first visit of a new day (d4.dayRoll); otherwise it is still */
      if (ctx.first) Lab.d4.dayRoll(root.querySelector(".hstage__num .numeral"), cd.days, "t-num-xxl");

      /* the year opens on today */
      var yb = root.querySelector(".year");
      if (yb) yb.scrollLeft = yb.scrollWidth;

      return function () { rail.destroy(); minis.forEach(function (r) { r.destroy(); }); };
    }
  };
})();
