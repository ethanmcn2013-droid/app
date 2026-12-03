/*
 * d4 Tasks: one project's board. A working view, so it stays crisp: a title, the board's progress
 * as one object on a stage band (the figure, the bar split by status, the columns as keys), then
 * the five real columns. Cards move by drag, by their Master 4 check mark, or by "Move to".
 * Every count comes from Lab.derive; moving a card goes through derive.setTaskStatus and the
 * board, the sidebar and Home all read the same world again.
 */
(function () {
  "use strict";
  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};

  /* The bar grows from the left: done first, then what is closest to done. */
  var BAR_ORDER = ["done", "check", "waiting", "doing", "todo"];
  var current = null; /* the live board, so the top bar's New task can reach its composer */

  function boardProject(ctx) {
    var D = ctx.derive;
    return D.project(ctx.project) || D.project("mara-finn");
  }

  Lab.views.tasks = {
    title: "Tasks",
    crumbs: function (ctx) {
      var p = boardProject(ctx);
      return [{ label: ctx.derive.workspace().name, go: "home" }, { label: p.name, go: "plan", extra: { project: p.id } }, { label: "Tasks" }];
    },
    action: { label: "New task", icon: "plus", onClick: function () { if (current) current.compose(); } },
    render: function (root, ctx) {
      var D = ctx.derive, K = ctx.kit, esc = ctx.esc, icon = ctx.icon;
      var p = boardProject(ctx);
      var phone = ctx.isPhone;
      var cd = D.countdown(p), nx = D.nextMilestone(p);
      var off = [];
      var toastTimer = null;

      /* ── pieces ─────────────────────────────────────────────────── */
      function first(name) { return String(name || "").split(" ")[0]; }
      function q(s) { return "“" + s + "”"; }

      function cardHTML(t) {
        var who = t.assignee ? D.person(t.assignee) : null;
        var done = t.status === "done";
        var late = !done && D.isLate(t);
        var dueText = D.dueLabel(t);
        var today = !done && dueText === "Due today";
        var ms = t.milestoneId ? D.milestone(p, t.milestoneId) : null;
        var msState = ms ? D.milestoneState(ms, p) : null;
        var check = done
          ? '<button class="tcard__check is-done" type="button" data-act="undone" data-key="check:' + t.id + '" aria-label="' + esc("Move " + q(t.title) + " back to To do") + '"><span class="rl" aria-hidden="true">' + Lab.rail.markHTML("done") + "</span></button>"
          : '<button class="tcard__check" type="button" data-act="done" data-key="check:' + t.id + '" aria-label="' + esc("Mark " + q(t.title) + " done") + '"><span class="tcard__ring" aria-hidden="true">' + icon("check", "tcard__tick") + "</span></button>";
        /* one meta row: who on the left, when on the right; the visible date drops its "Due" (the full
           phrase stays for screen readers) */
        var shortDue = String(dueText || "").replace(/^(Due|Done) /, "");
        shortDue = shortDue.charAt(0).toUpperCase() + shortDue.slice(1);
        var due = dueText
          ? '<span class="tcard__due t-mono' + (late ? " is-late" : today ? " is-today" : "") + '">' + (late ? '<i class="dot dot--warn" aria-hidden="true"></i>' : "") + '<span aria-hidden="true">' + esc(shortDue) + '</span><span class="sr-only">' + esc(dueText) + "</span></span>"
          : "";
        var person = who ? '<span class="tcard__who"><span class="tk-face" aria-hidden="true">' + esc(who.initials) + "</span>" + esc(first(who.name)) + "</span>" : "";
        /* the milestone it serves; when the task carries the milestone's own name, only that it is one */
        var same = ms && String(ms.name).trim().toLowerCase() === String(t.title).trim().toLowerCase();
        var serves = ms
          ? '<p class="tcard__ms"><span class="rl tcard__msmark" aria-hidden="true">' + Lab.rail.markHTML(msState) + '</span><span class="tcard__msname">' + (same ? "Milestone" : esc(ms.name)) + '</span><span class="t-mono tcard__msdate">' + esc(K.fmtShort(ms.date)) + '</span><span class="sr-only">' + esc(", the milestone it serves" + (same ? ", " + ms.name : "") + ", " + D.milestoneStatus(ms, p)) + "</span></p>"
          : "";
        var waiting = t.status === "waiting" && t.waitingOn ? '<p class="tcard__wait">' + icon("clock") + "<span>Waiting on " + esc(t.waitingOn) + "</span></p>" : "";
        return '<li class="tcard' + (done ? " is-done" : "") + '" draggable="true" data-id="' + esc(t.id) + '">' +
          check +
          '<div class="tcard__body">' +
            '<p class="tcard__title">' + esc(t.title) + "</p>" + waiting +
            '<p class="tcard__meta">' + person + due + "</p>" +
            serves +
          "</div>" +
          '<button class="tcard__move" type="button" data-act="move" data-key="move:' + t.id + '" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc("Move " + q(t.title) + ", now in " + D.columnName(t.status)) + '">' + icon("updown") + "</button>" +
        "</li>";
      }

      function columnTasks(status) {
        var list = D.tasks({ projectId: p.id, status: status });
        if (status === "done") list = list.slice().sort(function (a, b) { return (b.doneOn || "") < (a.doneOn || "") ? -1 : (b.doneOn || "") > (a.doneOn || "") ? 1 : 0; });
        return list;
      }

      function columnHTML(c) {
        var list = columnTasks(c.status);
        var composer = c.status === "todo"
          ? '<div class="tcol__add" data-composer><button class="tcol__addbtn" type="button" data-act="compose" data-key="compose">' + icon("plus") + "<span>Add a task</span></button></div>"
          : "";
        var empty = !list.length ? '<li class="tcol__empty">' + esc(c.status === "done" ? "Nothing done yet. Cards land here." : "Nothing here. Drag a card in.") + "</li>" : "";
        return '<section class="tcol tcol--' + c.status + '" data-status="' + c.status + '" aria-labelledby="tcol-h-' + c.status + '">' +
          '<header class="tcol__head"><h2 class="tcol__name" id="tcol-h-' + c.status + '" tabindex="-1">' + esc(c.name) + '</h2><span class="tcol__count t-mono" data-count="' + c.status + '">' + c.count + "</span></header>" +
          composer +
          '<ol class="tcol__cards">' + list.map(cardHTML).join("") + empty + "</ol>" +
        "</section>";
      }

      function segOrder(bp) {
        var by = {};
        bp.byStatus.forEach(function (s) { by[s.status] = s; });
        return BAR_ORDER.map(function (k) { return by[k]; });
      }

      function progressHTML(bp) {
        var segs = segOrder(bp).map(function (s) {
          return '<span class="tk__seg tk__seg--' + s.status + (s.count ? "" : " is-empty") + '" data-seg="' + s.status + '" style="flex-grow:' + s.count + '"><i></i></span>';
        }).join("");
        var keys = segOrder(bp).map(function (s) {
          return '<button class="tk__key" type="button" data-jump="' + s.status + '" data-key="key:' + s.status + '" aria-label="' + esc(s.name + ", " + K.plural(s.count, "task") + ". Go to the column") + '">' +
            '<i class="tk__sw tk__sw--' + s.status + '" aria-hidden="true"></i><span>' + esc(s.name) + '</span><span class="t-mono" data-keycount="' + s.status + '">' + s.count + "</span></button>";
        }).join("");
        return '<section class="stage tk__prog' + (bp.left === 0 && bp.total ? " is-complete" : "") + '" data-ground="floor" aria-labelledby="tk-prog-h">' +
          '<h2 class="sr-only" id="tk-prog-h">Board progress</h2>' +
          '<div class="tk__fig">' +
            '<p class="tk__count" aria-hidden="true"><span class="tk__num" data-num>' + Lab.d4.numeralHTML(bp.done, "t-num-s") + '</span><span class="tk__of">of <span data-total>' + bp.total + "</span> done</span></p>" +
            '<p class="tk__left" data-left>' + esc(leftText(bp)) + "</p>" +
            (D.nextMilestone(p) ? '<p class="tk__next"><span class="tag tag--next tag--dot">Next</span><span class="tk__nextname">' + esc(D.nextMilestone(p).name) + '</span><span class="t-mono tk__nextdate">' + esc(K.fmtDay(D.nextMilestone(p).date)) + "</span></p>" : "") +
            '<p class="sr-only" data-label>' + esc(bp.label) + "</p>" +
          "</div>" +
          '<div class="tk__track">' +
            '<div class="tk__bar" data-bar aria-hidden="true">' + segs + '<span class="tk__tip" data-bartip hidden></span></div>' +
            '<div class="tk__keys" role="group" aria-label="Columns">' + keys + "</div>" +
          "</div>" +
        "</section>";
      }

      function leftText(bp) {
        if (!bp.total) return "No tasks yet";
        if (bp.left === 0) return cd.days > 0 ? "All done · " + cd.days + " days to spare" : "All done";
        return bp.left + " to go · " + (cd.days > 0 ? cd.days + " days until " + p.dayNoun : cd.label);
      }

      /* ── the page ───────────────────────────────────────────────── */
      var bp0 = D.boardProgress(p.id);
      root.innerHTML =
        '<div class="page tk">' +
          '<div class="tk__head">' +
            '<div class="tk__titles">' +
              '<button class="tk__proj" type="button" id="tk-proj" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc("Board for " + p.name + ". Switch board") + '">' +
                '<span class="tile c-' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + "</span><span>" + esc(p.name) + "</span>" + icon("updown", "tk__chev") + "</button>" +
              '<h1 class="t-title tk__h1">Tasks</h1>' +
            "</div>" +
          "</div>" +
          '<div data-prog>' + progressHTML(bp0) + "</div>" +
          '<div class="tk__board" data-board>' + bp0.byStatus.map(columnHTML).join("") + "</div>" +
          '<div class="tk-toast" data-toast hidden><span data-toast-text></span><button class="btn btn--sm btn--ghost" type="button" data-undo>Undo</button></div>' +
        "</div>";

      var board = root.querySelector("[data-board]");
      var progHost = root.querySelector("[data-prog]");
      var toast = root.querySelector("[data-toast]");
      var lastUndo = null;
      var composing = false;

      /* ── moving cards ───────────────────────────────────────────── */
      var landed = null, focusKey = null;
      /* focusAfter: the data-key to hold focus on once the board is redrawn (or null) */
      function move(id, status, focusAfter) {
        var t = D.task(id);
        if (!t || t.status === status) return;
        var was = t.status;
        landed = id;
        if (focusAfter) focusKey = focusAfter;
        D.setTaskStatus(id, status); /* derive emits; refresh() redraws in place */
        var bp = D.boardProgress(p.id);
        var said = "Moved " + q(t.title) + " to " + D.columnName(status) + ". " + bp.label + ".";
        if (status === "done" && bp.left === 0) said = "Moved " + q(t.title) + " to Done. All " + bp.total + " tasks are done.";
        K.announce(said);
        showToast("Moved to " + D.columnName(status), function () {
          landed = id;
          focusKey = "check:" + id;
          D.setTaskStatus(id, was);
          K.announce("Moved " + q(t.title) + " back to " + D.columnName(was) + ". " + D.boardProgress(p.id).label + ".");
        });
      }

      function showToast(text, undo) {
        lastUndo = undo;
        toast.querySelector("[data-toast-text]").textContent = text;
        toast.hidden = false;
        toast.classList.remove("is-in"); void toast.offsetWidth; toast.classList.add("is-in");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toast.hidden = true; lastUndo = null; }, 6000);
      }
      toast.querySelector("[data-undo]").addEventListener("click", function () {
        var u = lastUndo; lastUndo = null; toast.hidden = true; clearTimeout(toastTimer);
        if (u) u();
      });

      /* ── redraw in place: keep scroll and focus ─────────────────── */
      var shownDone = bp0.done;
      function refresh() {
        var active = document.activeElement;
        var key = focusKey || (active && active.getAttribute && active.getAttribute("data-key"));
        var hadFocus = !!focusKey || (active && root.contains(active));
        focusKey = null;
        var top = ctx.scroller.scrollTop, left = board.scrollLeft;
        var bp = D.boardProgress(p.id);

        /* columns */
        bp.byStatus.forEach(function (c) {
          var col = board.querySelector('.tcol[data-status="' + c.status + '"]');
          if (!col) return;
          var list = columnTasks(c.status);
          col.querySelector(".tcol__cards").innerHTML = list.map(cardHTML).join("") +
            (!list.length ? '<li class="tcol__empty">' + esc(c.status === "done" ? "Nothing done yet. Cards land here." : "Nothing here. Drag a card in.") + "</li>" : "");
          col.querySelector("[data-count]").textContent = c.count;
        });

        /* the bar: segments grow on the ease-out curve, the figure ticks over */
        var prog = progHost.querySelector(".tk__prog");
        segOrder(bp).forEach(function (s) {
          var seg = prog.querySelector('[data-seg="' + s.status + '"]');
          seg.style.flexGrow = s.count;
          seg.classList.toggle("is-empty", !s.count);
          var kc = prog.querySelector('[data-keycount="' + s.status + '"]');
          kc.textContent = s.count;
          kc.parentNode.setAttribute("aria-label", s.name + ", " + K.plural(s.count, "task") + ". Go to the column");
        });
        prog.querySelector("[data-total]").textContent = bp.total;
        prog.querySelector("[data-left]").textContent = leftText(bp);
        prog.querySelector("[data-label]").textContent = bp.label;
        if (bp.done !== shownDone) {
          var host = prog.querySelector("[data-num]");
          host.innerHTML = Lab.d4.numeralHTML(bp.done, "t-num-s");
          tick(host.querySelector(".numeral"), shownDone, bp.done);
        }
        var wasComplete = prog.classList.contains("is-complete");
        var complete = bp.left === 0 && bp.total > 0;
        prog.classList.toggle("is-complete", complete);
        if (complete && !wasComplete) earned(prog);
        shownDone = bp.done;

        ctx.scroller.scrollTop = top;
        board.scrollLeft = left;
        if (landed) {
          var c2 = board.querySelector('.tcard[data-id="' + landed + '"]');
          if (c2 && !ctx.reduced) c2.classList.add("is-landed");
          landed = null;
        }
        if (hadFocus && key) {
          var back = root.querySelector('[data-key="' + key + '"]');
          if (back) back.focus({ preventScroll: true });
        }
        if (phone) syncKeys();
      }
      off.push(D.onChange(function (what) { if (!what || what.kind === "task") refresh(); }));

      /* The figure ticks over: old digit up and out, new up and in (never counts). */
      function tick(numEl, from, to) {
        if (!numEl || ctx.reduced) return;
        if (to > from) { Lab.d4.roll(numEl, from); return; }
        Array.prototype.forEach.call(numEl.querySelectorAll(".numeral__d"), function (d) {
          d.animate([{ transform: "translateY(-0.32em)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 400, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" });
        });
      }

      /* 13 of 13: the bar closes its gaps into one line and rings out once. */
      function earned(prog) {
        if (ctx.reduced) return;
        var bar = prog.querySelector("[data-bar]");
        bar.classList.remove("is-ringing"); void bar.offsetWidth; bar.classList.add("is-ringing");
        setTimeout(function () { bar.classList.remove("is-ringing"); }, 1400);
      }

      /* ── jumping from the bar to a column ───────────────────────── */
      function jump(status) {
        var col = board.querySelector('.tcol[data-status="' + status + '"]');
        if (!col) return;
        if (phone) {
          board.scrollTo({ left: col.offsetLeft - parseFloat(getComputedStyle(board).paddingLeft || 0), behavior: ctx.reduced ? "auto" : "smooth" });
        } else {
          var r = col.getBoundingClientRect(), sr = ctx.scroller.getBoundingClientRect();
          if (r.top < sr.top || r.top > sr.bottom - 120) ctx.scroller.scrollTo({ top: ctx.scroller.scrollTop + r.top - sr.top - 16, behavior: ctx.reduced ? "auto" : "smooth" });
        }
        col.classList.remove("is-called"); void col.offsetWidth; col.classList.add("is-called");
        col.querySelector(".tcol__name").focus({ preventScroll: true });
        K.announce(D.columnName(status) + ", " + K.plural(D.tasks({ projectId: p.id, status: status }).length, "task"));
      }

      /* hover a segment for its count */
      progHost.addEventListener("pointerover", function (e) {
        var seg = e.target.closest && e.target.closest("[data-seg]");
        var tip = progHost.querySelector("[data-bartip]");
        if (!seg || seg.classList.contains("is-empty")) { tip.hidden = true; return; }
        var s = seg.getAttribute("data-seg");
        var n = D.boardProgress(p.id).byStatus.filter(function (x) { return x.status === s; })[0];
        tip.textContent = n.name + " · " + K.plural(n.count, "task");
        tip.hidden = false;
        var bar = seg.parentNode;
        var x = seg.offsetLeft + seg.offsetWidth / 2;
        tip.style.left = Math.max(0, Math.min(bar.offsetWidth, x)) + "px";
        progHost.querySelectorAll("[data-seg]").forEach(function (o) { o.classList.toggle("is-dim", o !== seg); });
      });
      progHost.addEventListener("pointerleave", function () {
        var tip = progHost.querySelector("[data-bartip]"); if (tip) tip.hidden = true;
        progHost.querySelectorAll("[data-seg]").forEach(function (o) { o.classList.remove("is-dim"); });
      });
      progHost.addEventListener("click", function (e) {
        var seg = e.target.closest("[data-seg]");
        var key = e.target.closest("[data-jump]");
        if (seg && !seg.classList.contains("is-empty")) jump(seg.getAttribute("data-seg"));
        else if (key) jump(key.getAttribute("data-jump"));
      });

      /* ── card controls ──────────────────────────────────────────── */
      board.addEventListener("click", function (e) {
        var b = e.target.closest("[data-act]");
        if (!b) return;
        var act = b.getAttribute("data-act");
        if (act === "compose") { compose(); return; }
        var id = b.closest(".tcard").getAttribute("data-id");
        if (act === "done") move(id, "done", "check:" + id);
        else if (act === "undone") move(id, "todo", "check:" + id);
        else if (act === "move") openMove(b, id);
      });

      function openMove(btn, id) {
        var t = D.task(id);
        var items = D.boardColumns().map(function (c) {
          var here = c.status === t.status;
          return '<button class="menu__item" type="button" role="menuitemradio" aria-checked="' + here + '" data-to="' + c.status + '">' +
            '<i class="tk__sw tk__sw--' + c.status + '" aria-hidden="true"></i><span class="menu__text">' + esc(c.name) + "</span>" +
            (here ? icon("check", "menu__check") : '<span class="t-mono tk__menucount">' + D.tasks({ projectId: p.id, status: c.status }).length + "</span>") + "</button>";
        }).join("");
        var m = Lab.d4.openMenu({ anchor: btn, label: "Move to", place: "below", width: 220,
          html: '<div class="menu__label">Move to</div>' + items }).el;
        if (m) m.addEventListener("click", function (e) {
          var it = e.target.closest("[data-to]");
          if (!it) return;
          var to = it.getAttribute("data-to");
          Lab.d4.closeMenu(false);
          if (to === t.status) { btn.focus(); return; }
          move(id, to, "move:" + id);
        });
      }

      /* ── drag ───────────────────────────────────────────────────── */
      var dragId = null;
      board.addEventListener("dragstart", function (e) {
        var c = e.target.closest && e.target.closest(".tcard");
        if (!c) return;
        dragId = c.getAttribute("data-id");
        e.dataTransfer.effectAllowed = "move";
        try { e.dataTransfer.setData("text/plain", dragId); } catch (x) { /* some browsers refuse */ }
        requestAnimationFrame(function () { c.classList.add("is-dragging"); });
        board.classList.add("is-dragging");
      });
      board.addEventListener("dragend", function () {
        dragId = null;
        board.classList.remove("is-dragging");
        board.querySelectorAll(".is-dragging, .is-over").forEach(function (x) { x.classList.remove("is-dragging", "is-over"); });
      });
      board.addEventListener("dragover", function (e) {
        var col = e.target.closest && e.target.closest(".tcol");
        if (!col || !dragId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        board.querySelectorAll(".tcol.is-over").forEach(function (x) { if (x !== col) x.classList.remove("is-over"); });
        col.classList.add("is-over");
      });
      board.addEventListener("dragleave", function (e) {
        var col = e.target.closest && e.target.closest(".tcol");
        if (col && !col.contains(e.relatedTarget)) col.classList.remove("is-over");
      });
      board.addEventListener("drop", function (e) {
        var col = e.target.closest && e.target.closest(".tcol");
        if (!col) return;
        e.preventDefault();
        var id = dragId || (e.dataTransfer && e.dataTransfer.getData("text/plain"));
        col.classList.remove("is-over");
        if (id) move(id, col.getAttribute("data-status"), null);
      });

      /* ── adding a task (the view's one main action) ─────────────── */
      function compose() {
        var host = board.querySelector("[data-composer]");
        if (!host) return;
        if (phone) jump("todo");
        if (composing) { host.querySelector("input").focus(); return; }
        composing = true;
        host.innerHTML = '<form class="tcol__form"><label class="sr-only" for="tk-new">New task for ' + esc(p.name) + '</label>' +
          '<input id="tk-new" type="text" autocomplete="off" placeholder="What needs doing?" maxlength="120">' +
          '<div class="tcol__formrow"><span class="t-micro">Enter to add · Esc to cancel</span><button class="btn btn--sm btn--quiet" type="submit">Add</button></div></form>';
        var form = host.querySelector("form"), input = host.querySelector("input");
        input.focus();
        var dropEsc = K.onEscape(function () { close(true); });
        function close(refocus) {
          if (!composing) return;
          composing = false; dropEsc();
          host.innerHTML = '<button class="tcol__addbtn" type="button" data-act="compose" data-key="compose">' + icon("plus") + "<span>Add a task</span></button>";
          if (refocus) host.querySelector("button").focus();
        }
        form.addEventListener("submit", function (e) {
          e.preventDefault();
          var title = input.value.trim();
          if (!title) { input.focus(); return; }
          var n = 1; while (D.task(p.id + "-new-" + n)) n += 1;
          var id = p.id + "-new-" + n;
          Lab.world.tasks.push({ id: id, projectId: p.id, title: title, status: "todo", assignee: D.me().id });
          close(false);
          landed = id;
          focusKey = "compose";
          D.setTaskStatus(id, "todo"); /* a no-op status that makes derive tell every view */
          K.announce("Added " + q(title) + " to To do. " + D.boardProgress(p.id).label + ".");
        });
      }

      /* ── switching board ────────────────────────────────────────── */
      root.querySelector("#tk-proj").addEventListener("click", function (e) {
        var btn = e.currentTarget;
        var html = '<div class="menu__label">Boards</div>' + D.projects().map(function (x) {
          var on = x.id === p.id;
          return '<button class="menu__item" type="button" role="menuitemradio" aria-checked="' + on + '" data-board="' + x.id + '">' +
            '<span class="tile c-' + x.colour + '" style="width:24px;height:24px;font-size:12px;line-height:14px" aria-hidden="true">' + esc(x.name.charAt(0)) + "</span>" +
            '<span class="menu__text"><span>' + esc(x.name) + '</span><span class="menu__sub">' + esc(D.boardProgress(x.id).label) + "</span></span>" +
            (on ? icon("check", "menu__check") : "") + "</button>";
        }).join("");
        var m = Lab.d4.openMenu({ anchor: btn, label: "Boards", html: html, place: "below", width: 300 }).el;
        if (m) m.addEventListener("click", function (ev) {
          var it = ev.target.closest("[data-board]");
          if (!it) return;
          Lab.d4.closeMenu(false);
          ctx.navigate("tasks", { project: it.getAttribute("data-board") });
        });
      });

      /* ── phone: the keys follow the column in view ──────────────── */
      function syncKeys() {
        var mid = board.scrollLeft + board.clientWidth / 2;
        var cur = null;
        board.querySelectorAll(".tcol").forEach(function (c) {
          var l = c.offsetLeft;
          if (mid >= l && mid < l + c.offsetWidth + 12) cur = c.getAttribute("data-status");
        });
        var keysEl = progHost.querySelector(".tk__keys");
        progHost.querySelectorAll("[data-jump]").forEach(function (k) {
          var on = k.getAttribute("data-jump") === cur;
          if (on) {
            k.setAttribute("aria-current", "true");
            var kl = k.offsetLeft, kr = kl + k.offsetWidth;
            if (kl < keysEl.scrollLeft + 16) keysEl.scrollLeft = kl - 16;
            else if (kr > keysEl.scrollLeft + keysEl.clientWidth - 16) keysEl.scrollLeft = kr - keysEl.clientWidth + 16;
          } else k.removeAttribute("aria-current");
        });
      }
      if (phone) {
        var onScroll = function () { syncKeys(); };
        board.addEventListener("scroll", onScroll, { passive: true });
        syncKeys();
      }

      var api = { compose: compose };
      current = api;
      if (K.param("compose", "") === "1") setTimeout(compose, 0);

      return function () {
        off.forEach(function (f) { f(); });
        clearTimeout(toastTimer);
        if (current === api) current = null;
      };
    }
  };
})();
