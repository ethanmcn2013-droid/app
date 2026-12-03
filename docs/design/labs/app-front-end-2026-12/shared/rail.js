/*
 * Lab.rail: Master 4's milestone rail as one shared component.
 *
 * Ported from reference/master4/M4-Core.dc.html (the stage timeline and the phone
 * list). The marks, their meaning, the done stretch, the label maths and the
 * folding rules are Master 4's own; only the colours are re-pointed at the lab's
 * token roles (see rail.css), so the rail sits on any direction's ground.
 *
 *   var rail = Lab.rail.render(el, project, {
 *     size: 'full' | 'compact' | 'mini',
 *     labels: 'all' | 'key' | 'none',
 *     orientation: 'horizontal' | 'vertical',
 *     showToday, interactive, onSelect(milestone), insert, onInsert(after, before),
 *     animate: 'draw' | 'none', ...
 *   });
 *   rail.update(project, options); rail.destroy();
 *
 * Every state comes from Lab.derive.milestoneState(milestone, project) when it
 * exists. The fallback rule below is a copy of Master 4's, for the specimen only.
 * Classic script, no modules, no network.
 */
(function () {
  "use strict";

  var Lab = (window.Lab = window.Lab || {});

  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var DY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  var DAY = 86400000;
  var FAMILY = 'Geist, ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif';

  /* ── dates (UTC day numbers, so a calendar day never slips) ───────── */

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function parseDay(str) {
    var a = String(str).slice(0, 10).split("-").map(Number);
    return Date.UTC(a[0], (a[1] || 1) - 1, a[2] || 1);
  }
  function parts(t) { var d = new Date(t); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), w: d.getUTCDay() }; }
  function isoOf(t) { var p = parts(t); return p.y + "-" + pad(p.m + 1) + "-" + pad(p.d); }
  var fmt = {
    long: function (t) { var p = parts(t); return DAYS[p.w] + " " + p.d + " " + MONTHS[p.m] + " " + p.y; },
    shortY: function (t) { var p = parts(t); return DY[p.w] + " " + p.d + " " + MON[p.m] + " " + p.y; },
    short: function (t) { var p = parts(t); return DY[p.w] + " " + p.d + " " + MON[p.m]; },
    dm: function (t) { var p = parts(t); return p.d + " " + MON[p.m]; },
    dM: function (t) { var p = parts(t); return p.d + " " + MONTHS[p.m]; },
    dMY: function (t) { var p = parts(t); return p.d + " " + MONTHS[p.m] + " " + p.y; },
    weekday: function (t) { return DAYS[parts(t).w]; },
    /* Master 4's clock: 14:00 -> 2pm, 15:30 -> 3:30pm */
    time: function (hhmm) {
      var a = String(hhmm).split(":").map(Number); var h = a[0] || 0; var mi = a[1] || 0;
      var ap = h >= 12 ? "pm" : "am"; h = h % 12; if (h === 0) h = 12;
      return h + (mi ? ":" + pad(mi) : "") + ap;
    },
    MONTHS: MONTHS, MON: MON, DAYS: DAYS, DY: DY
  };

  /* Today, from the pinned clock: options.today, then Lab.kit, then Lab.world. */
  function todayISO(opts) {
    if (opts && opts.today) return String(opts.today).slice(0, 10);
    try { if (Lab.derive && Lab.derive.today) return String(Lab.derive.today()).slice(0, 10); } catch (e) { /* no world yet */ }
    var kit = Lab.kit;
    if (kit && kit.today && kit.iso) return kit.iso(kit.today());
    var w = Lab.world;
    if (w && (w.today || w.now)) return String(w.today || w.now).slice(0, 10);
    return "2026-07-16";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function dot(x) { return String(x).replace(/[.\s]+$/, "") + "."; }

  /* ── measuring (canvas, with Geist once it has loaded) ───────────── */

  var cv = null;
  function measure(text, size, weight, ls, upper) {
    var t = upper ? String(text).toUpperCase() : String(text);
    try {
      if (!cv) cv = document.createElement("canvas");
      var ctx = cv.getContext("2d");
      ctx.font = (weight || 400) + " " + size + "px " + FAMILY;
      return ctx.measureText(t).width + (ls || 0) * size * Math.max(0, t.length - 1);
    } catch (e) { return t.length * ((weight || 400) >= 600 ? 0.56 : 0.5) * size; }
  }

  /* ── the model: one ordered list, one state per milestone ──────────── */

  var STATES = ["done", "passed", "next", "upcoming", "forYou", "final", "finalNext", "finalDone"];
  var DONE_STATES = { done: 1, passed: 1, finalDone: 1 };

  /* Master 4's rule, copied for the specimen when Lab.derive is absent.
     Done = ticked off or its date has passed; a passed "for you" deadline is
     "passed" (grey, no tick); Next is the first milestone not done; the final is
     flagged (or the last) and never greys until its own day has passed. */
  function fallbackStates(list, T) {
    var finalIdx = list.length - 1;
    list.forEach(function (x, i) { if (x.m.final) finalIdx = i; });
    var nextIdx = -1;
    list.forEach(function (x, i) {
      x.past = x.m.done === true || x.t < T;
      if (i === finalIdx) x.past = x.t < T || (x.m.done === true && x.t <= T);
      if (nextIdx < 0 && !x.past) nextIdx = i;
    });
    return list.map(function (x, i) {
      if (i === finalIdx) return x.past ? "finalDone" : i === nextIdx ? "finalNext" : "final";
      if (x.past) return x.m.forYou ? "passed" : "done";
      if (i === nextIdx) return "next";
      return x.m.forYou ? "forYou" : "upcoming";
    });
  }

  function daysBetweenT(a, b) { return Math.round((b - a) / DAY); }

  function model(project, opts) {
    opts = opts || {};
    var todayStr = todayISO(opts);
    var T = parseDay(todayStr);
    var src = (project && project.milestones) || [];
    var list = src
      .filter(function (m) { return m && m.date && !m.cancelled && (opts.audience !== "guest" || m.forGuests !== false); })
      .map(function (m) { return { m: m, t: parseDay(m.date) }; })
      .sort(function (a, b) { return a.t - b.t || String(a.m.time || "").localeCompare(String(b.m.time || "")); });
    var derive = Lab.derive && typeof Lab.derive.milestoneState === "function" ? Lab.derive : null;
    /* Lab.derive answers for the world's own clock. Drawn against another day
       (options.today), its states would disagree with the dates on the rail, so
       the rail then uses Master 4's own rule for every mark instead. */
    if (derive) { try { if (String(derive.today()).slice(0, 10) !== todayStr) derive = null; } catch (e) { derive = null; } }
    var guest = opts.audience === "guest";
    var remapped = false;
    var fallback = fallbackStates(list, T);
    var derived = !!derive;
    list.forEach(function (x, i) {
      var s = null;
      if (derive) { try { s = derive.milestoneState(x.m, project); } catch (e) { s = null; } }
      if (STATES.indexOf(s) < 0) { s = fallback[i]; if (derive) derived = false; }
      if (guest) {
        /* Guests read Master 4's own meaning: a date that has gone by is done; only a
           "for you" date reads "Deadline passed". A coordinator's unticked milestone
           ("passed" for the team) is not news for guests. The final is done once its
           day has gone by, never earlier. */
        if (s === "passed" && !x.m.forYou) { s = "done"; remapped = true; }
        if (s === "finalDone" && x.t >= T) { s = "final"; remapped = true; }
      }
      x.i = i;
      x.state = s;
      x.done = !!DONE_STATES[s];
      x.isNext = s === "next" || s === "finalNext";
      x.isFinal = s === "final" || s === "finalNext" || s === "finalDone";
      x.forYou = !!x.m.forYou;
      x.days = daysBetweenT(T, x.t);
      /* The guest page names some dates from the guest's side (RSVP deadline). */
      x.title = (opts.audience === "guest" && x.m.guestName) || x.m.name || x.m.title || "";
    });
    var N = list.length;
    var finalIdx = -1; var nextIdx = -1; var lastDone = -1; var doneCount = 0;
    list.forEach(function (x, i) {
      if (x.isFinal) finalIdx = i;
      if (x.isNext && nextIdx < 0) nextIdx = i;
      if (x.done) { lastDone = i; doneCount += 1; }
    });
    if (finalIdx < 0) finalIdx = N - 1;
    /* A guest's final that was demoted from finalDone above is Next when nothing else is. */
    if (guest && nextIdx < 0 && finalIdx >= 0 && list[finalIdx] && list[finalIdx].state === "final") {
      list[finalIdx].state = "finalNext"; list[finalIdx].isNext = true; nextIdx = finalIdx;
    }
    /* The count of done milestones is Lab.derive's when it covers the same list. */
    if (derive && typeof derive.milestoneProgress === "function" && derived && !remapped) {
      try { var pr = derive.milestoneProgress(project); if (pr && pr.total === N) doneCount = pr.done; } catch (e) { /* keep the rail's own count */ }
    }
    var fin = list[finalIdx];
    var finDays = fin ? fin.days : null;
    return {
      today: todayStr, T: T, ms: list, N: N, nextIdx: nextIdx, lastDone: lastDone, finalIdx: finalIdx,
      doneCount: doneCount, toGo: N - doneCount,
      /* Master 4: the page turns to "after" once the final's own day has gone by. */
      after: !!fin && fin.t < T, onDay: finDays === 0, dayBefore: finDays === 1,
      lastDays: finDays === 0 || finDays === 1, many: N > 10, derived: derived
    };
  }

  /* ── words ─────────────────────────────────────────────────────── */

  function fyWordOf(o) { return o.viewer === "guest" ? "For you" : "For guests"; }

  function stateWord(x, o) {
    var fy = fyWordOf(o).toLowerCase();
    switch (x.state) {
      case "done": return "done";
      case "passed": return "deadline passed";
      case "next": return x.days === 0 ? "today" : "next";
      case "forYou": return "upcoming, " + fy;
      case "final": return "upcoming, the last milestone";
      case "finalNext": return (x.days === 0 ? "today" : "next") + ", the last milestone";
      case "finalDone": return "done, the last milestone";
      default: return "upcoming";
    }
  }

  function whenOf(d) { return d === 1 ? "tomorrow" : "in " + d + " days"; }

  /* Master 4's screen-reader sentence for a milestone. */
  function srSentence(x, mod, o) {
    /* "passed" is said as it is drawn (grey, no tick): never "Done" for a milestone nobody ticked. */
    var statusOf = x.state === "passed" ? "Deadline passed" : x.done ? (x.forYou && !x.isFinal ? "Deadline passed" : "Done") : x.isNext ? (x.days === 0 ? "Today" : "Next") : "Upcoming";
    var fy = fyWordOf(o).toLowerCase();
    var note = o.viewer === "guest" ? x.m.note : (x.m.ownerNote || x.m.note);
    var timeBit = x.isFinal && !x.done && x.m.time ? ", " + (o.timeNote ? o.timeNote.toLowerCase() + " at " : "from ") + fmt.time(x.m.time) : "";
    return dot(statusOf + (x.forYou && !x.done ? ", " + fy : "") + (!x.done && x.days > 0 && (x.isNext || x.forYou) ? ", " + whenOf(x.days) : "") +
      ": " + x.title + ", " + fmt.long(x.t) + timeBit + (x.isFinal && mod.N > 1 ? " (the last milestone)" : "") + (note && !x.done ? ". " + note : ""));
  }

  function buttonName(x, o) { return x.title + ", " + fmt.long(x.t) + ", " + stateWord(x, o); }

  /* ── marks ─────────────────────────────────────────────────────── */

  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>';
  var FLAG = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V3.5"></path><path d="M5 4h13l-3 4.5 3 4.5H5z"></path></svg>';
  var PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14"></path><path d="M5 12h14"></path></svg>';

  /* One mark, by state. pulse: Next and final-and-next pulse twice, then hold. */
  function markHTML(state, pulse) {
    var p = pulse ? " rl-pulse" : "";
    switch (state) {
      case "done": return '<span class="rl-mark rl-mark--done">' + TICK + "</span>";
      case "passed": return '<span class="rl-mark rl-mark--passed"></span>';
      case "next": return '<span class="rl-mark rl-mark--next' + p + '"><span class="rl-core"></span></span>';
      case "forYou": return '<span class="rl-mark rl-mark--foryou"></span>';
      case "final": return '<span class="rl-mark rl-mark--final">' + FLAG + "</span>";
      case "finalNext": return '<span class="rl-mark rl-mark--final rl-mark--final-next' + p + '">' + FLAG + "</span>";
      case "finalDone": return '<span class="rl-mark rl-mark--final rl-mark--final-done">' + FLAG + "</span>";
      default: return '<span class="rl-mark rl-mark--upcoming"></span>';
    }
  }

  /* ── options ───────────────────────────────────────────────────── */

  var GEOM = {
    full: { half: 14, markTop: 30, center: 44, flagTop: 6, labelTop: 64, monthTop: 132, lwMax: 156, lwPriority: 116, minLw: 72, titleSize: 14, titleWeightLs: 0, dateSize: 13, lines: 2 },
    compact: { half: 14, markTop: 18, center: 32, flagTop: 0, labelTop: 52, monthTop: 0, lwMax: 132, lwPriority: 104, minLw: 60, titleSize: 13, dateSize: 12, lines: 1 },
    mini: { half: 7, markTop: 1, center: 8, flagTop: 0, labelTop: 0, monthTop: 0, lwMax: 0, lwPriority: 0, minLw: 0, titleSize: 0, dateSize: 0, lines: 0 }
  };

  function normalise(options) {
    var o = Object.assign({
      size: "full", labels: null, orientation: "horizontal", showToday: false,
      interactive: false, onSelect: null, insert: false, onInsert: null, insertShown: null,
      animate: "none", viewer: "owner", audience: null, inset: 0, months: null, flags: null,
      tips: null, pulse: null, selected: null, today: null, fold: true, notes: "all",
      timeNote: null, label: "Milestones"
    }, options || {});
    if (!GEOM[o.size]) o.size = "full";
    if (o.labels == null) o.labels = o.size === "mini" ? "none" : "all";
    if (o.size === "mini") { o.labels = "none"; o.insert = false; }
    if (o.months == null) o.months = o.size === "full";
    if (o.flags == null) o.flags = o.size !== "mini";
    if (o.tips == null) o.tips = o.size !== "mini";
    if (o.pulse == null) o.pulse = o.size !== "mini";
    return o;
  }

  function reduced() {
    try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
  }

  /* ── horizontal layout (Master 4's stage maths, generalised to any width) ── */

  function layoutHorizontal(inst) {
    var o = inst.o; var mod = inst.mod; var G = GEOM[o.size];
    var W = inst.el.clientWidth || inst.lastW || 600;
    inst.lastW = W;
    var N = mod.N; var ms = mod.ms; var last = N - 1;
    var inset = o.inset || 0;
    var lo = inset; var hi = W - inset;
    var xs = N >= 2
      ? ms.map(function (x, i) { return inset + G.half + (i * (W - 2 * inset - 2 * G.half)) / (N - 1); })
      : [W / 2];
    var spacing = N > 1 ? xs[1] - xs[0] : 300;

    /* Labels: every one when they fit; otherwise Master 4's priority order. */
    var labelled = {};
    var lw = 0;
    var baseAlign = function (i) { return N >= 2 && i === 0 ? "left" : N >= 2 && i === last ? "right" : "center"; };
    var priority = o.labels === "key";
    /* The width the label's text really takes: wrapped titles fill the box. */
    var widthOf = function (x) {
      var tw = measure(x.title, G.titleSize, 600, 0);
      var dw = measure(fmt.dm(x.t), G.dateSize, 400, 0);
      if (G.lines === 1) return Math.min(lw, Math.ceil(Math.max(tw, dw)) + 2);
      if (tw > lw) {
        /* Wrap greedily, as the browser will: the widest of the two lines is the width. */
        var words = String(x.title).split(/\s+/); var line = ""; var widest = 0; var lines = 1;
        for (var k = 0; k < words.length; k++) {
          var tryLine = line ? line + " " + words[k] : words[k];
          if (!line || measure(tryLine, G.titleSize, 600, 0) <= lw) line = tryLine;
          else { widest = Math.max(widest, measure(line, G.titleSize, 600, 0)); line = words[k]; lines++; }
        }
        widest = Math.max(widest, measure(line, G.titleSize, 600, 0));
        tw = lines > 2 || widest > lw ? lw : widest;
      }
      return Math.min(lw, Math.ceil(Math.max(tw, dw)) + 2);
    };
    var extentAt = function (i, a, w) { var x = xs[i]; return a === "left" ? [x - G.half, x - G.half + w] : a === "right" ? [x + G.half - w, x + G.half] : [x - w / 2, x + w / 2]; };
    if (o.labels === "all" && G.lwMax) {
      lw = Math.min(G.lwMax, Math.floor(spacing - 10));
      if (mod.many || lw < G.minLw) priority = true;
      /* Master 4 pins the first label left and the last right; near the edges that
         can run into a centred neighbour, so check the real text before trusting it. */
      for (var c = 0; !priority && c < N - 1; c++) {
        var e1 = extentAt(c, baseAlign(c), widthOf(ms[c]));
        var e2 = extentAt(c + 1, baseAlign(c + 1), widthOf(ms[c + 1]));
        if (e1[1] + 8 > e2[0]) priority = true;
      }
    }
    if (priority) lw = G.lwPriority;
    if (o.labels !== "none" && G.lwMax) {
      if (!priority) ms.forEach(function (x, i) { labelled[i] = baseAlign(i); });
      else {
        var acc = [];
        var tryAdd = function (i) {
          if (i < 0 || i > last || labelled[i]) return;
          var w = widthOf(ms[i]);
          var options = i === 0 ? ["left"] : i === last ? ["right"] : ["center", "right", "left"];
          for (var k = 0; k < options.length; k++) {
            var a = options[k]; var iv = extentAt(i, a, w);
            if (iv[0] < lo - 0.5 || iv[1] > hi + 0.5) continue;
            if (acc.every(function (b) { return iv[1] + 10 <= b[0] || iv[0] >= b[1] + 10; })) { acc.push(iv); labelled[i] = { a: a, w: w }; return; }
          }
        };
        /* Final first (it sits on the edge), then Next, For you, key dates, the first. */
        var order = [mod.finalIdx];
        if (mod.nextIdx > -1) order.push(mod.nextIdx);
        ms.forEach(function (x) { if (x.forYou && !x.done) order.push(x.i); });
        if (o.labels === "all") {
          ms.forEach(function (x) { if (x.m.key) order.push(x.i); });
          order.push(0);
        }
        order.forEach(tryAdd);
        if (o.labels === "all") ms.forEach(function (x, i) { tryAdd(i); });
      }
    }
    var alignOf = function (i) { var l = labelled[i]; return l ? (typeof l === "string" ? l : l.a) : baseAlign(i); };
    var widthOfLabel = function (i) { var l = labelled[i]; return l && typeof l === "object" ? l.w : lw; };

    /* Flags above: Next (or Today) and For you. Named when the mark has no label. */
    var flags = [];
    if (o.flags) {
      var fy = fyWordOf(o);
      var flagAcc = [];
      var want = [];
      ms.forEach(function (x, i) {
        var fyFlag = x.forYou && !x.done && !x.isNext;
        if (x.isNext || fyFlag) want.push(i);
      });
      want.sort(function (a, b) { return (ms[b].isNext ? 1 : 0) - (ms[a].isNext ? 1 : 0); });
      want.forEach(function (i) {
        var x = ms[i];
        var base = x.isNext ? (x.days === 0 ? "Today" : "Next") : fy;
        var named = !labelled[i] && o.labels !== "none";
        var ext = function (a, w) { return a === "left" ? [xs[i] - G.half, xs[i] - G.half + w] : a === "right" ? [xs[i] + G.half - w, xs[i] + G.half] : [xs[i] - w / 2, xs[i] + w / 2]; };
        var free = function (iv) { return iv[0] >= lo - 0.5 && iv[1] <= hi + 0.5 && !flagAcc.some(function (b) { return iv[1] + 8 > b[0] && iv[0] < b[1] + 8; }); };
        /* Try the named flag first, then the bare word; centre, then hug either edge. */
        var tries = named ? [base + " · " + x.title + " · " + fmt.dm(x.t), base] : [base];
        var text = null, a = null, iv = null;
        for (var t = 0; t < tries.length && !text; t++) {
          var w = measure(tries[t], 12, 600, 0.1, true);
          var first = named && t === 0 ? (xs[i] > hi - 160 ? "right" : xs[i] < lo + 160 ? "left" : "center") : alignOf(i);
          var opts = [first, "center", "left", "right"];
          for (var k = 0; k < opts.length; k++) {
            var cand = ext(opts[k], w);
            if (free(cand)) { text = tries[t]; a = opts[k]; iv = cand; break; }
          }
        }
        if (!text) return; /* the mark keeps its meaning; only the word is dropped */
        flagAcc.push(iv);
        flags[i] = { text: text, a: a, next: x.isNext };
      });
      inst.flagExtents = flagAcc;
    }

    /* The done stretch: from the first mark to today, never touching Next. */
    var doneEnd = -1;
    if (mod.after) doneEnd = xs[last];
    else if (mod.lastDone >= 0 && mod.nextIdx > mod.lastDone) {
      var a0 = ms[mod.lastDone]; var b0 = ms[mod.nextIdx];
      var frac = Math.max(0, Math.min(1, (mod.T - a0.t) / Math.max(1, b0.t - a0.t)));
      doneEnd = Math.min(xs[mod.lastDone] + frac * (xs[mod.nextIdx] - xs[mod.lastDone]), xs[mod.nextIdx] - 16);
    }

    /* Today: where today falls between two dates (a separate tick only when no
       milestone is today; on a milestone's own day its flag says Today). */
    var today = null;
    if (o.showToday && N >= 2 && !ms.some(function (x) { return x.days === 0; }) && mod.T > ms[0].t && mod.T < ms[last].t) {
      var j = 0; while (j < last && ms[j + 1].t < mod.T) j++;
      var fr = (mod.T - ms[j].t) / Math.max(1, ms[j + 1].t - ms[j].t);
      var tx = xs[j] + fr * (xs[j + 1] - xs[j]);
      tx = Math.max(xs[j] + G.half + 3, Math.min(xs[j + 1] - G.half - 3, tx));
      var tw = measure("Today", 12, 600, 0.1, true);
      var tiv = [tx - tw / 2, tx + tw / 2];
      var free = !(inst.flagExtents || []).some(function (b) { return tiv[1] + 8 > b[0] && tiv[0] < b[1] + 8; }) && tiv[0] >= lo && tiv[1] <= hi;
      today = { x: tx, label: free && o.size !== "mini" };
    }

    /* Month line (full size): generated from the dates, with breaks over gaps. */
    var monthMarks = []; var monthLines = []; var monthBreaks = [];
    if (o.months && G.monthTop && N >= 1) {
      var marks = [];
      ms.forEach(function (x, i) {
        var p = parts(x.t); var q = i > 0 ? parts(ms[i - 1].t) : null;
        if (!q || q.m !== p.m || q.y !== p.y) marks.push({ i: i, m: p.m, y: p.y });
      });
      var kept = [];
      marks.forEach(function (k, j) {
        var prev = kept[kept.length - 1];
        k.text = MON[k.m] + (j > 0 && marks[j - 1].y !== k.y ? " ’" + String(k.y).slice(2) : "");
        k.w = Math.round(k.text.length * 7.6 + 6); /* Master 4's own box: 7.6px a character, plus 6 */
        k.left = Math.max(lo, Math.min(hi - k.w, xs[k.i] - k.w / 2));
        if (!prev || k.left >= prev.left + prev.w + 8) kept.push(k);
      });
      var seg = function (x1, x2) { if (x2 - x1 >= 8) monthLines.push([x1, x2 - x1]); };
      kept.forEach(function (k, j) {
        var nk = kept[j + 1];
        var x1 = k.left + k.w + 10;
        if (!nk) { if (k.i < last) seg(x1, xs[last]); return; }
        var x2 = nk.left - 10;
        var gap = (nk.y * 12 + nk.m) - (k.y * 12 + k.m);
        if (gap > 1 && x2 - x1 > 40) {
          var mid = (x1 + x2) / 2;
          seg(x1, mid - 9); seg(mid + 9, x2);
          monthBreaks.push(mid - 5);
        } else seg(x1, x2);
      });
      monthMarks = kept;
    }

    return { W: W, xs: xs, lw: lw, labelled: labelled, alignOf: alignOf, widthOfLabel: widthOfLabel, flags: flags, doneEnd: doneEnd, today: today, monthMarks: monthMarks, monthLines: monthLines, monthBreaks: monthBreaks };
  }

  function drawHorizontal(inst) {
    var o = inst.o; var mod = inst.mod; var G = GEOM[o.size];
    var L = layoutHorizontal(inst);
    var ms = mod.ms; var N = mod.N; var last = N - 1;
    var anim = animClock(inst);
    var stagger = N > 1 ? Math.min(44, 300 / N) : 0;
    var h = [];
    var fyFlags = L.flags;
    if (N >= 2) {
      h.push('<div class="rl-track" aria-hidden="true" style="left:' + L.xs[0] + "px;top:" + G.center + "px;width:" + Math.max(0, L.xs[last] - L.xs[0]) + 'px"></div>');
      if (L.doneEnd > L.xs[0]) h.push('<div class="rl-done" aria-hidden="true" style="left:' + L.xs[0] + "px;top:" + (G.center - 0.5) + "px;width:" + Math.max(0, L.doneEnd - L.xs[0]) + 'px"></div>');
    }
    if (L.today) {
      h.push('<span class="rl-today" aria-hidden="true" style="left:' + (L.today.x - 0.5) + "px;top:" + (G.center - 9) + 'px"></span>');
      if (L.today.label) h.push('<span class="rl-today-label" aria-hidden="true" style="left:' + L.today.x + "px;top:" + G.flagTop + 'px">Today</span>');
    }
    h.push('<ol class="rl-list" aria-label="' + esc(o.label) + '">');
    ms.forEach(function (x, i) {
      var a = L.alignOf(i);
      var labelled = !!L.labelled[i];
      var lw = L.widthOfLabel(i);
      var off = a === "left" ? 0 : a === "right" ? 2 * G.half - lw : G.half - lw / 2;
      var strong = x.isNext || x.isFinal || (x.forYou && !x.done);
      var cls = "rl-item rl-item--" + x.state + (o.selected && o.selected === x.m.id ? " rl-item--selected" : "");
      h.push('<li class="' + cls + '" data-i="' + i + '" style="left:' + (L.xs[i] - G.half) + "px;--rl-i:" + i + ";--rl-delay:" + Math.round(i * stagger) + 'ms">');
      var asButton = o.interactive || (o.tips && !labelled);
      if (!asButton) h.push('<span class="sr-only rl-sr">' + esc(srSentence(x, mod, o)) + "</span>");
      var flag = fyFlags[i];
      if (flag) {
        var fpos = flag.a === "left" ? "left:0" : flag.a === "right" ? "right:0" : "left:50%;transform:translateX(-50%)";
        h.push('<span class="rl-flag' + (flag.next ? " rl-flag--next" : "") + '" aria-hidden="true" style="' + fpos + ";top:" + G.flagTop + 'px">' + esc(flag.text) + "</span>");
      }
      var mark = markHTML(x.state, o.pulse && x.isNext);
      if (asButton) {
        var tipText = x.title + " · " + fmt.dm(x.t) + (x.state === "passed" ? " · deadline passed" : "");
        /* Keep the tip inside the rail: centre it, or hug whichever edge is near. */
        var tipW = measure(tipText, 13, 400, 0) + 22;
        var ta = L.xs[i] - tipW / 2 >= 0 && L.xs[i] + tipW / 2 <= L.W ? "center" : L.xs[i] - G.half + tipW <= L.W ? "left" : "right";
        var tipPos = ta === "left" ? "left:-" + G.half + "px" : ta === "right" ? "right:-" + G.half + "px" : "left:0;transform:translateX(-50%)";
        var name = o.interactive ? buttonName(x, o) : srSentence(x, mod, o);
        h.push('<button type="button" class="rl-hit" data-i="' + i + '" aria-label="' + esc(name) + '"' + (o.selected && o.selected === x.m.id ? ' aria-pressed="true"' : "") + ">" + mark +
          (o.tips && !labelled ? '<span class="rl-tip" aria-hidden="true"><span class="rl-tip-inner" style="' + tipPos + '">' + esc(tipText) + "</span></span>" : "") + "</button>");
      } else {
        h.push('<span class="rl-box" aria-hidden="true">' + mark + "</span>");
      }
      if (labelled && G.lwMax) {
        var colour = x.done && !x.isFinal ? " rl-label--done" : "";
        var dateText = fmt.dm(x.t) + (x.state === "passed" ? " · Deadline passed" : "");
        h.push('<span class="rl-label' + colour + (strong ? " rl-label--strong" : "") + '" aria-hidden="true" style="left:' + off + "px;width:" + lw + "px;top:" + G.labelTop + "px;text-align:" + a + '"><span class="rl-title">' + esc(x.title) + '</span><span class="rl-date">' + esc(dateText) + "</span></span>");
      }
      h.push("</li>");
    });
    h.push("</ol>");
    if (o.insert && N >= 2) {
      for (var k = 0; k < last; k++) {
        var x1 = L.xs[k] + G.half + 2; var x2 = L.xs[k + 1] - G.half - 2;
        if (x2 - x1 < 20) continue;
        var shown = o.insertShown && o.insertShown === ms[k].m.id;
        h.push('<button type="button" class="rl-insert' + (shown ? " rl-insert--shown" : "") + '" data-after="' + k + '" aria-label="Add a milestone after ' + esc(ms[k].title) + '" style="left:' + x1 + "px;width:" + (x2 - x1) + "px;top:" + (G.center - 14) + 'px"><span class="rl-plus">' + PLUS + "</span></button>");
      }
    }
    if (L.monthMarks.length) {
      h.push('<div class="rl-months" aria-hidden="true">');
      L.monthLines.forEach(function (s) { h.push('<span class="rl-month-line" style="left:' + s[0] + "px;width:" + s[1] + "px;top:" + (G.monthTop + 9) + 'px"></span>'); });
      L.monthBreaks.forEach(function (x) { h.push('<span class="rl-month-break" style="left:' + x + "px;top:" + (G.monthTop + 4) + 'px"><svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"><path d="M2 9L5 1"></path><path d="M5 9L8 1"></path></svg></span>'); });
      L.monthMarks.forEach(function (k) { h.push('<span class="rl-month" style="left:' + k.left + "px;width:" + k.w + "px;top:" + G.monthTop + 'px">' + esc(k.text) + "</span>"); });
      h.push("</div>");
    }
    var height = o.size === "mini" ? 16 : o.size === "compact" ? (o.labels === "none" ? 48 : 88) : (o.months ? 160 : o.labels === "none" ? 64 : 124);
    inst.el.style.height = height + "px";
    inst.el.className = inst.baseClass + " rl rl--h rl--" + o.size + (anim ? " rl--anim" : "") + (o.interactive ? " rl--interactive" : "");
    inst.el.innerHTML = h.join("");
    if (anim) inst.el.style.setProperty("--rl-total", Math.round(N * stagger) + "ms");
  }

  /* ── vertical: Master 4's phone list, with its folding rules ─────── */

  var listSeq = 0;

  function drawVertical(inst) {
    var o = inst.o; var mod = inst.mod; var ms = mod.ms; var N = mod.N; var last = N - 1;
    var fyWord = fyWordOf(o);
    var keepPassed = !mod.lastDays && !mod.after;
    /* Master 4 keeps a passed "for you" deadline in view until the last two days; a
       milestone whose day passed without a tick (the same grey mark) stays in view too. */
    var collapsible = ms.filter(function (x) { return x.done && !(keepPassed && (x.forYou || x.state === "passed")); });
    var canGroup = o.fold && collapsible.length >= 2;
    var groupDone = canGroup && !inst.showDone;
    var upcoming = ms.filter(function (x) { return !x.done; });
    var visibleUp = {};
    if (o.fold && mod.many && !inst.showMore) {
      upcoming.slice(0, 5).forEach(function (x) { visibleUp[x.i] = true; });
      upcoming.forEach(function (x) { if (x.forYou || x.isFinal) visibleUp[x.i] = true; });
    } else upcoming.forEach(function (x) { visibleUp[x.i] = true; });
    var vr = [];
    if (canGroup) vr.push({ kind: "done", count: collapsible.length });
    var todayPlaced = false;
    ms.forEach(function (x) {
      if (o.showToday && !todayPlaced && !x.done && x.days > 0 && x.i > 0) { vr.push({ kind: "today" }); todayPlaced = true; }
      if (!x.done && x.days === 0) todayPlaced = true;
      if (x.done) { if (groupDone && collapsible.indexOf(x) > -1) return; vr.push({ kind: "row", x: x }); return; }
      if (visibleUp[x.i]) { vr.push({ kind: "row", x: x }); return; }
      var lastV = vr[vr.length - 1];
      if (lastV && lastV.kind === "more") lastV.count += 1; else vr.push({ kind: "more", count: 1 });
    });
    var rowDone = vr.map(function (r) { return r.kind === "done" || (r.kind === "row" && r.x.done) || (r.kind === "today"); });
    var nounN = function (n) { return n === 1 ? "milestone" : "milestones"; };
    var anim = animClock(inst);
    if (!inst.listId) inst.listId = "rl-v" + (++listSeq);
    var h = ['<ol class="rl-vlist" id="' + inst.listId + '" aria-label="' + esc(o.label) + '">'];
    vr.forEach(function (r, ri) {
      var lineTop = ri === 0 ? "" : '<span class="rl-vline' + (rowDone[ri] ? " rl-vline--done" : "") + ' rl-vline--top"></span>';
      var lineBottom = ri === vr.length - 1 ? "" : '<span class="rl-vline' + (rowDone[ri + 1] ? " rl-vline--done" : "") + ' rl-vline--bottom"></span>';
      var delay = ' style="--rl-delay:' + Math.round(ri * Math.min(44, 300 / Math.max(1, vr.length))) + 'ms"';
      if (r.kind === "today") {
        h.push('<li class="rl-vrow rl-vrow--today"' + delay + '><span class="rl-vdate" aria-hidden="true"></span><span class="rl-vmarkcol" aria-hidden="true">' + lineTop + lineBottom + '<span class="rl-vtoday-tick"></span></span><span class="rl-vbody"><span class="rl-vtoday">Today · ' + esc(fmt.short(mod.T)) + "</span></span></li>");
        return;
      }
      if (r.kind === "done" || r.kind === "more") {
        var isDone = r.kind === "done";
        var text = isDone ? (mod.after ? "All " + N + " milestones are complete." : r.count + " " + nounN(r.count) + " done") : "";
        var tog = isDone ? (inst.showDone ? "Hide" : "Show") : "Show " + r.count + " more " + nounN(r.count);
        var togSr = isDone ? (inst.showDone ? " the " + nounN(r.count) + " already done" : " the " + r.count + " " + nounN(r.count) + " already done") : "";
        h.push('<li class="rl-vrow rl-vrow--group"' + delay + '><span class="rl-vdate" aria-hidden="true"></span><span class="rl-vmarkcol" aria-hidden="true">' + lineTop + lineBottom +
          '<span class="rl-vbox">' + (isDone ? markHTML("done") : '<span class="rl-mark rl-mark--upcoming rl-mark--more"></span>') + "</span></span>" +
          '<span class="rl-vbody"><span class="rl-vgroup">' + (text ? '<span class="rl-vgroup-text">' + esc(text) + "</span>" : "") +
          '<button type="button" class="rl-link rl-vtoggle" data-toggle="' + r.kind + '" aria-controls="' + inst.listId + '" aria-expanded="' + (isDone ? String(!!inst.showDone) : "false") + '">' + esc(tog) + (togSr ? '<span class="sr-only">' + esc(togSr) + "</span>" : "") + "</button></span></span></li>");
        return;
      }
      var x = r.x;
      var when = !x.done && (x.isNext || x.forYou) && x.days > 0 ? (x.days === 1 ? "Tomorrow" : "In " + x.days + " days") : "";
      var note = o.viewer === "guest" ? x.m.note : (x.m.ownerNote || x.m.note);
      var nt = !x.done && o.notes !== "none" && !(x.forYou && o.notes === "notForYou") ? note : "";
      var sub = x.state === "passed" ? "Deadline passed" : [when, nt].filter(Boolean).join(" · ");
      var strong = x.isNext || x.isFinal || (x.forYou && !x.done);
      var tags = "";
      if (x.isNext) tags += '<span class="rl-tag rl-tag--next">' + (x.days === 0 ? "Today" : "Next") + "</span>";
      if (!x.done && x.forYou) tags += '<span class="rl-tag rl-tag--fy">' + esc(fyWord) + "</span>";
      var titleCls = "rl-vtitle" + (strong ? " rl-vtitle--strong" : "") + (x.done && !x.isFinal ? " rl-vtitle--done" : "");
      var body = '<span class="rl-vhead"><span class="' + titleCls + '">' + esc(x.title) + "</span>" + tags + "</span>" + (sub ? '<span class="rl-vsub' + (x.forYou && !x.done ? " rl-vsub--fy" : "") + '">' + esc(sub) + "</span>" : "");
      var mark = markHTML(x.state, o.pulse && x.isNext);
      var selected = o.selected && o.selected === x.m.id;
      h.push('<li class="rl-vrow rl-item--' + x.state + (selected ? " rl-item--selected" : "") + '" data-i="' + x.i + '"' + delay + ">" +
        '<span class="rl-vdate" aria-hidden="true">' + esc(fmt.dm(x.t)) + "</span>" +
        '<span class="rl-vmarkcol" aria-hidden="true">' + lineTop + lineBottom + '<span class="rl-vbox">' + mark + "</span></span>" +
        (o.interactive
          ? '<button type="button" class="rl-hit rl-vbody rl-vbody--btn" data-i="' + x.i + '" aria-label="' + esc(buttonName(x, o)) + '"' + (selected ? ' aria-pressed="true"' : "") + '><span aria-hidden="true">' + body + "</span></button>"
          : '<span class="rl-vbody"><span class="sr-only">' + esc(srSentence(x, mod, o)) + '</span><span aria-hidden="true">' + body + "</span></span>") +
        (o.insert && x.i < last && ms[x.i + 1] ? '<button type="button" class="rl-vinsert' + (o.insertShown && o.insertShown === x.m.id ? " rl-insert--shown" : "") + '" data-after="' + x.i + '" aria-label="Add a milestone after ' + esc(x.title) + '"><span class="rl-plus">' + PLUS + "</span></button>" : "") +
        "</li>");
    });
    h.push("</ol>");
    inst.el.style.height = "";
    inst.el.className = inst.baseClass + " rl rl--v rl--" + o.size + (anim ? " rl--anim" : "") + (o.interactive ? " rl--interactive" : "");
    inst.el.innerHTML = h.join("");
  }

  /* ── behaviour ─────────────────────────────────────────────────── */

  function wire(inst) {
    var el = inst.el;
    inst.onClick = function (e) {
      var o = inst.o; var mod = inst.mod;
      var ins = e.target.closest && e.target.closest(".rl-insert, .rl-vinsert");
      if (ins && el.contains(ins)) {
        var k = Number(ins.getAttribute("data-after"));
        if (typeof o.onInsert === "function") o.onInsert(mod.ms[k].m, mod.ms[k + 1] ? mod.ms[k + 1].m : null);
        return;
      }
      var tog = e.target.closest && e.target.closest(".rl-vtoggle");
      if (tog && el.contains(tog)) {
        var focusKind = tog.getAttribute("data-toggle");
        if (focusKind === "done") inst.showDone = !inst.showDone; else inst.showMore = true;
        draw(inst);
        var again = el.querySelector('.rl-vtoggle[data-toggle="' + focusKind + '"]') || el.querySelector(".rl-vtoggle") || el.querySelector(".rl-hit");
        if (again) again.focus();
        return;
      }
      var hit = e.target.closest && e.target.closest(".rl-hit");
      var lab = !hit && e.target.closest && e.target.closest(".rl-label");
      if (lab && o.interactive) hit = lab.parentNode.querySelector(".rl-hit");
      if (!hit || !el.contains(hit)) return;
      var i = Number(hit.getAttribute("data-i"));
      if (o.interactive) {
        if (typeof o.onSelect === "function") o.onSelect(mod.ms[i].m);
      } else {
        var tip = hit.querySelector(".rl-tip");
        if (tip) { var open = !tip.classList.contains("rl-tip--open"); el.querySelectorAll(".rl-tip--open").forEach(function (t) { t.classList.remove("rl-tip--open"); }); if (open) tip.classList.add("rl-tip--open"); }
      }
    };
    inst.onKey = function (e) {
      var hit = e.target.closest && e.target.closest(".rl-hit");
      if (!hit) return;
      if (e.key === "Escape") {
        var tip = hit.querySelector(".rl-tip");
        if (tip && !tip.classList.contains("rl-tip--off")) { tip.classList.remove("rl-tip--open"); tip.classList.add("rl-tip--off"); e.preventDefault(); e.stopPropagation(); }
        return;
      }
      var horiz = inst.o.orientation !== "vertical";
      var fwd = horiz ? "ArrowRight" : "ArrowDown"; var back = horiz ? "ArrowLeft" : "ArrowUp";
      if ([fwd, back, "Home", "End"].indexOf(e.key) < 0) return;
      var all = Array.prototype.slice.call(el.querySelectorAll(".rl-hit"));
      var cur = all.indexOf(hit); if (cur < 0) return;
      var nx = e.key === "Home" ? 0 : e.key === "End" ? all.length - 1 : e.key === fwd ? Math.min(all.length - 1, cur + 1) : Math.max(0, cur - 1);
      e.preventDefault();
      all[nx].focus();
    };
    inst.onOut = function (e) {
      var hit = e.target.closest && e.target.closest(".rl-hit");
      if (hit) { var tip = hit.querySelector(".rl-tip"); if (tip) tip.classList.remove("rl-tip--off"); }
    };
    inst.onBlur = function (e) {
      var hit = e.target.closest && e.target.closest(".rl-hit");
      if (hit) { var tip = hit.querySelector(".rl-tip"); if (tip) { tip.classList.remove("rl-tip--open"); tip.classList.remove("rl-tip--off"); } }
    };
    inst.onFocusIn = function (e) {
      var hit = e.target.closest && e.target.closest(".rl-hit");
      if (hit && hit.hasAttribute("data-i")) { inst.roveI = hit.getAttribute("data-i"); rove(inst); }
    };
    el.addEventListener("click", inst.onClick);
    el.addEventListener("keydown", inst.onKey);
    el.addEventListener("focusin", inst.onFocusIn);
    el.addEventListener("mouseout", inst.onOut);
    el.addEventListener("focusout", inst.onBlur);
    if (typeof ResizeObserver === "function") {
      inst.ro = new ResizeObserver(function () {
        if (inst.o.orientation === "vertical") return;
        var w = el.clientWidth;
        if (w && Math.abs(w - (inst.lastW || 0)) > 0.5) draw(inst, true);
      });
      inst.ro.observe(el);
    }
    try {
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!inst.dead && inst.o.orientation !== "vertical") draw(inst, true); });
    } catch (e) { /* measuring falls back to the system font */ }
  }

  /* One clock per rail. A relayout (resize, fonts arriving) rebuilds the marks, so every
     animation is offset by the time already elapsed (--rl-elapsed): the draw carries on
     where it was and Next does not pulse again. */
  function animClock(inst) {
    var now = Date.now();
    var o = inst.o;
    if (o.animate === "draw" && !reduced() && !inst.drawn) { inst.drawn = true; inst.animT0 = now; inst.t0 = now; }
    if (inst.t0 == null) inst.t0 = now;
    var anim = o.animate === "draw" && !reduced() && inst.animT0 != null && now - inst.animT0 < 6000;
    inst.el.style.setProperty("--rl-elapsed", (now - (anim ? inst.animT0 : inst.t0)) + "ms");
    return anim;
  }

  /* Roving focus: the marks are one tab stop; arrow keys, Home and End move along them.
     The stop rests on the last mark focused, else the selected one, else Next, else the first. */
  function rove(inst) {
    var all = Array.prototype.slice.call(inst.el.querySelectorAll(".rl-hit[data-i]"));
    if (!all.length) return;
    var pick = function (i) { return i == null ? null : all.filter(function (b) { return b.getAttribute("data-i") === String(i); })[0] || null; };
    var home = pick(inst.roveI) || inst.el.querySelector('.rl-hit[aria-pressed="true"]') || pick(inst.mod && inst.mod.nextIdx > -1 ? inst.mod.nextIdx : null) || all[0];
    all.forEach(function (b) { b.tabIndex = b === home ? 0 : -1; });
  }

  function draw(inst, keepFocus) {
    var active = keepFocus && document.activeElement && inst.el.contains(document.activeElement) ? document.activeElement : null;
    var focusI = active && active.getAttribute ? active.getAttribute("data-i") : null;
    var focusCls = active && active.classList ? (active.classList.contains("rl-insert") ? "rl-insert" : active.classList.contains("rl-hit") ? "rl-hit" : null) : null;
    var focusAfter = active && active.getAttribute ? active.getAttribute("data-after") : null;
    inst.mod = model(inst.project, Object.assign({}, inst.o, { audience: inst.o.audience || (inst.o.viewer === "guest" ? "guest" : null) }));
    if (inst.o.orientation === "vertical") drawVertical(inst); else drawHorizontal(inst);
    rove(inst);
    if (focusCls) {
      var sel = focusCls === "rl-insert" ? '.rl-insert[data-after="' + focusAfter + '"]' : '.rl-hit[data-i="' + focusI + '"]';
      var back = inst.el.querySelector(sel);
      if (back) back.focus();
    }
  }

  function render(el, project, options) {
    if (!el) throw new Error("Lab.rail.render needs an element");
    if (el.__rail) el.__rail.destroy();
    var inst = { el: el, project: project, o: normalise(options), showDone: false, showMore: false, baseClass: (el.getAttribute("class") || "").replace(/\brl(--[\w-]+)?\b/g, "").replace(/\s+/g, " ").trim() };
    draw(inst);
    wire(inst);
    var api = {
      el: el,
      get model() { return inst.mod; },
      update: function (nextProject, nextOptions) {
        if (nextProject) inst.project = nextProject;
        if (nextOptions) inst.o = normalise(Object.assign({}, inst.o, nextOptions));
        draw(inst, true);
        return api;
      },
      /* Replay the draw-in (for a peek that grows, say). */
      replay: function () { inst.drawn = false; draw(inst); return api; },
      destroy: function () {
        inst.dead = true;
        el.removeEventListener("click", inst.onClick);
        el.removeEventListener("keydown", inst.onKey);
        el.removeEventListener("mouseout", inst.onOut);
        el.removeEventListener("focusout", inst.onBlur);
        el.removeEventListener("focusin", inst.onFocusIn);
        if (inst.ro) inst.ro.disconnect();
        el.innerHTML = "";
        el.__rail = null;
      }
    };
    el.__rail = api;
    return api;
  }

  Lab.rail = {
    render: render,
    model: model,
    markHTML: markHTML,
    stateWord: function (x, viewer) { return stateWord(x, { viewer: viewer || "owner" }); },
    srSentence: function (x, mod, viewer, timeNote) { return srSentence(x, mod, { viewer: viewer || "owner", timeNote: timeNote }); },
    measure: measure,
    fmt: fmt,
    parseDay: parseDay,
    isoOf: isoOf,
    todayISO: todayISO,
    esc: esc,
    STATES: STATES.slice()
  };
})();
