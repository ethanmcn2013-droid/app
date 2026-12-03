/*
 * d2 Projects: every project as one line of an index, ordered by its next big day,
 * so the countdowns run down the right edge like a departures board. Hover a line
 * for about 250ms, or focus it and press Space, and its Master 4 timeline grows out
 * of it (the peek). On a phone the same content opens as a bottom sheet. Every fact
 * comes from Lab.derive. Classic script. Contract: d2/CONTRACT.md.
 */
(function () {
  "use strict";

  var Lab = window.Lab;
  var D = Lab.derive;
  var kit = Lab.kit;

  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Corporate", launch: "Launch" };
  var AHEAD = { next: 1, upcoming: 1, forYou: 1, final: 1, finalNext: 1 };

  /* A closing peek that came from the URL moves the state back to projects; that
     redraw should not look like a new page. */
  var quiet = null;

  Lab.views.projects = function (el, ctx) {
    var esc = ctx.esc, icon = ctx.icon;
    var rails = [];
    var peek = null;          // { id, li, row, panel, rail, via, offEsc }
    var sheetPeek = null;     // the phone's bottom sheet
    var openT = null, closeT = null;
    var filter = "all";
    var dead = false;

    ctx.bar({ title: "Projects", action: { label: "New project", toast: "New project opens the project form. It is outside this design round." } });

    function firstName(id) { var q = D.person(id); return q ? q.name.split(" ")[0] : ""; }
    /* The portfolio comes from the shell's one helper over derive, so Home, Projects
       and Timeline say the same thing (notes/d2-requests.md, request 3). */
    function needsIds() { return ctx.portfolio().needsIds; }

    function summary() {
      var pf = ctx.portfolio();
      var needs = pf.needsALook;
      /* Projects counts projects, so it names them by standing; Home's "Needs a look"
         counts projects and tasks together. One field (portfolio().needsALook) feeds
         both this sentence and the filter, so they cannot drift apart. */
      var bits = [pf.active + " active", needs ? needs + " off track or at risk" : "every one on track"];
      if (pf.nextBigDay) bits.push("next big day in " + D.plural(pf.nextBigDay.countdown.days, "day"));
      return bits.join(" · ");
    }

    function miniBar(p) {
      var bp = D.boardProgress(p.id);
      return '<span class="pj-mb" aria-hidden="true">' + bp.byStatus.map(function (s) {
        return '<span class="pj-mb-seg" style="flex-grow:' + s.count + '"><span class="tk-s--' + s.status + '"></span></span>';
      }).join("") + "</span>";
    }

    function rowHTML(p, needs) {
      var st = D.standing(p);
      var cd = D.countdown(p);
      var nm = D.nextMilestone(p);
      var bp = D.boardProgress(p.id);
      var wrapped = st.id === "wrapped";
      var name = p.name + ", " + (KIND[p.kind] || p.kind).toLowerCase() + ". " + st.label + ". " +
        (wrapped ? st.reason : cd.sentence) + " " + bp.done + " of " + bp.total + " tasks done." + (nm ? " Next: " + nm.name + ", " + kit.fmtDay(nm.date) + "." : "");
      return '<li class="pj-item d2-p' + p.colour + (wrapped ? " is-wrapped" : "") + '" data-project="' + esc(p.id) + '"' + (needs[p.id] ? " data-needs" : "") + ">" +
        '<a class="pj-row" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '" data-pj="' + esc(p.id) + '"' +
        ' aria-label="' + esc(name) + '" aria-describedby="pj-hint" aria-expanded="false">' +
        '<span class="pj-ident">' +
        '<span class="pj-name"><span class="d2-swatch" aria-hidden="true"></span><span class="pj-name-t">' + esc(p.name) + "</span></span>" +
        '<span class="pj-meta">' + esc((KIND[p.kind] || p.kind) + " · " + firstName(p.owner)) + "</span>" +
        '<span class="pj-standing pj-standing--' + esc(st.tone) + '"><span class="pj-tone" aria-hidden="true"></span>' + esc(st.label) +
        (st.tone === "warn" ? '<span class="pj-why">' + esc(st.late ? D.plural(st.late, "task") + " late" : "a date passed") + "</span>" : "") + "</span>" +
        "</span>" +
        '<span class="pj-time">' +
        '<span class="pj-rail" aria-hidden="true"></span>' +
        '<span class="pj-next">' + (nm ? '<span class="pj-next-w">Next</span><span class="pj-next-t">' + esc(nm.name) + '</span><span class="pj-next-d mono">' + esc(kit.fmtDay(nm.date)) + "</span>" : '<span class="pj-next-t">' + esc(D.milestoneProgress(p).label) + "</span>") + "</span>" +
        "</span>" +
        '<span class="pj-prog">' + miniBar(p) + '<span class="pj-prog-t"><span class="mono">' + bp.done + "</span> of " + bp.total + " tasks</span></span>" +
        '<span class="pj-count">' + (wrapped
          ? '<span class="pj-num pj-num--word">Wrapped</span><span class="pj-date mono">' + esc(kit.fmtDay(cd.date)) + "</span>"
          : '<span class="pj-num-row"><span class="pj-num">' + esc(cd.numeral) + '</span><span class="pj-unit">' + (cd.days === 1 ? "day" : "days") + '</span></span><span class="pj-date mono">' + esc(kit.fmtDay(cd.date)) + "</span>") +
        "</span>" +
        '<span class="pj-peek-cue" aria-hidden="true"></span>' +
        "</a></li>";
    }

    /* ── The page ─────────────────────────────────────────────────── */
    var active = D.timelineOrder();
    var wrappedList = D.wrappedProjects();
    var needs = needsIds();
    var needCount = Object.keys(needs).length;

    el.innerHTML =
      '<div class="d2-page pj-page">' +
      '<header class="pj-head">' +
      '<p class="d2-eyebrow">' + esc(ctx.todayLine()) + "</p>" +
      '<h1 class="d2-display pj-title">Projects</h1>' +
      '<p class="d2-lede pj-lede">' + esc(summary()) + "</p>" +
      "</header>" +
      '<section class="d2-section pj-sec" aria-labelledby="pj-sec-title">' +
      '<div class="d2-section-head"><h2 id="pj-sec-title">By next big day</h2>' +
      '<span class="d2-seg pj-filter" role="radiogroup" aria-label="Show">' +
      '<button type="button" role="radio" aria-checked="true" data-filter="all">All active <span class="mono">' + active.length + "</span></button>" +
      '<button type="button" role="radio" aria-checked="false" tabindex="-1" data-filter="needs">Off track or at risk <span class="mono">' + needCount + "</span></button>" +
      "</span></div>" +
      '<p class="sr-only" id="pj-hint">Press Space to preview the timeline, Enter to open it.</p>' +
      '<ul class="pj-rows" id="pj-rows">' + active.map(function (p) { return rowHTML(p, needs); }).join("") + "</ul>" +
      '<p class="pj-none" id="pj-none" hidden>Every active project is on track.</p>' +
      "</section>" +
      (wrappedList.length ? '<section class="d2-section pj-sec pj-sec--wrapped" aria-labelledby="pj-wr-title">' +
        '<div class="d2-section-head"><h2 id="pj-wr-title">Wrapped</h2><span class="d2-section-meta">' + esc(D.plural(wrappedList.length, "project")) + "</span></div>" +
        '<ul class="pj-rows">' + wrappedList.map(function (p) { return rowHTML(p, needs); }).join("") + "</ul></section>" : "") +
      "</div>";

    var rowsEl = el.querySelector("#pj-rows");

    /* Each line carries a small Master 4 rail: marks only, no words. */
    Array.prototype.forEach.call(el.querySelectorAll(".pj-item"), function (li) {
      var host = li.querySelector(".pj-rail");
      var p = D.project(li.getAttribute("data-project"));
      rails.push(Lab.rail.render(host, p, { size: "compact", labels: "none", flags: false, tips: false, pulse: false, label: p.name + "’s milestones" }));
    });

    /* ── The peek (desk) ─────────────────────────────────────────── */
    function nextThree(p) {
      return D.rail(p).filter(function (r) { return AHEAD[r.state]; }).slice(0, 3);
    }

    function peekBody(p, sheetMode) {
      var cd = D.countdown(p);
      var st = D.standing(p);
      var bp = D.boardProgress(p.id);
      var three = nextThree(p);
      var html = '<div class="pj-pk-top">' +
        '<div class="pj-pk-count">' +
        (cd.numeral && cd.numeral !== "Today"
          ? '<p class="pj-pk-big"><span class="pj-pk-num">' + esc(cd.numeral) + '</span><span class="pj-pk-unit"><span>' + esc(cd.unit) + "</span><span>" + esc(cd.noun) + "</span></span></p>"
          : '<p class="pj-pk-big"><span class="pj-pk-num pj-pk-num--word">' + esc(cd.numeral || "Wrapped") + "</span></p>") +
        '<p class="pj-pk-when"><span>' + esc(cd.dateLabel) + '</span><span class="pj-pk-dot" aria-hidden="true"></span><span>' + esc(cd.timeLabel) + '</span><span class="pj-pk-dot" aria-hidden="true"></span><span>' + esc(cd.place) + "</span></p>" +
        "</div>" +
        /* On the desk the two ways out sit up in the line itself, where the numeral was. */
        '<div class="pj-pk-actions">' +
        (sheetMode ? "" : '<span class="pj-pk-tasks"><span class="mono">' + bp.done + "</span> of " + bp.total + " tasks done</span>") +
        '<a class="d2-btn d2-btn--line" href="' + esc(kit.href("tasks", { project: p.id })) + '" data-state-to="tasks" data-project="' + esc(p.id) + '">' + icon("tasks") + "<span>Open tasks</span></a>" +
        '<a class="d2-btn d2-btn--line pj-pk-open" href="' + esc(kit.href("plan", { project: p.id })) + '" data-state-to="plan" data-project="' + esc(p.id) + '"><span>Open timeline</span>' + icon("arrow") + "</a>" +
        "</div></div>" +
        '<div class="pj-pk-rail"></div>' +
        '<div class="pj-pk-foot">' +
        '<p class="pj-pk-label">' + (three.length ? "The next " + (three.length === 1 ? "date" : three.length + " dates") : esc(st.reason)) + "</p>" +
        (three.length ? '<ol class="pj-pk-three">' + three.map(function (r, i) {
          return '<li class="' + (i === 0 ? "is-first" : "") + '"><span class="pj-pk-d"><span class="n">' + esc(r.days) + '</span><span class="u">' + (r.days === 1 ? "day" : "days") + "</span></span>" +
            '<span class="pj-pk-t"><span class="t">' + esc(r.milestone.name) + '</span><span class="s"><span>' + esc(r.status) + '</span><span class="pj-pk-dot" aria-hidden="true"></span><span class="mono">' + esc(kit.fmtDay(r.milestone.date)) + "</span></span></span></li>";
        }).join("") + "</ol>" : "") +
        "</div>";
      return html;
    }

    function peekAnnounce(p) {
      var cd = D.countdown(p);
      var nm = D.nextMilestone(p);
      return p.name + " timeline. " + (cd.past ? D.standing(p).reason : cd.sentence) + (nm ? " Next: " + nm.name + ", " + kit.fmtDay(nm.date) + "." : "");
    }

    /* ── The morph: one rail and one numeral per project, always ──────
       The line's compact rail becomes the full rail (each mark travels to its new
       place, the track stretches with it) and the line's numeral travels down and
       grows into the peek's. Labels, months and the rest arrive 120ms later. Closing
       runs the same path back. Under reduced motion it is a cross-fade. */
    function textBox(el) {
      if (!el || !el.firstChild) return null;
      var r = document.createRange();
      r.selectNodeContents(el);
      return r.getBoundingClientRect();
    }
    function measureRail(host) {
      return {
        marks: Array.prototype.map.call(host.querySelectorAll(".rl-list > .rl-item .rl-mark"), function (m) { return m.getBoundingClientRect(); }),
        track: (host.querySelector(".rl-track") || { getBoundingClientRect: function () { return null; } }).getBoundingClientRect(),
        done: (host.querySelector(".rl-done") || { getBoundingClientRect: function () { return null; } }).getBoundingClientRect(),
      };
    }
    function centre(r) { return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
    /* Transforms that put the full rail's parts where `from` drew them. */
    function railInverse(full, from) {
      var out = { marks: [], track: null, done: null };
      full.marks.forEach(function (r, i) {
        var f = from.marks[i];
        if (!f) { out.marks.push(null); return; }
        var a = centre(f), b = centre(r);
        var k = f.width / (r.width || 1);
        out.marks.push("translate(" + (a.x - b.x).toFixed(1) + "px," + (a.y - b.y).toFixed(1) + "px) scale(" + k.toFixed(3) + ")");
      });
      ["track", "done"].forEach(function (key) {
        var r = full[key], f = from[key];
        if (!r || !f || !r.width) return;
        out[key] = "translate(" + (f.left - r.left).toFixed(1) + "px," + (f.top + f.height / 2 - (r.top + r.height / 2)).toFixed(1) + "px) scaleX(" + (f.width / r.width).toFixed(4) + ")";
      });
      return out;
    }
    function numInverse(fromEl, toEl) {
      var f = textBox(fromEl), t = textBox(toEl);
      if (!f || !t || !t.height) return null;
      var k = f.height / t.height;
      return "translate(" + (f.left - t.left).toFixed(1) + "px," + (f.top - t.top).toFixed(1) + "px) scale(" + k.toFixed(4) + ")";
    }
    function applyRail(host, inv, transition) {
      Array.prototype.forEach.call(host.querySelectorAll(".rl-list > .rl-item"), function (li, i) {
        var m = li.querySelector(".rl-hit, .rl-box");
        if (!m) return;
        m.style.transition = transition || "none";
        m.style.transform = inv ? inv.marks[i] || "" : "";
      });
      [["rl-track", "track"], ["rl-done", "done"]].forEach(function (pair) {
        var el2 = host.querySelector("." + pair[0]);
        if (!el2) return;
        el2.style.transformOrigin = "left center";
        el2.style.transition = transition || "none";
        el2.style.transform = inv ? inv[pair[1]] || "" : "";
      });
    }

    function openPeek(li, via) {
      if (dead || ctx.isPhone) return;
      var id = li.getAttribute("data-project");
      if (peek && peek.id === id) return;
      closePeek({ instant: true, keepState: true });
      var p = D.project(id);
      var row = li.querySelector(".pj-row");
      var reduce = kit.reducedMotion();
      var morph = !reduce && via !== "url";
      var mini = li.querySelector(".pj-rail");
      var rowNum = row.querySelector(".pj-num");
      var from = morph ? measureRail(mini) : null;

      var panel = document.createElement("div");
      panel.className = "pj-peek" + (morph ? " is-morphing" : "") + (reduce && via !== "url" ? " is-fading" : "");
      panel.id = "pj-peek";
      panel.setAttribute("role", "region");
      panel.setAttribute("aria-label", p.name + ", timeline preview");
      panel.innerHTML = '<div class="pj-pk-in">' + peekBody(p, false) + "</div>";
      li.appendChild(panel);
      li.classList.add("is-peeking");
      if (via === "url") li.classList.add("is-still");
      row.setAttribute("aria-expanded", "true");
      row.setAttribute("aria-controls", "pj-peek");

      var host = panel.querySelector(".pj-pk-rail");
      var rail = Lab.rail.render(host, p, { size: "full", labels: "all", animate: "none", tips: true, showToday: true, label: p.name + "’s milestones" });
      var offFit = Lab.d2.afterRail(host, function (h) { Lab.d2.fitLabels(h); });

      /* Below the line when it fits; above when the line sits low; otherwise the
         sheet scrolls just enough to make room below. Never over the line itself. */
      var sheet = ctx.sheet;
      var sr = sheet.getBoundingClientRect();
      var lr = li.getBoundingClientRect();
      var ph = panel.offsetHeight;
      var room = sr.bottom - lr.bottom - 24;
      var head = li.closest(".pj-sec").querySelector(".d2-section-head");
      var headRect = head.getBoundingClientRect();
      var scrollBy = 0;
      if (room < ph) {
        if (lr.top - Math.max(headRect.bottom, sr.top + 64) > ph && via !== "url") li.classList.add("is-above");
        else {
          var need = ph - room;
          var alignHead = headRect.top - sr.top - 72;
          if (alignHead > need) need = alignHead;
          need = Math.min(need, lr.top - sr.top - 64);
          if (need > 0) scrollBy = need;
        }
      }

      /* Last: where the full rail and the big numeral sit, measured now, before any
         scroll, so first and last share one frame of reference. */
      var inv = null, ninv = null;
      if (morph) {
        inv = railInverse(measureRail(host), from);
        ninv = numInverse(rowNum, panel.querySelector(".pj-pk-num"));
      }
      peek = { id: id, li: li, row: row, panel: panel, rail: rail, via: via, offFit: offFit };
      if (morph) {
        /* The rail may redraw once (the fonts check) before the first paint: apply
           the inverse in the frame, then let it go. */
        requestAnimationFrame(function () {
          if (!peek || peek.panel !== panel) return;
          var num = panel.querySelector(".pj-pk-num");
          applyRail(host, inv, "none");
          if (num && ninv) { num.style.transformOrigin = "left top"; num.style.transition = "none"; num.style.transform = ninv; }
          void panel.offsetWidth;
          var tr = "transform var(--dur-4) var(--ease-out)";
          applyRail(host, null, tr);
          if (num && ninv) { num.style.transition = tr; num.style.transform = ""; }
          panel.classList.remove("is-morphing");
          panel.classList.add("is-arriving");
          setTimeout(function () { panel.classList.remove("is-arriving"); }, 700);
        });
      }
      if (scrollBy > 0) sheet.scrollTo({ top: sheet.scrollTop + scrollBy, behavior: reduce || via === "url" ? "auto" : "smooth" });
      peek.offEsc = kit.onEscape(function () {
        var r = peek && peek.row;
        if (r) r.focus({ preventScroll: true });
        closePeek();
      });
      ctx.announce(peekAnnounce(p));
    }

    function closePeek(opts) {
      opts = opts || {};
      clearTimeout(openT);
      clearTimeout(closeT);
      if (!peek) return;
      var pk = peek;
      peek = null;
      if (pk.offEsc) pk.offEsc();
      pk.row.setAttribute("aria-expanded", "false");
      pk.row.removeAttribute("aria-controls");
      var finish = function () {
        if (pk.offFit) pk.offFit();
        if (pk.rail) pk.rail.destroy();
        pk.panel.remove();
        pk.li.classList.remove("is-peeking", "is-above", "is-closing", "is-still", "is-fading");
      };
      if (opts.instant) { finish(); }
      else if (kit.reducedMotion()) {
        pk.li.classList.add("is-closing", "is-fading");
        setTimeout(finish, 180);
      } else {
        /* The same path back: the marks return to the line, the numeral shrinks home. */
        var host = pk.panel.querySelector(".pj-pk-rail");
        var mini = pk.li.querySelector(".pj-rail");
        var num = pk.panel.querySelector(".pj-pk-num");
        if (pk.offFit) { pk.offFit(); pk.offFit = null; }
        var inv = railInverse(measureRail(host), measureRail(mini));
        var ninv = numInverse(pk.row.querySelector(".pj-num"), num);
        var tr = "transform var(--dur-3) var(--ease-out)";
        applyRail(host, inv, tr);
        if (num && ninv) { num.style.transformOrigin = "left top"; num.style.transition = tr; num.style.transform = ninv; }
        pk.li.classList.add("is-closing");
        setTimeout(finish, 230);
      }
      if (!opts.keepState && kit.state() === "peek") leavePeekState();
    }

    function leavePeekState() {
      var a = document.activeElement;
      quiet = { top: ctx.sheet.scrollTop, focus: a && a.getAttribute ? a.getAttribute("data-pj") || a.getAttribute("data-filter") : null };
      kit.setState("projects", { replace: true });
    }

    /* Hover: about 250ms on a line opens it; a peek already open follows faster. */
    var hoverLi = null;
    function wireHover(list) {
      list.addEventListener("mouseover", function (e) {
        if (ctx.isPhone) return;
        var li = e.target.closest(".pj-item");
        if (!li || li.hidden) return;
        clearTimeout(closeT);
        if (li === hoverLi) return;
        hoverLi = li;
        clearTimeout(openT);
        if (peek && peek.li === li) return;
        openT = setTimeout(function () { openPeek(li, "hover"); }, peek ? 140 : 250);
      });
      list.addEventListener("mouseout", function (e) {
        if (ctx.isPhone) return;
        var to = e.relatedTarget;
        var li = e.target.closest(".pj-item");
        if (li && to && li.contains(to)) return;
        hoverLi = to && to.closest ? to.closest(".pj-item") : null;
        if (hoverLi) return;
        clearTimeout(openT);
        if (peek && peek.via !== "key") closeT = setTimeout(function () { closePeek(); }, 180);
      });
    }
    Array.prototype.forEach.call(el.querySelectorAll(".pj-rows"), wireHover);

    /* Keys: Space on a line toggles its peek; Escape closes (the kit's stack). */
    el.addEventListener("keydown", function (e) {
      var row = e.target.closest && e.target.closest(".pj-row");
      if (row && (e.key === " " || e.key === "Spacebar")) {
        e.preventDefault();
        var li = row.closest(".pj-item");
        if (ctx.isPhone) { openSheet(li.getAttribute("data-project"), row, false); return; }
        if (peek && peek.li === li) closePeek(); else openPeek(li, "key");
      }
    });
    /* Focus leaving a line and its peek closes the peek. */
    el.addEventListener("focusout", function (e) {
      if (!peek) return;
      var to = e.relatedTarget;
      if (to && peek.li.contains(to)) return;
      if (!to) return;
      closePeek();
    });

    /* Phone: a tap opens the bottom sheet instead of the plan. */
    el.addEventListener("click", function (e) {
      var row = e.target.closest(".pj-row");
      if (!row || !ctx.isPhone) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openSheet(row.getAttribute("data-pj"), row, false);
    });

    /* The filter: All active, or only what needs a look. */
    var seg = el.querySelector(".pj-filter");
    function setFilter(f, focus) {
      filter = f;
      closePeek();
      Array.prototype.forEach.call(seg.querySelectorAll("button"), function (b) {
        var on = b.getAttribute("data-filter") === f;
        b.setAttribute("aria-checked", String(on));
        b.tabIndex = on ? 0 : -1;
        if (on && focus) b.focus();
      });
      var shown = 0;
      Array.prototype.forEach.call(rowsEl.querySelectorAll(".pj-item"), function (li) {
        var show = f === "all" || li.hasAttribute("data-needs");
        li.hidden = !show;
        if (show) shown += 1;
      });
      el.querySelector("#pj-none").hidden = shown > 0;
      ctx.announce(f === "all" ? "Showing all " + D.plural(shown, "active project") : "Showing " + shown + " off track or at risk");
    }
    seg.addEventListener("click", function (e) {
      var b = e.target.closest("[data-filter]");
      if (b && b.getAttribute("data-filter") !== filter) setFilter(b.getAttribute("data-filter"), false);
    });
    seg.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft" && e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      setFilter(filter === "all" ? "needs" : "all", true);
    });

    /* ── The phone's bottom sheet ────────────────────────────────── */
    function openSheet(id, opener, fromUrl) {
      if (sheetPeek) sheetPeek.close(false);
      var p = D.project(id);
      var layer = document.getElementById("d2-layer") || document.body;
      var scrim = document.createElement("div");
      scrim.className = "pj-scrim";
      var box = document.createElement("div");
      box.className = "pj-sheet d2-p" + p.colour;
      box.setAttribute("role", "dialog");
      box.setAttribute("aria-modal", "true");
      box.setAttribute("aria-labelledby", "pj-sheet-title");
      box.setAttribute("tabindex", "-1");
      box.innerHTML =
        '<div class="pj-sheet-grab" aria-hidden="true"><span></span></div>' +
        '<div class="pj-sheet-head"><h2 class="pj-sheet-title" id="pj-sheet-title"><span class="d2-swatch" aria-hidden="true"></span>' + esc(p.name) + "</h2>" +
        '<button type="button" class="d2-icon-btn pj-sheet-close" aria-label="Close">' + icon("close") + "</button></div>" +
        '<div class="pj-sheet-body">' + peekBody(p, true) + "</div>";
      layer.appendChild(scrim);
      layer.appendChild(box);
      /* On the phone the two ways out sit at the foot, within thumb reach. */
      var acts = box.querySelector(".pj-pk-actions");
      if (acts) box.appendChild(acts);
      var rail = Lab.rail.render(box.querySelector(".pj-pk-rail"), p, { size: "full", labels: "key", animate: "draw", tips: true, label: p.name + "’s milestones" });
      var closing = false;
      function close(returnFocus) {
        if (closing) return;
        closing = true;
        release(returnFocus !== false);
        var done = function () { rail.destroy(); scrim.remove(); box.remove(); };
        if (kit.reducedMotion() || returnFocus === "instant") done();
        else { box.classList.add("is-closing"); scrim.classList.add("is-closing"); setTimeout(done, 220); }
        if (sheetPeek && sheetPeek.box === box) sheetPeek = null;
        if (kit.state() === "peek" && returnFocus !== "instant") leavePeekState();
      }
      var release = kit.trap(box, { opener: opener, onClose: function () { close(true); }, initial: box });
      scrim.addEventListener("click", function () { close(true); });
      box.querySelector(".pj-sheet-close").addEventListener("click", function () { close(true); });
      /* Links inside navigate (the shell handles them); the sheet goes with the page. */
      box.addEventListener("click", function (e) { if (e.target.closest("[data-state-to]")) close("instant"); });

      /* Pull the sheet down by its grab bar to dismiss it. */
      var grab = box.querySelector(".pj-sheet-grab");
      var y0 = null, dy = 0;
      grab.addEventListener("pointerdown", function (e) { y0 = e.clientY; dy = 0; grab.setPointerCapture(e.pointerId); box.style.transition = "none"; });
      grab.addEventListener("pointermove", function (e) { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); box.style.transform = "translateY(" + dy + "px)"; });
      grab.addEventListener("pointerup", function () {
        if (y0 == null) return;
        y0 = null;
        box.style.transition = "";
        if (dy > 90) close(true); else box.style.transform = "";
      });
      sheetPeek = { box: box, close: close };
      ctx.announce(peekAnnounce(p));
    }

    /* ── State peek: Mara & Finn's peek, open on arrival ─────────── */
    if (ctx.state === "peek") {
      var target = el.querySelector('.pj-item[data-project="' + ctx.project + '"]') || el.querySelector(".pj-item");
      if (ctx.isPhone) requestAnimationFrame(function () { if (!dead) openSheet(target.getAttribute("data-project"), target.querySelector(".pj-row"), true); });
      else requestAnimationFrame(function () { if (!dead) openPeek(target, "url"); });
    }

    /* A quiet redraw (the URL's peek just closed): same place, no entrance. */
    if (quiet && ctx.prev === "peek" && ctx.state === "projects") {
      var q = quiet;
      quiet = null;
      ctx.sheet.scrollTop = q.top;
      if (q.focus) {
        var f = el.querySelector('[data-pj="' + q.focus + '"]') || el.querySelector('[data-filter="' + q.focus + '"]');
        if (f) f.focus({ preventScroll: true });
      }
      Promise.resolve().then(function () { el.classList.remove("is-entering"); });
    } else quiet = null;

    /* The figures here move when a task moves elsewhere: redraw the lines' bars. */
    /* A milestone edited or added in a plan moves the line's rail, its Next and its
       countdown; a task moved moves its bar. Everything re-reads derive in place. */
    var off = D.onChange(function () {
      Array.prototype.forEach.call(el.querySelectorAll(".pj-item"), function (li, i) {
        var p = D.project(li.getAttribute("data-project"));
        var fresh = document.createElement("ul");
        fresh.innerHTML = rowHTML(p, needsIds());
        ["pj-next", "pj-prog", "pj-count", "pj-standing"].forEach(function (cls) {
          var now = li.querySelector("." + cls), next = fresh.querySelector("." + cls);
          if (now && next) now.innerHTML = next.innerHTML;
        });
        li.querySelector(".pj-row").setAttribute("aria-label", fresh.querySelector(".pj-row").getAttribute("aria-label"));
        if (rails[i]) rails[i].update(p);
      });
      var lede = el.querySelector(".pj-lede");
      if (lede) lede.textContent = summary();
    });

    return function cleanup() {
      dead = true;
      off();
      clearTimeout(openT);
      clearTimeout(closeT);
      if (peek) closePeek({ instant: true, keepState: true });
      if (sheetPeek) sheetPeek.close("instant");
      rails.forEach(function (r) { r.destroy(); });
    };
  };
})();
