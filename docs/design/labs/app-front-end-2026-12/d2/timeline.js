/*
 * d2 Timeline: every project as a countdown, a calendar for overlaps, one plan as
 * the coordinator's working Master 4, editing a milestone in place, and the exact
 * page guests see. Views: timeline, calendar, plan, edit, guest (d2/CONTRACT.md).
 * Every fact comes from Lab.derive; every timeline is Lab.rail or Lab.m4.
 */
(function () {
  "use strict";

  var Lab = window.Lab;

  var WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
  function countWord(n) { return n >= 0 && n < WORDS.length ? WORDS[n] : String(n); }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function reduced() { return Lab.kit.reducedMotion(); }

  /* Extra icons on the shell's 16px grid. */
  var EYE = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M1.75 8S4 3.75 8 3.75 14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8Z"/><circle cx="8" cy="8" r="2"/></svg>';
  var COPY = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="5.25" y="5.25" width="8" height="8" rx="1.5"/><path d="M10.75 5.25v-1.5c0-.83-.67-1.5-1.5-1.5h-5c-.83 0-1.5.67-1.5 1.5v5c0 .83.67 1.5 1.5 1.5h1.5"/></svg>';
  var CHEV = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m4.75 6.5 3.25 3.25 3.25-3.25"/></svg>';
  var LIST = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 5h12"/><circle cx="4.5" cy="5" r="1.25" fill="currentColor" stroke="none"/><circle cx="10.5" cy="5" r="1.25" fill="currentColor" stroke="none"/><path d="M2 11h12"/><circle cx="7" cy="11" r="1.25" fill="currentColor" stroke="none"/></svg>';
  var CAL = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.25" y="3.25" width="11.5" height="10.5" rx="1.75"/><path d="M2.25 6.75h11.5M5.5 1.75v3M10.5 1.75v3"/></svg>';

  /* ── Shared header for the two all-project views ──────────────────── */

  function overviewHead(ctx, which) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc;
    var order = D.timelineOrder();
    var first = order[0], last = order[order.length - 1];
    var head = countWord(order.length) + (order.length === 1 ? " big day ahead" : " big days ahead");
    var lede = "";
    if (first) {
      var c1 = D.countdown(first);
      lede = first.eventTitle + " comes first, " + c1.label.toLowerCase() + ".";
      if (last && last !== first) lede += " The furthest out is " + last.eventTitle + ", on " + kit.fmtLong(D.countdown(last).date) + ".";
      if (which === "timeline" && !ctx.isPhone) lede += " The short line on each rail is today.";
    }
    var tab = function (state, label, ic) {
      var on = which === state;
      return '<a class="tl-switch-opt" href="' + esc(kit.href(state, { project: null })) + '" data-state-to="' + state + '"' + (on ? ' aria-current="page"' : "") + ">" + ic + "<span>" + esc(label) + "</span></a>";
    };
    return '<header class="tl-head">' +
      '<div class="tl-head-text">' +
      '<p class="d2-eyebrow">' + esc(ctx.todayLine()) + "</p>" +
      '<h1 class="d2-display tl-head-title">' + esc(head) + "</h1>" +
      '<p class="d2-lede tl-head-lede">' + esc(lede) + "</p>" +
      "</div>" +
      '<nav class="tl-switch" aria-label="Timeline view">' + tab("timeline", "Countdowns", LIST) + tab("calendar", "Calendar", CAL) + "</nav>" +
      "</header>";
  }

  /* The bar's main action on the overview: pick a project, then add on its rail. */
  function addMenu(ctx) {
    var D = ctx.derive, esc = ctx.esc;
    var btn = document.querySelector(ctx.isPhone ? "#d2-phonebar-end .d2-btn" : "#d2-bar-end .d2-btn");
    var layer = document.getElementById("d2-layer");
    if (!btn || !layer) return;
    var old = layer.querySelector(".tl-addmenu");
    if (old) { old.__close(true); return; }
    var menu = document.createElement("div");
    menu.className = "d2-menu tl-addmenu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Add a milestone to");
    menu.style.setProperty("--d2-origin", "top right");
    menu.innerHTML = '<div class="d2-menu-label" aria-hidden="true"><span>Add a milestone to</span></div>' +
      D.timelineOrder().map(function (p) {
        return '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-add-to="' + esc(p.id) + '">' +
          '<span class="d2-swatch d2-p' + p.colour + '"></span><span class="d2-item-label">' + esc(p.name) + '</span><span class="d2-item-meta mono">' + esc(D.countdown(p).label) + "</span></button>";
      }).join("");
    menu.style.width = "320px";
    layer.appendChild(menu);
    var r = btn.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(window.innerWidth - menu.offsetWidth - 8, r.right - menu.offsetWidth)) + "px";
    menu.style.top = (r.bottom + 6) + "px";
    btn.setAttribute("aria-expanded", "true");
    var items = function () { return Array.prototype.slice.call(menu.querySelectorAll('[role="menuitem"]')); };
    function onDown(e) { if (!menu.contains(e.target) && !btn.contains(e.target)) close(false); }
    function close(back) {
      if (!menu.parentNode) return;
      menu.remove();
      btn.setAttribute("aria-expanded", "false");
      document.removeEventListener("pointerdown", onDown, true);
      release(back !== false);
    }
    menu.__close = close;
    menu.addEventListener("keydown", function (e) {
      var list = items(), i = list.indexOf(document.activeElement), nx = null;
      if (e.key === "ArrowDown") nx = list[(i + 1) % list.length];
      else if (e.key === "ArrowUp") nx = list[(i - 1 + list.length) % list.length];
      else if (e.key === "Home") nx = list[0];
      else if (e.key === "End") nx = list[list.length - 1];
      if (nx) { e.preventDefault(); nx.focus(); }
    });
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-add-to]");
      if (!b) return;
      close(false);
      Lab.d2.tlAddTo = b.getAttribute("data-add-to");
      ctx.navigate("plan", { project: Lab.d2.tlAddTo });
    });
    document.addEventListener("pointerdown", onDown, true);
    var release = ctx.kit.trap(menu, { opener: btn, onClose: function () { close(true); }, initial: items()[0] });
    return close;
  }

  function overviewBar(ctx) {
    var close = null;
    ctx.bar({ title: "Timeline", action: { label: "New milestone", onClick: function () { close = addMenu(ctx); } } });
    return function () { var m = document.querySelector(".tl-addmenu"); if (m && m.__close) m.__close(false); };
  }

  function standingHTML(ctx, p) {
    var s = ctx.derive.standing(p);
    if (s.tone === "warn") return '<p class="tl-standing tl-standing--warn" title="' + ctx.esc(s.reason) + '"><span class="tl-warn-dot" aria-hidden="true"></span><span>' + ctx.esc(s.label) + '</span><span class="sr-only">. ' + ctx.esc(s.reason) + "</span></p>";
    return '<p class="tl-standing"><span>' + ctx.esc(s.label) + "</span></p>";
  }

  /* ── 1 · Countdowns: every active project, by its next big day ─────── */

  function countdowns(el, ctx) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc;
    var offBar = overviewBar(ctx);
    var rails = [];
    var timers = [];
    var arriving = !ctx.first && ctx.prev !== "timeline" && ctx.prev !== "calendar" && !reduced();

    function draw(animate) {
      rails.forEach(function (r) { r.destroy(); });
      rails = [];
      timers.forEach(clearTimeout);
      timers = [];
      var order = D.timelineOrder();
      var html = ['<div class="d2-page tl-page">', overviewHead(ctx, "timeline")];
      html.push('<ol class="tl-list" aria-label="Projects, soonest big day first">');
      order.forEach(function (p, i) {
        var cd = D.countdown(p);
        var fin = D.finalMilestone(p);
        var nx = D.nextMilestone(p);
        var href = esc(kit.href("plan", { project: p.id }));
        var unit = cd.days === 1 ? "day" : "days";
        if (ctx.isPhone) {
          html.push('<li class="tl-prow d2-p' + p.colour + '">' +
            '<a class="tl-prow-link" href="' + href + '" data-state-to="plan" data-project="' + esc(p.id) + '">' +
            '<span class="tl-prow-top"><span class="tl-num">' + esc(cd.numeral) + '</span><span class="tl-unit">' + esc(unit) + "</span>" +
            '<span class="tl-prow-name"><span class="d2-swatch"></span>' + esc(p.name) + "</span></span>" +
            '<span class="tl-prow-meta"><span class="mono">' + esc(kit.fmtDay(cd.date)) + "</span> · " + esc(fin.name) + "</span>" +
            (nx && nx !== fin ? '<span class="tl-prow-next"><span class="tl-prow-word">Next</span>' + esc(nx.name) + ' <span class="mono">' + esc(kit.fmtDay(nx.date)) + "</span></span>" : "") +
            '<span class="tl-prow-rail" data-rail="' + esc(p.id) + '"></span>' +
            "</a>" + standingHTML(ctx, p) + "</li>");
          return;
        }
        html.push('<li class="tl-row d2-p' + p.colour + '" style="--tl-i:' + i + '">' +
          '<div class="tl-when">' +
          '<p class="tl-count"><span class="tl-num">' + esc(cd.numeral) + '</span><span class="tl-unit">' + esc(unit) + "</span></p>" +
          '<a class="tl-name" href="' + href + '" data-state-to="plan" data-project="' + esc(p.id) + '"><span class="d2-swatch"></span><span class="tl-name-text">' + esc(p.name) + "</span>" + ctx.icon("arrow", "d2-go") + "</a>" +
          '<p class="tl-meta"><span class="mono">' + esc(kit.fmtDay(cd.date)) + "</span><span>" + esc(cd.timeLabel) + "</span></p>" +
          standingHTML(ctx, p) +
          "</div>" +
          '<div class="tl-row-rail" data-rail="' + esc(p.id) + '"></div>' +
          "</li>");
      });
      html.push("</ol>");
      var wrapped = D.wrappedProjects();
      if (wrapped.length) {
        html.push('<p class="tl-wrapped"><span class="tl-wrapped-label">Wrapped</span>' + wrapped.map(function (p) {
          return '<a class="d2-link" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '">' + esc(p.name) + "</a><span class=\"mono\">" + esc(kit.fmtDay(D.finalMilestone(p).date)) + "</span>";
        }).join('<span aria-hidden="true">·</span>') + "</p>");
      }
      html.push("</div>");
      el.innerHTML = html.join("");

      Array.prototype.forEach.call(el.querySelectorAll("[data-rail]"), function (host, i) {
        var p = D.project(host.getAttribute("data-rail"));
        var opts = ctx.isPhone
          ? { size: "mini", label: p.name + "’s milestones, " + D.milestoneProgress(p).label }
          : { size: "full", labels: "key", months: false, showToday: true, tips: true, label: p.name + "’s milestones, " + D.milestoneProgress(p).label };
        if (animate && !ctx.isPhone) {
          host.classList.add("is-waiting");
          timers.push(setTimeout(function () {
            host.classList.remove("is-waiting");
            rails.push(ctx.rail.render(host, p, Object.assign({ animate: "draw" }, opts)));
          }, 90 * i));
        } else rails.push(ctx.rail.render(host, p, opts));
      });
    }

    draw(arriving);
    var off = D.onChange(function () { draw(false); });
    return function () {
      off(); offBar();
      timers.forEach(clearTimeout);
      rails.forEach(function (r) { r.destroy(); });
    };
  }

  /* ── 2 · Calendar: months across, Master 4's marks on each line ────── */

  var RANGES = [
    { id: "6", label: "6 months", months: 6 },
    { id: "12", label: "12 months", months: 12 },
    { id: "all", label: "Everything", months: 0 },
  ];

  function monthOf(iso) { return iso.slice(0, 8) + "01"; }
  function addMonths(iso, n) {
    var y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + "-" + (m < 9 ? "0" : "") + (m + 1) + "-01";
  }

  function calendar(el, ctx) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc;
    var offBar = overviewBar(ctx);
    var range = (Lab.d2 && Lab.d2.tlRange) || "6";

    function window_() {
      var today = D.today();
      var start = addMonths(monthOf(today), -1);
      var end;
      var r = RANGES.filter(function (x) { return x.id === range; })[0] || RANGES[0];
      if (r.months) end = addMonths(start, r.months);
      else {
        var lo = start, hi = start;
        D.timelineOrder().forEach(function (p) {
          var ms = D.milestones(p);
          if (ms[0] && ms[0].date < lo) lo = ms[0].date;
          var f = D.finalMilestone(p);
          if (f && f.date > hi) hi = f.date;
        });
        start = monthOf(lo);
        end = addMonths(monthOf(hi), 1);
      }
      return { start: start, end: end, total: D.daysBetween(start, end) };
    }

    function draw() {
      var W = window_();
      var pct = function (d) { return (D.daysBetween(W.start, d) / W.total) * 100; };
      var inRange = function (d) { return d >= W.start && d < W.end; };
      var order = D.timelineOrder();
      var today = D.today();
      var html = ['<div class="d2-page tl-page tl-cal-page">', overviewHead(ctx, "calendar")];

      html.push('<div class="tl-cal-tools"><p class="d2-label">' + esc(kit.fmtMonth(W.start) + " to " + kit.fmtMonth(addMonths(W.end, -1))) +
        '. Point at a mark to see what else falls that week.</p><div class="d2-seg tl-range" role="radiogroup" aria-label="How far ahead">' +
        RANGES.map(function (r) { return '<button type="button" role="radio" aria-checked="' + (r.id === range) + '" data-range="' + r.id + '">' + esc(r.label) + "</button>"; }).join("") +
        "</div></div>");

      /* Months: labels on top, hairlines through every row. */
      var months = [], m = W.start;
      while (m < W.end) { months.push(m); m = addMonths(m, 1); }
      var overlay = ['<div class="tl-cal-overlay" aria-hidden="true">'];
      /* Label density follows the zoom: names and years, names, or initials. */
      var dense = months.length > 13 ? 2 : months.length > 6 ? 1 : 0;
      months.forEach(function (mm, i) {
        var label = kit.fmtMonth(mm).split(" ");
        var jan = mm.slice(5, 7) === "01";
        var name = dense === 2 ? label[0].charAt(0) : label[0].slice(0, 3);
        var year = "";
        if (dense === 0 && (i === 0 || jan)) year = label[1];
        else if (dense === 1 && jan) year = "’" + label[1].slice(2);
        else if (dense === 2 && (i === 0 || jan)) { name = ""; year = label[1]; }
        overlay.push('<span class="tl-cal-month" style="left:' + pct(mm).toFixed(3) + '%">' + (name ? '<span class="tl-cal-month-name">' + esc(name) + "</span>" : "") + (year ? '<span class="tl-cal-month-year mono">' + esc(year) + "</span>" : "") + "</span>");
      });
      if (inRange(today)) {
        var tLeft = pct(today).toFixed(3);
        overlay.push('<span class="tl-cal-today" style="left:' + tLeft + '%"></span>');
        overlay.push('<span class="tl-cal-today-label" style="left:' + tLeft + '%">Today · <span class="mono">' + esc(kit.fmtShort(today)) + "</span></span>");
      }
      overlay.push('<span class="tl-cal-guide" id="tl-cal-guide"><span class="tl-cal-guide-label mono" id="tl-cal-guide-label"></span></span>');
      overlay.push("</div>");

      var rows = ['<ol class="tl-cal-rows" aria-label="Projects by their next big day">'];
      order.forEach(function (p) {
        var items = D.rail(p);
        var fin = D.finalMilestone(p);
        var cd = D.countdown(p);
        var first = items[0] ? items[0].milestone.date : fin.date;
        var x0 = Math.max(0, Math.min(100, pct(first)));
        var x1 = Math.max(0, Math.min(100, pct(fin.date)));
        var xt = Math.max(0, Math.min(100, pct(today)));
        var track = [];
        if (x1 > x0) track.push('<span class="tl-cal-line" style="left:' + x0.toFixed(3) + "%;width:" + (x1 - x0).toFixed(3) + '%"></span>');
        if (first < today && xt > x0) track.push('<span class="tl-cal-done" style="left:' + x0.toFixed(3) + "%;width:" + (Math.min(xt, x1) - x0).toFixed(3) + '%"></span>');
        items.forEach(function (it) {
          var d = it.milestone.date;
          if (!inRange(d)) return;
          var x = pct(d);
          var tipSide = x > 78 ? "right" : x < 18 ? "left" : "center";
          var say = it.milestone.name + ", " + kit.fmtLong(d) + ", " + it.status + ". " + p.name;
          track.push('<button type="button" class="tl-cm tl-cm--' + it.state + '" style="left:' + x.toFixed(3) + '%" data-date="' + esc(d) + '" data-state-to="plan" data-project="' + esc(p.id) + '" aria-label="' + esc(say) + '">' +
            '<span class="tl-cm-box">' + ctx.rail.markHTML(it.state, false) + "</span>" +
            '<span class="tl-tip tl-tip--' + tipSide + '" aria-hidden="true">' + esc(it.milestone.name) + ' <span class="tl-tip-state">' + esc(it.status) + "</span></span></button>");
        });
        if (inRange(fin.date)) {
          var xf = pct(fin.date);
          track.push('<span class="tl-cal-end' + (xf > 90 ? " is-before" : "") + '" style="left:' + xf.toFixed(3) + '%" aria-hidden="true"><span class="mono">' + esc(kit.fmtShort(fin.date)) + "</span></span>");
        } else if (fin.date >= W.end) {
          track.push('<span class="tl-cal-off" aria-hidden="true"><span class="mono">' + esc(kit.fmtDay(fin.date)) + "</span>" + ctx.icon("arrow") + "</span>");
        }
        rows.push('<li class="tl-cal-row d2-p' + p.colour + '">' +
          '<a class="tl-cal-name" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '"><span class="d2-swatch"></span><span class="tl-cal-name-text">' + esc(p.name) + '</span><span class="tl-cal-days mono">' + esc(cd.label) + "</span></a>" +
          '<div class="tl-cal-track rl rl--mini">' + track.join("") + "</div></li>");
      });
      rows.push("</ol>");

      html.push('<div class="tl-cal-scroll"><div class="tl-cal-frame" data-range="' + esc(range) + '">' + overlay.join("") + rows.join("") + "</div></div>");
      html.push("</div>");
      el.innerHTML = html.join("");

      var guide = el.querySelector("#tl-cal-guide");
      var guideLabel = el.querySelector("#tl-cal-guide-label");
      var frame = el.querySelector(".tl-cal-frame");
      function show(b) {
        guide.style.left = b.style.left;
        guideLabel.textContent = kit.fmtDay(b.getAttribute("data-date"));
        frame.classList.add("is-guiding");
      }
      function hide() { frame.classList.remove("is-guiding"); }
      frame.addEventListener("mouseover", function (e) { var b = e.target.closest(".tl-cm"); if (b) show(b); });
      frame.addEventListener("mouseleave", hide);
      frame.addEventListener("focusin", function (e) { var b = e.target.closest(".tl-cm"); if (b) show(b); });
      frame.addEventListener("focusout", hide);
      el.querySelector(".tl-range").addEventListener("click", function (e) {
        var b = e.target.closest("[data-range]");
        if (!b || b.getAttribute("data-range") === range) return;
        range = b.getAttribute("data-range");
        Lab.d2.tlRange = range;
        draw();
        var again = el.querySelector('[data-range="' + range + '"]');
        if (again) again.focus();
        ctx.announce("Showing " + b.textContent.toLowerCase());
      });
      el.querySelector(".tl-range").addEventListener("keydown", function (e) {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        var list = Array.prototype.slice.call(e.currentTarget.querySelectorAll("button"));
        var i = list.indexOf(document.activeElement);
        var nx = list[(i + (e.key === "ArrowRight" ? 1 : list.length - 1)) % list.length];
        e.preventDefault();
        nx.click();
      });
    }

    draw();
    var off = D.onChange(draw);
    return function () { off(); offBar(); };
  }

  /* ── 3 and 4 · One plan, and editing in place ─────────────────────── */

  function linkedTask(D, p, m) {
    if (Object.prototype.hasOwnProperty.call(m, "taskId")) return m.taskId ? D.task(m.taskId) : null;
    return D.tasks({ projectId: p.id }).filter(function (t) { return t.milestoneId === m.id; })[0] || null;
  }

  function plan(el, ctx) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc;
    var p = D.project(ctx.project);
    var phone = ctx.isPhone;
    var rail = null;
    var ed = null; /* the open editor: { el, mode, id, after, before, close } */
    var showDone = false;
    var arriving = !ctx.first && ["plan", "edit", "guest"].indexOf(ctx.prev) < 0 && !reduced();

    ctx.bar({
      title: p.name,
      crumbs: [{ label: "Timeline", state: "timeline" }],
      action: { label: "New milestone", onClick: function () { openAdd(); } },
    });

    var cd0 = D.countdown(p);
    el.innerHTML =
      '<div class="d2-page tl-plan' + (cd0.past ? " is-past" : "") + '" id="tl-plan">' +
      '<header class="tl-hero">' +
      '<div class="tl-hero-main">' +
      '<p class="d2-eyebrow">' + esc(ctx.todayLine()) + "</p>" +
      '<h1 class="d2-display tl-hero-names">' + esc(p.name) + "</h1>" +
      '<div class="tl-hero-count" id="tl-count"></div>' +
      "</div>" +
      '<aside class="tl-hero-side" id="tl-facts" aria-label="The big day"></aside>' +
      "</header>" +
      '<section class="tl-plan-rail" aria-labelledby="tl-rail-title">' +
      '<h2 class="sr-only" id="tl-rail-title">Milestones</h2>' +
      '<div class="tl-rail-host" id="tl-rail" data-tl-keep></div>' +
      '<p class="tl-rail-hint">' + (phone
        ? "Tap a milestone to change it. Tap + to add one after it."
        : "Choose a mark to change it. Point between two marks and press + to add one. <span class=\"tl-keys\"><kbd>←</kbd><kbd>→</kbd> move · <kbd>Enter</kbd> open</span>") + "</p>" +
      "</section>" +
      '<div class="tl-plan-two">' +
      '<div class="tl-plan-main">' +
      (phone ? "" : '<section class="d2-section tl-coming" id="tl-coming" aria-labelledby="tl-coming-title"></section>') +
      (phone ? "" : '<section class="d2-section tl-done" id="tl-done" aria-labelledby="tl-done-title"></section>') +
      '<section class="d2-section tl-cancel" id="tl-cancel" aria-labelledby="tl-cancel-title"></section>' +
      "</div>" +
      '<aside class="tl-plan-aside"><section class="d2-section tl-share" id="tl-share" aria-labelledby="tl-share-title"></section></aside>' +
      "</div>" +
      "</div>";

    var page = el.querySelector("#tl-plan");
    var host = el.querySelector("#tl-rail");

    /* The parts that read derive, redrawn whenever the world changes. */
    function drawFacts() {
      var cd = D.countdown(p);
      var mp = D.milestoneProgress(p);
      var bp = D.boardProgress(p.id);
      var s = D.standing(p);
      var count = el.querySelector("#tl-count");
      if (cd.past || cd.days === 0) count.innerHTML = '<p class="tl-hero-sentence">' + esc(cd.sentence) + "</p>";
      else count.innerHTML = '<p class="tl-hero-line"><span class="tl-hero-num">' + esc(cd.numeral) + '</span><span class="tl-hero-unit"><span>' + esc(cd.unit) + "</span><span>" + esc(cd.noun) + "</span></span></p>";
      var facts = el.querySelector("#tl-facts");
      facts.innerHTML =
        '<p class="tl-side-label">' + esc(cap(cd.noun)) + "</p>" +
        '<p class="tl-side-date">' + esc(cd.dateLabel) + "</p>" +
        '<p class="tl-side-place">' + (cd.time ? esc(cd.timeLabel) + " · " : "") + esc(cd.place) + "</p>" +
        '<div class="tl-meter"><p class="tl-meter-text">' + esc(mp.label) + '</p><span class="tl-meter-bar" aria-hidden="true"><span style="width:' + (mp.total ? (mp.done / mp.total) * 100 : 0).toFixed(1) + '%"></span></span></div>' +
        '<ul class="tl-side-list">' +
        '<li><span class="tl-side-k">Standing</span><span class="tl-side-v' + (s.tone === "warn" ? " is-warn" : "") + '">' + (s.tone === "warn" ? '<span class="tl-warn-dot" aria-hidden="true"></span>' : "") + esc(s.label) + "</span></li>" +
        '<li><span class="tl-side-k">Tasks</span><a class="tl-side-v tl-side-link" href="' + esc(kit.href("tasks", { project: p.id })) + '" data-state-to="tasks" data-project="' + esc(p.id) + '">' + esc(bp.label) + ctx.icon("arrow") + "</a></li>" +
        "</ul>" +
        (s.tone === "warn" ? '<p class="tl-side-reason">' + esc(s.reason) + "</p>" : "") +
        /* The coordinator's most reassuring action, in view at every size. */
        '<a class="d2-btn d2-btn--line d2-btn--lg tl-guest-btn" href="' + esc(kit.href("guest", { project: p.id })) + '" data-state-to="guest" data-project="' + esc(p.id) + '">' + EYE + "<span>See it as a guest</span>" + ctx.icon("arrow") + "</a>";
    }

    function drawComing() {
      var sec = el.querySelector("#tl-coming");
      if (!sec) return;
      var fin = D.finalMilestone(p);
      var items = D.rail(p).filter(function (r) { return r.state === "passed" || ((r.state === "next" || r.state === "upcoming" || r.state === "forYou") && r.milestone !== fin); });
      var html = '<div class="d2-section-head"><h2 id="tl-coming-title">Coming up</h2><span class="d2-section-meta">From today, <span class="mono">' + esc(kit.fmtDay(D.today())) + "</span></span></div>";
      if (!items.length) html += '<p class="tl-empty">Nothing else before ' + esc(D.countdown(p).noun) + ". The next mark on the rail is the big day.</p>";
      else html += '<ul class="d2-rows tl-cu-list">' + items.map(function (r) {
        var m = r.milestone;
        var t = linkedTask(D, p, m);
        var note = m.ownerNote || m.note;
        var sub = [];
        if (r.state === "passed") sub.push('<span class="tl-late">Deadline passed ' + esc(kit.relative(m.date, { past: "ago" })) + "</span>");
        if (note) sub.push(esc(note));
        /* When the task carries the milestone's own name, say only the relation. */
        if (t) sub.push(t.title.trim().toLowerCase() === String(m.name).trim().toLowerCase()
          ? "Linked task · " + esc(D.columnName(t.status))
          : "Task: " + esc(t.title) + " · " + esc(D.columnName(t.status)));
        if (m.forGuests === false) sub.push("Only your team sees it");
        var tags = "";
        if (r.state === "next") tags += '<span class="tl-tag tl-tag--next">' + esc(r.status) + "</span>";
        if (m.forYou && r.state !== "passed") tags += '<span class="tl-tag tl-tag--fy">For guests</span>';
        var days = r.days;
        return '<li><button type="button" class="d2-rowbtn tl-cu' + (r.state === "next" ? " is-next" : "") + '" data-edit="' + esc(m.id) + '" data-tl-keep aria-label="' + esc("Edit " + m.name + ", " + kit.fmtLong(m.date) + ", " + r.status) + '">' +
          '<span class="tl-cu-days">' + (days >= 0 ? '<span class="n">' + esc(days) + '</span><span class="u">' + (days === 1 ? "day" : "days") + "</span>" : '<span class="n tl-cu-past">' + esc(-days) + '</span><span class="u">ago</span>') + "</span>" +
          '<span class="tl-cu-text"><span class="t"><span class="tl-cu-title">' + esc(m.name) + "</span>" + tags + "</span>" + (sub.length ? '<span class="s">' + sub.join(" · ") + "</span>" : "") + "</span>" +
          '<span class="tl-cu-date mono">' + esc(kit.fmtDay(m.date)) + "</span>" + ctx.icon("arrow", "d2-go") + "</button></li>";
      }).join("") + "</ul>";
      sec.innerHTML = html;
    }

    function drawDone() {
      var sec = el.querySelector("#tl-done");
      if (!sec) return;
      var mp = D.milestoneProgress(p);
      var done = D.rail(p).filter(function (r) { return r.state === "done" || r.state === "finalDone"; });
      if (!done.length) { sec.hidden = true; return; }
      sec.hidden = false;
      sec.innerHTML = '<div class="d2-section-head"><h2 id="tl-done-title">Done</h2><span class="tl-done-head"><span class="d2-section-meta">' + esc(mp.label) + '</span><button type="button" class="d2-btn d2-btn--text tl-fold" aria-expanded="' + showDone + '" aria-controls="tl-done-list">' + (showDone ? "Hide" : "Show") + '<span class="sr-only"> the milestones already done</span></button></span></div>' +
        '<ul class="d2-rows tl-done-list" id="tl-done-list"' + (showDone ? "" : " hidden") + ">" + done.map(function (r) {
          var m = r.milestone;
          return '<li><button type="button" class="d2-rowbtn tl-dn" data-edit="' + esc(m.id) + '" data-tl-keep aria-label="' + esc("Edit " + m.name + ", done") + '">' +
            '<span class="tl-dn-mark rl" aria-hidden="true">' + ctx.rail.markHTML(r.state, false) + "</span>" +
            '<span class="tl-dn-title">' + esc(m.name) + "</span>" +
            '<span class="tl-cu-date mono">' + esc(m.doneOn ? "Done " + kit.fmtShort(m.doneOn) : kit.fmtDay(m.date)) + "</span></button></li>";
        }).join("") + "</ul>";
      sec.querySelector(".tl-fold").addEventListener("click", function () {
        showDone = !showDone;
        drawDone();
        sec.querySelector(".tl-fold").focus();
      });
    }

    function drawCancelled() {
      var sec = el.querySelector("#tl-cancel");
      var list = D.cancelledMilestones(p);
      if (!list.length) { sec.hidden = true; return; }
      sec.hidden = false;
      sec.innerHTML = '<div class="d2-section-head"><h2 id="tl-cancel-title">Not going ahead</h2><span class="d2-section-meta">Off the rail and off the guest page</span></div>' +
        '<ul class="d2-rows tl-cancel-list">' + list.map(function (m) {
          return '<li><span class="tl-cx"><span class="tl-cx-mark" aria-hidden="true"></span><span class="tl-cx-title">' + esc(m.name) + '</span><span class="tl-cu-date">' + esc(m.date ? kit.fmtDay(m.date) : "No date") + "</span></span></li>";
        }).join("") + "</ul>";
    }

    /* When a change reaches the guest page: today's clock, kept per project. */
    function seenAt() { return (Lab.d2.sharedAt || {})[p.id] || null; }

    function drawShare() {
      var sec = el.querySelector("#tl-share");
      var sh = D.share(p);
      var bare = sh.url ? sh.url.replace(/^https?:\/\//, "") : "";
      var html = '<div class="d2-section-head"><h2 id="tl-share-title">Sharing</h2>' +
        (sh.live ? '<span class="tl-live"><span class="tl-live-dot" aria-hidden="true"></span>Live</span>' : '<span class="tl-live is-off">Private</span>') + "</div>";
      if (sh.live) {
        html += '<p class="tl-share-lede">Guests follow ' + esc(p.name) + "’s plan on a page of its own. It changes when this rail changes.</p>" +
          '<div class="tl-url"><input class="tl-url-input mono" id="tl-url" type="text" readonly value="' + esc(bare) + '" aria-label="Shared page link"><button type="button" class="d2-btn d2-btn--line tl-copy">' + COPY + "<span>Copy</span></button></div>" +
          '<ul class="tl-share-facts">' +
          '<li><span class="tl-share-n">' + esc(sh.following) + '</span><span class="tl-share-t">' + esc(sh.followersText.replace(/^\d+\s/, "")) + "</span></li>" +
          (seenAt() ? '<li class="tl-share-seen"><span class="tl-share-k">Last change</span><span class="tl-share-v">Guests saw this change at <span class="mono">' + esc(seenAt()) + "</span></span></li>" : "") +
          '<li class="tl-share-email"><span class="tl-share-k">Next email</span><span class="tl-share-v">' + esc(sh.nextEmailWhat || "None scheduled") + (sh.nextEmail ? ' <span class="mono">' + esc(kit.fmtDay(sh.nextEmail)) + "</span>" : "") + "</span></li>" +
          "</ul>";
      } else {
        html += '<p class="tl-share-lede">Only your team can see this plan. Share it and guests get a page of their own that follows this rail.</p>';
      }
      sec.innerHTML = html;
      var copy = sec.querySelector(".tl-copy");
      if (copy) copy.addEventListener("click", function () {
        var input = sec.querySelector("#tl-url");
        var fallback = function () { input.focus(); input.select(); ctx.toast("Link selected. Press Ctrl C to copy it."); };
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(sh.url).then(function () { ctx.toast("Link copied. Paste it anywhere guests will see it."); }, fallback);
          else fallback();
        } catch (e) { fallback(); }
      });
    }

    function drawAll() { drawFacts(); drawComing(); drawDone(); drawCancelled(); drawShare(); }

    /* The rail: Master 4 at full size, every mark a button, + between marks. */
    function railOpts(extra) {
      var base = phone
        ? { size: "full", orientation: "vertical", interactive: true, insert: true, showToday: true, fold: true }
        : { size: "full", labels: "all", months: true, interactive: true, insert: true, showToday: true, tips: true };
      return Object.assign(base, {
        label: p.name + "’s milestones, " + D.milestoneProgress(p).label,
        onSelect: function (m) { openEdit(m.id, null); },
        onInsert: function (after, before) { openAdd(after, before); },
      }, extra || {});
    }

    drawAll();
    rail = ctx.rail.render(host, p, railOpts({ animate: arriving ? "draw" : "none" }));
    /* Every mark keeps its name on the coordinator's own rail (d2.fitLabels). */
    var offFit = phone ? null : Lab.d2.afterRail(host, function (h) { Lab.d2.fitLabels(h); if (ed) ghost(); });

    /* ── FLIP: neighbours make room, a new mark drops in ── */
    function idOfItem(li) { var x = rail.model.ms[+li.getAttribute("data-i")]; return x ? x.m.id : null; }
    function snapshot() {
      var map = {};
      Array.prototype.forEach.call(host.querySelectorAll(".rl-item, .rl-vrow[data-i]"), function (li) {
        var id = idOfItem(li);
        if (id) map[id] = li.classList.contains("rl-vrow") ? li.offsetTop : parseFloat(li.style.left);
      });
      return map;
    }
    function flip(before, addedId) {
      Array.prototype.forEach.call(host.querySelectorAll(".rl-item, .rl-vrow[data-i]"), function (li) {
        var id = idOfItem(li);
        if (!id) return;
        if (id === addedId) { if (!reduced()) li.classList.add("tl-drop"); return; }
        if (reduced() || before[id] == null) return;
        var vertical = li.classList.contains("rl-vrow");
        var now = vertical ? li.offsetTop : parseFloat(li.style.left);
        var delta = before[id] - now;
        if (Math.abs(delta) < 0.5) return;
        li.style.transition = "none";
        li.style.transform = vertical ? "translateY(" + delta + "px)" : "translateX(" + delta + "px)";
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            li.style.transition = "transform var(--dur-4) var(--ease-out)";
            li.style.transform = "";
          });
        });
      });
    }

    var adding = false;
    var off = D.onChange(function (what) {
      if (what && what.projectId && what.projectId !== p.id) { drawAll(); return; }
      var before = snapshot();
      drawAll();
      rail.update(p, { label: p.name + "’s milestones, " + D.milestoneProgress(p).label });
      flip(before, adding && what ? what.id : null);
    });

    /* ── The editor ──
       On the desk it is a band that opens under the rail, in the page's flow: the
       list below moves down rather than being covered, and a caret points at the
       mark being edited (or at the ghost ring where a new one will land). On the
       phone it is a bottom sheet. */

    var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    var MONS = MONTHS.map(function (m) { return m.slice(0, 3).toLowerCase(); });
    function isoOf(y, mo, d) { return y + "-" + (mo < 10 ? "0" : "") + mo + "-" + (d < 10 ? "0" : "") + d; }
    /* "Sat 1 Aug 2026", the one way a date reads in a field. */
    function fmtField(iso) { return D.isDay(iso) ? Lab.rail.fmt.shortY(Lab.rail.parseDay(iso)) : ""; }
    /* Accepts "1 Aug 2026", "Sat 1 Aug", "1/8/2026" and "2026-08-01". */
    function parseField(str) {
      str = String(str || "").trim().toLowerCase().replace(/,/g, " ");
      if (!str) return null;
      var m, y = null, mo, d;
      if ((m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
      else if ((m = str.match(/^(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?$/))) { d = +m[1]; mo = +m[2]; y = m[3] ? +m[3] : null; }
      else {
        m = str.match(/(\d{1,2})\s*([a-z]{3,})\.?(?:\s+(\d{4}))?/);
        if (!m) return null;
        d = +m[1]; mo = MONS.indexOf(m[2].slice(0, 3)) + 1; y = m[3] ? +m[3] : null;
        if (mo < 1) return null;
      }
      if (y != null && y < 100) y += 2000;
      if (y == null) {
        y = +D.today().slice(0, 4);
        var guess = isoOf(y, mo, d);
        if (D.isDay(guess) && D.daysFromToday(guess) < -183) y += 1;
      }
      var iso = isoOf(y, mo, d);
      return D.isDay(iso) && new Date(iso + "T12:00:00Z").getUTCDate() === d ? iso : null;
    }

    function railXs() {
      return Array.prototype.map.call(host.querySelectorAll(".rl-list > .rl-item"), function (li) { return parseFloat(li.style.left) + 14; });
    }
    function indexOfId(id) {
      var r = -1;
      rail.model.ms.forEach(function (x, i) { if (x.m.id === id) r = i; });
      return r;
    }
    /* Where a date falls among the other milestones. */
    function slotFor(iso, exceptId) {
      var list = rail.model.ms.filter(function (x) { return x.m.id !== exceptId; });
      var k = 0;
      while (k < list.length && list[k].m.date <= iso) k++;
      return { prev: list[k - 1] ? list[k - 1].m : null, next: list[k] ? list[k].m : null };
    }
    function whereText(iso) {
      if (!D.isDay(iso)) return "Pick a day to place it";
      var sl = slotFor(iso, null);
      var t = sl.prev && sl.next ? "Between " + sl.prev.name + " and " + sl.next.name : sl.next ? "Before " + sl.next.name : "After " + sl.prev.name;
      return t + (D.daysFromToday(iso) < 0 ? " · Already passed" : "");
    }
    /* Would this date become the plan's Next (the date 14 guests follow)? */
    function becomesNext(iso, done, exceptId) {
      if (!D.isDay(iso) || done || D.daysFromToday(iso) < 0) return false;
      var cur = D.nextMilestone(p);
      if (!cur) return true;
      if (cur.id === exceptId) return false;
      return iso < cur.date;
    }

    function anchorFor() {
      if (!ed) return null;
      if (ed.mode === "add") return ed.ghost && !ed.ghost.hidden ? ed.ghost : null;
      var hit = host.querySelector('.rl-hit[data-i="' + indexOfId(ed.id) + '"]');
      if (!hit) return null;
      return hit.querySelector(".rl-mark") || hit;
    }

    /* The caret under the mark (or the ghost). */
    function place() {
      if (!ed || phone) return;
      var a = anchorFor();
      if (!a) return;
      var br = ed.el.getBoundingClientRect();
      var ar = a.getBoundingClientRect();
      var cx = ar.left + ar.width / 2 - br.left;
      ed.el.style.setProperty("--tl-caret", Math.max(24, Math.min(br.width - 24, cx)) + "px");
    }

    /* A 12px ghost ring on the rail where the new date will land. */
    function ghost() {
      if (!ed || ed.mode !== "add" || phone) return;
      var g = ed.ghost;
      if (!g) {
        g = document.createElement("span");
        g.className = "tl-ghost";
        g.setAttribute("aria-hidden", "true");
        host.parentNode.appendChild(g);
        ed.ghost = g;
      }
      if (!D.isDay(ed.iso)) { g.hidden = true; return; }
      var xs = railXs();
      var sl = slotFor(ed.iso, null);
      var pi = sl.prev ? indexOfId(sl.prev.id) : -1, ni = sl.next ? indexOfId(sl.next.id) : -1;
      var x = pi > -1 && ni > -1 ? (xs[pi] + xs[ni]) / 2 : pi > -1 ? Math.min(host.clientWidth - 8, xs[pi] + 22) : Math.max(8, xs[ni] - 22);
      g.hidden = false;
      g.style.left = (host.offsetLeft + x) + "px";
      g.style.top = (host.offsetTop + 44) + "px";
      place();
    }

    function taskOptions(current) {
      var list = D.tasks({ projectId: p.id });
      return '<option value="">No linked task</option>' + list.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (current && current.id === t.id ? " selected" : "") + ">" + esc(t.title + " · " + D.columnName(t.status)) + "</option>";
      }).join("");
    }

    function whenHint(iso) {
      if (!D.isDay(iso)) return "Type a day, like 1 Aug 2026";
      /* Said against today, so the editor states today in its own words. */
      var n = D.daysFromToday(iso);
      var rel = n === 0 ? "today" : n === 1 ? "tomorrow" : n > 1 ? D.plural(n, "day") + " from today" : kit.relative(iso, { past: "ago" });
      return rel.charAt(0).toUpperCase() + rel.slice(1);
    }

    function closeEditor(returnFocus) {
      if (!ed) return;
      var e = ed;
      ed = null;
      document.removeEventListener("click", e.onDoc, true);
      if (e.offCal) e.offCal();
      if (e.scrim) e.scrim.remove();
      if (e.ghost) e.ghost.remove();
      e.el.remove();
      page.classList.remove("is-editing");
      e.release(false);
      rail.update(p, { selected: null, insertShown: null });
      if (returnFocus) {
        var target = null;
        if (e.fromRow) target = el.querySelector('[data-edit="' + e.id + '"]');
        else if (e.mode === "edit" && e.id) target = host.querySelector('.rl-hit[data-i="' + indexOfId(e.id) + '"]');
        else if (e.mode === "add") target = host.querySelector('.rl-insert[data-after="' + e.afterIdx + '"], .rl-vinsert[data-after="' + e.afterIdx + '"]') || host.querySelector(".rl-hit");
        if (target) target.focus({ preventScroll: true });
      }
    }

    /* A change that guests can see reaches their page now: say so on both sides. */
    function markShared(visible) {
      if (!visible || !p.share || !p.share.live) return;
      if (p.guest) p.guest.updated = D.today();
      Lab.d2.sharedAt = Lab.d2.sharedAt || {};
      Lab.d2.sharedAt[p.id] = D.nowTime();
    }

    /* Bring the band into view without leaving the big numeral cut under the bar. */
    function settle(instant) {
      if (!ed || phone) return;
      var sheet = ctx.sheet;
      var sr = sheet.getBoundingClientRect();
      var barB = sr.top + 56;
      var br = ed.el.getBoundingClientRect();
      var delta = 0;
      if (br.bottom > sr.bottom - 16) delta = br.bottom - (sr.bottom - 16);
      if (br.top - delta < barB + 16) delta = br.top - barB - 16;
      var num = el.querySelector(".tl-hero-num") || el.querySelector(".tl-hero-names");
      if (num && delta) {
        var nr = num.getBoundingClientRect();
        var cut = function (d) { return nr.bottom - d > barB && nr.top - d < barB; };
        if (cut(delta)) {
          var hide = nr.bottom - barB + 4, show = nr.top - barB - 16;
          var fits = function (d) { return br.bottom - d <= sr.bottom - 8 && br.top - d >= barB; };
          delta = fits(show) ? show : hide;
        }
      }
      if (Math.abs(delta) > 1) sheet.scrollTo({ top: sheet.scrollTop + delta, behavior: instant || reduced() ? "auto" : "smooth" });
    }

    function openEditor(mode, opts) {
      closeEditor(false);
      opts = opts || {};
      var m = mode === "edit" ? D.milestone(p, opts.id) : null;
      if (mode === "edit" && !m) return;
      var r = m ? D.rail(p).filter(function (x) { return x.milestone === m; })[0] : null;
      var task = m ? linkedTask(D, p, m) : null;
      var date = m ? m.date : opts.date;
      var guests = m ? m.forGuests !== false : !!opts.guests;
      var done = m ? !!m.done : D.isDay(date) && D.daysFromToday(date) < 0;
      var title = mode === "edit" ? "Edit milestone" : "New milestone";
      var where = mode === "add"
        ? whereText(date)
        : (r ? r.status + (r.days > 0 && r.state !== "done" ? " · " + kit.relative(m.date) : "") : "");

      var box = document.createElement("div");
      box.className = "tl-ed" + (phone ? " tl-ed--sheet" : " tl-ed--band");
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-labelledby", "tl-ed-title");
      box.setAttribute("aria-describedby", "tl-ed-where");
      if (phone) box.setAttribute("aria-modal", "true");
      box.setAttribute("data-tl-keep", "");
      box.innerHTML =
        (phone ? "" : '<span class="tl-ed-caret" aria-hidden="true"></span>') +
        '<form class="tl-ed-form" novalidate>' +
        '<div class="tl-ed-head"><h2 id="tl-ed-title">' + esc(title) + '</h2><p class="tl-ed-where" id="tl-ed-where">' + esc(where) + "</p></div>" +
        '<div class="tl-ed-grid">' +
        '<div class="tl-field tl-field--name"><label class="tl-field-label" for="tl-ed-name">Name</label>' +
        '<input class="tl-input" id="tl-ed-name" name="name" type="text" autocomplete="off" spellcheck="false" placeholder="What happens on the day" value="' + esc(m ? m.name : "") + '" aria-describedby="tl-ed-name-err">' +
        '<p class="tl-field-err" id="tl-ed-name-err" hidden></p></div>' +
        '<div class="tl-field tl-field--date"><label class="tl-field-label" for="tl-ed-date">Date</label>' +
        '<span class="tl-date"><input class="tl-input tl-input--date" id="tl-ed-date" name="date" type="text" autocomplete="off" spellcheck="false" value="' + esc(fmtField(date)) + '" aria-describedby="tl-ed-date-hint">' +
        '<button type="button" class="tl-date-btn" aria-label="Choose a day" aria-haspopup="dialog" aria-expanded="false" aria-controls="tl-cal">' + CAL + "</button></span>" +
        '<p class="tl-field-hint" id="tl-ed-date-hint">' + esc(whenHint(date)) + "</p></div>" +
        '<div class="tl-field tl-field--switch"><span class="tl-field-label" id="tl-ed-guests-l">Guests see it</span>' +
        '<button type="button" class="tl-toggle" id="tl-ed-guests" role="switch" aria-checked="' + guests + '" aria-labelledby="tl-ed-guests-l" aria-describedby="tl-ed-guests-h"><span class="tl-toggle-track"><span class="tl-toggle-knob"></span></span><span class="tl-toggle-word">' + (guests ? "On the page" : "Team only") + "</span></button>" +
        '<p class="tl-field-hint" id="tl-ed-guests-h">' + (p.share && p.share.live ? "On the shared page" : "When you share the page") + "</p></div>" +
        '<div class="tl-field tl-field--task"><label class="tl-field-label" for="tl-ed-task">Linked task</label>' +
        '<span class="tl-select"><select class="tl-input" id="tl-ed-task" name="task">' + taskOptions(task) + "</select>" + CHEV + "</span></div>" +
        '<label class="tl-check"><input type="checkbox" name="done"' + (done ? " checked" : "") + '><span class="tl-check-box" aria-hidden="true">' + ctx.icon("check") + "</span><span>Ticked off</span></label>" +
        "</div>" +
        '<div class="tl-ed-foot">' +
        '<p class="tl-ed-note" id="tl-ed-note" role="status"></p>' +
        '<span class="tl-ed-keys" aria-hidden="true"><kbd>Esc</kbd> cancel</span>' +
        '<button type="button" class="d2-btn d2-btn--text tl-ed-cancel">Cancel</button>' +
        '<button type="submit" class="d2-btn d2-btn--line tl-ed-save"><span class="tl-ed-save-t"></span><kbd aria-hidden="true">Enter</kbd></button></div>' +
        "</form>";

      var scrim = null;
      var afterIdx = -1;
      if (mode === "add") afterIdx = indexOfId(opts.after.id);
      ed = { el: box, scrim: scrim, mode: mode, id: m ? m.id : null, afterIdx: afterIdx, fromRow: !!opts.fromRow, opts: opts, iso: date, doneTouched: false };
      if (phone) {
        var layer = document.getElementById("d2-layer");
        scrim = document.createElement("div");
        scrim.className = "d2-scrim tl-ed-scrim";
        scrim.setAttribute("data-tl-keep", "");
        layer.appendChild(scrim);
        layer.appendChild(box);
        scrim.addEventListener("click", function () { closeEditor(true); });
        ed.scrim = scrim;
      } else {
        var hintEl = el.querySelector(".tl-rail-hint");
        hintEl.parentNode.insertBefore(box, hintEl.nextSibling);
        page.classList.add("is-editing");
      }
      rail.update(p, mode === "edit" ? { selected: m.id, insertShown: null } : { selected: null, insertShown: null });

      var form = box.querySelector("form");
      var nameIn = box.querySelector("#tl-ed-name");
      var dateIn = box.querySelector("#tl-ed-date");
      var dateBtn = box.querySelector(".tl-date-btn");
      var dateField = box.querySelector(".tl-date");
      var hint = box.querySelector("#tl-ed-date-hint");
      var whereEl = box.querySelector("#tl-ed-where");
      var noteEl = box.querySelector("#tl-ed-note");
      var saveT = box.querySelector(".tl-ed-save-t");
      var toggle = box.querySelector("#tl-ed-guests");
      var doneBox = form.querySelector('input[name="done"]');
      var err = box.querySelector("#tl-ed-name-err");

      /* Everything that follows from the chosen day, said as it changes. */
      function sync() {
        if (!ed) return;
        var iso = ed.iso;
        hint.textContent = whenHint(iso);
        if (mode === "add") {
          whereEl.textContent = whereText(iso);
          if (!ed.doneTouched) doneBox.checked = D.isDay(iso) && D.daysFromToday(iso) < 0;
          ghost();
        }
        var next = becomesNext(iso, doneBox.checked, ed.id);
        var guestsOn = toggle.getAttribute("aria-checked") === "true" && p.share && p.share.live;
        noteEl.textContent = next ? (guestsOn ? "This becomes the next date guests see." : "This becomes the plan’s next date.") : "";
        noteEl.classList.toggle("is-on", next);
        saveT.textContent = mode === "edit" ? "Save" : next ? "Add as the next date" : "Add milestone";
      }
      ed.sync = sync;

      dateIn.addEventListener("input", function () {
        var iso = parseField(dateIn.value);
        hint.classList.remove("is-error");
        dateIn.removeAttribute("aria-invalid");
        ed.iso = iso || null;
        sync();
      });
      dateIn.addEventListener("blur", function () { if (ed && ed.iso) dateIn.value = fmtField(ed.iso); });
      doneBox.addEventListener("change", function () { if (ed) { ed.doneTouched = true; sync(); } });
      toggle.addEventListener("click", function () {
        var on = toggle.getAttribute("aria-checked") !== "true";
        toggle.setAttribute("aria-checked", String(on));
        toggle.querySelector(".tl-toggle-word").textContent = on ? "On the page" : "Team only";
        sync();
      });
      nameIn.addEventListener("input", function () { err.hidden = true; nameIn.removeAttribute("aria-invalid"); });
      box.querySelector(".tl-ed-cancel").addEventListener("click", function () { closeEditor(true); });

      /* ── A small month grid for the date ── */
      function closeCal(focusField) {
        if (!ed || !ed.cal) return;
        ed.cal.remove();
        ed.cal = null;
        if (ed.offCal) { ed.offCal(); ed.offCal = null; }
        dateBtn.setAttribute("aria-expanded", "false");
        if (focusField) dateIn.focus();
      }
      function drawCal(focusIso) {
        var cal = ed.cal;
        var y = +ed.calMonth.slice(0, 4), mo = +ed.calMonth.slice(5, 7);
        var first = isoOf(y, mo, 1);
        var lead = D.weekdayIndex(first);
        var dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
        var marks = {};
        rail.model.ms.forEach(function (x) { if (x.m.id !== ed.id) marks[x.m.date] = x.m.name; });
        var today = D.today();
        var h = ['<div class="tl-cal-head"><button type="button" class="d2-icon-btn tl-cal-nav" data-cal="-1" aria-label="Previous month">' + CHEV + '</button><p class="tl-cal-title" aria-live="polite">' + MONTHS[mo - 1] + " " + y + '</p><button type="button" class="d2-icon-btn tl-cal-nav tl-cal-nav--next" data-cal="1" aria-label="Next month">' + CHEV + "</button></div>",
          '<div class="tl-cal-week" aria-hidden="true"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>',
          '<div class="tl-cal-grid">'];
        for (var i = 0; i < lead; i++) h.push('<span class="tl-cal-pad"></span>');
        for (var d = 1; d <= dim; d++) {
          var iso = isoOf(y, mo, d);
          var sel = iso === ed.iso;
          h.push('<button type="button" class="tl-cal-day' + (iso === today ? " is-today" : "") + (sel ? " is-sel" : "") + (marks[iso] ? " has-ms" : "") + '" data-iso="' + iso + '" tabindex="' + (iso === focusIso ? "0" : "-1") + '"' +
            ' aria-pressed="' + sel + '" aria-label="' + esc(kit.fmtLong(iso) + (iso === today ? ", today" : "") + (marks[iso] ? ", " + marks[iso] : "")) + '">' + d + "</button>");
        }
        h.push("</div>");
        cal.innerHTML = h.join("");
        var f = cal.querySelector('[data-iso="' + focusIso + '"]');
        if (f) f.focus();
      }
      function moveCal(iso) {
        ed.calMonth = iso.slice(0, 7);
        drawCal(iso);
      }
      function openCal() {
        if (ed.cal) { closeCal(true); return; }
        var base = ed.iso && D.isDay(ed.iso) ? ed.iso : D.today();
        var cal = document.createElement("div");
        cal.className = "tl-cal";
        cal.id = "tl-cal";
        cal.setAttribute("role", "dialog");
        cal.setAttribute("aria-label", "Choose a day");
        dateField.appendChild(cal);
        ed.cal = cal;
        ed.calMonth = base.slice(0, 7);
        dateBtn.setAttribute("aria-expanded", "true");
        ed.offCal = kit.onEscape(function () { closeCal(true); });
        drawCal(base);
        /* Opens upward when the sheet has no room for it below the field. */
        var sb = ctx.sheet.getBoundingClientRect(), cb = cal.getBoundingClientRect();
        if (cb.bottom > sb.bottom - 8 && dateField.getBoundingClientRect().top - cb.height - 6 > sb.top + 56) cal.classList.add("is-up");
        cal.addEventListener("click", function (e) {
          /* The grid redraws under the click; keep it from reading as a click outside. */
          e.stopPropagation();
          var nav = e.target.closest("[data-cal]");
          if (nav) {
            var step = +nav.getAttribute("data-cal");
            var y = +ed.calMonth.slice(0, 4), mo = +ed.calMonth.slice(5, 7) + step;
            if (mo < 1) { mo = 12; y -= 1; } else if (mo > 12) { mo = 1; y += 1; }
            ed.calMonth = isoOf(y, mo, 1).slice(0, 7);
            drawCal(null);
            var again = cal.querySelector('[data-cal="' + step + '"]');
            if (again) again.focus();
            return;
          }
          var day = e.target.closest("[data-iso]");
          if (!day) return;
          ed.iso = day.getAttribute("data-iso");
          dateIn.value = fmtField(ed.iso);
          hint.classList.remove("is-error");
          dateIn.removeAttribute("aria-invalid");
          sync();
          closeCal(true);
        });
        cal.addEventListener("keydown", function (e) {
          var day = e.target.closest && e.target.closest("[data-iso]");
          if (!day) return;
          var iso = day.getAttribute("data-iso");
          var step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
          if (step) { e.preventDefault(); moveCal(D.addDays(iso, step)); return; }
          if (e.key === "PageUp" || e.key === "PageDown") {
            e.preventDefault();
            var y = +iso.slice(0, 4), mo = +iso.slice(5, 7) + (e.key === "PageUp" ? -1 : 1), d = +iso.slice(8, 10);
            if (mo < 1) { mo = 12; y -= 1; } else if (mo > 12) { mo = 1; y += 1; }
            var dim = new Date(Date.UTC(y, mo, 0)).getUTCDate();
            moveCal(isoOf(y, mo, Math.min(d, dim)));
          }
        });
      }
      dateBtn.addEventListener("click", openCal);
      dateIn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowDown" && e.altKey) { e.preventDefault(); openCal(); }
      });
      box.addEventListener("click", function (e) {
        if (ed && ed.cal && !ed.cal.contains(e.target) && !dateBtn.contains(e.target)) closeCal(false);
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (ed && ed.cal) { closeCal(true); return; }
        var name = nameIn.value.trim();
        var d = parseField(dateIn.value);
        if (!name) { err.textContent = "Give the milestone a name."; err.hidden = false; nameIn.setAttribute("aria-invalid", "true"); nameIn.focus(); return; }
        if (!d) { hint.textContent = "Type a day, like 1 Aug 2026, or choose one."; hint.classList.add("is-error"); dateIn.setAttribute("aria-invalid", "true"); dateIn.focus(); return; }
        var forGuests = toggle.getAttribute("aria-checked") === "true";
        var patch = { name: name, date: d, forGuests: forGuests, taskId: box.querySelector("#tl-ed-task").value || "" };
        var isDone = doneBox.checked;
        var wasMode = ed.mode, id = ed.id;
        var willBeNext = becomesNext(d, isDone, id);
        var before = wasMode === "edit" ? D.milestone(p, id) : null;
        closeEditor(false);
        markShared(forGuests || (before && before.forGuests !== false));
        if (wasMode === "edit") {
          patch.done = isDone;
          D.setMilestone(p.id, id, patch);
          ctx.toast("Saved. " + name + ", " + kit.fmtDay(d) + "." + (willBeNext ? " It is now the next date." : ""));
          focusMark(id);
        } else {
          var fresh = { name: name, date: d, forGuests: forGuests };
          if (patch.taskId) fresh.taskId = patch.taskId;
          if (isDone) { fresh.done = true; fresh.doneOn = d < D.today() ? d : D.today(); }
          adding = true;
          var added = D.addMilestone(p.id, fresh);
          adding = false;
          ctx.toast("Added " + name + ", " + kit.fmtDay(d) + ". " + (willBeNext ? "It is now the next date" + (forGuests && p.share && p.share.live ? " guests see." : ".") : D.milestoneProgress(p).label + "."));
          focusMark(added.id);
        }
      });

      ed.onDoc = function (e) {
        if (!ed || box.contains(e.target)) return;
        if (e.target.closest && e.target.closest("[data-tl-keep]")) return;
        closeEditor(false);
      };
      document.addEventListener("click", ed.onDoc, true);
      ed.release = kit.trap(box, { opener: document.activeElement, onClose: function () { closeEditor(true); }, initial: nameIn, focus: opts.focus !== false });
      sync();
      place();
      if (!phone && opts.scroll !== false) requestAnimationFrame(function () { place(); settle(opts.instant); });
    }

    function focusMark(id) {
      var hit = host.querySelector('.rl-hit[data-i="' + indexOfId(id) + '"]');
      if (hit) hit.focus({ preventScroll: true });
    }

    function openEdit(id, row) { openEditor("edit", { id: id, fromRow: !!row }); }

    function openAdd(after, before) {
      var ms = rail.model.ms;
      if (!after) {
        /* From the bar: the gap after Next, else before the big day. */
        var k = rail.model.nextIdx > -1 ? rail.model.nextIdx : ms.length - 2;
        if (k >= ms.length - 1) k = ms.length - 2;
        if (k < 0) return;
        after = ms[k].m; before = ms[k + 1].m;
      }
      /* The slot it was opened from: the midpoint of its neighbours. When both have
         gone by, the day after the earlier one (the editor says it already passed). */
      var date;
      if (!before) date = D.addDays(after.date, 1);
      else if (D.daysFromToday(before.date) < 0) date = D.addDays(after.date, 1);
      else {
        var gap = D.daysBetween(after.date, before.date);
        date = D.addDays(after.date, Math.max(gap > 1 ? 1 : 0, Math.round(gap / 2)));
      }
      openEditor("add", { after: after, before: before, date: date, guests: after.forGuests !== false && (!before || before.forGuests !== false) });
    }

    /* Rows below open the same editor, in the band under the rail. */
    el.addEventListener("click", function (e) {
      var row = e.target.closest && e.target.closest("[data-edit]");
      if (!row || !el.contains(row)) return;
      openEditor("edit", { id: row.getAttribute("data-edit"), fromRow: true });
    });

    /* Keep the editor on its mark when the rail lays itself out again. */
    var mo = new MutationObserver(function () { if (ed) requestAnimationFrame(place); });
    mo.observe(host, { childList: true });
    var onResize = function () { if (ed) place(); };
    window.addEventListener("resize", onResize);

    /* Arriving with ?state=edit: the next milestone open, + held in view. */
    if (ctx.state === "edit") {
      var nm = D.nextMilestone(p) || D.milestones(p)[0];
      if (nm) requestAnimationFrame(function () {
        openEditor("edit", { id: nm.id, scroll: true, instant: true });
        if (ed && !phone) {
          var i = -1;
          rail.model.ms.forEach(function (x, j) { if (x.m.id === nm.id) i = j; });
          if (i > -1 && i < rail.model.N - 1) rail.update(p, { insertShown: nm.id });
        }
      });
    } else if (Lab.d2 && Lab.d2.tlAddTo === p.id) {
      Lab.d2.tlAddTo = null;
      requestAnimationFrame(function () { openAdd(); });
    }

    return function () {
      off();
      mo.disconnect();
      window.removeEventListener("resize", onResize);
      if (ed) { var e = ed; ed = null; document.removeEventListener("click", e.onDoc, true); if (e.scrim) e.scrim.remove(); if (e.ghost) e.ghost.remove(); if (e.offCal) e.offCal(); e.el.remove(); e.release(false); }
      if (offFit) offFit();
      if (rail) rail.destroy();
    };
  }

  /* ── 5 · Guest: Master 4 itself, inside the shell ─────────────────── */

  function guest(el, ctx) {
    var D = ctx.derive, kit = ctx.kit, esc = ctx.esc;
    var p = D.project(ctx.project);
    var sh = D.share(p);
    ctx.bar({ title: p.name + " as guests see it", crumbs: [{ label: "Timeline", state: "timeline" }, { label: p.name, state: "plan", project: p.id }], action: null });
    ctx.immersive(true);
    var bare = sh.url ? sh.url.replace(/^https?:\/\//, "") : "";
    el.innerHTML = '<div class="tl-guest">' +
      '<div class="tl-guest-bar" data-ground="floor">' +
      '<span class="tl-guest-eye" aria-hidden="true">' + EYE + "</span>" +
      '<p class="tl-guest-text"><span class="tl-guest-title">Guest view</span><span class="tl-guest-sub">' +
      (sh.live ? "Exactly what " + esc(sh.followersText.replace(/ get email updates$/, "").replace(/ gets email updates$/, "")) + " see at <span class=\"mono\">" + esc(bare) + "</span>" : "Private. This is the page guests will see once you share it.") +
      "</span></p>" +
      '<a class="d2-btn d2-btn--main tl-guest-back" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '">' + ctx.icon("arrow", "tl-back-i") + "<span>Back to editing</span></a>" +
      "</div>" +
      '<div class="tl-guest-host" id="tl-guest-host"></div>' +
      "</div>";
    var host = el.querySelector("#tl-guest-host");
    var page = ctx.m4.renderGuest(host, p, { theme: kit.theme() });
    /* Master 4's page is left as it is, unless two of its labels would really meet
       (ten milestones, say): then the same width rule as the plan keeps a 12px gap. */
    var railHost = host.querySelector(".m4-rail");
    var offGuard = railHost ? Lab.d2.afterRail(railHost, function (h) { Lab.d2.guardGuestLabels(h); }) : null;
    var offTheme = kit.onTheme(function (t) { page.update(null, { theme: t }); });
    var offEsc = kit.onEscape(function () { ctx.navigate("plan", { project: p.id }); });
    return function () { if (offGuard) offGuard(); offTheme(); offEsc(); page.destroy(); ctx.immersive(false); };
  }

  /* ── The view ─────────────────────────────────────────────────────── */

  Lab.views.timeline = function (el, ctx) {
    Lab.d2 = Lab.d2 || {};
    if (ctx.state === "guest") return guest(el, ctx);
    if (ctx.state === "plan" || ctx.state === "edit") return plan(el, ctx);
    if (ctx.state === "calendar") return calendar(el, ctx);
    return countdowns(el, ctx);
  };
})();
