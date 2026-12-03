/*
 * d1 Timeline: the coordinator's time view.
 *
 *  timeline  every active project as a countdown with its Master 4 marks, all on
 *            one shared axis with today as one line (the rail stack), soonest big
 *            day first.
 *  calendar  the same axis as a month grid for checking overlaps: months across,
 *            weeks ticked, one lane per project, a pixel column of milestones per
 *            week across every project.
 *  plan      one project as the coordinator's Master 4: the countdown hero, the
 *            full rail (every mark a button, a "+" between marks), Coming up,
 *            Sharing, Done folded, Not going ahead.
 *  edit      the plan with a milestone open in an editor anchored to its mark.
 *  guest     Master 4's guest page itself, under a slim bar that returns to editing.
 *
 * Every fact comes from Lab.derive; every timeline mark from Lab.rail.markHTML or
 * Lab.rail.render; every date position on the shared axis from Lab.d1.stack.axis.
 */
(function () {
  "use strict";

  var Lab = window.Lab;
  var D = Lab.derive;
  var K = Lab.kit;
  var d1 = Lab.d1;
  var R = Lab.rail;
  var esc = d1.esc;
  var icon = d1.icon;

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pid(ctx) { return ctx.param("project", "mara-finn"); }
  function reduced() { return K.reducedMotion(); }
  function isPast(s) { return s === "done" || s === "finalDone" || s === "passed"; }
  function isNext(s) { return s === "next" || s === "finalNext"; }
  function cap(s) { s = String(s || ""); return s.charAt(0).toUpperCase() + s.slice(1); }
  function clampPct(v) { return Math.max(0, Math.min(100, v)); }
  function shortUrl(u) { return String(u || "").replace(/^https?:\/\//, ""); }

  /* Remembered across countdowns and calendar so switching keeps the range. */
  var TL = { range: null };

  /* ════════════════════════════════════════════════════════════════════
   * The lanes: every project on one axis (countdowns and calendar)
   * ════════════════════════════════════════════════════════════════════ */

  var KIND = { wedding: "Wedding", birthday: "Birthday", corporate: "Team day", launch: "Launch" };

  function standingHTML(st) {
    if (st.tone === "warn") return '<span class="d1-chip d1-chip--warn">' + esc(st.label) + "</span>";
    return '<span class="tl-stand">' + esc(st.label) + "</span>";
  }

  /* One pixel per milestone, in date order: done grey, next indigo, the rest a well. */
  function pixelsHTML(p) {
    return '<span class="tl-pxrow" aria-hidden="true">' + D.rail(p).map(function (r) {
      var k = isNext(r.state) ? "next" : isPast(r.state) ? "done" : r.state === "final" ? "final" : "todo";
      return '<span class="tl-pxm" data-k="' + k + '"></span>';
    }).join("") + "</span>";
  }

  function taskParts(p) {
    var pr = D.progress(p);
    return [{ key: "done", value: pr.done, label: "done" }, { key: "todo", value: pr.left, label: "to go" }];
  }

  function isFinal(s) { return s === "final" || s === "finalNext" || s === "finalDone"; }

  /* Countdowns leave the big day's own label out: the row's numeral already names it. */
  function trackHTML(p, variant) {
    var rail = D.rail(p);
    var marks = "", flags = "", labs = "";
    rail.forEach(function (r, i) {
      var m = r.milestone;
      var tip = m.name + " · " + K.fmtDay(m.date) + " · " + r.status;
      marks += '<span class="tl-m" data-i="' + i + '" data-state="' + r.state + '" data-date="' + esc(m.date) + '" data-title="' + esc(m.name) + '" data-tip="' + esc(tip) + '">' + R.markHTML(r.state, false) + "</span>";
      var strong = isNext(r.state) || isFinal(r.state) || r.state === "forYou";
      var when = isPast(r.state) ? K.fmtShort(m.date) : K.fmtShort(m.date) + " · " + K.relative(m.date);
      if (variant === "countdown") {
        if (isNext(r.state) || r.state === "forYou") flags += '<span class="tl-flag' + (isNext(r.state) ? " tl-flag--next" : "") + '" data-i="' + i + '" data-word="' + esc(r.status) + '" data-name="' + esc(m.name) + '" data-when="' + esc(K.fmtShort(m.date)) + '">' + esc(r.status) + "</span>";
        if (isFinal(r.state)) return;
        labs += '<span class="tl-lab' + (strong ? " is-strong" : "") + (isPast(r.state) ? " is-past" : "") + '" data-i="' + i + '"><b>' + esc(m.name) + '</b><span class="tl-lab-d">' + esc(when) + "</span></span>";
      } else {
        var tag = isNext(r.state) ? '<i class="tl-lab-tag tl-lab-tag--next">' + esc(r.status) + "</i>" : r.state === "forYou" ? '<i class="tl-lab-tag">' + esc(r.status) + "</i>" : "";
        labs += '<span class="tl-lab tl-lab--one' + (strong ? " is-strong" : "") + (isPast(r.state) ? " is-past" : "") + '" data-i="' + i + '">' + tag + "<b>" + esc(m.name) + '</b><span class="tl-lab-d">' + esc(K.fmtShort(m.date)) + "</span></span>";
      }
    });
    return '<span class="tl-trk rl" aria-hidden="true">' +
      '<span class="tl-trk-line"></span><span class="tl-trk-done"></span><span class="tl-trk-run"></span><span class="tl-trk-today"></span><span class="tl-conns"></span>' +
      marks + flags + labs + '<span class="tl-trk-more"></span></span>';
  }

  function rowAria(p) {
    var cd = D.countdown(p); var st = D.standing(p); var next = D.nextMilestone(p); var mp = D.milestoneProgress(p);
    return p.name + ". " + cd.sentence + " " + K.fmtDay(cd.date) + ". " + st.label + ". " +
      (next ? "Next: " + next.name + ", " + K.fmtDay(next.date) + ", " + K.relative(next.date) + ". " : "") + mp.label + ".";
  }

  /* The numeral sits beside the name: who, how long, when, and how it stands. */
  function countdownRowHTML(p) {
    var cd = D.countdown(p); var st = D.standing(p); var mp = D.milestoneProgress(p); var bp = D.boardProgress(p.id);
    return '<div role="listitem"><a class="tl-row" href="' + esc(K.href("plan", { project: p.id })) + '" data-to data-pid="' + esc(p.id) + '" data-pc="' + p.colour + '" aria-label="' + esc(rowAria(p)) + '">' +
      '<span class="tl-lead">' +
        '<span class="tl-cd-num">' + esc(cd.numeral) + "</span>" +
        '<span class="tl-lead-text">' +
          '<span class="tl-lead-top"><span class="d1-swatch"></span><b class="tl-name">' + esc(p.name) + "</b></span>" +
          '<span class="tl-cd-unit">' + esc(cd.unit + " " + cd.noun) + "</span>" +
          '<span class="tl-cd-when"><span class="mono">' + esc(K.fmtDay(cd.date) + " · " + cd.timeLabel) + "</span>" + (st.tone === "warn" ? '<span class="tl-cd-st d1-warn">' + esc(st.label) + "</span>" : '<span class="tl-cd-st">' + esc(st.label) + "</span>") + "</span>" +
        "</span>" +
      "</span>" +
      trackHTML(p, "countdown") +
      '<span class="tl-tail">' +
        '<span class="tl-read"><span class="tl-read-k">Milestones</span><span class="tl-read-v">' + mp.done + "<i>/" + mp.total + "</i></span></span>" + pixelsHTML(p) +
        '<span class="tl-read"><span class="tl-read-k">Tasks</span><span class="tl-read-v">' + bp.done + "<i>/" + bp.total + "</i></span></span>" + d1.segbar(taskParts(p), { cls: "tl-taskbar", label: bp.label }) +
      "</span>" +
    "</a></div>";
  }

  function calendarRowHTML(p) {
    var cd = D.countdown(p); var st = D.standing(p);
    return '<div role="listitem"><a class="tl-row tl-row--cal" href="' + esc(K.href("plan", { project: p.id })) + '" data-to data-pid="' + esc(p.id) + '" data-pc="' + p.colour + '" aria-label="' + esc(rowAria(p)) + '">' +
      '<span class="tl-lead">' +
        '<span class="tl-lead-top"><span class="d1-swatch"></span><b class="tl-name">' + esc(p.name) + "</b>" + (st.tone === "warn" ? standingHTML(st) : "") + "</span>" +
        '<span class="tl-lead-sub"><span class="mono">' + esc(K.fmtDay(cd.date)) + '</span><span class="tl-dot"></span><span>' + esc(cd.label) + "</span></span>" +
      "</span>" +
      trackHTML(p, "calendar") +
    "</a></div>";
  }

  /* Every milestone of every active project in a week: the overlap check. */
  function weekItems(from, to) {
    var out = [];
    D.timelineOrder().forEach(function (p) {
      D.rail(p).forEach(function (r) { if (r.milestone.date >= from && r.milestone.date <= to) out.push({ p: p, r: r }); });
    });
    return out;
  }

  /*
   * lanes(host, projects, { variant: 'countdown' | 'calendar', range })
   * Returns { setRange(id), rebuild(), destroy() }.
   */
  function lanes(host, projects, cfg) {
    var cal = cfg.variant === "calendar";
    var inst = { range: cfg.range };
    var scrub = null;
    host.className = "tl-st " + (cal ? "tl-st--cal" : "tl-st--cd");

    function build() {
      if (scrub) { scrub.destroy(); scrub = null; }
      host.innerHTML =
        '<div class="tl-st-head">' +
          '<span class="tl-st-hl" aria-hidden="true">' + (cal ? "Project" : "Countdown") + "</span>" +
          '<span class="tl-st-axis"><span class="tl-st-tier"></span><span class="tl-st-months" aria-hidden="true"></span>' + (cal ? '<span class="tl-st-weeks" aria-hidden="true"></span>' : "") + "</span>" +
          '<span class="tl-st-hr" aria-hidden="true">' + (cal ? "" : "Progress") + "</span>" +
        "</div>" +
        '<div class="tl-st-body">' +
          '<div class="tl-st-layer" aria-hidden="true"><span class="tl-st-bands"></span><span class="tl-st-past"></span><span class="tl-st-grid"></span><span class="tl-st-wk"></span>' +
            '<span class="tl-st-today"><span class="tl-st-chip">Today · ' + esc(K.fmtShort(D.today())) + "</span></span></div>" +
          (cal ? '<div class="tl-busy" aria-hidden="true"><span class="tl-busy-lead"><b>Every project</b><span>Milestones each week</span></span><span class="tl-busy-trk"></span></div>' : "") +
          '<div class="tl-st-rows" role="list" aria-label="' + esc(cal ? "Projects on a calendar" : "Projects by their next big day") + '">' +
            projects.map(cal ? calendarRowHTML : countdownRowHTML).join("") +
          "</div>" +
        "</div>" +
        '<div class="tl-st-tip" role="presentation"></div>';
      place(true);
      if (!d1.isPhone()) {
        var panel = host.closest(".d1-panel");
        scrub = d1.scrubber({
          host: host, tier: $(".tl-st-tier", host), layer: $(".tl-st-layer", host),
          axis: function () { return inst.axis; },
          readout: panel ? $(".d1-panel-head .d1-sub", panel) : null,
          rows: function () {
            return $$(".tl-row", host).map(function (row) {
              var p = D.project(row.getAttribute("data-pid"));
              var track = $(".tl-trk", row);
              return { el: row, track: track, name: p.name, marks: $$(".tl-m", track).map(function (m) { return { el: m, iso: m.getAttribute("data-date"), title: m.getAttribute("data-title") }; }) };
            });
          }
        });
      }
    }

    /* Labels by Master 4's priority (the big day, Next, For guests, then the rest),
       never colliding. A countdown already names its big day in its numeral, so there
       Next leads. A For guests date is always named: if its label cannot sit under the
       line, its flag carries the name and date instead. */
    function placeLabels(row, rail, xs, tw, lim, today) {
      var labs = {};
      $$(".tl-lab", row).forEach(function (l) { labs[l.getAttribute("data-i")] = l; });
      var tpx = today != null && today > 0 && today < 100 ? (today / 100) * tw : null;
      function orderOf(fyFirst) {
        var order = [];
        var add = function (i) { if (i >= 0 && order.indexOf(i) < 0) order.push(i); };
        if (fyFirst) {
          rail.forEach(function (r, i) { if (isNext(r.state)) add(i); });
          rail.forEach(function (r, i) { if (r.state === "forYou") add(i); });
          rail.forEach(function (r, i) { if (isFinal(r.state)) add(i); });
        } else {
          rail.forEach(function (r, i) { if (isFinal(r.state)) add(i); });
          rail.forEach(function (r, i) { if (isNext(r.state)) add(i); });
          rail.forEach(function (r, i) { if (r.state === "forYou") add(i); });
        }
        rail.forEach(function (r, i) { if (!isPast(r.state)) add(i); });
        for (var j = rail.length - 1; j >= 0; j--) add(j);
        return order;
      }
      function run(order) {
        var taken = []; var picks = {};
        order.forEach(function (i) {
          var lab = labs[i]; if (!lab) return;
          var x = xs[i]; var px = (x / 100) * tw;
          var lw = lab.offsetWidth;
          var inside = x >= -0.2 && x <= 100.2;
          var st = rail[i].state;
          var tries = isNext(st) || st === "forYou" ? [["l", px - 7], ["c", px - lw / 2], ["r", px + 7 - lw]]
            : isPast(st) ? [["r", px + 7 - lw], ["c", px - lw / 2], ["l", px - 7]]
            : [["c", px - lw / 2], ["l", px - 7], ["r", px + 7 - lw]];
          /* A mark just after today can start its label clear of the today line instead. */
          if (tpx != null && !isPast(st) && px > tpx && tpx + 8 <= px + 4) tries = tries.concat([["t", tpx + 8, tpx + 8 - px]]);
          var pick = null;
          for (var pass = 0; pass < (isPast(st) ? 1 : 2) && !pick; pass++) {
            for (var k = 0; inside && k < tries.length && !pick; k++) {
              var a = tries[k][1]; var b = a + lw;
              if (a < -2 || b > lim + 2) continue;
              if (taken.some(function (iv) { return a < iv[1] + 12 && b > iv[0] - 12; })) continue;
              if (pass === 0 && tpx != null && a < tpx + 6 && b > tpx - 6) continue;
              pick = tries[k];
            }
          }
          if (pick) { picks[i] = pick; taken.push([pick[1], pick[1] + lw]); }
        });
        return picks;
      }
      var fyIdx = [];
      rail.forEach(function (r, i) { if (r.state === "forYou" && labs[i] && xs[i] >= -0.2 && xs[i] <= 100.2) fyIdx.push(i); });
      var picks = run(orderOf(!cal));
      if (cal && fyIdx.some(function (i) { return !picks[i]; })) picks = run(orderOf(true));
      Object.keys(labs).forEach(function (k) {
        var lab = labs[k]; var pick = picks[k];
        lab.style.left = xs[k] + "%";
        lab.setAttribute("data-a", pick ? pick[0] : "c");
        if (pick && pick[0] === "t") lab.style.setProperty("--tl-shift", pick[2] + "px"); else lab.style.removeProperty("--tl-shift");
        lab.style.opacity = pick ? "1" : "0";
      });
      /* Flags (countdowns): Next first, then For guests, shifted clear of each other. */
      var ftaken = [];
      $$(".tl-flag", row).sort(function (a, b) { return a.classList.contains("tl-flag--next") ? -1 : b.classList.contains("tl-flag--next") ? 1 : 0; }).forEach(function (f) {
        var i = Number(f.getAttribute("data-i")); var x = xs[i]; var px = (x / 100) * tw;
        var named = !f.classList.contains("tl-flag--next") && !picks[i];
        f.classList.toggle("is-named", named);
        f.innerHTML = named
          ? "<i>" + esc(f.getAttribute("data-word")) + "</i><b>" + esc(f.getAttribute("data-name")) + '</b><span class="tl-flag-d">' + esc(f.getAttribute("data-when")) + "</span>"
          : esc(f.getAttribute("data-word"));
        var fw = f.offsetWidth;
        var a = Math.max(0, Math.min(tw - fw, px - fw / 2));
        for (var guard = 0; guard < 4; guard++) {
          var hit = ftaken.filter(function (iv) { return a < iv[1] + 10 && a + fw > iv[0] - 10; })[0];
          if (!hit) break;
          var right = hit[1] + 10; var left = hit[0] - 10 - fw;
          a = right + fw <= tw && (Math.abs(right - px) <= Math.abs(left - px) || left < 0) ? right : left;
        }
        var ok = x >= 0 && x <= 100 && a >= 0 && a + fw <= tw + 1;
        f.style.left = (a / tw) * 100 + "%";
        f.style.opacity = ok ? "1" : "0";
        if (ok) ftaken.push([a, a + fw]);
      });
    }

    /* Marks keep 6px between them: a crowded mark steps along the line to the next free
       place, with a short bracket back to its real date. Next and the big day never move. */
    function nudge(row, rail, xs, tw) {
      var els = {};
      $$(".tl-m", row).forEach(function (m) { els[m.getAttribute("data-i")] = m; });
      var px = xs.map(function (x) { return (x / 100) * tw; });
      var shown = px.slice();
      var w = rail.map(function (r, i) { var m = els[i]; return m ? (m.firstElementChild ? m.firstElementChild.offsetWidth : m.offsetWidth) || 12 : 12; });
      var fixed = function (i) { return isNext(rail[i].state) || isFinal(rail[i].state); };
      var inside = function (i) { return xs[i] >= -0.5 && xs[i] <= 100.5; };
      for (var i = 1; i < rail.length; i++) {
        if (!inside(i) || !inside(i - 1)) continue;
        var need = shown[i - 1] + w[i - 1] / 2 + 6 + w[i] / 2;
        if (shown[i] >= need) continue;
        if (!fixed(i)) { shown[i] = need; continue; }
        for (var j = i; j > 0 && !fixed(j - 1) && inside(j - 1); j--) {
          var room = shown[j] - w[j] / 2 - 6 - w[j - 1] / 2;
          if (shown[j - 1] <= room) break;
          shown[j - 1] = room;
        }
      }
      var conns = "";
      rail.forEach(function (r, k) {
        var d = shown[k] - px[k];
        if (!inside(k) || Math.abs(d) < 1) return;
        var a = Math.min(px[k], shown[k]); var b = Math.max(px[k], shown[k]);
        conns += '<span class="tl-conn' + (d < 0 ? " is-back" : "") + '" style="left:' + (a / tw) * 100 + "%;width:" + ((b - a) / tw) * 100 + '%"></span>';
      });
      $(".tl-conns", row).innerHTML = conns;
      return shown.map(function (s) { return (s / tw) * 100; });
    }

    function place(still) {
      var ax = d1.stack.axis(inst.range, D.activeProjects());
      inst.axis = ax;
      if (still) host.setAttribute("data-still", "true");
      var axisEl = $(".tl-st-axis", host);
      var w = $(".tl-st-months", host).clientWidth || axisEl.clientWidth || 600;

      /* Month labels: every month with room for its word. Today has its own tier above,
         so it never hides one. */
      var last = -1e9;
      var monthsHTML = "";
      var bands = "";
      var pre = ax.ticks.length ? ax.ticks[0].x : 100;
      var multi = ax.from.slice(0, 4) !== ax.to.slice(0, 4);
      var bandList = [{ x: 0, w: pre, iso: ax.from, label: K.fmtMonth(ax.from).slice(0, 3) }];
      ax.ticks.forEach(function (t, i) {
        var nx = i + 1 < ax.ticks.length ? ax.ticks[i + 1].x : 100;
        bandList.push({ x: t.x, w: nx - t.x, iso: t.iso, label: t.label, jan: t.jan });
      });
      bandList.forEach(function (b, i) {
        var px = (b.x / 100) * w; var bw = (b.w / 100) * w;
        var label = cal ? b.label + (b.jan || (i === 0 && multi) ? " " + b.iso.slice(0, 4) : "") : b.label;
        if (cal && i % 2 === 1) bands += '<span class="tl-band" style="left:' + b.x + "%;width:" + b.w + '%"></span>';
        var lw = label.length * 7.5 + 12;
        if (bw >= lw && px - last >= 36 && px + lw <= w + 4) {
          monthsHTML += '<span class="tl-st-month' + (b.jan ? " is-jan" : "") + '" style="left:' + b.x + '%">' + esc(label) + "</span>";
          last = px;
        }
      });
      $(".tl-st-months", host).innerHTML = monthsHTML;
      $(".tl-st-bands", host).innerHTML = bands;
      $(".tl-st-grid", host).innerHTML = ax.ticks.map(function (t) { return '<span class="tl-gl' + (t.jan ? " is-jan" : "") + '" style="left:' + t.x + '%"></span>'; }).join("");

      /* Calendar: Mondays as faint lines and day numbers; the busy pixels. */
      if (cal) {
        var weeks = [];
        var ws = D.weekStart(ax.from);
        while (ws <= ax.to) { weeks.push(ws); ws = D.addDays(ws, 7); }
        var wpx = (7 / Math.max(1, D.daysBetween(ax.from, ax.to))) * w;
        $(".tl-st-wk", host).innerHTML = weeks.map(function (d) { var x = ax.x(d); return x > 0.2 && x < 99.8 ? '<span class="tl-wl" style="left:' + x + '%"></span>' : ""; }).join("");
        $(".tl-st-weeks", host).innerHTML = wpx >= 22 ? weeks.map(function (d) {
          var x = ax.x(d); if (x < 0 || x > 98) return "";
          return '<span class="tl-st-wnum' + (d === D.weekStart(D.today()) ? " is-now" : "") + '" style="left:' + x + '%">' + Number(d.slice(8)) + "</span>";
        }).join("") : "";
        var maxPx = 6;
        $(".tl-busy-trk", host).innerHTML = weeks.map(function (d) {
          var items = weekItems(d, D.addDays(d, 6));
          if (!items.length) return "";
          var x0 = clampPct(ax.x(d)); var x1 = clampPct(ax.x(D.addDays(d, 7)));
          if (x1 - x0 <= 0) return "";
          var px = items.slice(0, maxPx).map(function (it) { return '<span class="tl-px" data-pc="' + it.p.colour + '"' + (isNext(it.r.state) ? ' data-next="true"' : "") + "></span>"; }).join("");
          return '<span class="tl-busy-col' + (items.length > 1 ? " is-many" : "") + '" style="left:' + x0 + "%;width:" + (x1 - x0) + '%">' + px + "</span>";
        }).join("");
      }

      /* Today: one line from its own tier through every row. */
      var todayEl = $(".tl-st-today", host);
      todayEl.style.left = ax.today + "%";
      todayEl.style.opacity = ax.today < 0 || ax.today > 100 ? "0" : "1";
      var chip = $(".tl-st-chip", todayEl); var lay = todayEl.offsetParent;
      if (chip && lay) {
        var cw = chip.offsetWidth; var lw2 = lay.clientWidth; var tx = (ax.today / 100) * lw2;
        var shift = Math.max(0, cw / 2 + 12 - tx) - Math.max(0, tx + cw / 2 + 12 - lw2);
        chip.style.transform = "translateX(calc(-50% + " + Math.round(shift) + "px))";
      }
      $(".tl-st-past", host).style.width = clampPct(ax.today) + "%";

      $$(".tl-row", host).forEach(function (row) {
        var p = D.project(row.getAttribute("data-pid"));
        var rail = D.rail(p);
        if (!rail.length) return;
        var xs = rail.map(function (r) { return ax.x(r.milestone.date); });
        var lastI = xs.length - 1;
        var lastDone = -1; var nextI = -1;
        rail.forEach(function (r, i) { if (isPast(r.state)) lastDone = i; if (nextI < 0 && isNext(r.state)) nextI = i; });
        var line = $(".tl-trk-line", row);
        line.style.left = clampPct(xs[0]) + "%";
        line.style.width = Math.max(0, clampPct(xs[lastI]) - clampPct(xs[0])) + "%";
        var done = $(".tl-trk-done", row);
        var de = lastDone >= 0 ? xs[lastDone] : xs[0];
        done.style.left = clampPct(xs[0]) + "%";
        done.style.width = Math.max(0, clampPct(de) - clampPct(xs[0])) + "%";
        var run = $(".tl-trk-run", row);
        if (nextI >= 0 && ax.today <= 100 && xs[nextI] >= 0) {
          run.style.left = clampPct(ax.today) + "%";
          run.style.width = Math.max(0, clampPct(xs[nextI]) - clampPct(ax.today)) + "%";
          run.style.opacity = "1";
        } else run.style.opacity = "0";
        var tk = $(".tl-trk-today", row);
        tk.style.left = ax.today + "%";
        tk.style.opacity = ax.today < 0 || ax.today > 100 ? "0" : "1";
        var tw = $(".tl-trk", row).clientWidth || w;
        var shown = nudge(row, rail, xs, tw);
        $$(".tl-m", row).forEach(function (m) {
          var x = shown[Number(m.getAttribute("data-i"))];
          var real = xs[Number(m.getAttribute("data-i"))];
          m.style.left = x + "%";
          m.style.opacity = real < -0.5 || real > 100.5 ? "0" : "1";
        });
        var more = $(".tl-trk-more", row);
        if (xs[lastI] > 100.5) { more.textContent = K.fmtDay(rail[lastI].milestone.date); more.style.opacity = "1"; }
        else more.style.opacity = "0";
        placeLabels(row, rail, shown, tw, more.style.opacity === "1" ? tw - more.offsetWidth - 16 : tw, ax.today);
      });
      if (scrub) scrub.refresh();
      if (still) { host.getBoundingClientRect(); requestAnimationFrame(function () { host.removeAttribute("data-still"); }); }
    }

    build();

    /* Tips: a mark names itself (the scrubber takes over while it is out). */
    var tip = $(".tl-st-tip", host);
    function onMove(e) {
      var hr = host.getBoundingClientRect();
      var m = e.target.closest && e.target.closest(".tl-m");
      if (m && host.contains(m) && m.style.opacity !== "0" && !host.hasAttribute("data-scrub")) {
        var mr = m.getBoundingClientRect();
        tip.textContent = m.getAttribute("data-tip");
        tip.style.left = Math.min(Math.max(8, mr.left + mr.width / 2 - hr.left), hr.width - 8) + "px";
        tip.style.top = mr.top - hr.top - 8 + "px";
        tip.setAttribute("data-open", "true");
        return;
      }
      tip.removeAttribute("data-open");
    }
    function onLeave() { tip.removeAttribute("data-open"); }
    host.addEventListener("mousemove", onMove);
    host.addEventListener("mouseleave", onLeave);

    var lastW = 0;
    var ro = window.ResizeObserver ? new ResizeObserver(function () { var nw = host.clientWidth; if (Math.abs(nw - lastW) < 0.5) return; lastW = nw; place(true); }) : null;
    if (ro) ro.observe(host);

    inst.setRange = function (id) { if (id === inst.range) return; inst.range = id; place(false); };
    inst.rebuild = build;
    inst.destroy = function () { if (scrub) scrub.destroy(); if (ro) ro.disconnect(); host.removeEventListener("mousemove", onMove); host.removeEventListener("mouseleave", onLeave); host.innerHTML = ""; };
    return inst;
  }

  /* ════════════════════════════════════════════════════════════════════
   * Timeline: countdowns (default) and calendar
   * ════════════════════════════════════════════════════════════════════ */

  function summaryHTML() {
    var big = D.nextBigDay();
    var up = D.comingUp(1)[0];
    var off = d1.facts.projectsOffCourse().map(function (p) { return { projectId: p.id }; });
    var live = d1.facts.liveShares();
    var following = d1.facts.followingTotal();
    var cells = [];
    cells.push('<a class="tl-sum-cell tl-sum-cell--link" href="' + esc(K.href("plan", { project: big.project.id })) + '" data-to>' +
      '<span class="d1-label">Next big day</span>' +
      '<span class="tl-sum-v"><span class="d1-fig-m">' + esc(big.countdown.numeral) + '</span><span class="tl-sum-u">days</span></span>' +
      '<span class="tl-sum-s">' + esc(big.project.eventTitle + " · " + K.fmtDay(big.countdown.date)) + "</span></a>");
    if (up) cells.push('<a class="tl-sum-cell tl-sum-cell--link" href="' + esc(K.href("plan", { project: up.project.id })) + '" data-to>' +
      '<span class="d1-label">Next milestone</span>' +
      '<span class="tl-sum-v"><span class="d1-fig-m">' + esc(up.days) + '</span><span class="tl-sum-u">' + (up.days === 1 ? "day" : "days") + "</span></span>" +
      '<span class="tl-sum-s">' + esc(up.milestone.name + ", " + up.project.name) + "</span></a>");
    cells.push('<div class="tl-sum-cell">' +
      '<span class="d1-label">Off course</span>' +
      '<span class="tl-sum-v"><span class="d1-fig-m' + (off.length ? " d1-warn" : "") + '">' + off.length + '</span><span class="tl-sum-u">' + (off.length === 1 ? "project" : "projects") + "</span></span>" +
      '<span class="tl-sum-s">' + (off.length ? off.map(function (o) { return esc(D.project(o.projectId).name) + ' <span class="tl-sum-w">' + esc(D.standing(o.projectId).label.toLowerCase()) + "</span>"; }).join(", ") : "Every project is on track") + "</span></div>");
    cells.push('<div class="tl-sum-cell">' +
      '<span class="d1-label">Following along</span>' +
      '<span class="tl-sum-v"><span class="d1-fig-m">' + following + '</span><span class="tl-sum-u">guests</span></span>' +
      '<span class="tl-sum-s">' + esc("Across " + D.plural(live.length, "shared page") + ": " + live.map(function (p) { return p.name; }).join(", ")) + "</span></div>");
    return '<section class="tl-sum" aria-label="Timeline in numbers">' + cells.join("") + "</section>";
  }

  /* On a phone the four readouts become one line, so the first rail is in view. */
  function sumLineHTML() {
    var off = d1.facts.projectsOffCourse().length;
    var following = d1.facts.followingTotal();
    return '<p class="tl-sum-line"><span class="mono">' + esc(K.fmtDay(D.today())) + '</span><span class="tl-dot"></span>' +
      '<span class="' + (off ? "d1-warn" : "") + '"><span class="mono">' + off + "</span> off course</span>" + '<span class="tl-dot"></span>' +
      '<span><span class="mono">' + following + "</span> guests following</span></p>";
  }

  function wrappedHTML() {
    var w = D.wrappedProjects();
    if (!w.length) return "";
    return '<div class="tl-wrapped">' + w.map(function (p) {
      var mp = D.milestoneProgress(p);
      return '<a class="tl-wrapped-row" href="' + esc(K.href("plan", { project: p.id })) + '" data-to data-pc="' + p.colour + '">' +
        '<span class="d1-chip d1-chip--done">Wrapped</span><b>' + esc(p.name) + '</b><span class="mono">' + esc(K.fmtDay(p.date)) + "</span><span>" + esc(mp.label) + "</span>" + icon("chev", "tl-chev") + "</a>";
    }).join("") + "</div>";
  }

  function panelHead(mode) {
    var n = D.timelineOrder().length;
    if (mode === "calendar") {
      return '<div class="d1-grow"><h2 class="d1-h2" id="tl-panel-h">Calendar <span class="d1-fig-xs d1-muted">' + n + " projects</span></h2>" +
        '<p class="d1-sub">Every milestone by date, to see what lands in the same week. Point along the dates, or focus them and use the arrow keys.</p></div>';
    }
    return '<div class="d1-grow"><h2 class="d1-h2" id="tl-panel-h">Countdowns <span class="d1-fig-xs d1-muted">' + n + " projects</span></h2>" +
      '<p class="d1-sub">Soonest big day first, on one timeline. The line is today; point along the dates to see what falls near.</p></div>';
  }

  function modeSeg(mode) {
    return '<div class="d1-seg tl-mode" role="group" aria-label="Timeline view">' +
      '<button type="button" data-mode="timeline" aria-pressed="' + (mode !== "calendar") + '">' + icon("timeline") + "<span>Countdowns</span></button>" +
      '<button type="button" data-mode="calendar" aria-pressed="' + (mode === "calendar") + '">' + icon("calendar") + "<span>Calendar</span></button></div>";
  }

  function renderTimeline(host, ctx) {
    var mode = ctx.state === "calendar" ? "calendar" : "timeline";
    var phone = ctx.isPhone;
    if (!TL.range) TL.range = ctx.param("range", phone ? "quarter" : "half");
    var root = document.createElement("div");
    root.className = "d1-page tl";
    root.innerHTML =
      '<div class="d1-page-head tl-head"><div class="d1-grow"><h1 class="d1-h1">Timeline</h1>' +
        '<p class="d1-lede">' + esc("Your " + D.timelineOrder().length + " projects, soonest big day first. Today is " + K.fmtLong(D.today()).replace(/ \d{4}$/, "") + ".") + "</p></div>" +
        modeSeg(mode) + "</div>" +
      summaryHTML() + sumLineHTML() +
      '<section class="d1-panel tl-panel" aria-labelledby="tl-panel-h">' +
        '<div class="d1-panel-head tl-panel-head">' + panelHead(mode) + '<span class="tl-range"></span></div>' +
        '<div class="tl-lanes"></div>' +
      "</section>" + wrappedHTML();
    host.appendChild(root);

    var st = null;
    var box = $(".tl-lanes", root);
    function draw(m) {
      if (st) st.destroy();
      box.className = "tl-lanes";
      st = lanes(box, D.timelineOrder(), { variant: m === "calendar" ? "calendar" : "countdown", range: TL.range });
    }
    draw(mode);
    var rc = d1.stack.rangeControl(TL.range, function (id) {
      TL.range = id;
      st.setRange(id);
      K.announce("Showing " + d1.stack.RANGES.filter(function (r) { return r.id === id; })[0].aria.toLowerCase());
    });
    $(".tl-range", root).appendChild(rc);

    root.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("[data-mode]");
      if (!b) return;
      var to = b.getAttribute("data-mode");
      if (to === (K.state() === "calendar" ? "calendar" : "timeline")) return;
      d1.navigate(to);
    });

    var off = D.onChange(function () { if (st) st.rebuild(); });

    Lab.views.timeline._swap = function (next) {
      var m = next === "calendar" ? "calendar" : "timeline";
      $$("[data-mode]", root).forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-mode") === m)); });
      $(".tl-panel-head .d1-grow", root).outerHTML = panelHead(m);
      draw(m);
      if (!K.reducedMotion()) {
        box.setAttribute("data-swap", "true");
        box.getBoundingClientRect();
        requestAnimationFrame(function () { box.removeAttribute("data-swap"); });
      }
      K.announce(m === "calendar" ? "Calendar view" : "Countdowns view");
    };
    return function () { off(); if (st) st.destroy(); Lab.views.timeline._swap = null; };
  }

  /* The view's one main action: add a milestone, after picking the project. */
  var pickRelease = null;
  function closePicker(noFocus) {
    var m = $(".tl-pick"); if (!m) return;
    m.remove();
    document.removeEventListener("mousedown", pickOutside, true);
    if (pickRelease) { var r = pickRelease; pickRelease = null; r(!noFocus); }
  }
  function pickOutside(e) { var m = $(".tl-pick"); if (m && !m.contains(e.target)) closePicker(true); }
  function openPicker() {
    if ($(".tl-pick")) { closePicker(); return; }
    var opener = $(d1.isPhone() ? "#d1-phone-action button" : "#d1-action button") || document.activeElement;
    var menu = document.createElement("div");
    menu.className = "d1-menu tl-pick";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "Add a milestone to");
    menu.innerHTML = '<div class="d1-menu-label">Add a milestone to</div>' + D.timelineOrder().map(function (p) {
      return '<button type="button" class="d1-mi" role="menuitem" data-pick="' + esc(p.id) + '" data-pc="' + p.colour + '"><span class="d1-swatch"></span><span class="d1-mi-text"><span>' + esc(p.name) + '</span></span><span class="d1-fig-xs d1-muted">' + esc(K.fmtDay(p.date)) + "</span></button>";
    }).join("");
    document.body.appendChild(menu);
    var r = opener && opener.getBoundingClientRect ? opener.getBoundingClientRect() : { right: window.innerWidth - 16, bottom: 56 };
    menu.style.top = Math.round(r.bottom + 6) + "px";
    menu.style.left = Math.round(Math.max(8, Math.min(window.innerWidth - 248, r.right - 240))) + "px";
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("[data-pick]"); if (!b) return;
      var id = b.getAttribute("data-pick");
      closePicker(true);
      d1.navigate("edit", { project: id, add: "next" });
    });
    menu.addEventListener("keydown", function (e) {
      var items = $$(".d1-mi", menu); var i = items.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
      else if (e.key === "Home") { e.preventDefault(); items[0].focus(); }
      else if (e.key === "End") { e.preventDefault(); items[items.length - 1].focus(); }
    });
    pickRelease = K.trap(menu, { opener: opener, onClose: function () { closePicker(); } });
    setTimeout(function () { document.addEventListener("mousedown", pickOutside, true); });
  }

  Lab.views.timeline = {
    title: "Timeline",
    nav: "timeline",
    crumbs: function (ctx) { return [{ label: D.workspace().name, to: "home" }, { label: "Timeline" }]; },
    action: { label: "Add milestone", short: "Add", icon: "plus", key: "M", run: function () { openPicker(); } },
    render: renderTimeline,
    update: function (el, ctx) { if (Lab.views.timeline._swap) Lab.views.timeline._swap(ctx.state); }
  };

  /* ════════════════════════════════════════════════════════════════════
   * One plan: the coordinator's Master 4
   * ════════════════════════════════════════════════════════════════════ */

  function linkedTask(p, m) {
    if (m.taskId) return D.task(m.taskId);
    return D.tasks({ projectId: p.id }).filter(function (t) { return t.milestoneId === m.id; })[0] || null;
  }

  function taskLine(t, m) {
    if (!t) return "";
    var who = t.assignee ? D.person(t.assignee).name.split(" ")[0] : "No one yet";
    var same = m && t.title.toLowerCase() === String(m.name).toLowerCase();
    return (same ? "Linked task" : "Task: " + t.title) + " · " + D.columnName(t.status) + " · " + who;
  }

  function heroHTML(p, phone) {
    var cd = D.countdown(p); var st = D.standing(p); var mp = D.milestoneProgress(p); var bp = D.boardProgress(p.id);
    var sh = D.share(p); var late = D.lateTasks(p.id).length;
    var owner = D.person(p.owner);
    var team = p.team.map(function (id) { return D.person(id); });
    var on = d1.facts.othersOnline(p.team).length;
    var dateOnly = cd.dateLabel.replace(/^\S+ /, "");
    var unitA = cd.unit; var unitB = cd.noun;
    var readouts = [
      { k: "Milestones", v: mp.done + "<i>/" + mp.total + "</i>", s: "done", id: "ms" },
      { k: "Tasks", v: bp.done + "<i>/" + bp.total + "</i>", s: "done", id: "tasks", to: K.href("tasks", { project: p.id }) },
      { k: "Late", v: String(late), s: late ? D.plural(late, "task") + " late" : "nothing late", id: "late", warn: late > 0 },
      { k: "Following", v: String(sh.following), s: sh.live ? "get email updates" : "not shared yet", id: "fol" },
      { k: "Next email", v: sh.nextEmail ? K.fmtShort(sh.nextEmail) : "None", s: sh.nextEmail ? K.relative(sh.nextEmail) : "nothing scheduled", id: "mail", mono: true },
      { k: "Team", v: String(team.length), s: on ? (on === 1 ? "1 other online" : on + " others online") : "no one else online", id: "team" }
    ];
    return '<section class="tl-hero" data-pc="' + p.colour + '" aria-labelledby="tl-hero-h">' +
      '<div class="tl-hero-main">' +
        '<p class="tl-eyebrow"><span class="d1-swatch"></span><span>' + esc(KIND[p.kind] || cap(p.kind)) + '</span><span class="tl-dot"></span><span>Coordinated by ' + esc(owner.name) + "</span>" + (st.tone === "warn" ? standingHTML(st) : '<span class="tl-dot"></span><span>' + esc(st.label) + "</span>") + "</p>" +
        '<h1 class="tl-hero-name" id="tl-hero-h">' + esc(p.name) + "</h1>" +
        '<div class="tl-hero-cd" role="text" aria-label="' + esc(cd.sentence) + '">' +
          '<span class="tl-hero-num" aria-hidden="true">' + (cd.days > 0 ? d1.fig(cd.numeral) : esc(cd.numeral || "Done")) + "</span>" +
          '<span class="tl-hero-unit" aria-hidden="true"><span>' + esc(unitA) + "</span><span>" + esc(unitB) + "</span></span>" +
        "</div>" +
      "</div>" +
      '<div class="tl-hero-side">' +
        '<div class="tl-hero-day">' +
          '<span class="d1-label">' + esc(cap(cd.noun) + " · " + cd.weekday) + "</span>" +
          '<b class="tl-hero-date" id="tl-hero-date">' + esc(dateOnly) + "</b>" +
          '<span class="tl-hero-where">' + esc(cd.timeLabel + " · " + cd.place) + "</span>" +
        "</div>" +
        '<div class="tl-hero-reads">' + readouts.map(function (r) {
          var inner = '<span class="tl-read-k">' + esc(r.k) + '</span><span class="tl-hr-v' + (r.warn ? " d1-warn" : "") + (r.mono ? " is-date" : "") + '" data-r="' + r.id + '">' + r.v + '</span><span class="tl-hr-s" data-rs="' + r.id + '">' + esc(r.s) + "</span>";
          return r.to ? '<a class="tl-hr tl-hr--link" href="' + esc(r.to) + '" data-to>' + inner + "</a>" : '<span class="tl-hr">' + inner + "</span>";
        }).join("") + "</div>" +
        '<div class="tl-hero-acts">' +
          '<a class="d1-btn" href="' + esc(K.href("guest", { project: p.id })) + '" data-to>' + icon("user") + "<span>See it as a guest</span></a>" +
          (sh.live ? '<button type="button" class="d1-btn d1-btn--ghost tl-copy" data-copy="' + esc(sh.url) + '">' + icon("link") + "<span>Copy link</span></button>" : "") +
        "</div>" +
      "</div>" +
    "</section>";
  }

  function upRowHTML(p, r, opts) {
    var m = r.milestone; var t = linkedTask(p, m);
    var past = isPast(r.state);
    var tags = "";
    if (isNext(r.state)) tags += '<span class="rl-tag rl-tag--next">' + esc(r.status) + "</span>";
    if (r.state === "forYou") tags += '<span class="rl-tag rl-tag--fy">' + esc(r.status) + "</span>";
    if (r.state === "passed") tags += '<span class="d1-chip d1-chip--plain tl-passed">Deadline passed</span>';
    var sub = [];
    if (m.ownerNote || m.note) sub.push('<span class="tl-up-note">' + esc(m.ownerNote || m.note) + "</span>");
    if (m.forGuests === false) sub.push('<span class="tl-up-note">Only your team sees this</span>');
    var daysCell = past
      ? '<span class="tl-up-days is-past"><span class="tl-up-dw">' + (r.state === "passed" ? "Passed" : "Done") + "</span></span>"
      : '<span class="tl-up-days"><span class="d1-fig-m">' + (r.days === 0 ? "0" : esc(r.days)) + '</span><span class="tl-up-dw">' + (r.days === 1 ? "day" : "days") + "</span></span>";
    var when = past ? (m.doneOn ? "Done " + K.fmtShort(m.doneOn) : K.fmtShort(m.date)) : K.fmtDay(m.date) + (m.time ? " · " + D.format.time(m.time) : "");
    return '<li class="tl-up-li' + (opts && opts.fresh === m.id ? " is-fresh" : "") + '" data-mid="' + esc(m.id) + '"><button type="button" class="tl-up-row' + (past ? " is-past" : "") + (isNext(r.state) ? " is-next" : "") + '" data-edit="' + esc(m.id) + '" aria-label="' + esc("Edit " + m.name + ", " + K.fmtLong(m.date) + ", " + r.status) + '">' +
      daysCell +
      '<span class="tl-up-mark">' + R.markHTML(r.state, false) + "</span>" +
      '<span class="tl-up-body"><span class="tl-up-title"><b>' + esc(m.name) + "</b>" + tags + "</span>" + (sub.length ? '<span class="tl-up-sub">' + sub.join('<span class="tl-dot"></span>') + "</span>" : "") +
        (t ? '<span class="tl-up-sub"><span class="tl-up-task">' + icon("tasks") + esc(taskLine(t, m)) + "</span></span>" : "") + "</span>" +
      '<span class="tl-up-date mono">' + esc(when) + "</span>" +
      '<span class="tl-up-go" aria-hidden="true">' + icon("chev") + "</span>" +
    "</button></li>";
  }

  function upcomingHTML(p, opts) {
    var rail = D.rail(p);
    var ahead = rail.filter(function (r) { return !isPast(r.state); });
    var past = rail.filter(function (r) { return isPast(r.state); });
    var gone = D.cancelledMilestones(p);
    var showDone = opts && opts.showDone;
    return '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="tl-up-h">Coming up <span class="d1-fig-xs d1-muted">' + ahead.length + " to go</span></h2>" +
        '<p class="d1-sub">Everything still ahead, soonest first. Select one to edit it.</p></div></div>' +
      '<ol class="tl-up-list rl" aria-labelledby="tl-up-h">' + ahead.map(function (r) { return upRowHTML(p, r, opts); }).join("") + "</ol>" +
      (past.length ? '<div class="tl-fold">' +
        '<button type="button" class="tl-fold-btn" data-fold aria-expanded="' + !!showDone + '" aria-controls="tl-done-list">' +
          '<span class="tl-fold-sp"></span><span class="tl-up-mark rl">' + R.markHTML("done") + "</span><span><b>" + esc(D.plural(past.length, "milestone")) + " done</b></span>" +
          '<span class="tl-fold-t">' + (showDone ? "Hide" : "Show") + "</span>" + icon("chev", "tl-fold-chev") + "</button>" +
        '<ol class="tl-up-list tl-done-list rl" id="tl-done-list"' + (showDone ? "" : " hidden") + ">" + past.slice().reverse().map(function (r) { return upRowHTML(p, r, opts); }).join("") + "</ol></div>" : "") +
      (gone.length ? '<div class="tl-gone"><span class="d1-label">Not going ahead</span>' + gone.map(function (m) {
        return '<div class="tl-gone-row"><span class="tl-gone-mark" aria-hidden="true"></span><span class="tl-gone-name">' + esc(m.name) + '</span><span class="d1-chip d1-chip--plain">Not going ahead</span><span class="tl-gone-d mono">' + (m.date ? esc(K.fmtShort(m.date)) : "No date") + "</span></div>";
      }).join("") + "</div>" : "");
  }

  function shareHTML(p) {
    var sh = D.share(p);
    if (!sh.live) {
      return '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2">Sharing</h2><p class="d1-sub">Only your team can see this plan.</p></div><span class="d1-chip">Private</span></div>' +
        '<div class="tl-share-body"><p class="d1-small d1-soft">Share it and guests get a page of their own, with email updates as milestones get ticked off.</p>' +
        '<a class="d1-btn" href="' + esc(K.href("guest", { project: p.id })) + '" data-to>' + icon("user") + "<span>Preview the guest page</span></a></div>";
    }
    return '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2">Sharing</h2><p class="d1-sub">Guests follow this plan on a page of their own.</p></div><span class="d1-chip tl-live">Live</span></div>' +
      '<div class="tl-share-body">' +
        '<div class="tl-url"><span class="tl-url-t mono" title="' + esc(sh.url) + '">' + esc(shortUrl(sh.url)) + '</span><button type="button" class="d1-btn d1-btn--sm tl-copy" data-copy="' + esc(sh.url) + '" aria-label="Copy the guest link">' + icon("link") + "<span>Copy</span></button></div>" +
        '<div class="tl-share-grid">' +
          '<div class="tl-share-cell"><span class="d1-label">Following</span><span class="tl-share-v"><span class="d1-fig-l" id="tl-fol">' + d1.fig(sh.following) + '</span></span><span class="tl-share-s">' + esc(sh.followersText.replace(/^\d+ /, "")) + "</span></div>" +
          '<div class="tl-share-cell"><span class="d1-label">Next update email</span><span class="tl-share-v"><span class="d1-fig-m" id="tl-mail">' + esc(sh.nextEmail ? K.fmtShort(sh.nextEmail) : "None") + '</span></span><span class="tl-share-s" id="tl-mail-what">' + esc(sh.nextEmail ? sh.nextEmailWhat + " · " + K.relative(sh.nextEmail) : "No more emails are scheduled") + "</span></div>" +
        "</div>" +
        '<p class="tl-share-rule">Guests hear when you tick off a milestone, a week before anything they need to do, and a month, a week and a day before ' + esc(p.dayNoun) + ".</p>" +
        '<a class="d1-btn tl-share-guest" href="' + esc(K.href("guest", { project: p.id })) + '" data-to>' + icon("user") + "<span>See it as a guest</span>" + icon("arrow", "tl-arrow") + "</a>" +
      "</div>";
  }

  /* ── the editor: a strip under the rail, inside the Milestones panel ── */

  function editorHTML(p, m, mode, guestsN) {
    var isNew = mode === "add";
    var t = isNew ? null : linkedTask(p, m);
    var st = isNew ? "upcoming" : D.milestoneState(m, p);
    var tasks = D.tasks({ projectId: p.id });
    var canDone = !isNew && !m.final && !m.done;
    var shows = isNew ? true : m.forGuests !== false;
    var acts = !isNew && !!m.forYou;
    return '<form class="tl-ed-form" novalidate>' +
        '<div class="tl-ed-head"><span class="tl-ed-mark rl" aria-hidden="true">' + R.markHTML(isNew ? "upcoming" : st) + "</span>" +
          '<h3 class="d1-h3" id="tl-ed-h">' + (isNew ? "New milestone" : "Edit milestone") + "</h3>" +
          '<span class="tl-ed-ctx" id="tl-ed-ctx">' + esc(isNew ? "Between " + m.between : m.name) + "</span>" +
          '<button type="button" class="d1-iconbtn tl-ed-x" data-ed="cancel" aria-label="Cancel">' + icon("close") + "</button></div>" +
        '<div class="tl-ed-grid">' +
          '<label class="tl-field tl-field--name"><span class="tl-field-l">Name</span><input class="tl-input" name="name" autocomplete="off" value="' + esc(isNew ? "" : m.name) + '" placeholder="What happens, in a few words"></label>' +
          '<label class="tl-field tl-field--date"><span class="tl-field-l">Date</span><input class="tl-input mono" type="date" name="date" value="' + esc(m.date) + '"></label>' +
          '<label class="tl-field tl-field--time"><span class="tl-field-l">Time <span class="tl-opt">optional</span></span><input class="tl-input mono" type="time" name="time" value="' + esc(m.time || "") + '"></label>' +
          '<label class="tl-field tl-field--task"><span class="tl-field-l">Linked task</span><span class="tl-select"><select class="tl-input" name="task">' +
            '<option value="">No linked task</option>' + tasks.map(function (x) { return '<option value="' + esc(x.id) + '"' + (t && t.id === x.id ? " selected" : "") + ">" + esc(x.title + " · " + D.columnName(x.status)) + "</option>"; }).join("") +
          "</select>" + icon("updown", "tl-select-i") + "</span></label>" +
        "</div>" +
        '<p class="tl-ed-err" id="tl-ed-err" hidden>Give it a name so guests know what it is.</p>' +
        '<div class="tl-ed-row">' +
          '<div class="tl-switchrow"><span class="tl-switch-text"><b id="tl-ed-acts-l">Guests need to do this</b><span id="tl-ed-acts-s">They get a reminder a week before</span></span>' +
            '<button type="button" class="tl-switch" role="switch" data-sw="forYou" aria-labelledby="tl-ed-acts-l" aria-describedby="tl-ed-acts-s" aria-checked="' + acts + '"><span></span></button></div>' +
          '<div class="tl-switchrow"><span class="tl-switch-text"><b id="tl-ed-guests-l">Show on the guest page</b><span id="tl-ed-guests-s">' + esc(guestsN ? "Seen by " + guestsN : "Seen once you share the page") + "</span></span>" +
            '<button type="button" class="tl-switch" role="switch" data-sw="forGuests" aria-labelledby="tl-ed-guests-l" aria-describedby="tl-ed-guests-s" aria-checked="' + shows + '"><span></span></button></div>' +
          '<span class="tl-date-hint" id="tl-ed-when">' + esc(K.fmtDay(m.date) + " · " + K.relative(m.date)) + "</span>" +
          '<div class="tl-ed-foot">' +
            (canDone ? '<button type="button" class="d1-btn d1-btn--ghost d1-btn--sm" data-ed="done">' + icon("check") + "<span>Mark done</span></button>" : "") +
            '<span class="d1-kbd tl-ed-kbd">Esc</span>' +
            '<button type="button" class="d1-btn d1-btn--sm" data-ed="cancel">Cancel</button>' +
            '<button type="submit" class="d1-btn d1-btn--main d1-btn--sm">' + (isNew ? "Add milestone" : "Save") + "</button>" +
          "</div>" +
        "</div>" +
      "</form>";
  }

  function renderPlan(host, ctx) {
    var p = D.project(pid(ctx));
    var phone = ctx.isPhone;
    var root = document.createElement("div");
    root.className = "d1-page tl-plan" + (phone ? " is-phone" : "");
    var S = { showDone: false, editing: null, fresh: null };
    root.innerHTML = heroHTML(p, phone) +
      '<section class="d1-panel tl-railp" aria-labelledby="tl-rail-h">' +
        '<div class="d1-panel-head"><div class="d1-grow"><h2 class="d1-h2" id="tl-rail-h">Milestones <span class="d1-fig-xs d1-muted" id="tl-ms-n">' + esc(D.milestoneProgress(p).label) + "</span></h2>" +
          '<p class="d1-sub">' + (phone ? "Tap one to edit it." : "Select a milestone to edit it, or point between two to add one. Arrow keys move along the line.") + "</p></div></div>" +
        '<div class="tl-railwrap"><div class="tl-rail"></div></div>' +
      "</section>" +
      '<div class="tl-lower">' +
        (phone ? "" : '<section class="d1-panel tl-up" aria-labelledby="tl-up-h"></section>') +
        '<section class="d1-panel tl-share" aria-label="Sharing">' + shareHTML(p) + "</section>" +
        (phone ? '<section class="d1-panel tl-up tl-up--phone" aria-label="Not going ahead"></section>' : "") +
      "</div>";
    host.appendChild(root);

    var railEl = $(".tl-rail", root);
    var wrap = $(".tl-railwrap", root);
    var railOpts = phone
      ? { size: "full", orientation: "vertical", interactive: true, insert: true, showToday: true, onSelect: onSelect, onInsert: onInsert, label: p.eventTitle + " milestones" }
      : { size: "full", interactive: true, insert: true, showToday: true, onSelect: onSelect, onInsert: onInsert, label: p.eventTitle + " milestones" };
    var rail = R.render(railEl, p, railOpts);

    function drawUp() {
      var up = $(".tl-up", root);
      if (!up) return;
      if (phone) {
        var gone = D.cancelledMilestones(p);
        up.hidden = !gone.length;
        up.innerHTML = gone.length ? '<div class="tl-gone tl-gone--solo"><span class="d1-label">Not going ahead</span>' + gone.map(function (m) {
          return '<div class="tl-gone-row"><span class="tl-gone-mark" aria-hidden="true"></span><span class="tl-gone-name">' + esc(m.name) + '</span><span class="tl-gone-d mono">' + (m.date ? esc(K.fmtShort(m.date)) : "No date") + "</span></div>";
        }).join("") + "</div>" : "";
        return;
      }
      up.innerHTML = upcomingHTML(p, { showDone: S.showDone, fresh: S.fresh });
    }
    drawUp();

    /* ── the rail's labels: every milestone named at any desk width ──
       Master 4 drops labels when two would touch. Here every label is as wide as the
       space between marks less 8px, two lines; where two still touch, the one lower in
       Master 4's order (the big day, Next, For guests, the first) moves above the line. */
    function relabel() {
      if (phone) return;
      var items = $$(".rl-item", railEl);
      var ms = rail.model.ms;
      if (items.length < 2 || !ms.length) return;
      var spacing = items[1].offsetLeft - items[0].offsetLeft;
      var lw = Math.max(64, Math.floor(spacing - 8));
      var last = items.length - 1;
      $$(".rl-label", railEl).forEach(function (l) { l.parentNode.removeChild(l); });
      $$(".rl-flag", railEl).forEach(function (f) { f.textContent = f.textContent.split(" · ")[0]; f.style.left = "50%"; f.style.right = "auto"; f.style.transform = "translateX(-50%)"; });
      var rank = function (x) { return x.isFinal ? 0 : x.isNext ? 1 : x.forYou && !x.done ? 2 : x.i === 0 ? 3 : 4; };
      /* Measure labels and flags from layout offsets in one frame, so an entering
         transform never skews the arithmetic. */
      var liX = function (li) { return li.offsetLeft; };
      var labs = items.map(function (li, i) {
        var x = ms[Number(li.getAttribute("data-i"))];
        var tip = $(".rl-tip", li); if (tip) tip.parentNode.removeChild(tip);
        var el = document.createElement("span");
        var strong = x.isNext || x.isFinal || (x.forYou && !x.done);
        el.className = "rl-label tl-plab" + (x.done && !x.isFinal ? " rl-label--done" : "") + (strong ? " rl-label--strong" : "");
        el.setAttribute("aria-hidden", "true");
        el.style.maxWidth = lw + "px";
        el.innerHTML = '<span class="rl-title">' + esc(x.title) + '</span><span class="rl-date">' + esc(R.fmt.dm(x.t) + (x.state === "passed" ? " · Deadline passed" : "")) + "</span>";
        li.appendChild(el);
        var w = el.offsetWidth;
        var a = i === 0 ? "left" : i === last ? "right" : "center";
        var off = a === "left" ? 0 : a === "right" ? 28 - w : 14 - w / 2;
        el.style.left = off + "px";
        el.style.textAlign = a;
        var lx = liX(li);
        return { el: el, li: li, lx: lx, x: x, a: lx + off, b: lx + off + w, rank: rank(x), up: false };
      });
      var below = labs.slice();
      for (var k = 0; k < below.length - 1; k++) {
        var L = below[k], M = below[k + 1];
        if (L.b + 16 <= M.a) continue;
        var go = L.rank < M.rank ? M : M.rank < L.rank ? L : M;
        go.up = true;
        below.splice(below.indexOf(go), 1);
        k = Math.max(-1, k - 2);
      }
      /* Above the line: one line, in the flag row when it is free, else a tier higher. */
      var flags = $$(".rl-flag", railEl).map(function (f) { var li = f.closest(".rl-item"); var a = (li ? li.offsetLeft : 0) + f.offsetLeft - f.offsetWidth / 2; return [a, a + f.offsetWidth, 0]; });
      var taken = flags.slice();
      var anyHigh = false;
      labs.filter(function (L) { return L.up; }).forEach(function (L) {
        L.el.classList.add("is-above");
        var w = L.el.offsetWidth;
        var cx = L.lx + 14;
        var place = null;
        for (var tier = 0; tier < 2 && !place; tier++) {
          var tries = [cx - w / 2, L.lx, L.lx + 28 - w];
          for (var t = 0; t < tries.length && !place; t++) {
            var a = Math.max(0, Math.min(railEl.clientWidth - w, tries[t])); var b = a + w;
            var clear = taken.every(function (iv) { return iv[2] !== tier || b + 10 <= iv[0] || a >= iv[1] + 10; });
            if (clear) place = { a: a, tier: tier };
          }
        }
        if (!place) place = { a: Math.max(0, cx - w / 2), tier: 1 };
        taken.push([place.a, place.a + w, place.tier]);
        L.el.style.left = place.a - L.lx + "px";
        L.el.style.textAlign = "left";
        L.el.classList.toggle("is-high", place.tier === 1);
        if (place.tier === 1) anyHigh = true;
      });
      wrap.classList.toggle("has-high", anyHigh);
    }
    var relabelObs = window.MutationObserver ? new MutationObserver(function () { relabel(); if (ed && S.editing) placeEditor(); }) : null;
    if (relabelObs) relabelObs.observe(railEl, { childList: true });
    relabel();

    /* ── the editor: a strip that grows under the rail, with a stem to its mark ── */
    var ed = null, edRelease = null, edOutside = null, edBox = null, stem = null;

    function anchorX(i, gapAfter) {
      var items = $$(".rl-item", railEl);
      if (gapAfter != null) {
        var ins = $('.rl-insert[data-after="' + gapAfter + '"]', railEl);
        if (ins) return railEl.offsetLeft + ins.offsetLeft + ins.offsetWidth / 2;
        var a = items.filter(function (x) { return x.getAttribute("data-i") === String(gapAfter); })[0];
        var b = items.filter(function (x) { return x.getAttribute("data-i") === String(gapAfter + 1); })[0];
        if (a && b) return railEl.offsetLeft + (a.offsetLeft + b.offsetLeft) / 2 + 14;
      }
      var li = items.filter(function (x) { return x.getAttribute("data-i") === String(i); })[0];
      return li ? railEl.offsetLeft + li.offsetLeft + li.offsetWidth / 2 : wrap.clientWidth / 2;
    }

    /* The stem runs from under the mark (or its label, so it never crosses words) to the strip. */
    function placeEditor() {
      if (!ed || phone || !S.editing) return;
      S.editing.x = S.editing.mode === "add" ? anchorX(null, S.editing.after) : anchorX(idxOf(S.editing.id));
      var x = S.editing.x;
      var top = railEl.offsetTop + 60;
      if (S.editing.mode !== "add") {
        var ix = idxOf(S.editing.id);
        var li = ix != null ? $('.rl-item[data-i="' + ix + '"]', railEl) : null;
        var lab = li ? $(".tl-plab:not(.is-above)", li) : null;
        if (lab) top = railEl.offsetTop + lab.offsetTop + lab.offsetHeight + 6;
      }
      if (!stem) { stem = document.createElement("span"); stem.className = "tl-ed-stem"; stem.setAttribute("aria-hidden", "true"); wrap.appendChild(stem); }
      stem.style.left = x + "px";
      stem.style.top = top + "px";
      $(".tl-ed-caret", edBox).style.left = x + "px";
      /* A month name the stem passes keeps its own ground, so the stem runs behind the word. */
      var wr = wrap.getBoundingClientRect();
      $$(".rl-month", railEl).forEach(function (mo) {
        var r = mo.getBoundingClientRect();
        mo.classList.toggle("is-stemmed", x >= r.left - wr.left - 4 && x <= r.right - wr.left + 4);
      });
    }

    function growBox(box, open, done) {
      var still = reduced();
      if (still) { box.style.height = open ? "auto" : "0px"; if (done) done(); return; }
      var from = open ? 0 : box.offsetHeight; var to = open ? box.scrollHeight : 0;
      box.style.height = from + "px";
      box.getBoundingClientRect();
      box.style.height = to + "px";
      var fin = false;
      var end = function () { if (fin) return; fin = true; if (open && box.style.height !== "0px") box.style.height = "auto"; if (done) done(); };
      box.addEventListener("transitionend", function te(e) { if (e.target !== box || e.propertyName !== "height") return; box.removeEventListener("transitionend", te); end(); });
      setTimeout(end, 320);
    }

    function closeEditor(opts) {
      opts = opts || {};
      if (!ed) return;
      var was = S.editing;
      var node = ed; var box = edBox;
      ed = null; edBox = null; S.editing = null;
      if (edOutside) document.removeEventListener("mousedown", edOutside, true);
      edOutside = null;
      var rel = edRelease; edRelease = null;
      if (rel) rel(false);
      if (stem) { stem.parentNode.removeChild(stem); stem = null; }
      $$(".rl-month.is-stemmed", railEl).forEach(function (mo) { mo.classList.toggle("is-stemmed", false); });
      if (phone) {
        node.setAttribute("data-closing", "true");
        setTimeout(function () { if (node.parentNode) node.parentNode.removeChild(node); }, reduced() ? 0 : 140);
        var scrim = $(".tl-ed-scrim", ctx.main); if (scrim) scrim.parentNode.removeChild(scrim);
      } else {
        box.setAttribute("data-closing", "true");
        growBox(box, false, function () { if (box.parentNode) box.parentNode.removeChild(box); });
      }
      rail.update(null, { selected: null, insertShown: null });
      if (ctx.top.demote) ctx.top.demote(false);
      if (K.state() === "edit") K.setState("plan");
      if (opts.focus !== false && was) {
        var target = was.focusId ? idxOf(was.focusId) : was.mode === "add" ? null : idxOf(was.id);
        var hit = target != null ? $('.rl-hit[data-i="' + target + '"]', railEl) : $('.rl-insert[data-after="' + was.after + '"]', railEl);
        if (hit) hit.focus();
      }
    }

    function idxOf(id) {
      var ms = rail.model.ms;
      for (var i = 0; i < ms.length; i++) if (ms[i].m.id === id) return i;
      return null;
    }

    function openEditor(spec) {
      /* spec: { mode: 'edit', id } or { mode: 'add', after: index } */
      if (ed) closeEditor({ focus: false });
      var ms = rail.model.ms;
      var m;
      if (spec.mode === "add") {
        var a = ms[spec.after].m; var b = ms[spec.after + 1] ? ms[spec.after + 1].m : null;
        var span = b ? D.daysBetween(a.date, b.date) : 14;
        var mid = D.addDays(a.date, Math.max(1, Math.round(span / 2)));
        if (mid < D.today()) mid = D.addDays(D.today(), 7);
        m = { id: null, name: "", date: mid, forGuests: true, between: a.name + (b ? " and " + b.name : "") };
        S.editing = { mode: "add", after: spec.after, x: 0, a: a.id };
      } else {
        m = D.milestone(p, spec.id);
        if (!m) return;
        S.editing = { mode: "edit", id: m.id, x: 0 };
      }
      var sh = D.share(p);
      var opener = document.activeElement;
      rail.update(null, spec.mode === "add" ? { selected: null, insertShown: ms[spec.after].m.id } : { selected: m.id, insertShown: null });
      ed = document.createElement("div");
      ed.className = "tl-ed" + (phone ? " tl-ed--sheet" : " tl-ed--strip");
      ed.setAttribute("role", phone ? "dialog" : "group");
      ed.setAttribute("aria-labelledby", "tl-ed-h");
      ed.innerHTML = editorHTML(p, m, spec.mode, sh.live ? sh.followersText.replace(/ get email updates$/, "").replace(/ gets email updates$/, "") : 0);
      if (phone) {
        var scrim = document.createElement("div"); scrim.className = "tl-ed-scrim"; ctx.main.appendChild(scrim);
        scrim.addEventListener("click", function () { closeEditor(); });
        ctx.main.appendChild(ed);
      } else {
        edBox = document.createElement("div");
        edBox.className = "tl-edbox";
        edBox.innerHTML = '<span class="tl-ed-caret" aria-hidden="true"></span>';
        edBox.appendChild(ed);
        edBox.style.height = "0px";
        wrap.parentNode.insertBefore(edBox, wrap.nextSibling);
        placeEditor();
        growBox(edBox, true);
      }
      if (K.state() !== "edit") K.setState("edit");
      if (ctx.top.demote) ctx.top.demote(true);
      wireEditor(m, spec);
      edRelease = K.trap(ed, { opener: opener, onClose: function () { closeEditor(); }, initial: $('input[name="name"]', ed) });
      edOutside = function (e) {
        if (!ed || ed.contains(e.target)) return;
        if (e.target.closest && (e.target.closest(".rl-hit") || e.target.closest(".rl-insert") || e.target.closest(".rl-vinsert") || e.target.closest("[data-edit]") || e.target.closest(".tl-plab"))) return;
        closeEditor({ focus: false });
      };
      setTimeout(function () { if (edOutside) document.addEventListener("mousedown", edOutside, true); });
      if (!phone) {
        /* Bring the whole strip into view once it has its height. */
        var target = edBox.scrollHeight;
        var vr = ctx.sheet.getBoundingClientRect(); var br = edBox.getBoundingClientRect();
        var over = br.top + target - (vr.bottom - 16);
        if (over > 0) ctx.sheet.scrollTo({ top: ctx.sheet.scrollTop + over, behavior: reduced() ? "auto" : "smooth" });
      }
    }

    function wireEditor(m, spec) {
      var form = $("form", ed);
      var name = $('input[name="name"]', ed);
      var date = $('input[name="date"]', ed);
      var time = $('input[name="time"]', ed);
      var swActs = $('[data-sw="forYou"]', ed);
      var swShow = $('[data-sw="forGuests"]', ed);
      var when = $("#tl-ed-when", ed);
      date.addEventListener("input", function () { if (date.value) when.textContent = K.fmtDay(date.value) + " · " + K.relative(date.value); });
      /* Guests can only act on what they can see: the two switches keep each other honest. */
      swActs.addEventListener("click", function () {
        var on = swActs.getAttribute("aria-checked") !== "true";
        swActs.setAttribute("aria-checked", String(on));
        if (on) swShow.setAttribute("aria-checked", "true");
      });
      swShow.addEventListener("click", function () {
        var on = swShow.getAttribute("aria-checked") !== "true";
        swShow.setAttribute("aria-checked", String(on));
        if (!on) swActs.setAttribute("aria-checked", "false");
      });
      name.addEventListener("input", function () { $("#tl-ed-err", ed).hidden = true; name.removeAttribute("aria-invalid"); });
      ed.addEventListener("click", function (e) {
        var b = e.target.closest && e.target.closest("[data-ed]");
        if (!b) return;
        var what = b.getAttribute("data-ed");
        if (what === "cancel") closeEditor();
        if (what === "done") {
          var before = snapshot();
          var id = m.id;
          S.pending = { before: before, id: id };
          closeEditor({ focus: false });
          D.setMilestone(p.id, id, { done: true });
          K.announce("Marked done: " + m.name + ". " + D.milestoneProgress(p).label + ".");
          var ix = idxOf(id); var hit = ix != null ? $('.rl-hit[data-i="' + ix + '"]', railEl) : null; if (hit) hit.focus();
        }
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var nm = name.value.trim();
        if (!nm) { $("#tl-ed-err", ed).hidden = false; name.setAttribute("aria-invalid", "true"); name.setAttribute("aria-describedby", "tl-ed-err"); name.focus(); return; }
        var dt = date.value || m.date;
        var patch = { name: nm, date: dt, forGuests: swShow.getAttribute("aria-checked") === "true", forYou: swActs.getAttribute("aria-checked") === "true", time: time.value || null };
        var tv = $('select[name="task"]', ed).value;
        var before = snapshot();
        if (spec.mode === "add") {
          if (tv) patch.taskId = tv;
          if (!patch.time) delete patch.time;
          S.pending = { before: before, adding: true };
          closeEditor({ focus: false });
          var added = D.addMilestone(p.id, patch);
          S.fresh = added.id;
          K.announce("Added " + nm + " on " + K.fmtDay(dt) + ". " + D.milestoneProgress(p).label + ".");
          var ix = idxOf(added.id); var hit = ix != null ? $('.rl-hit[data-i="' + ix + '"]', railEl) : null; if (hit) hit.focus();
        } else {
          patch.taskId = tv || undefined;
          var moved = dt !== m.date;
          S.pending = { before: before };
          var id = m.id;
          closeEditor({ focus: false });
          D.setMilestone(p.id, id, patch);
          K.announce("Saved " + nm + (moved ? ", now " + K.fmtDay(dt) : "") + ". " + D.countdown(p).sentence);
          var ix2 = idxOf(id); var hit2 = ix2 != null ? $('.rl-hit[data-i="' + ix2 + '"]', railEl) : null; if (hit2) hit2.focus();
        }
      });
    }

    /* ── neighbours make room: remember where every mark was, then glide ── */
    function snapshot() {
      var map = {};
      if (phone) return map;
      var ms = rail.model.ms;
      $$(".rl-item", railEl).forEach(function (li) { var x = ms[Number(li.getAttribute("data-i"))]; if (x) map[x.m.id] = li.offsetLeft; });
      $$(".rl-track, .rl-done", railEl).forEach(function (n) { map["#" + n.className] = { l: n.offsetLeft, w: n.offsetWidth }; });
      return map;
    }
    function glide(before, freshId) {
      if (phone || reduced() || !before) return;
      var ms = rail.model.ms;
      var moves = [];
      $$(".rl-item", railEl).forEach(function (li) {
        var x = ms[Number(li.getAttribute("data-i"))]; if (!x) return;
        var id = x.m.id;
        if (id === freshId) { li.style.transition = "none"; li.style.transform = "translateY(-22px)"; li.style.opacity = "0"; moves.push(li); return; }
        if (!(id in before)) return;
        var dx = before[id] - li.offsetLeft;
        if (Math.abs(dx) < 0.5) return;
        li.style.transition = "none"; li.style.transform = "translateX(" + dx + "px)"; moves.push(li);
      });
      $$(".rl-track, .rl-done", railEl).forEach(function (n) {
        var b = before["#" + n.className]; if (!b) return;
        var nl = n.offsetLeft, nw = n.offsetWidth;
        if (Math.abs(b.l - nl) < 0.5 && Math.abs(b.w - nw) < 0.5) return;
        n.style.transition = "none"; n.style.transformOrigin = "left center";
        n.style.transform = "translateX(" + (b.l - nl) + "px) scaleX(" + (nw ? b.w / nw : 1) + ")";
        moves.push(n);
      });
      var months = $(".rl-months", railEl);
      if (months) { months.style.transition = "none"; months.style.opacity = "0"; moves.push(months); }
      railEl.getBoundingClientRect();
      requestAnimationFrame(function () {
        moves.forEach(function (n) {
          n.style.transition = "transform var(--dur-4) var(--ease-out), opacity var(--dur-4) var(--ease-out)";
          n.style.transform = ""; n.style.opacity = "";
        });
      });
    }

    /* ── refresh every derived number when the world changes ── */
    function refresh() {
      var cd = D.countdown(p); var mp = D.milestoneProgress(p); var bp = D.boardProgress(p.id); var sh = D.share(p);
      var num = $(".tl-hero-num .d1-tick", root);
      if (num) d1.tickTo(num, cd.numeral);
      $("#tl-hero-date", root).textContent = cd.dateLabel.replace(/^\S+ /, "");
      $(".tl-hero-day .d1-label", root).textContent = cap(cd.noun) + " · " + cd.weekday;
      $(".tl-hero-cd", root).setAttribute("aria-label", cd.sentence);
      var set = function (id, html, sub) { var v = $('[data-r="' + id + '"]', root); if (v) v.innerHTML = html; var s = $('[data-rs="' + id + '"]', root); if (s && sub != null) s.textContent = sub; };
      set("ms", mp.done + "<i>/" + mp.total + "</i>");
      set("tasks", bp.done + "<i>/" + bp.total + "</i>");
      set("mail", sh.nextEmail ? esc(K.fmtShort(sh.nextEmail)) : "None", sh.nextEmail ? K.relative(sh.nextEmail) : "nothing scheduled");
      $("#tl-ms-n", root).textContent = mp.label;
      var mail = $("#tl-mail", root); if (mail) mail.textContent = sh.nextEmail ? K.fmtShort(sh.nextEmail) : "None";
      var mw = $("#tl-mail-what", root); if (mw) mw.textContent = sh.nextEmail ? sh.nextEmailWhat + " · " + K.relative(sh.nextEmail) : "No more emails are scheduled";
      var pend = S.pending; S.pending = null;
      rail.update(p, { selected: null, insertShown: null });
      /* The world tells us after the fact; the new milestone is the one the snapshot never saw. */
      if (pend && pend.adding && Object.keys(pend.before).length) {
        var seen = pend.before;
        var nu = rail.model.ms.filter(function (x) { return !(x.m.id in seen); })[0];
        if (nu) S.fresh = nu.m.id;
      }
      if (pend) glide(pend.before, pend.adding ? S.fresh : null);
      drawUp();
      if (S.fresh) { var fresh = S.fresh; setTimeout(function () { var li = $('.tl-up-li[data-mid="' + fresh + '"]', root); if (li) li.classList.remove("is-fresh"); if (S.fresh === fresh) S.fresh = null; }, 1200); }
    }
    var off = D.onChange(function (what) { if (!what || what.projectId === p.id || what.kind !== "milestone") refresh(); });

    function onSelect(m) { openEditor({ mode: "edit", id: m.id }); }
    function onInsert(after) { openEditor({ mode: "add", after: idxOf(after.id) }); }

    /* Clicks in the page: Coming up rows open the editor, the fold, copying the link. */
    function onClick(e) {
      var row = e.target.closest && e.target.closest("[data-edit]");
      if (row && root.contains(row)) { openEditor({ mode: "edit", id: row.getAttribute("data-edit") }); return; }
      var fold = e.target.closest && e.target.closest("[data-fold]");
      if (fold) {
        S.showDone = !S.showDone;
        fold.setAttribute("aria-expanded", String(S.showDone));
        $(".tl-fold-t", fold).textContent = S.showDone ? "Hide" : "Show";
        $("#tl-done-list", root).hidden = !S.showDone;
        return;
      }
      var cp = e.target.closest && e.target.closest("[data-copy]");
      if (cp) {
        var url = cp.getAttribute("data-copy");
        var done = function () { var t = $("span", cp); if (t) { var was = t.textContent; t.textContent = "Copied"; setTimeout(function () { t.textContent = was; }, 1600); } K.announce("Guest link copied"); };
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, done); else done(); } catch (err) { done(); }
      }
    }
    root.addEventListener("click", onClick);

    var ro = window.ResizeObserver && !phone ? new ResizeObserver(function () { if (ed && S.editing) placeEditor(); }) : null;
    if (ro) ro.observe(wrap);

    function syncState(state) {
      if (state === "edit" && !ed) {
        var addAt = ctx.param("add", "");
        var ms = rail.model.ms;
        if (addAt) {
          var nx = ms.findIndex ? ms.findIndex(function (x) { return x.isNext; }) : -1;
          var after = nx >= 0 && nx < ms.length - 1 ? nx : Math.max(0, ms.length - 2);
          openEditor({ mode: "add", after: after });
        } else {
          var want = ctx.param("milestone", "");
          var target = want && D.milestone(p, want) ? want : (D.nextMilestone(p) || ms[0].m).id;
          openEditor({ mode: "edit", id: target });
        }
      } else if (state === "plan" && ed) closeEditor({ focus: false });
    }
    Lab.views.plan._sync = syncState;
    Lab.views.plan._add = function () {
      var ms = rail.model.ms;
      var nx = -1; ms.forEach(function (x, i) { if (nx < 0 && x.isNext) nx = i; });
      openEditor({ mode: "add", after: nx >= 0 && nx < ms.length - 1 ? nx : Math.max(0, ms.length - 2) });
    };
    if (ctx.state === "edit") requestAnimationFrame(function () { syncState("edit"); });

    return function () {
      off();
      root.removeEventListener("click", onClick);
      if (ro) ro.disconnect();
      if (relabelObs) relabelObs.disconnect();
      if (ed) { if (edOutside) document.removeEventListener("mousedown", edOutside, true); if (edRelease) edRelease(false); if (ed.parentNode) ed.parentNode.removeChild(ed); if (edBox && edBox.parentNode) edBox.parentNode.removeChild(edBox); ed = null; }
      if (stem && stem.parentNode) stem.parentNode.removeChild(stem);
      var scrim = $(".tl-ed-scrim", ctx.main); if (scrim) scrim.remove();
      rail.destroy();
      Lab.views.plan._sync = null; Lab.views.plan._add = null;
    };
  }

  Lab.views.plan = {
    title: function (ctx) { return D.project(pid(ctx)).name; },
    nav: function (ctx) { return D.pinned().some(function (p) { return p.id === pid(ctx); }) ? "pin-" + pid(ctx) : "timeline"; },
    crumbs: function (ctx) { var p = D.project(pid(ctx)); return [{ label: D.workspace().name, to: "home" }, { label: "Timeline", to: "timeline" }, { label: p.name }]; },
    action: { label: "Add milestone", short: "Add", icon: "plus", key: "M", run: function () { if (Lab.views.plan._add) Lab.views.plan._add(); } },
    render: renderPlan,
    update: function (el, ctx) { if (Lab.views.plan._sync) Lab.views.plan._sync(ctx.state); }
  };

  /* ════════════════════════════════════════════════════════════════════
   * Guest: Master 4's own page, under a slim bar
   * ════════════════════════════════════════════════════════════════════ */

  Lab.views.guest = {
    title: function (ctx) { return D.project(pid(ctx)).eventTitle + " · Guest view"; },
    nav: function (ctx) { return Lab.views.plan.nav(ctx); },
    chrome: "none",
    render: function (host, ctx) {
      var p = D.project(pid(ctx));
      var sh = D.share(p);
      var w = document.createElement("div");
      w.className = "tl-guest";
      var who = sh.live ? (sh.following ? p.name + "’s " + D.plural(sh.following, "guest") + " see" : "Guests see") : "Guests will see";
      w.innerHTML =
        '<div class="tl-gbar" data-ground="floor" role="region" aria-label="Guest view">' +
          '<span class="tl-gbar-tag">' + icon("user") + "<b>Guest view</b></span>" +
          '<span class="tl-gbar-text">' + esc(who + " this page" + (sh.live ? " at " : ", once you share it.")) + (sh.live ? '<span class="mono">' + esc(shortUrl(sh.url)) + "</span>" : "") + "</span>" +
          '<span class="d1-grow"></span>' +
          '<span class="d1-today tl-gbar-today"><span>Today</span><span class="d1-today-sep"></span><b>' + esc(K.fmtDay(D.today())) + "</b></span>" +
          '<span class="tl-gbar-kbd"><span class="d1-kbd">Esc</span></span>' +
          '<a class="d1-btn d1-btn--sm tl-gbar-back" href="' + esc(K.href("plan", { project: p.id })) + '" data-to>' + icon("arrow", "tl-back-i") + "<span>Back to editing</span></a>" +
        "</div>" +
        '<div class="tl-gbox"></div>';
      host.appendChild(w);
      var g = Lab.m4.renderGuest($(".tl-gbox", w), p, { theme: K.theme() });
      var offEsc = K.onEscape(function () { d1.navigate("plan", { project: p.id }); });
      var offTheme = K.onTheme(function (t) { if (g && g.update) g.update(p, { theme: t }); });
      return function () { offEsc(); if (offTheme) offTheme(); if (g && g.destroy) g.destroy(); };
    }
  };
})();
