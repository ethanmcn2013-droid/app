/*
 * d2 Tasks: one project's board under a progress bar that is the board folded into
 * one line. The bar's segments sit in the columns' own order, so the Done segment at
 * the right grows when a card lands in the Done column at the right. Cards move by
 * drag (mouse and pen) or by a keyboard-reachable "Move to" menu; the world changes
 * through Lab.derive.setTaskStatus and every figure here, in the sidebar and on Home
 * re-derives. Classic script. Contract: d2/CONTRACT.md.
 */
(function () {
  "use strict";

  var Lab = window.Lab;
  var D = Lab.derive;
  var kit = Lab.kit;
  var d2 = (Lab.d2 = Lab.d2 || {});

  var MOVE_ICON = '<svg class="d2-i" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M2.75 5.25h9.5M9.75 2.75l2.5 2.5-2.5 2.5M13.25 10.75h-9.5M6.25 8.25l-2.5 2.5 2.5 2.5"/></svg>';

  /* The sidebar's figures (the pinned rings) follow the world through the
     shell's own listener (d2/shell.js, syncSidebar). */

  /* ── A small menu (Move to, the board switcher) ─────────────────── */
  function popMenu(anchor, opts) {
    var layer = document.getElementById("d2-layer") || document.body;
    var menu = document.createElement("div");
    menu.className = "d2-menu tk-menu";
    menu.setAttribute("role", "menu");
    menu.setAttribute("tabindex", "-1");
    menu.setAttribute("aria-label", opts.label);
    menu.innerHTML = opts.html;
    if (opts.width) menu.style.width = opts.width + "px";
    layer.appendChild(menu);
    var r = anchor.getBoundingClientRect();
    var mw = menu.offsetWidth, mh = menu.offsetHeight;
    var left = opts.align === "left" ? r.left : r.right - mw;
    var top = r.bottom + 6;
    var origin = opts.align === "left" ? "top left" : "top right";
    if (top + mh > window.innerHeight - 8) { top = r.top - mh - 6; origin = origin.replace("top", "bottom"); }
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, left)) + "px";
    menu.style.top = Math.max(8, top) + "px";
    menu.style.setProperty("--d2-origin", origin);
    anchor.setAttribute("aria-expanded", "true");

    var items = function () { return Array.prototype.slice.call(menu.querySelectorAll('[role^="menuitem"]')); };
    menu.addEventListener("keydown", function (e) {
      var list = items();
      var i = list.indexOf(document.activeElement);
      var next = null;
      if (e.key === "ArrowDown") next = list[(i + 1) % list.length];
      else if (e.key === "ArrowUp") next = list[(i - 1 + list.length) % list.length];
      else if (e.key === "Home") next = list[0];
      else if (e.key === "End") next = list[list.length - 1];
      if (next) { e.preventDefault(); next.focus(); }
    });
    var closed = false;
    function close(returnFocus) {
      if (closed) return;
      closed = true;
      anchor.setAttribute("aria-expanded", "false");
      menu.remove();
      document.removeEventListener("pointerdown", outside, true);
      release(returnFocus !== false);
    }
    function outside(e) { if (!menu.contains(e.target) && !anchor.contains(e.target)) close(false); }
    document.addEventListener("pointerdown", outside, true);
    menu.addEventListener("click", function (e) {
      var b = e.target.closest('[role^="menuitem"]');
      if (!b) return;
      close(false);
      opts.onChoose(b);
    });
    var initial = opts.initial ? menu.querySelector(opts.initial) : null;
    var release = kit.trap(menu, { opener: anchor, onClose: function () { close(true); }, initial: initial || items()[0] });
    return { el: menu, close: close };
  }

  /* ── The view ───────────────────────────────────────────────────── */
  Lab.views.tasks = function (el, ctx) {
    var esc = ctx.esc, icon = ctx.icon;
    var p = D.project(ctx.project);
    var COLS = D.boardColumns();
    var menu = null;
    var drag = null;
    var pending = null;      // { focus, fromId, fromRect, announce }
    var shownDone = null;    // the done figure on screen, for the tick
    var wasComplete = null;
    var phoneCol = "todo";
    var dead = false;

    ctx.bar({ title: "Tasks", action: { label: "New task", toast: "New task opens the task form. It is outside this design round." } });

    function lede() {
      var st = D.standing(p);
      var cd = D.countdown(p);
      if (st.id === "wrapped") return st.reason;
      var first = st.id === "on-track" ? "On track." : st.label + ". " + st.reason;
      return first + " " + cd.sentence;
    }

    el.innerHTML =
      '<div class="d2-page tk-page">' +
      '<header class="tk-head">' +
      '<p class="d2-eyebrow">' + esc(ctx.todayLine()) + "</p>" +
      '<h1 class="d2-display tk-title"><button type="button" class="tk-switch" id="tk-switch" aria-haspopup="menu" aria-expanded="false">' +
      '<span class="tk-switch-name">' + esc(p.name) + '</span><span class="tk-switch-i" aria-hidden="true">' + icon("updown") + '</span><span class="sr-only">, switch board</span></button></h1>' +
      '<p class="d2-lede tk-lede">' + esc(lede()) + "</p>" +
      "</header>" +
      '<section class="tk-progress" id="tk-progress" aria-labelledby="tk-progress-title">' +
      '<h2 class="sr-only" id="tk-progress-title">Board progress</h2>' +
      '<div class="tk-sticky">' +
      '<p class="tk-figure"><span class="tk-num" aria-hidden="true"><span class="tk-num-in"></span></span><span class="tk-figure-words" aria-hidden="true"></span><span class="sr-only tk-figure-sr"></span></p>' +
      '<div class="tk-bar" id="tk-bar" aria-hidden="true"></div>' +
      "</div>" +
      '<ul class="tk-legend" id="tk-legend" aria-label="Columns"></ul>' +
      '<div class="tk-tip" id="tk-tip" aria-hidden="true"></div>' +
      "</section>" +
      '<div class="tk-board" id="tk-board"></div>' +
      "</div>";

    var progressEl = el.querySelector("#tk-progress");
    var barEl = el.querySelector("#tk-bar");
    var legendEl = el.querySelector("#tk-legend");
    var boardEl = el.querySelector("#tk-board");
    var tipEl = el.querySelector("#tk-tip");
    var numEl = el.querySelector(".tk-num");
    var wordsEl = el.querySelector(".tk-figure-words");
    var srEl = el.querySelector(".tk-figure-sr");

    /* The bar and legend are built once and updated in place, so segments grow. */
    barEl.innerHTML = COLS.map(function (c) {
      return '<div class="tk-seg tk-s--' + c.status + '" data-status="' + c.status + '"><span class="tk-seg-fill"><span class="tk-seg-n" aria-hidden="true"></span></span></div>';
    }).join("") + '<span class="tk-sheen"></span>';
    legendEl.innerHTML = COLS.map(function (c) {
      return '<li><button type="button" class="tk-key" data-status="' + c.status + '" aria-controls="tk-col-' + c.status + '">' +
        '<span class="tk-key-swatch tk-s--' + c.status + '" aria-hidden="true"></span><span class="tk-key-name">' + esc(c.name) + '</span><span class="tk-key-count mono"></span></button></li>';
    }).join("");

    function verdict(bp) {
      return bp.total && bp.left === 0 ? "All " + bp.total + " done · nothing left to do" : bp.label;
    }

    function setNum(n) {
      if (shownDone === n) return;
      var animate = shownDone != null && !kit.reducedMotion();
      var cur = numEl.querySelector(".tk-num-in:not(.is-out)");
      if (!animate || !cur) {
        numEl.innerHTML = '<span class="tk-num-in">' + n + "</span>";
      } else {
        var up = n > shownDone;
        cur.classList.add("is-out", up ? "is-up" : "is-down");
        var nx = document.createElement("span");
        nx.className = "tk-num-in is-in " + (up ? "is-up" : "is-down");
        nx.textContent = String(n);
        numEl.appendChild(nx);
        setTimeout(function () { if (cur.parentNode) cur.remove(); nx.classList.remove("is-in", "is-up", "is-down"); }, 260);
      }
      shownDone = n;
    }

    function drawBar() {
      var bp = D.boardProgress(p.id);
      setNum(bp.done);
      var complete = bp.total > 0 && bp.left === 0;
      wordsEl.innerHTML = complete
        ? '<span class="tk-of">of ' + bp.total + " done</span><span class=\"tk-dot\"></span><span class=\"tk-left\">Nothing left to do</span>"
        : '<span class="tk-of">of ' + bp.total + ' done</span><span class="tk-dot"></span><span class="tk-left">' + bp.left + " to go</span>";
      srEl.textContent = verdict(bp);
      bp.byStatus.forEach(function (s) {
        var seg = barEl.querySelector('.tk-seg[data-status="' + s.status + '"]');
        seg.style.flexGrow = String(s.count);
        seg.classList.toggle("is-empty", !s.count);
        seg.setAttribute("data-count", s.count);
        seg.setAttribute("data-name", s.name);
        seg.querySelector(".tk-seg-n").textContent = s.count ? String(s.count) : "";
        var key = legendEl.querySelector('.tk-key[data-status="' + s.status + '"]');
        key.querySelector(".tk-key-count").textContent = String(s.count);
        key.setAttribute("aria-label", s.name + ", " + D.plural(s.count, "task") + ". Show the column");
      });
      progressEl.classList.toggle("is-complete", complete);
      if (complete && wasComplete === false && !kit.reducedMotion()) {
        progressEl.classList.remove("is-earned");
        void progressEl.offsetWidth;
        progressEl.classList.add("is-earned");
      }
      wasComplete = complete;
    }

    /* ── Cards ──────────────────────────────────────────────────── */
    function msGlyph(state) {
      return '<span class="tk-ms-mark tk-ms-mark--' + state + '" aria-hidden="true">' + Lab.rail.markHTML(state) + "</span>";
    }

    function cardHTML(t) {
      var who = t.assignee ? D.person(t.assignee) : null;
      var due = D.dueLabel(t);
      var late = D.isLate(t);
      var dueToday = !late && t.status !== "done" && t.due && D.daysFromToday(t.due) <= 1;
      var ms = t.milestoneId ? D.milestone(p, t.milestoneId) : null;
      var msState = ms ? D.milestoneState(ms, p) : null;
      var isNext = msState === "next" || msState === "finalNext";
      var col = D.columnName(t.status);
      var html = '<li class="tk-card' + (t.status === "done" ? " is-done" : "") + '" data-task="' + esc(t.id) + '" data-status="' + esc(t.status) + '">';
      html += '<p class="tk-card-title">' + (t.status === "done" ? '<span class="tk-done-mark" aria-hidden="true">' + Lab.rail.markHTML("done") + "</span>" : "") + "<span>" + esc(t.title) + "</span></p>";
      if (ms) {
        /* When the milestone has the card's own name, the line says the relation and
           the date instead of repeating the title. */
        var same = String(ms.name).trim().toLowerCase() === String(t.title).trim().toLowerCase();
        html += '<p class="tk-card-ms' + (isNext ? " is-next" : "") + '" title="' + esc(ms.name + " · " + kit.fmtDay(ms.date)) + '">' + msGlyph(msState) +
          (same
            ? '<span class="tk-ms-word">' + (isNext ? "Next milestone" : "Milestone") + '</span><span class="tk-ms-name mono">' + esc(kit.fmtDay(ms.date)) + "</span>"
            : (isNext ? '<span class="tk-ms-word">Next</span>' : "") + '<span class="tk-ms-name">' + esc(ms.name) + "</span>") +
          '<span class="sr-only">. Serves the milestone ' + esc(ms.name) + ", " + esc(kit.fmtDay(ms.date)) + (isNext ? ", the next one" : "") + ".</span></p>";
      }
      if (t.status === "waiting" && t.waitingOn) html += '<p class="tk-card-wait">Waiting on ' + esc(t.waitingOn) + "</p>";
      html += '<div class="tk-card-foot">' +
        (who ? '<span class="tk-av" title="' + esc(who.name) + '" aria-hidden="true">' + esc(who.initials) + '</span><span class="sr-only">Assigned to ' + esc(who.name) + ".</span>" : "") +
        '<span class="tk-due' + (late ? " is-late" : dueToday ? " is-soon" : "") + '">' + (late ? '<span class="tk-late-dot" aria-hidden="true"></span>' : "") + esc(due) + "</span>" +
        '<button type="button" class="tk-move" data-move="' + esc(t.id) + '" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc("Move " + t.title + ", now in " + col) + '">' + MOVE_ICON + "</button>" +
        "</div></li>";
      return html;
    }

    function ordered(status) {
      var list = D.tasks({ projectId: p.id, status: status });
      if (status === "done") return list.slice().sort(function (a, b) { return (b.doneOn || "") < (a.doneOn || "") ? -1 : (b.doneOn || "") > (a.doneOn || "") ? 1 : 0; });
      return list.slice().sort(function (a, b) { return (a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : 0; });
    }

    var EMPTY = { todo: "Nothing to do", doing: "Nothing in progress", check: "Nothing to check", waiting: "Nothing waiting", done: "Nothing done yet" };

    function drawBoard() {
      var bp = D.boardProgress(p.id);
      var counts = {};
      bp.byStatus.forEach(function (s) { counts[s.status] = s.count; });
      boardEl.innerHTML = COLS.map(function (c) {
        var list = ordered(c.status);
        return '<section class="tk-col tk-col--' + c.status + '" id="tk-col-' + c.status + '" data-status="' + c.status + '" tabindex="-1" aria-labelledby="tk-col-h-' + c.status + '">' +
          '<header class="tk-col-head"><span class="tk-key-swatch tk-s--' + c.status + '" aria-hidden="true"></span><h2 id="tk-col-h-' + c.status + '">' + esc(c.name) + '</h2><span class="tk-col-count mono">' + counts[c.status] + "</span></header>" +
          (list.length ? '<ul class="tk-cards">' + list.map(cardHTML).join("") + "</ul>" : '<p class="tk-empty">' + esc(EMPTY[c.status] || "Empty") + "</p>") +
          "</section>";
      }).join("");
      markPhoneCol();
    }

    /* ── Focus and position survive a redraw ─────────────────────── */
    function focusKey() {
      var a = document.activeElement;
      if (!a || !el.contains(a)) return null;
      if (a.hasAttribute("data-move")) return '[data-move="' + a.getAttribute("data-move") + '"]';
      if (a.classList.contains("tk-col")) return "#" + a.id;
      return null;
    }
    function rects() {
      var map = {};
      Array.prototype.forEach.call(boardEl.querySelectorAll(".tk-card"), function (c) { map[c.getAttribute("data-task")] = c.getBoundingClientRect(); });
      return map;
    }
    function flip(before, landedId) {
      if (kit.reducedMotion()) return;
      Array.prototype.forEach.call(boardEl.querySelectorAll(".tk-card"), function (c) {
        var id = c.getAttribute("data-task");
        var r0 = before[id];
        if (!r0) return;
        var r1 = c.getBoundingClientRect();
        var dx = r0.left - r1.left, dy = r0.top - r1.top;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
        c.style.transition = "none";
        c.style.transform = "translate(" + dx + "px," + dy + "px)";
        c.style.zIndex = id === landedId ? "3" : "";
        void c.offsetWidth;
        c.style.transition = "transform var(--dur-4) var(--ease-out)";
        c.style.transform = "";
        setTimeout(function () { c.style.transition = ""; c.style.zIndex = ""; }, 460);
      });
    }

    function redraw() {
      if (dead) return;
      var before = rects();
      var sheet = ctx.sheet;
      var top = sheet ? sheet.scrollTop : 0;
      var boardLeft = boardEl.scrollLeft;
      var fk = (pending && pending.focus) || focusKey();
      if (pending && pending.fromId && pending.fromRect) before[pending.fromId] = pending.fromRect;
      focusStatus(null);
      tipEl.classList.remove("is-on");
      drawBar();
      drawBoard();
      if (sheet) sheet.scrollTop = top;
      boardEl.scrollLeft = boardLeft;
      var landed = pending && pending.fromId;
      flip(before, landed);
      if (landed) {
        var card = boardEl.querySelector('.tk-card[data-task="' + landed + '"]');
        if (card && !kit.reducedMotion()) card.classList.add("is-landed");
        if (ctx.isPhone && card) showPhoneCol(card.getAttribute("data-status"), true);
      }
      if (fk) { var f = el.querySelector(fk); if (f) f.focus({ preventScroll: true }); }
      if (pending && pending.announce) ctx.announce(pending.announce);
      pending = null;
    }

    function move(id, status, opts) {
      opts = opts || {};
      var t = D.task(id);
      if (!t || t.status === status) return;
      var name = D.columnName(status);
      pending = { focus: opts.focus || null, fromId: id, fromRect: opts.fromRect || null, announce: null };
      D.setTaskStatus(id, status);  // emits; redraw() runs from onChange
      var bp = D.boardProgress(p.id);
      ctx.announce("Moved " + t.title + " to " + name + ". " + verdict(bp) + ".");
    }

    /* ── Move to: the keyboard-reachable way to move a card ──────── */
    function openMove(btn) {
      if (menu) menu.close(false);
      var id = btn.getAttribute("data-move");
      var t = D.task(id);
      var bp = D.boardProgress(p.id);
      var html = '<div class="d2-menu-label" aria-hidden="true"><span>Move to</span></div>' + bp.byStatus.map(function (s) {
        var cur = s.status === t.status;
        return '<button type="button" class="d2-item" role="menuitemradio" tabindex="-1" aria-checked="' + cur + '" data-to="' + s.status + '">' +
          '<span class="tk-key-swatch tk-s--' + s.status + '" aria-hidden="true"></span><span class="d2-item-label">' + esc(s.name) + "</span>" +
          (cur ? '<span class="d2-item-check">' + icon("check") + "</span>" : '<span class="d2-item-meta mono">' + s.count + "</span>") + "</button>";
      }).join("");
      menu = popMenu(btn, {
        label: "Move " + t.title + " to",
        html: html,
        width: 220,
        initial: t.status === "done" ? '[data-to="todo"]' : '[data-to="done"]',
        onChoose: function (b) {
          menu = null;
          var to = b.getAttribute("data-to");
          if (to === t.status) { btn.focus(); return; }
          move(id, to, { focus: '[data-move="' + id + '"]' });
        },
      });
      var m = menu;
      var origClose = m.close;
      m.close = function (rf) { origClose(rf); if (menu === m) menu = null; };
    }

    /* The board switcher on the headline. */
    function openSwitch(btn) {
      if (menu) menu.close(false);
      var html = '<div class="d2-menu-label" aria-hidden="true"><span>Boards</span><span class="mono">' + D.projects().length + "</span></div>" +
        D.projects().map(function (q) {
          var cur = q.id === p.id;
          var bp = D.boardProgress(q.id);
          return '<button type="button" class="d2-item tk-board-item" role="menuitemradio" tabindex="-1" aria-checked="' + cur + '" data-board="' + esc(q.id) + '">' +
            '<span class="d2-swatch d2-p' + q.colour + '" aria-hidden="true"></span><span class="d2-item-label">' + esc(q.name) + "</span>" +
            '<span class="d2-item-meta">' + esc(bp.done + " of " + bp.total) + "</span>" + (cur ? '<span class="d2-item-check">' + icon("check") + "</span>" : '<span class="tk-check-gap" aria-hidden="true"></span>') + "</button>";
        }).join("");
      menu = popMenu(btn, {
        label: "Boards", html: html, width: 300, align: "left", initial: '[aria-checked="true"]',
        onChoose: function (b) {
          menu = null;
          var id = b.getAttribute("data-board");
          if (id === p.id) { btn.focus(); return; }
          ctx.navigate("tasks", { project: id });
        },
      });
    }

    /* ── The bar: hover a segment for its count, click to jump ───── */
    function showTip(seg) {
      var n = Number(seg.getAttribute("data-count"));
      tipEl.innerHTML = "<span>" + esc(seg.getAttribute("data-name")) + '</span><span class="mono">' + n + "</span>";
      var pr = progressEl.getBoundingClientRect();
      var sr = seg.getBoundingClientRect();
      tipEl.style.left = "0px";
      var tw = tipEl.offsetWidth;
      var x = sr.left - pr.left + sr.width / 2 - tw / 2;
      x = Math.max(0, Math.min(pr.width - tw, x));
      tipEl.style.left = x + "px";
      tipEl.style.top = (sr.bottom - pr.top + 8) + "px";
      tipEl.classList.add("is-on");
    }
    function focusStatus(status) {
      progressEl.setAttribute("data-focus", status || "");
    }
    function jump(status) {
      var col = boardEl.querySelector("#tk-col-" + status);
      if (!col) return;
      if (ctx.isPhone) showPhoneCol(status, false);
      else {
        var sheet = ctx.sheet;
        var sr = sheet.getBoundingClientRect(), cr = col.getBoundingClientRect();
        if (cr.top < sr.top + 72 || cr.top > sr.bottom - 160) sheet.scrollTo({ top: sheet.scrollTop + cr.top - sr.top - 72, behavior: kit.reducedMotion() ? "auto" : "smooth" });
      }
      col.classList.remove("is-flash");
      void col.offsetWidth;
      if (!kit.reducedMotion()) col.classList.add("is-flash");
      col.focus({ preventScroll: true });
      ctx.announce(D.columnName(status) + ", " + D.plural(Number(col.querySelectorAll(".tk-card").length), "task"));
    }

    barEl.addEventListener("mousemove", function (e) {
      var seg = e.target.closest(".tk-seg");
      if (!seg || seg.classList.contains("is-empty")) return;
      focusStatus(seg.getAttribute("data-status"));
      showTip(seg);
    });
    barEl.addEventListener("mouseleave", function () { focusStatus(null); tipEl.classList.remove("is-on"); });
    barEl.addEventListener("click", function (e) {
      var seg = e.target.closest(".tk-seg");
      if (seg && !seg.classList.contains("is-empty")) jump(seg.getAttribute("data-status"));
    });
    legendEl.addEventListener("mouseover", function (e) { var k = e.target.closest(".tk-key"); if (k) focusStatus(k.getAttribute("data-status")); });
    legendEl.addEventListener("mouseleave", function () { focusStatus(null); });
    legendEl.addEventListener("focusin", function (e) { var k = e.target.closest(".tk-key"); if (k) focusStatus(k.getAttribute("data-status")); });
    legendEl.addEventListener("focusout", function () { focusStatus(null); });
    legendEl.addEventListener("click", function (e) { var k = e.target.closest(".tk-key"); if (k) jump(k.getAttribute("data-status")); });

    /* ── The phone: one column at a time, swiped ──────────────────── */
    function markPhoneCol() {
      Array.prototype.forEach.call(legendEl.querySelectorAll(".tk-key"), function (k) {
        if (ctx.isPhone && k.getAttribute("data-status") === phoneCol) k.setAttribute("aria-current", "true");
        else k.removeAttribute("aria-current");
      });
    }
    function showPhoneCol(status, instant) {
      var col = boardEl.querySelector("#tk-col-" + status);
      if (!col) return;
      phoneCol = status;
      markPhoneCol();
      boardEl.scrollTo({ left: col.offsetLeft - boardEl.offsetLeft - 20, behavior: instant || kit.reducedMotion() ? "auto" : "smooth" });
    }
    var scrollT = null;
    boardEl.addEventListener("scroll", function () {
      if (!ctx.isPhone) return;
      clearTimeout(scrollT);
      scrollT = setTimeout(function () {
        var best = null, bestD = 1e9;
        var left = boardEl.getBoundingClientRect().left;
        Array.prototype.forEach.call(boardEl.querySelectorAll(".tk-col"), function (c) {
          var d = Math.abs(c.getBoundingClientRect().left - left - 20);
          if (d < bestD) { bestD = d; best = c; }
        });
        if (best && best.getAttribute("data-status") !== phoneCol) { phoneCol = best.getAttribute("data-status"); markPhoneCol(); }
      }, 80);
    }, { passive: true });

    /* ── Clicks on the board ──────────────────────────────────────── */
    el.addEventListener("click", function (e) {
      var mv = e.target.closest("[data-move]");
      if (mv) { e.preventDefault(); if (mv.getAttribute("aria-expanded") === "true" && menu) menu.close(true); else openMove(mv); return; }
      var sw = e.target.closest("#tk-switch");
      if (sw) { e.preventDefault(); if (sw.getAttribute("aria-expanded") === "true" && menu) menu.close(true); else openSwitch(sw); }
    });

    /* ── Drag (mouse and pen; touch scrolls and uses Move to) ────── */
    function colAt(x, y) {
      var hit = document.elementFromPoint(x, y);
      return hit && hit.closest ? hit.closest(".tk-col") : null;
    }
    function endDrag(drop) {
      if (!drag) return;
      var d = drag;
      drag = null;
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onCancel);
      if (d.offEsc) d.offEsc();
      if (!d.started) return;
      document.documentElement.classList.remove("tk-dragging");
      Array.prototype.forEach.call(boardEl.querySelectorAll(".tk-col.is-over"), function (c) { c.classList.remove("is-over"); });
      var ghostRect = d.ghost.getBoundingClientRect();
      d.ghost.remove();
      d.card.classList.remove("is-lifted");
      var to = drop && d.over ? d.over.getAttribute("data-status") : null;
      if (to && to !== d.card.getAttribute("data-status")) {
        move(d.id, to, { fromRect: ghostRect });
      } else {
        var before = {};
        before[d.id] = ghostRect;
        flip(before, d.id);
      }
      d.card.addEventListener("click", function swallow(ev) { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
    }
    function onCancel() { endDrag(false); }
    function onMove(e) {
      if (!drag) return;
      if (!drag.started) {
        if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
        drag.started = true;
        if (menu) menu.close(false);
        var r = drag.card.getBoundingClientRect();
        drag.dx = drag.x - r.left;
        drag.dy = drag.y - r.top;
        var g = drag.card.cloneNode(true);
        g.classList.add("tk-ghost");
        g.removeAttribute("data-task");
        g.setAttribute("aria-hidden", "true");
        Array.prototype.forEach.call(g.querySelectorAll("button"), function (b) { b.setAttribute("tabindex", "-1"); });
        g.style.width = r.width + "px";
        document.body.appendChild(g);
        drag.ghost = g;
        drag.card.classList.add("is-lifted");
        document.documentElement.classList.add("tk-dragging");
        drag.offEsc = kit.onEscape(function () { endDrag(false); });
      }
      drag.ghost.style.left = (e.clientX - drag.dx) + "px";
      drag.ghost.style.top = (e.clientY - drag.dy) + "px";
      var col = colAt(e.clientX, e.clientY);
      if (col !== drag.over) {
        if (drag.over) drag.over.classList.remove("is-over");
        drag.over = col;
        if (col && col.getAttribute("data-status") !== drag.card.getAttribute("data-status")) col.classList.add("is-over");
      }
      /* Near the sheet's edges, the sheet scrolls under the card. */
      var sheet = ctx.sheet;
      if (sheet) {
        var sr = sheet.getBoundingClientRect();
        if (e.clientY < sr.top + 64) sheet.scrollTop -= 14;
        else if (e.clientY > sr.bottom - 48) sheet.scrollTop += 14;
      }
    }
    function onUp() { endDrag(true); }
    el.addEventListener("pointerdown", function (e) {
      if (e.button !== 0 || e.pointerType === "touch" || drag) return;
      var card = e.target.closest(".tk-card");
      if (!card || e.target.closest("button, a")) return;
      e.preventDefault();
      drag = { card: card, id: card.getAttribute("data-task"), x: e.clientX, y: e.clientY, started: false, over: null };
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", onUp);
      document.addEventListener("pointercancel", onCancel);
    });

    /* ── Draw, and redraw when the world changes ─────────────────── */
    drawBar();
    drawBoard();
    if (ctx.isPhone) {
      /* Open on the first column with something in it. */
      var firstFull = D.boardProgress(p.id).byStatus.filter(function (s) { return s.count && s.status !== "done"; })[0];
      phoneCol = firstFull ? firstFull.status : "todo";
      requestAnimationFrame(function () { showPhoneCol(phoneCol, true); });
    }
    var off = D.onChange(redraw);

    return function cleanup() {
      dead = true;
      off();
      if (menu) menu.close(false);
      endDrag(false);
      clearTimeout(scrollT);
    };
  };
})();
