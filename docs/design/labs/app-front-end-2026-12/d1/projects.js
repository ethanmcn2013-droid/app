/*
 * d1 Projects: every project on one time axis.
 * A one-line summary from Lab.derive, then one panel: each active project
 * as a row (colour, name, kind, standing, tasks as a segmented bar) with its
 * Master 4 marks on the shared axis and its big day on the right. The wrapped
 * project sits below, findable. The peek: hover a row for 250ms, or focus it
 * and press Space, and its full Master 4 timeline grows out of the row on the
 * same axis (numeral, the rail drawing left to right, Next pulsing twice, the
 * next three dates, Open timeline and Open tasks). On a phone the same content
 * opens as a bottom sheet.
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
  function reduced() { return K.reducedMotion(); }

  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Corporate day", launch: "Launch" };
  var BAR = ["done", "check", "doing", "waiting", "todo"];
  var HOVER_MS = 250;

  function first(name) { return String(name || "").split(" ")[0]; }

  function taskParts(p) {
    var by = D.progress(p).byStatus;
    return BAR.map(function (s) { return { key: s, value: by[s] || 0, label: D.columnName(s).toLowerCase() }; });
  }

  /* ── the summary line ──────────────────────────────────────────── */

  function summaryHTML() {
    var active = D.activeProjects().length;
    var look = d1.facts.projectsOffCourse().length;
    var big = D.nextBigDay();
    return '<p class="pj-sum" id="pj-sum">' +
      '<span><b class="mono">' + active + "</b> active</span>" +
      '<span class="pj-sum-sep" aria-hidden="true"></span>' +
      '<span class="' + (look ? "pj-sum-warn" : "") + '"><b class="mono">' + look + "</b> off course</span>" +
      (big ? '<span class="pj-sum-sep" aria-hidden="true"></span><span>next big day in <b class="mono">' + big.countdown.days + "</b> " + (big.countdown.days === 1 ? "day" : "days") + "</span>" : "") +
      "</p>";
  }

  /* ── one row's left columns (the stack draws the rail and the end) ── */

  function nameCellHTML(p) {
    var st = D.standing(p);
    var pr = D.progress(p);
    var owner = D.person(p.owner);
    var parts = taskParts(p);
    return '<span class="pj-c pj-c-name"><span class="d1-tile" data-pc="' + p.colour + '">' + esc(p.name.charAt(0)) + "</span>" +
        '<span class="pj-name"><b>' + esc(p.name) + '</b><span class="pj-kind">' + esc((KIND[p.kind] || p.kind) + " · " + (owner ? first(owner.name) : "")) + "</span>" +
        '<span class="pj-phone-sub"><span class="' + (st.tone === "warn" ? "d1-warn" : "") + '">' + esc(st.label) + '</span> · <span class="mono">' + pr.done + "/" + pr.total + "</span> tasks</span></span></span>" +
      '<span class="pj-c pj-c-st"><span class="d1-chip' + (st.tone === "warn" ? " d1-chip--warn" : "") + '">' + esc(st.label) + "</span>" +
        (d1.standingWhy(st) ? '<span class="pj-st-why d1-warn">' + esc(d1.standingWhy(st)) + "</span>" : "") + "</span>" +
      '<span class="pj-c pj-c-tasks"><span class="pj-tasks-fig"><span class="mono pj-tasks-n">' + pr.done + '</span><span class="mono pj-tasks-of">/' + pr.total + "</span></span>" +
        d1.segbar(parts, { cls: "pj-segbar", label: pr.done + " of " + pr.total + " tasks done" }) + "</span>";
  }

  function decorate(stackEl) {
    var hname = $(".d1-st-hname", stackEl);
    if (hname) hname.innerHTML = '<span class="pj-h">Project</span><span class="pj-h">Standing</span><span class="pj-h">Tasks done</span>';
    $$(".d1-st-row", stackEl).forEach(function (row) {
      var p = D.project(row.getAttribute("data-pid"));
      var cell = $(".d1-st-name", row);
      if (cell && p) cell.innerHTML = nameCellHTML(p);
      row.setAttribute("aria-expanded", "false");
      row.setAttribute("aria-controls", "pj-peek");
      row.setAttribute("aria-keyshortcuts", "Space");
    });
  }

  /* ── the peek ──────────────────────────────────────────────────── */

  function nextThree(p) {
    return D.rail(p).filter(function (r) { return r.days >= 0 && r.state !== "done" && r.state !== "finalDone" && r.state !== "passed"; }).slice(0, 3);
  }

  function peekHTML(p, phone) {
    var cd = D.countdown(p);
    var pr = D.progress(p);
    var mp = D.milestoneProgress(p);
    var st = D.standing(p);
    var three = nextThree(p);
    var dates = '<ol class="pj-three" aria-label="The next three dates">' + three.map(function (r, i) {
      var m = r.milestone;
      return '<li class="pj-three-i" style="--i:' + i + '"><span class="rl rl--mini pj-mark" aria-hidden="true">' + Lab.rail.markHTML(r.state, false) + '</span>' +
        '<span class="pj-three-t"><b>' + esc(m.name) + '</b><span class="mono">' + esc(K.fmtDay(m.date)) + '</span><span class="pj-three-rel">' + esc(K.relative(m.date)) + "</span></span></li>";
    }).join("") + "</ol>";
    var actions = '<div class="pj-peek-actions">' +
      '<a class="d1-btn" href="' + esc(K.href("plan", { project: p.id })) + '" data-to>' + icon("timeline") + "<span>Open timeline</span></a>" +
      '<a class="d1-btn d1-btn--ghost" href="' + esc(K.href("tasks", { project: p.id })) + '" data-to>' + icon("tasks") + "<span>Open tasks</span></a></div>";
    var cdHTML = '<div class="pj-peek-cd"><span class="d1-display pj-peek-num">' + esc(cd.numeral || "0") + '</span><span class="pj-peek-words"><span>' + esc(cd.unit) + "</span><b>" + esc(cd.noun) + "</b></span></div>";
    var when = '<p class="pj-peek-when"><span class="mono">' + esc(K.fmtDay(cd.date, { year: true })) + (cd.time ? " · " + esc(cd.timeLabel) : "") + '</span><span class="pj-peek-place">' + esc(cd.place) + "</span></p>";
    if (phone) {
      return '<div class="pj-sheet-grip" aria-hidden="true"></div>' +
        '<header class="pj-sheet-head"><span class="d1-tile" data-pc="' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + '</span><span class="pj-sheet-title"><h2 class="d1-h2" id="pj-sheet-h">' + esc(p.eventTitle) + '</h2><span class="' + (st.tone === "warn" ? "d1-warn" : "d1-muted") + ' d1-micro">' + esc(st.label) + "</span></span>" +
          '<button type="button" class="d1-iconbtn pj-sheet-close" aria-label="Close">' + icon("close") + "</button></header>" +
        '<div class="pj-sheet-body">' + cdHTML + when +
          '<div class="pj-peek-stack" aria-hidden="true"></div>' +
          '<span class="d1-label pj-three-label">Next three dates</span>' + dates +
          '<p class="pj-sheet-facts"><span><span class="mono">' + pr.done + "/" + pr.total + '</span> tasks done</span><span><span class="mono">' + mp.done + "/" + mp.total + "</span> milestones</span></p>" +
          actions + "</div>";
    }
    var sh = D.share(p);
    var ring = '<span class="pj-peek-ring" title="' + esc(pr.pct + "% of tasks done") + '">' + d1.ring(pr.pct, 32, 3, pr.pct + "% of tasks done, " + pr.done + " of " + pr.total) + "</span>";
    var facts = '<dl class="pj-peek-facts">' +
      '<div><dt>Standing</dt><dd class="' + (st.tone === "warn" ? "d1-warn" : "") + '">' + esc(st.label + (d1.standingWhy(st) ? " · " + d1.standingWhy(st) : "")) + "</dd></div>" +
      '<div><dt>Guests</dt><dd>' + esc(sh.live ? sh.followersText : "Not shared yet") + "</dd></div>" +
      '<div class="pj-peek-tasks"><dt>Tasks done</dt><dd>' + ring + '<span><span class="mono">' + pr.pct + '%</span> <span class="d1-muted">· <span class="mono">' + pr.done + "/" + pr.total + "</span></span></span></dd></div>" +
      '<div><dt>Milestones</dt><dd><span class="mono">' + mp.done + "/" + mp.total + "</span> passed</dd></div></dl>";
    return '<div class="pj-peek-in">' +
      '<div class="pj-peek-id"><span class="pj-peek-eyebrow"><span class="d1-swatch" data-pc="' + p.colour + '"></span><b>' + esc(p.eventTitle) + "</b></span>" + cdHTML + when + facts + actions + "</div>" +
      '<div class="pj-peek-mid"><div class="pj-peek-stack" aria-hidden="true"></div></div>' +
      '<span class="pj-peek-today" aria-hidden="true"></span>' +
    "</div>";
  }

  /* ── a new project, in place ───────────────────────────────────── */

  function composeHTML() {
    var kinds = ["wedding", "birthday", "corporate", "launch"];
    return '<form class="d1-panel pj-compose" id="pj-compose" autocomplete="off" aria-labelledby="pj-compose-h">' +
      '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="pj-compose-h">New project</h2><p class="d1-sub">Give it a name and its big day. Milestones and tasks come next.</p></div></div>' +
      '<div class="pj-compose-body">' +
        '<label class="pj-field pj-field--name"><span class="d1-label">Name</span><input id="pj-c-name" type="text" maxlength="60" placeholder="For example, Ellen and Rory"></label>' +
        '<div class="pj-field"><span class="d1-label" id="pj-c-kind-l">Kind</span><span class="d1-seg" role="radiogroup" aria-labelledby="pj-c-kind-l">' + kinds.map(function (k, i) {
          return '<button type="button" role="radio" data-kind="' + k + '" aria-checked="' + (i === 0) + '">' + esc(KIND[k]) + "</button>";
        }).join("") + "</span></div>" +
        '<label class="pj-field"><span class="d1-label">Big day</span><input id="pj-c-date" type="date" value="' + esc(D.addDays(D.today(), 120)) + '" min="' + esc(D.today()) + '"></label>' +
        '<span class="pj-compose-actions"><a class="d1-btn d1-btn--ghost" href="' + esc(K.href("projects")) + '" data-to>Cancel</a><button type="submit" class="d1-btn">' + icon("folderplus") + "<span>Create project</span></button></span>" +
      "</div></form>";
  }

  function slug(name) {
    var out = ""; var dash = false;
    String(name).toLowerCase().split("").forEach(function (ch) {
      if ((ch >= "a" && ch <= "z") || (ch >= "0" && ch <= "9")) { out += ch; dash = false; }
      else if (!dash && out) { out += "-"; dash = true; }
    });
    return out.replace(/-$/, "") || "project";
  }

  function createProject(name, kind, date) {
    var used = {};
    D.projects().forEach(function (q) { used[q.colour] = true; });
    var colour = [1, 2, 3, 4, 5, 6].filter(function (c) { return !used[c]; })[0] || ((D.projects().length % 6) + 1);
    var id = "new-" + slug(name);
    while (D.project(id)) id += "-2";
    var noun = { wedding: "the wedding day", birthday: "the party", corporate: "the day", launch: "the launch" }[kind];
    Lab.world.projects.push({
      id: id, name: name, eventTitle: name, dayNoun: noun, kind: kind, colour: colour, owner: D.me().id, team: [D.me().id],
      date: date, time: null, place: D.workspace().name, pinned: false, wrapped: false, oneLiner: "", milestones: [],
      share: { live: false, url: "", following: 0 }
    });
    /* Adding its big day through Lab.derive tells every view (the sidebar counts it). */
    D.addMilestone(id, { name: "The big day", date: date, final: true, forGuests: true });
    return D.project(id);
  }

  /* ── render ────────────────────────────────────────────────────── */

  function render(host, ctx) {
    var phone = ctx.isPhone;
    var range = ctx.param("range", phone ? "quarter" : "half");
    var wrapped = D.wrappedProjects();
    var root = document.createElement("div");
    root.className = "pj";
    root.innerHTML =
      '<header class="pj-head"><div class="d1-grow"><h1 class="d1-h1">Projects</h1>' + summaryHTML() + "</div>" +
        '<p class="pj-today mono" aria-hidden="true">Today ' + esc(K.fmtDay(D.today())) + "</p></header>" +
      (ctx.param("compose", "") === "1" ? composeHTML() : "") +
      '<section class="d1-panel pj-panel" aria-labelledby="pj-panel-h">' +
        '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="pj-panel-h">Every project <span class="d1-fig-xs d1-muted">' + D.activeProjects().length + " active</span></h2>" +
          '<p class="d1-sub">' + (phone ? "Soonest big day first. Tap a project to see its timeline." : "Soonest big day first, on one timeline. Rest on a project, or focus it and press Space, to see its whole timeline.") + "</p></div>" +
          '<span class="pj-range"></span></div>' +
        '<div class="pj-board" id="pj-board"><div class="pj-stack"></div></div>' +
      "</section>" +
      (wrapped.length ? '<section class="d1-panel pj-wrapped" aria-labelledby="pj-wrapped-h"><div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="pj-wrapped-h">Wrapped <span class="d1-fig-xs d1-muted">' + wrapped.length + '</span></h2><p class="d1-sub">Finished projects keep their timeline and tasks.</p></div></div>' +
        wrapped.map(function (p) {
          var pr = D.progress(p); var mp = D.milestoneProgress(p);
          return '<a class="pj-wrow" href="' + esc(K.href("plan", { project: p.id })) + '" data-to aria-label="' + esc(p.name + ". Wrapped " + K.fmtDay(p.date) + ". " + pr.done + " of " + pr.total + " tasks done.") + '">' +
            '<span class="d1-tile" data-pc="' + p.colour + '">' + esc(p.name.charAt(0)) + "</span>" +
            '<span class="pj-name"><b>' + esc(p.name) + '</b><span class="pj-kind">' + esc((KIND[p.kind] || p.kind) + " · " + D.standing(p).reason) + "</span></span>" +
            '<span class="pj-wrow-rail" data-rail="' + esc(p.id) + '"></span>' +
            '<span class="pj-wrow-fig"><span class="mono">' + mp.done + "/" + mp.total + '</span> milestones · <span class="mono">' + pr.done + "/" + pr.total + "</span> tasks</span>" +
            '<span class="pj-wrow-end"><span class="d1-chip d1-chip--done">Wrapped</span><span class="mono">' + esc(K.fmtDay(p.date)) + "</span></span></a>";
        }).join("") + "</section>" : "");
    host.appendChild(root);

    var board = $("#pj-board", root);
    var stackEl = $(".pj-stack", root);
    var stack = d1.stack.render(stackEl, D.timelineOrder(), {
      range: range, size: "mini", labels: "next", caption: "Active projects, soonest big day first",
      onSelect: phone ? function (p, row) { openPeek(p, row, { via: "tap" }); } : null,
      onHover: function (p, row, e) { hoverRow(p, row, e); }
    });
    decorate(stackEl);
    var rails = $$("[data-rail]", root).map(function (el) { return Lab.rail.render(el, D.project(el.getAttribute("data-rail")), { size: "mini", label: "Milestones" }); });

    $(".pj-range", root).appendChild(d1.stack.rangeControl(range, function (id) {
      stack.setRange(id);
      rangePeek();
      K.announce("Showing " + d1.stack.RANGES.filter(function (r) { return r.id === id; })[0].aria.toLowerCase());
    }));

    /* ── peek state ── */
    var peek = null;            /* { p, row, el, stack, offEsc, release, scrim } */
    var hoverTimer = 0, leaveTimer = 0;

    function ownRows() { return stack.rows(); }
    function rowOf(id) { return ownRows().filter(function (r) { return r.getAttribute("data-pid") === id; })[0] || null; }

    var lockUntil = 0;
    function hoverRow(p, row, e) {
      if (phone) return;
      if (e && e.type === "focusin") {
        if (peek && peek.p.id !== p.id && !peek.el.contains(e.target)) closePeek(false);
        return;
      }
      clearTimeout(leaveTimer);
      if (peek && peek.p.id === p.id) return;
      /* While a peek grows or folds, the rows under the pointer move: wait for them. */
      if (Date.now() < lockUntil) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { openPeek(p, row, { via: "hover" }); }, HOVER_MS);
    }

    /* The peek's own axis keeps today exactly where the row has it, then glides its end
       out to a week past the big day so the whole timeline fits. `r0` is the row's
       scale carried across the wider track; `r1` is the spread. */
    function peekRanges(p, row) {
      var ax = stack.axis;
      var T = d1.stack.tOf(D.today());
      var DAY = d1.stack.DAY;
      var tw = $(".d1-st-track", row).clientWidth || 600;
      var endW = parseFloat(getComputedStyle(board).getPropertyValue("--pj-end")) || 124;
      var Wp = tw + endW;
      var todayPx = Math.max(0, Math.min(tw, (ax.today / 100) * tw));
      var ppd = tw / (ax.span / DAY);
      var from0 = T - (todayPx / ppd) * DAY;
      var r0 = { fromT: from0, toT: from0 + (Wp / ppd) * DAY };
      var to1 = Math.max(d1.stack.tOf(p.date) + 7 * DAY, T + 14 * DAY);
      var f = Math.min(0.85, todayPx / Wp);
      var r1 = { fromT: T - (f / (1 - f)) * (to1 - T), toT: to1 };
      return { r0: r0, r1: r1, todayPx: f * Wp };
    }
    function pinToday(el, px) {
      $(".pj-peek-today", el).style.left = "calc(var(--pj-name) + 16px + " + px.toFixed(1) + "px)";
    }

    /* Grow from 0 to the content's height (dur-3), or fold back to 0. */
    function setHeight(el, open, still, done) {
      if (still) { el.style.height = open ? "auto" : "0px"; if (done) done(); return; }
      var from = open ? 0 : el.offsetHeight;
      var to = open ? el.scrollHeight : 0;
      el.style.height = from + "px";
      el.getBoundingClientRect();
      el.style.height = to + "px";
      var fin = false;
      var end = function () { if (fin) return; fin = true; if (open && el.style.height !== "0px") el.style.height = "auto"; if (done) done(); };
      el.addEventListener("transitionend", function te(e) { if (e.target !== el || e.propertyName !== "height") return; el.removeEventListener("transitionend", te); end(); });
      setTimeout(end, 340);
    }

    function openPeek(p, row, how) {
      clearTimeout(hoverTimer); clearTimeout(leaveTimer);
      var still = how.via === "load" || reduced();
      if (peek && peek.p.id === p.id) { if (how.focus) peek.el.focus(); return; }
      closePeek(false, true);
      row = row || rowOf(p.id);
      if (phone) return openSheet(p, row, how);
      if (!row) return;
      lockUntil = Date.now() + 270;
      var el = document.createElement("div");
      el.className = "pj-peek";
      el.id = "pj-peek";
      el.setAttribute("role", "region");
      el.setAttribute("aria-label", p.name + " timeline");
      el.setAttribute("data-noscrub", "");
      el.tabIndex = -1;
      el.innerHTML = peekHTML(p, false);
      el.style.height = "0px";
      row.parentNode.appendChild(el);
      var rg = peekRanges(p, row);
      pinToday(el, rg.todayPx);
      var st = d1.stack.render($(".pj-peek-stack", el), [p], { range: rg.r1, size: "full", labels: "all", name: false, end: false, tier: false, scrub: false, maxLanes: 8, caption: p.name + " milestones" });
      if (!still) st.spread(rg.r0, rg.r1);
      peek = { p: p, el: el, stack: st };
      setHeight(el, true, still);
      stack.select(p.id);
      ownRows().forEach(function (r) { r.setAttribute("aria-expanded", String(r.getAttribute("data-pid") === p.id)); });
      el.addEventListener("mouseenter", function () { clearTimeout(leaveTimer); clearTimeout(hoverTimer); });
      el.addEventListener("focusout", function (e) { if (peek && peek.el === el && e.relatedTarget && !el.contains(e.relatedTarget) && !(row && row.contains(e.relatedTarget))) closePeek(false); });
      peek.offEsc = K.onEscape(function () { closePeek(true); });
      if (how.focus) el.focus({ preventScroll: true });
      if (how.via !== "load") K.announce(announceText(p));
      if (ctx.state !== "peek" && K.state() !== "peek") K.setState("peek");
    }

    /* A range change moves the row's today: the peek's today follows and it re-spreads. */
    function rangePeek() {
      if (!peek || peek.sheet) return;
      var row = rowOf(peek.p.id); if (!row) return;
      var rg = peekRanges(peek.p, row);
      pinToday(peek.el, rg.todayPx);
      peek.stack.setRange(rg.r1);
    }

    function announceText(p) {
      var cd = D.countdown(p); var n = D.nextMilestone(p);
      return p.name + " timeline. " + cd.sentence + (n ? " Next: " + n.name + ", " + K.fmtDay(n.date) + ", " + K.relative(n.date) + "." : "") + " Press Escape to close.";
    }

    function scheduleClose() {
      if (phone || !peek) return;
      clearTimeout(leaveTimer);
      leaveTimer = setTimeout(function () { closePeek(false); }, 180);
    }

    function closePeek(returnFocus, quiet) {
      clearTimeout(leaveTimer);
      if (!peek) return;
      var pk = peek; peek = null;
      if (pk.offEsc) pk.offEsc();
      if (pk.sheet) {
        if (pk.stack) pk.stack.destroy();
        if (pk.release) pk.release(returnFocus !== false);
        pk.scrim.parentNode.removeChild(pk.scrim);
        pk.el.parentNode.removeChild(pk.el);
      } else {
        /* The peek folds back into its row; the rows below rise as it goes. */
        var gone = pk.el;
        gone.removeAttribute("id");
        gone.setAttribute("aria-hidden", "true");
        gone.classList.add("is-closing");
        lockUntil = Date.now() + 270;
        setHeight(gone, false, reduced() || !gone.isConnected, function () { if (pk.stack) pk.stack.destroy(); if (gone.parentNode) gone.parentNode.removeChild(gone); });
        if (returnFocus) { var r = rowOf(pk.p.id); if (r) r.focus(); }
      }
      stack.select(null);
      ownRows().forEach(function (r) { r.setAttribute("aria-expanded", "false"); });
      if (!quiet && K.state() === "peek") K.setState("projects");
    }

    function openSheet(p, row, how) {
      var still = how.via === "load" || reduced();
      var scrim = document.createElement("div");
      scrim.className = "d1-scrim pj-scrim" + (still ? " is-still" : "");
      var el = document.createElement("div");
      el.className = "pj-sheet" + (still ? " is-still" : "");
      el.id = "pj-peek";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-modal", "true");
      el.setAttribute("aria-labelledby", "pj-sheet-h");
      el.innerHTML = peekHTML(p, true);
      var holder = ctx.main && ctx.main.parentNode ? ctx.main.parentNode : document.body;
      holder.appendChild(scrim);
      holder.appendChild(el);
      var st = d1.stack.render($(".pj-peek-stack", el), [p], { range: stack.range, size: "full", labels: "none", name: false, end: false, caption: p.name + " milestones" });
      if (!still) $(".pj-peek-stack", el).classList.add("is-drawing");
      peek = { p: p, el: el, stack: st, sheet: true, scrim: scrim };
      scrim.addEventListener("click", function () { closePeek(true); });
      $(".pj-sheet-close", el).addEventListener("click", function () { closePeek(true); });
      peek.release = K.trap(el, { opener: row || null, initial: $(".pj-sheet-close", el), focus: how.via !== "load", onClose: function () { closePeek(true); } });
      if (how.via !== "load") K.announce(announceText(p));
      if (K.state() !== "peek") K.setState("peek");
    }

    /* Leaving the board closes a hover peek; moving between rows switches it. */
    board.addEventListener("mouseleave", function (e) {
      clearTimeout(hoverTimer);
      if (peek && !peek.sheet && !(e.relatedTarget && peek.el.contains(e.relatedTarget))) scheduleClose();
    });
    stackEl.addEventListener("mouseout", function (e) {
      var row = e.target.closest && e.target.closest(".d1-st-row");
      if (!row) return;
      if (e.relatedTarget && row.contains(e.relatedTarget)) return;
      clearTimeout(hoverTimer);
      if (peek && !peek.sheet && peek.p.id === row.getAttribute("data-pid") && !(e.relatedTarget && peek.el.contains(e.relatedTarget))) scheduleClose();
    });
    stackEl.addEventListener("mouseover", function (e) {
      var row = e.target.closest && e.target.closest(".d1-st-row");
      if (row && peek && peek.p.id === row.getAttribute("data-pid")) clearTimeout(leaveTimer);
    });
    /* Space on a focused row opens (or closes) its peek. */
    stackEl.addEventListener("keydown", function (e) {
      if (e.key !== " " && e.key !== "Spacebar") return;
      var row = e.target.closest && e.target.closest(".d1-st-row");
      if (!row) return;
      e.preventDefault();
      var p = D.project(row.getAttribute("data-pid"));
      if (peek && peek.p.id === p.id) closePeek(true);
      else openPeek(p, row, { via: "key", focus: !phone });
    });

    var lastBW = board.clientWidth;
    var ro = window.ResizeObserver ? new ResizeObserver(function () {
      var w = board.clientWidth; if (Math.abs(w - lastBW) < 0.5) return; lastBW = w;
      rangePeek();
    }) : null;
    if (ro) ro.observe(board);

    var off = D.onChange(function () {
      var open = peek ? peek.p.id : null;
      closePeek(false, true);
      stack.setProjects(D.timelineOrder()); decorate(stackEl);
      $("#pj-sum", root).outerHTML = summaryHTML();
      if (open) openPeek(D.project(open), rowOf(open), { via: "load" });
    });

    /* The composer. */
    var form = $("#pj-compose", root);
    if (form) {
      var kind = "wedding";
      form.addEventListener("click", function (e) {
        var b = e.target.closest("[data-kind]"); if (!b) return;
        kind = b.getAttribute("data-kind");
        $$("[data-kind]", form).forEach(function (x) { x.setAttribute("aria-checked", String(x === b)); });
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var name = $("#pj-c-name", form).value.trim();
        var date = $("#pj-c-date", form).value;
        if (!name) { $("#pj-c-name", form).focus(); K.announce("Give the project a name first."); return; }
        if (!D.isDay(date) || date < D.today()) { $("#pj-c-date", form).focus(); K.announce("Pick a big day from today on."); return; }
        var np = createProject(name, kind, date);
        K.announce("Created " + np.name + ". " + D.countdown(np).label + ".");
        ctx.navigate("projects", {});
      });
      setTimeout(function () { $("#pj-c-name", form).focus(); }, 0);
    }

    /* State peek: open Mara & Finn (or ?project=) as it stands, without an entrance. */
    if (ctx.state === "peek") {
      var pid = ctx.param("project", "mara-finn");
      var pp = D.project(pid) && !D.project(pid).wrapped ? D.project(pid) : D.project("mara-finn");
      openPeek(pp, rowOf(pp.id), { via: "load" });
    }

    return function () {
      clearTimeout(hoverTimer); clearTimeout(leaveTimer);
      closePeek(false, true);
      off();
      if (ro) ro.disconnect();
      stack.destroy();
      rails.forEach(function (r) { if (r && r.destroy) r.destroy(); });
    };
  }

  Lab.views.projects = {
    title: "Projects",
    nav: "projects",
    crumbs: function () { return [{ label: D.workspace().name, to: "home" }, { label: "Projects" }]; },
    action: { label: "New project", short: "New", icon: "folderplus", key: "N", to: "projects", params: { compose: "1" } },
    render: render,
    /* Opening and closing the peek changes the state between projects and peek
       without redrawing the page. */
    update: function () {}
  };
})();
