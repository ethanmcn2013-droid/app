/*
 * d1 Tasks: one project's board as a gauge.
 * The head names the board (switchable) and its big day; the progress
 * gauge splits the board by status ("5 of 13 done · 8 to go"), each
 * segment labelled in place, hover for its count, click to jump to its column;
 * beside it four readouts for this board. Then the board's real columns with
 * real cards: title, the milestone it serves (with its Master 4 mark), who has
 * it, and its due date in one grammar. Cards move by drag or by "Move to"
 * (keyboard reachable); landing in Done grows the bar and ticks every figure,
 * here, in the sidebar and on Home, through Lab.derive.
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

  /* The bar reads from done outwards: what is finished, what is nearly there, what is left. */
  var BAR_ORDER = ["done", "check", "doing", "waiting", "todo"];
  var WORD = { todo: "to do", doing: "in progress", check: "to check", waiting: "waiting", done: "done" };
  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Corporate day", launch: "Launch" };

  var current = null; /* the live board, so the shell's action can reach it */

  function projectFor(ctx) {
    var t = ctx.param("task", "");
    var p = ctx.param("project", "");
    if (p && D.project(p)) return D.project(p);
    if (t && D.task(t)) return D.project(D.task(t).projectId);
    if (ctx.param("filter", "") === "late") { var late = D.lateTasks(); if (late.length) return D.project(late[0].projectId); }
    return D.project("mara-finn");
  }

  function counts(pid) {
    var bp = D.boardProgress(pid);
    var by = {};
    bp.byStatus.forEach(function (s) { by[s.status] = s.count; });
    return { bp: bp, by: by };
  }

  function sortTasks(list, status) {
    return list.slice().sort(function (a, b) {
      if (status === "done") return (b.doneOn || "") < (a.doneOn || "") ? -1 : (b.doneOn || "") > (a.doneOn || "") ? 1 : 0;
      var x = a.due || "9999-99-99"; var y = b.due || "9999-99-99";
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }

  /* ── the head ──────────────────────────────────────────────────── */

  function headHTML(p, filter) {
    var cd = D.countdown(p);
    var st = D.standing(p);
    var me = D.me();
    var mine = D.tasks({ projectId: p.id, assignee: me.id, open: true }).length;
    var late = D.lateTasks(p.id).length;
    var f = function (id, label, n, warn) {
      return '<button type="button" data-filter="' + id + '" aria-pressed="' + (filter === id) + '">' + esc(label) +
        (n != null ? ' <span class="tk-seg-n' + (warn && n ? " d1-warn" : "") + '">' + n + "</span>" : "") + "</button>";
    };
    return '<header class="tk-head">' +
      '<div class="tk-head-id">' +
        '<p class="tk-eyebrow"><span>Board</span><span class="tk-sep" aria-hidden="true"></span><span>' + esc(KIND[p.kind] || p.kind) + '</span><span class="tk-sep" aria-hidden="true"></span><span class="mono">' + esc(K.fmtDay(p.date)) + "</span>" +
          (p.wrapped ? "" : '<span class="tk-sep" aria-hidden="true"></span><span class="mono">' + esc(cd.label) + "</span>") +
          '<span class="tk-today"><span class="tk-sep" aria-hidden="true"></span><span>Today <span class="mono">' + esc(K.fmtDay(D.today())) + "</span></span></span></p>" +
        '<h1 class="tk-title"><button type="button" class="tk-switch" id="tk-switch" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(p.name + " board. Switch board") + '">' +
          '<span class="d1-tile" data-pc="' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + "</span>" +
          '<span class="d1-h1">' + esc(p.name) + "</span>" + icon("updown", "tk-switch-chev") + "</button>" +
          '<span class="d1-chip' + (st.tone === "warn" ? " d1-chip--warn" : st.tone === "done" ? " d1-chip--done" : "") + '" title="' + esc(st.reason) + '">' + esc(st.label) + "</span></h1>" +
      "</div>" +
      '<div class="tk-head-tools"><div class="d1-seg" role="group" aria-label="Show">' + f("all", "All tasks") + f("mine", "Mine", mine) + f("late", "Late", late, true) + "</div></div>" +
    "</header>";
  }

  /* ── the progress gauge ───────────────────────────────────── */

  function barHTML(p) {
    var c = counts(p.id);
    var segs = BAR_ORDER.map(function (s) {
      var n = c.by[s] || 0;
      return '<button type="button" class="tk-seg" data-k="' + s + '" data-status="' + s + '" style="flex-grow:' + n + ";--n:" + Math.max(1, n) + '"' + (n ? "" : ' data-empty="true" tabindex="-1"') +
        ' aria-label="' + esc(n + " " + WORD[s] + ". Go to the " + D.columnName(s) + " column") + '"><span class="tk-seg-tip" aria-hidden="true"><b class="mono">' + n + "</b> " + esc(WORD[s]) + "</span></button>";
    }).join("");
    var labels = BAR_ORDER.map(function (s) {
      var n = c.by[s] || 0;
      return '<span class="tk-lab" data-k="' + s + '" style="flex-grow:' + n + '"' + (n ? "" : ' data-empty="true"') + '><span class="tk-lab-n mono">' + d1.fig(n) + '</span><span class="tk-lab-w">' + esc(WORD[s]) + "</span></span>";
    }).join("");
    var line = BAR_ORDER.filter(function (s) { return c.by[s]; }).map(function (s) { return '<span class="mono">' + c.by[s] + "</span> " + esc(WORD[s]); }).join(" · ");
    return '<div class="tk-bar-wrap">' +
      '<div class="d1-segbar tk-bar" role="group" aria-label="' + esc("Board split by status: " + BAR_ORDER.map(function (s) { return (c.by[s] || 0) + " " + WORD[s]; }).join(", ")) + '">' + segs + "</div>" +
      '<span class="tk-bar-pct mono" id="tk-pct">' + c.bp.pct + "%</span>" +
      '<div class="tk-labs" aria-hidden="true">' + labels + "</div>" +
      '<p class="tk-line" aria-hidden="true">' + line + "</p></div>";
  }

  function figHTML(p) {
    var bp = D.boardProgress(p.id);
    var complete = bp.total > 0 && bp.left === 0;
    return '<p class="tk-fig" id="tk-fig">' +
      '<span class="sr-only" id="tk-fig-sr">' + esc(bp.label) + "</span>" +
      '<span aria-hidden="true" class="tk-fig-main"><span class="d1-fig-l tk-fig-done">' + d1.fig(bp.done) + '</span><span class="tk-fig-of">of <span class="mono">' + bp.total + "</span> done</span></span>" +
      '<span aria-hidden="true" class="tk-fig-left"' + (complete ? " hidden" : "") + '><span class="tk-fig-dot">·</span><span class="d1-fig-m tk-fig-togo">' + d1.fig(bp.left) + "</span><span>to go</span></span>" +
      '<span aria-hidden="true" class="tk-fig-clear"' + (complete ? "" : " hidden") + ">" + icon("check") + "<span>Nothing left to do</span></span>" +
      "</p>";
  }

  function cellsHTML(p) {
    var next = D.nextMilestone(p);
    var rail = D.rail(p);
    var nextRow = next ? rail.filter(function (r) { return r.milestone.id === next.id; })[0] : null;
    var cell = function (key, label, value, hint, warn) {
      return '<div class="tk-cell' + (warn ? " is-warn" : "") + '" data-cell="' + key + '"><span class="d1-label">' + esc(label) + '</span><span class="d1-fig-m tk-cell-fig">' + d1.fig(value) + '</span><span class="tk-cell-hint">' + esc(hint) + "</span></div>";
    };
    var late = D.lateTasks(p.id).length;
    return '<div class="tk-cells">' +
      cell("done", "Done this week", D.doneThisWeek(p.id).length, "Ticked off since Monday") +
      cell("due", "Due this week", D.dueThisWeek(p.id).length, "Due by Sunday") +
      cell("late", "Late", late, late ? "Past their due date" : "Nothing is late", late > 0) +
      '<a class="tk-cell tk-cell--next" href="' + esc(K.href("plan", { project: p.id })) + '" data-to><span class="d1-label tk-next-label">Next milestone</span>' +
        (nextRow
          ? '<span class="tk-next"><span class="rl rl--mini tk-mark" aria-hidden="true">' + Lab.rail.markHTML(nextRow.state, false) + '</span><span class="tk-next-name">' + esc(next.name) + '</span></span><span class="tk-cell-hint"><span class="mono">' + esc(K.fmtDay(next.date)) + "</span> · " + esc(K.relative(next.date)) + "</span>"
          : '<span class="tk-cell-hint">Every milestone is done</span>') +
      "</a></div>";
  }

  function progressHTML(p) {
    var bp = D.boardProgress(p.id);
    return '<section class="d1-panel tk-prog' + (bp.total && !bp.left ? " is-complete" : "") + '" aria-labelledby="tk-prog-h">' +
      '<div class="tk-prog-main">' +
        '<div class="tk-prog-top"><h2 class="d1-label" id="tk-prog-h">Board progress</h2></div>' +
        figHTML(p) + barHTML(p) +
      "</div>" + cellsHTML(p) + "</section>";
  }

  /* ── cards and columns ─────────────────────────────────────────── */

  function cardHTML(t, p, opts) {
    var who = t.assignee ? D.person(t.assignee) : null;
    var late = D.isLate(t);
    var due = D.dueLabel(t);
    var dueCls = late ? "is-late" : t.status === "done" ? "is-done" : t.due === D.today() ? "is-today" : "";
    var ms = t.milestoneId ? D.milestone(p, t.milestoneId) : null;
    var msState = ms ? D.milestoneState(ms, p) : null;
    var aria = t.title + ". " + D.columnName(t.status) + "." + (due ? " " + due + "." : "") + (who ? " " + who.name + "." : "") + (ms ? " For the milestone " + ms.name + "." : "");
    return '<li class="tk-card' + (t.status === "done" ? " is-done" : "") + (opts.target === t.id ? " is-target" : "") + (opts.landed === t.id ? " is-landed" : "") + '" data-task="' + esc(t.id) + '" aria-label="' + esc(aria) + '">' +
      '<span class="tk-card-title">' + (t.status === "done" ? '<span class="rl rl--mini tk-mark tk-done-mark" aria-hidden="true">' + Lab.rail.markHTML("done") + "</span>" : "") + esc(t.title) + "</span>" +
      (t.waitingOn ? '<span class="tk-card-wait">' + icon("wait") + "<span>Waiting on " + esc(t.waitingOn) + "</span></span>" : "") +
      (ms ? '<span class="tk-card-ms"><span class="rl rl--mini tk-mark" aria-hidden="true">' + Lab.rail.markHTML(msState, false) + '</span><span class="tk-card-ms-name">' + esc(ms.name) + "</span></span>" : "") +
      '<span class="tk-card-foot">' +
        (who ? '<span class="d1-avatar tk-av' + (who.id === D.me().id ? " d1-avatar--me" : "") + '" title="' + esc(who.name) + '" aria-hidden="true">' + esc(who.initials) + "</span>" : '<span class="tk-av tk-av--none" aria-hidden="true"></span>') +
        '<span class="tk-due mono ' + dueCls + '">' + (late ? icon("warn") : "") + esc(due || "No date") + "</span>" +
        '<button type="button" class="tk-move" aria-haspopup="menu" aria-expanded="false" data-move="' + esc(t.id) + '" title="Move to another column" aria-label="' + esc("Move " + t.title + ". Now in " + D.columnName(t.status)) + '"><span class="tk-move-w">Move</span>' + icon("updown") + "</button>" +
      "</span></li>";
  }

  function passes(t, filter) {
    if (filter === "mine") return t.assignee === D.me().id && t.status !== "done";
    if (filter === "late") return D.isLate(t);
    return true;
  }

  function columnHTML(col, p, opts) {
    var all = sortTasks(D.tasks({ projectId: p.id, status: col.status }), col.status);
    var shown = all.filter(function (t) { return passes(t, opts.filter); });
    var empty = col.status === "done" ? "Nothing done yet. Cards you finish land here." : opts.filter !== "all" && all.length ? "None that match" : "Nothing here";
    return '<section class="tk-col" data-status="' + col.status + '" aria-labelledby="tk-col-' + col.status + '">' +
      '<header class="tk-col-head"><span class="tk-col-cap" data-k="' + col.status + '" aria-hidden="true"></span>' +
        '<h2 class="tk-col-name" id="tk-col-' + col.status + '" tabindex="-1">' + esc(col.name) + '</h2><span class="tk-col-n mono" data-coln="' + col.status + '">' + d1.fig(all.length) + "</span>" +
        (col.status === "todo" ? '<button type="button" class="d1-iconbtn tk-add" aria-label="Add a task to To do">' + icon("plus") + "</button>" : "") +
      "</header>" +
      (col.status === "todo" && opts.composing ? composerHTML() : "") +
      '<ul class="tk-cards" data-list="' + col.status + '">' + shown.map(function (t) { return cardHTML(t, p, opts); }).join("") + "</ul>" +
      (shown.length ? "" : '<p class="tk-empty">' + esc(empty) + "</p>") +
    "</section>";
  }

  function composerHTML() {
    return '<form class="tk-compose" id="tk-compose" autocomplete="off">' +
      '<label class="sr-only" for="tk-compose-in">New task</label>' +
      '<input id="tk-compose-in" class="tk-compose-in" type="text" placeholder="What needs doing?" maxlength="120">' +
      '<span class="tk-compose-row"><span class="tk-compose-hint"><span class="d1-kbd">Enter</span> to add</span>' +
      '<button type="button" class="d1-btn d1-btn--sm d1-btn--ghost" data-compose="cancel">Cancel</button>' +
      '<button type="submit" class="d1-btn d1-btn--sm">Add task</button></span></form>';
  }

  function boardHTML(p, opts) {
    return '<div class="tk-board" id="tk-board">' + D.boardColumns().map(function (c) { return columnHTML(c, p, opts); }).join("") + "</div>";
  }

  function tabsHTML(p) {
    var c = counts(p.id);
    return '<div class="tk-tabs" role="group" aria-label="Columns">' + D.boardColumns().map(function (col, i) {
      return '<button type="button" data-tab="' + col.status + '" aria-pressed="' + (i === 0) + '">' + esc(col.name) + ' <span class="mono" data-tabn="' + col.status + '">' + (c.by[col.status] || 0) + "</span></button>";
    }).join("") + "</div>";
  }

  /* Phone: the board's figure rides with the bar at the top of the sheet. */
  function stickyFigHTML(p) {
    var bp = D.boardProgress(p.id);
    return '<p class="tk-sfig"><span class="sr-only" id="tk-sfig-sr">' + esc(bp.label) + "</span>" +
      '<span aria-hidden="true"><span class="d1-fig-m tk-sfig-done">' + d1.fig(bp.done) + '</span> of <span class="mono">' + bp.total + "</span> done" +
      '<span class="tk-sfig-left"' + (bp.left ? "" : " hidden") + '> · <span class="d1-fig-s tk-sfig-togo">' + d1.fig(bp.left) + "</span> to go</span>" +
      '<span class="tk-sfig-clear"' + (bp.left ? " hidden" : "") + "> · nothing left to do</span></span>" +
      '<span class="tk-sfig-pct mono" aria-hidden="true">' + bp.pct + "%</span></p>";
  }

  /* ── render ────────────────────────────────────────────────────── */

  function render(host, ctx) {
    var p = projectFor(ctx);
    var phone = ctx.isPhone;
    var opts = { filter: ["mine", "late"].indexOf(ctx.param("filter", "")) >= 0 ? ctx.param("filter", "") : "all", target: ctx.param("task", ""), landed: null, composing: ctx.param("compose", "") === "1" };
    if (opts.filter === "late" && !D.lateTasks(p.id).length) opts.filter = "all";
    var root = document.createElement("div");
    root.className = "tk";
    root.innerHTML = headHTML(p, opts.filter) + progressHTML(p) +
      (phone ? '<div class="tk-sticky" id="tk-sticky">' + stickyFigHTML(p) + '<div class="tk-sticky-bar" aria-hidden="true"></div>' + tabsHTML(p) + "</div>" : "") +
      boardHTML(p, opts);
    host.appendChild(root);
    if (phone) {
      $(".tk-sticky-bar", root).innerHTML = BAR_ORDER.map(function (s) { var n = counts(p.id).by[s] || 0; return '<span data-k="' + s + '" style="flex-grow:' + n + ";--n:" + Math.max(1, n) + '"></span>'; }).join("");
      $(".tk-sticky-bar", root).classList.add("d1-segbar");
    }

    var cleanups = [];
    var menu = null;
    if (phone && ctx.top.setSub) ctx.top.setSub("Today " + K.fmtDay(D.today()));

    /* Phone: the tab strip is the one control. Swiping the board moves the active tab,
       and the active tab always scrolls into view (Done included). */
    function showTab(status, smooth) {
      setTab(status);
      var strip = $(".tk-tabs", root); var b = strip ? $('[data-tab="' + status + '"]', strip) : null;
      if (!b) return;
      var left = b.offsetLeft - strip.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2;
      strip.scrollTo({ left: Math.max(0, left), behavior: smooth && !reduced() ? "smooth" : "auto" });
    }
    if (phone) {
      var syncT = 0;
      var onBoardScroll = function (e) {
        if (!e.target || e.target.id !== "tk-board") return;
        clearTimeout(syncT);
        syncT = setTimeout(function () {
          var board = $("#tk-board", root); if (!board) return;
          var cols = $$(".tk-col", board);
          var mid = board.scrollLeft + board.clientWidth / 2;
          var best = cols[0];
          cols.forEach(function (c) { if (c.offsetLeft - board.offsetLeft <= mid) best = c; });
          if (best) showTab(best.getAttribute("data-status"), true);
        }, 80);
      };
      root.addEventListener("scroll", onBoardScroll, true);
      cleanups.push(function () { root.removeEventListener("scroll", onBoardScroll, true); clearTimeout(syncT); });
    }

    function fitLabels() {
      var labs = $(".tk-labs", root); if (!labs) return;
      /* A label needs its words plus a clear 12px gap before the next group, or two labels read as one phrase. */
      var clash = $$(".tk-lab", labs).some(function (l) {
        if (l.hasAttribute("data-empty")) return false;
        var need = Math.max.apply(null, $$(".tk-lab-n, .tk-lab-w", l).map(function (x) { return x.getBoundingClientRect().width; }));
        return need + 12 > l.getBoundingClientRect().width;
      });
      /* Below 700px the bar is too short to label in place: one inline list instead. */
      $(".tk-bar-wrap", root).classList.toggle("is-tight", clash || $(".tk-bar", root).getBoundingClientRect().width < 700);
    }
    fitLabels();
    var ro = window.ResizeObserver ? new ResizeObserver(fitLabels) : null;
    if (ro) { ro.observe($(".tk-bar-wrap", root)); cleanups.push(function () { ro.disconnect(); }); }

    /* The task the link pointed at: bring it into view and ring it once. */
    if (opts.target) {
      var tc = $('.tk-card[data-task="' + opts.target + '"]', root);
      if (tc) requestAnimationFrame(function () { tc.scrollIntoView({ block: "center", inline: "center" }); });
    }

    /* ── moving a card ── */

    function focusMove(id) {
      var b = $('.tk-move[data-move="' + id + '"]', root);
      if (b) b.focus({ preventScroll: false });
    }

    function move(id, status, how) {
      var t = D.task(id); if (!t || t.status === status) return;
      opts.landed = id;
      D.setTaskStatus(id, status);
      var bp = D.boardProgress(p.id);
      K.announce("Moved " + t.title + " to " + D.columnName(status) + ". " + bp.label + ".");
      if (how === "key") focusMove(id);
    }

    /* Redraw the columns in place (scroll and focus kept), and let the
       gauge tick and grow. */
    function update() {
      var board = $("#tk-board", root);
      var keepScroll = host.scrollTop; var keepX = board.scrollLeft;
      var active = document.activeElement;
      var activeMove = active && active.getAttribute && active.getAttribute("data-move");
      var composingVal = $("#tk-compose-in", root) ? $("#tk-compose-in", root).value : null;
      board.outerHTML = boardHTML(p, opts);
      board = $("#tk-board", root);
      board.scrollLeft = keepX;
      host.scrollTop = keepScroll;
      if (composingVal != null && $("#tk-compose-in", root)) $("#tk-compose-in", root).value = composingVal;
      if (activeMove) focusMove(activeMove);
      bindBoard();
      opts.landed = null;

      var c = counts(p.id);
      var bp = c.bp;
      d1.setSegbar($(".tk-bar", root), BAR_ORDER.map(function (s) { return { key: s, value: c.by[s] || 0 }; }));
      BAR_ORDER.forEach(function (s) {
        var n = c.by[s] || 0;
        var seg = $('.tk-seg[data-k="' + s + '"]', root);
        if (seg) {
          seg.style.setProperty("--n", Math.max(1, n));
          if (n) { seg.removeAttribute("data-empty"); seg.removeAttribute("tabindex"); } else { seg.setAttribute("data-empty", "true"); seg.setAttribute("tabindex", "-1"); }
          seg.setAttribute("aria-label", n + " " + WORD[s] + ". Go to the " + D.columnName(s) + " column");
          $(".tk-seg-tip b", seg).textContent = String(n);
        }
        var lab = $('.tk-lab[data-k="' + s + '"]', root);
        if (lab) { lab.style.flexGrow = n; if (n) lab.removeAttribute("data-empty"); else lab.setAttribute("data-empty", "true"); d1.tickTo($(".d1-tick", lab), n); }
        var tab = $('[data-tabn="' + s + '"]', root); if (tab) tab.textContent = String(n);
      });
      if ($(".tk-sfig", root)) {
        d1.tickTo($(".tk-sfig-done .d1-tick", root), bp.done);
        d1.tickTo($(".tk-sfig-togo .d1-tick", root), bp.left);
        $("#tk-sfig-sr", root).textContent = bp.label;
        $(".tk-sfig-pct", root).textContent = bp.pct + "%";
        $(".tk-sfig-left", root).hidden = !bp.left;
        $(".tk-sfig-clear", root).hidden = !!bp.left;
      }
      if ($(".tk-sticky-bar", root)) {
        d1.setSegbar($(".tk-sticky-bar", root), BAR_ORDER.map(function (s) { return { key: s, value: c.by[s] || 0 }; }));
        BAR_ORDER.forEach(function (s) { var x = $('.tk-sticky-bar [data-k="' + s + '"]', root); if (x) x.style.setProperty("--n", Math.max(1, c.by[s] || 0)); });
      }
      $(".tk-bar", root).setAttribute("aria-label", "Board split by status: " + BAR_ORDER.map(function (s) { return (c.by[s] || 0) + " " + WORD[s]; }).join(", "));
      $(".tk-line", root).innerHTML = BAR_ORDER.filter(function (s) { return c.by[s]; }).map(function (s) { return '<span class="mono">' + c.by[s] + "</span> " + esc(WORD[s]); }).join(" · ");
      d1.tickTo($(".tk-fig-done .d1-tick", root), bp.done);
      d1.tickTo($(".tk-fig-togo .d1-tick", root), bp.left);
      $("#tk-fig-sr", root).textContent = bp.label;
      $("#tk-pct", root).textContent = bp.pct + "%";
      var complete = bp.total > 0 && bp.left === 0;
      var prog = $(".tk-prog", root);
      var was = prog.classList.contains("is-complete");
      prog.classList.toggle("is-complete", complete);
      $(".tk-fig-left", root).hidden = complete;
      $(".tk-fig-clear", root).hidden = !complete;
      if (complete && !was) {
        prog.classList.remove("is-earned"); prog.getBoundingClientRect(); prog.classList.add("is-earned");
        K.announce("Every task on " + p.name + " is done.");
      }
      var late = D.lateTasks(p.id).length;
      [["done", D.doneThisWeek(p.id).length], ["due", D.dueThisWeek(p.id).length], ["late", late]].forEach(function (x) {
        var cell = $('[data-cell="' + x[0] + '"]', root); if (!cell) return;
        d1.tickTo($(".d1-tick", cell), x[1]);
        if (x[0] === "late") { cell.classList.toggle("is-warn", x[1] > 0); $(".tk-cell-hint", cell).textContent = x[1] ? "Past their due date" : "Nothing is late"; }
      });
      var mineB = $('[data-filter="mine"] .tk-seg-n', root); if (mineB) mineB.textContent = String(D.tasks({ projectId: p.id, assignee: D.me().id, open: true }).length);
      var lateB = $('[data-filter="late"] .tk-seg-n', root); if (lateB) { lateB.textContent = String(late); lateB.classList.toggle("d1-warn", late > 0); }
      fitLabels();
    }
    cleanups.push(D.onChange(update));

    /* ── jump from a segment (or a phone tab) to its column ── */

    function jump(status) {
      var col = $('.tk-col[data-status="' + status + '"]', root); if (!col) return;
      var board = $("#tk-board", root);
      if (phone) {
        board.scrollTo({ left: col.offsetLeft - board.offsetLeft - 12, behavior: reduced() ? "auto" : "smooth" });
      } else {
        var top = col.getBoundingClientRect().top - host.getBoundingClientRect().top + host.scrollTop - 16;
        if (col.getBoundingClientRect().top > host.getBoundingClientRect().bottom - 120 || col.getBoundingClientRect().top < host.getBoundingClientRect().top) host.scrollTo({ top: top, behavior: reduced() ? "auto" : "smooth" });
      }
      if (!phone) { col.classList.remove("is-flash"); col.getBoundingClientRect(); col.classList.add("is-flash"); }
      var h = $(".tk-col-name", col); if (h) h.focus({ preventScroll: true });
      if (phone) showTab(status, true); else setTab(status);
    }
    function setTab(status) { $$("[data-tab]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-tab") === status)); }); }

    root.addEventListener("click", function (e) {
      var seg = e.target.closest(".tk-seg");
      if (seg && !seg.hasAttribute("data-empty")) { jump(seg.getAttribute("data-status")); return; }
      var tab = e.target.closest("[data-tab]");
      if (tab) { jump(tab.getAttribute("data-tab")); return; }
      var fb = e.target.closest("[data-filter]");
      if (fb) {
        opts.filter = fb.getAttribute("data-filter");
        $$("[data-filter]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b === fb)); });
        update();
        K.announce(opts.filter === "all" ? "Showing every task" : opts.filter === "mine" ? "Showing your open tasks" : "Showing late tasks");
        return;
      }
      var mv = e.target.closest(".tk-move");
      if (mv) { openMove(mv); return; }
      if (e.target.closest(".tk-add")) { openComposer(); return; }
      if (e.target.closest('[data-compose="cancel"]')) { closeComposer(true); return; }
      if (e.target.closest("#tk-switch")) { openSwitch($("#tk-switch", root)); }
    });

    /* ── the Move to menu ── */

    function closeMenu(returnFocus) {
      if (!menu) return;
      var m = menu; menu = null;
      document.removeEventListener("pointerdown", m.outside, true);
      if (m.opener) m.opener.setAttribute("aria-expanded", "false");
      m.el.remove();
      if (m.release) m.release(returnFocus !== false);
    }
    cleanups.push(function () { closeMenu(false); });

    function placeMenu(el, opener, width) {
      var r = opener.getBoundingClientRect();
      el.style.width = width + "px";
      var left = Math.min(Math.max(8, r.right - width), window.innerWidth - width - 8);
      el.style.left = left + "px";
      var below = window.innerHeight - r.bottom;
      if (below < el.offsetHeight + 16 && r.top > el.offsetHeight + 16) { el.style.top = r.top - el.offsetHeight - 6 + "px"; el.classList.add("d1-menu--up"); }
      else el.style.top = r.bottom + 6 + "px";
    }

    function menuKeys(el, e) {
      var items = $$('[role="menuitemradio"], [role="menuitem"]', el);
      var i = items.indexOf(document.activeElement);
      var k = e.key;
      if (k === "ArrowDown" || k === "ArrowUp" || k === "Home" || k === "End") {
        e.preventDefault();
        var n = k === "Home" ? 0 : k === "End" ? items.length - 1 : k === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
        items[n].focus();
      }
    }

    function openMenuWith(opener, html, label, width, onPick) {
      if (menu && menu.opener === opener) { closeMenu(); return; }
      closeMenu(false);
      var el = document.createElement("div");
      el.className = "d1-menu tk-menu";
      el.setAttribute("role", "menu");
      el.setAttribute("aria-label", label);
      el.innerHTML = html;
      document.getElementById("d1").appendChild(el);
      placeMenu(el, opener, width);
      opener.setAttribute("aria-expanded", "true");
      var m = { el: el, opener: opener };
      m.outside = function (e) { if (!el.contains(e.target) && !opener.contains(e.target)) closeMenu(false); };
      setTimeout(function () { document.addEventListener("pointerdown", m.outside, true); }, 0);
      var first = $('[aria-checked="false"]', el) || $("[role^=menuitem]", el);
      m.release = K.trap(el, { opener: opener, initial: first, onClose: function () { closeMenu(); } });
      el.addEventListener("keydown", function (e) { menuKeys(el, e); });
      el.addEventListener("click", function (e) { var b = e.target.closest("button[data-pick]"); if (b) onPick(b.getAttribute("data-pick"), b); });
      menu = m;
    }

    function openMove(btn) {
      var id = btn.getAttribute("data-move");
      var t = D.task(id); if (!t) return;
      var c = counts(p.id);
      var html = '<div class="d1-menu-label">Move to</div>' + D.boardColumns().map(function (col) {
        var here = col.status === t.status;
        return '<button type="button" class="d1-mi" role="menuitemradio" aria-checked="' + here + '" data-pick="' + col.status + '">' +
          '<span class="tk-mi-cap" data-k="' + col.status + '" aria-hidden="true"></span><span class="d1-mi-text">' + esc(col.name) + '</span><span class="tk-mi-n mono">' + (here ? "Here" : (c.by[col.status] || 0)) + "</span></button>";
      }).join("");
      openMenuWith(btn, html, "Move " + t.title, 208, function (status) {
        closeMenu(false);
        if (status === t.status) { focusMove(id); return; }
        move(id, status, "key");
      });
    }

    function openSwitch(btn) {
      var html = '<div class="d1-menu-label">Boards</div>' + D.projects().map(function (q) {
        var pr = D.progress(q);
        return '<button type="button" class="d1-mi" role="menuitemradio" aria-checked="' + (q.id === p.id) + '" data-pick="' + esc(q.id) + '">' +
          '<span class="d1-swatch" data-pc="' + q.colour + '" aria-hidden="true"></span><span class="d1-mi-text">' + esc(q.name) + '</span><span class="tk-mi-n mono">' + pr.done + "/" + pr.total + "</span></button>";
      }).join("");
      openMenuWith(btn, html, "Boards", 264, function (id) {
        closeMenu(false);
        if (id !== p.id) ctx.navigate("tasks", { project: id });
      });
    }

    /* ── adding a task ── */

    function openComposer() {
      if (opts.composing && $("#tk-compose-in", root)) { $("#tk-compose-in", root).focus(); return; }
      opts.composing = true;
      update();
      var input = $("#tk-compose-in", root);
      if (input) { if (phone) jump("todo"); input.focus(); }
    }
    function closeComposer(focusAdd) {
      if (!opts.composing) return;
      opts.composing = false;
      update();
      if (focusAdd) { var a = $(".tk-add", root); if (a) a.focus(); }
    }
    root.addEventListener("submit", function (e) {
      if (!e.target.closest("#tk-compose")) return;
      e.preventDefault();
      var input = $("#tk-compose-in", root);
      var title = (input.value || "").trim();
      if (!title) { input.focus(); return; }
      /* The world lives in memory; Lab.derive counts it like any other card. */
      var id = "tk-new-" + (Lab.world.tasks.length + 1);
      while (D.task(id)) id += "x";
      Lab.world.tasks.push({ id: id, projectId: p.id, title: title, status: "todo", assignee: D.me().id });
      input.value = "";
      opts.landed = id;
      D.setTaskStatus(id, "todo");
      K.announce("Added " + title + " to To do. " + D.boardProgress(p.id).label + ".");
      var again = $("#tk-compose-in", root); if (again) again.focus();
    });
    root.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && e.target.id === "tk-compose-in") { e.preventDefault(); e.stopPropagation(); closeComposer(true); }
    });

    /* ── dragging a card (mouse and pen; touch uses Move) ── */

    var drag = null;
    function colAt(x, y) {
      var under = document.elementFromPoint(x, y);
      return under && under.closest ? under.closest(".tk-col") : null;
    }
    function onDown(e) {
      if (e.button !== 0 || e.pointerType === "touch") return;
      var card = e.target.closest(".tk-card");
      if (!card || e.target.closest("button, a, input")) return;
      drag = { card: card, id: card.getAttribute("data-task"), x: e.clientX, y: e.clientY, on: false, pid: e.pointerId };
    }
    function startDrag(e) {
      var r = drag.card.getBoundingClientRect();
      var ghost = drag.card.cloneNode(true);
      ghost.classList.add("tk-ghost");
      ghost.removeAttribute("aria-label");
      ghost.setAttribute("aria-hidden", "true");
      ghost.style.width = r.width + "px";
      ghost.style.left = r.left + "px";
      ghost.style.top = r.top + "px";
      document.getElementById("d1").appendChild(ghost);
      drag.ghost = ghost; drag.dx = e.clientX - r.left; drag.dy = e.clientY - r.top;
      drag.card.classList.add("is-dragging");
      root.classList.add("is-dragging");
      drag.on = true;
      var cancel = K.onEscape(function () { endDrag(null, true); });
      drag.offEsc = cancel;
    }
    function onMove(e) {
      if (!drag) return;
      if (!drag.on) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 6) return;
        startDrag(e);
      }
      e.preventDefault();
      drag.ghost.style.left = e.clientX - drag.dx + "px";
      drag.ghost.style.top = e.clientY - drag.dy + "px";
      var col = colAt(e.clientX, e.clientY);
      $$(".tk-col", root).forEach(function (c) { c.classList.toggle("is-over", c === col && c.getAttribute("data-status") !== D.task(drag.id).status); });
      /* Near the sheet's edges, the page scrolls so every column can be reached. */
      var hr = host.getBoundingClientRect();
      if (e.clientY > hr.bottom - 48) host.scrollTop += 12; else if (e.clientY < hr.top + 48) host.scrollTop -= 12;
    }
    function endDrag(e, cancelled) {
      var d = drag; drag = null;
      if (!d) return;
      if (d.offEsc) d.offEsc();
      if (!d.on) return;
      $$(".tk-col", root).forEach(function (c) { c.classList.remove("is-over"); });
      root.classList.remove("is-dragging");
      var col = !cancelled && e ? colAt(e.clientX, e.clientY) : null;
      var status = col ? col.getAttribute("data-status") : null;
      var t = D.task(d.id);
      var ghost = d.ghost;
      if (status && t && status !== t.status) {
        move(d.id, status, "drag");
        var landed = $('.tk-card[data-task="' + d.id + '"]', root);
        flyTo(ghost, landed);
      } else {
        d.card.classList.remove("is-dragging");
        flyTo(ghost, d.card);
      }
    }
    /* The ghost settles into the card's place, then the card takes over. */
    function flyTo(ghost, card) {
      if (!card || reduced()) { ghost.remove(); if (card) card.classList.remove("is-dragging"); return; }
      card.classList.add("is-arriving");
      var r = card.getBoundingClientRect();
      ghost.classList.add("is-flying");
      ghost.style.left = r.left + "px";
      ghost.style.top = r.top + "px";
      ghost.style.width = r.width + "px";
      var done = function () { ghost.remove(); card.classList.remove("is-arriving"); };
      ghost.addEventListener("transitionend", done, { once: true });
      setTimeout(done, 320);
    }
    root.addEventListener("pointerdown", onDown);
    document.addEventListener("pointermove", onMove);
    var onUp = function (e) { endDrag(e, false); };
    document.addEventListener("pointerup", onUp);
    cleanups.push(function () {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      if (drag && drag.ghost) drag.ghost.remove();
      drag = null;
    });

    /* ── phone: the tabs follow the swipe ── */

    function bindBoard() {
      if (!phone) return;
      var board = $("#tk-board", root);
      board.onscroll = function () {
        var cols = $$(".tk-col", board);
        var x = board.scrollLeft + board.clientWidth / 3;
        var cur = cols[0];
        cols.forEach(function (c) { if (c.offsetLeft - board.offsetLeft <= x) cur = c; });
        if (cur) setTab(cur.getAttribute("data-status"));
      };
    }
    bindBoard();

    if (opts.composing) setTimeout(function () { var i = $("#tk-compose-in", root); if (i) i.focus({ preventScroll: true }); }, 0);

    current = { openComposer: openComposer, project: p };
    return function () { cleanups.forEach(function (f) { try { f(); } catch (e) { /* keep going */ } }); current = null; };
  }

  Lab.views.tasks = {
    title: function (ctx) { return projectFor(ctx).name + " · Tasks"; },
    nav: "tasks",
    crumbs: function (ctx) {
      var p = projectFor(ctx);
      return [{ label: D.workspace().name, to: "home" }, { label: p.name, to: "plan", params: { project: p.id } }, { label: "Tasks" }];
    },
    action: { label: "New task", short: "New task", icon: "plus", key: "N", run: function () { if (current) current.openComposer(); } },
    render: render
  };
})();
