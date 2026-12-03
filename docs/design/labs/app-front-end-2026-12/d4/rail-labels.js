/*
 * d4 rail labels: a Master 4 rail whose every milestone keeps its name.
 *
 * Lab.rail places Master 4's labels and, when neighbours would touch, drops the weaker ones (its
 * priority rule). That is right for a guest page read once and for small rails. On the
 * coordinator's full rail a name must never disappear because another was added, so d4 draws the
 * labels itself over a Lab.rail drawn with labels: "none" (marks, flags, the today tick, months and
 * every interaction stay Lab.rail's):
 *
 * - every mark is named, title wrapped at a max width (120 to 156px, from the spacing), date below;
 * - when neighbours would touch, the weaker label (done or plain upcoming) goes above the line,
 *   level with Master 4's flags, and never over a flag or the Today label; marks with a flag
 *   (Next, For guests) keep their name below, so the flag logic is untouched;
 * - when a label fits neither above nor below, it takes a second row below (never dropped);
 * - when the rail is crowded, done milestones lose their dates first;
 * - an optional extra line under each name (the plan uses it for the linked task's owner and status);
 * - a labelled Today tick ("Today 16 Jul"), placed clear of the flags.
 *
 * Lab.d4.railLabels(host, project, { rail: railOptions, extra(milestone, entry), selected, onLabel })
 *   returns { rail, layout(), select(id), update(project, railOptions), destroy() }.
 * Classic script. Facts from Lab.derive; dates from Lab.kit.
 */
(function () {
  "use strict";
  var Lab = (window.Lab = window.Lab || {});
  Lab.d4 = Lab.d4 || {};

  var GEO = {
    full: { half: 14, markTop: 30, center: 44, flagTop: 6, labelTop: 64, monthTop: 132, height: 160, heightNoMonths: 64 },
    compact: { half: 14, markTop: 18, center: 32, flagTop: 0, labelTop: 52, monthTop: 0, height: 48, heightNoMonths: 48 }
  };
  var GAP = 10;       /* the least air between two labels on one row */
  var FLAG_GAP = 8;   /* and between a label and a flag */

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  function railLabels(host, project, opts) {
    opts = opts || {};
    var D = Lab.derive, K = Lab.kit;
    var railOpts = Object.assign({ size: "full" }, opts.rail || {}, { labels: "none" });
    var size = railOpts.size === "compact" ? "compact" : "full";
    var G = GEO[size];
    var selected = opts.selected || null;
    var proj = project;

    host.classList.add("lrail", "lrail--" + size);
    host.innerHTML = '<div class="lrail__rail"></div><div class="lrail__layer" aria-hidden="true"></div>';
    var railEl = host.querySelector(".lrail__rail");
    var layer = host.querySelector(".lrail__layer");
    var rail = Lab.rail.render(railEl, proj, railOpts);

    function entries() {
      var by = {};
      D.rail(proj).forEach(function (r) { by[r.milestone.id] = r; });
      return by;
    }

    function labelHTML(x, entry, crowded, extra) {
      var m = x.m, st = x.state;
      var passed = st === "passed";
      var done = st === "done" || st === "finalDone";
      var strong = x.isNext || x.isFinal || (x.forYou && !x.done);
      var date = K.fmtShort(m.date, { year: m.date.slice(0, 4) !== D.today().slice(0, 4) });
      var showDate = !(crowded && done && !x.isFinal);
      var cls = "lrl" + (strong ? " lrl--strong" : "") + (done && !x.isFinal ? " lrl--done" : "") + (selected === m.id ? " lrl--sel" : "");
      return '<span class="' + cls + '" data-i="' + x.i + '" data-ms="' + esc(m.id) + '">' +
        '<span class="lrl__title">' + esc(x.title) + "</span>" +
        (showDate || passed ? '<span class="lrl__date' + (passed ? " is-warn" : "") + '">' + esc(date + (passed ? " · Deadline passed" : "")) + "</span>" : "") +
        (extra ? '<span class="lrl__extra' + (extra.warn ? " is-warn" : "") + '">' + extra.html + "</span>" : "") +
        "</span>";
    }

    function rectIn(el, base) {
      var r = el.getBoundingClientRect();
      return { l: r.left - base.left, r: r.right - base.left, t: r.top - base.top, b: r.bottom - base.top };
    }
    function clear(iv, list, gap) {
      return list.every(function (b) { return iv[1] + gap <= b[0] || iv[0] >= b[1] + gap; });
    }

    function layout() {
      var mod = rail.model;
      if (!mod || !mod.ms || !railEl.querySelector(".rl-item")) { layer.innerHTML = ""; return; }
      var ms = mod.ms, N = ms.length, last = N - 1;
      var W = railEl.clientWidth;
      var base = railEl.getBoundingClientRect();
      var xs = ms.map(function (x, i) {
        var li = railEl.querySelector('.rl-item[data-i="' + i + '"]');
        return li ? parseFloat(li.style.left) + G.half : 0;
      });
      var spacing = N > 1 ? xs[1] - xs[0] : W;
      var maxW = Math.round(Math.max(120, Math.min(156, spacing - 12)));
      var by = entries();

      /* obstacles above the line: Master 4's flags */
      var flags = Array.prototype.map.call(railEl.querySelectorAll(".rl-flag"), function (f) { var r = rectIn(f, base); return [r.l, r.r]; });
      var flagged = {};
      Array.prototype.forEach.call(railEl.querySelectorAll(".rl-flag"), function (f) { var li = f.closest(".rl-item"); if (li) flagged[li.getAttribute("data-i")] = true; });

      function build(crowded) {
        var html = "";
        ms.forEach(function (x, i) {
          if (typeof opts.only === "function" && !opts.only(x)) return;
          var extra = typeof opts.extra === "function" ? opts.extra(x.m, by[x.m.id], x) : null;
          html += labelHTML(x, by[x.m.id], crowded, extra);
        });
        layer.innerHTML = html;
        layer.style.setProperty("--lrl-max", maxW + "px");
        return Array.prototype.slice.call(layer.querySelectorAll(".lrl"));
      }

      /* the Today label: "Today 16 Jul", level with the flags, never over one */
      var todayEl = null, todayIv = null;
      var tick = railEl.querySelector(".rl-today");
      function placeToday() {
        if (!tick || opts.today === false) return;
        var tx = parseFloat(tick.style.left) + 0.5;
        todayEl = document.createElement("span");
        todayEl.className = "lrl-today";
        todayEl.innerHTML = "Today <span>" + esc(K.fmtShort(K.today())) + "</span>";
        layer.appendChild(todayEl);
        var w = todayEl.offsetWidth;
        var cands = [[tx - w / 2, tx + w / 2], [tx + 4 - w, tx + 4], [tx - 4, tx - 4 + w]];
        flags.forEach(function (f) {
          if (f[0] - FLAG_GAP - tx < 60 && f[0] > tx - 60) cands.push([f[0] - FLAG_GAP - w, f[0] - FLAG_GAP]);
          if (tx - f[1] - FLAG_GAP < 60 && f[1] < tx + 60) cands.push([f[1] + FLAG_GAP, f[1] + FLAG_GAP + w]);
        });
        for (var c = 0; c < cands.length; c++) {
          var iv = cands[c];
          if (iv[0] < 0 || iv[1] > W) continue;
          if (iv[1] < tx - 64 || iv[0] > tx + 64) continue;
          if (!clear(iv, flags, FLAG_GAP)) continue;
          todayIv = iv;
          break;
        }
        if (!todayIv) { todayEl.remove(); todayEl = null; return; }
        todayEl.style.left = todayIv[0] + "px";
        todayEl.style.top = G.flagTop + "px";
        host.classList.add("has-today");
      }

      function place(nodes) {
        var below = [], above = [], below2 = [];
        var tier = [];
        /* a wrapped label's box is as wide as its longest line, not its max width */
        var widths = nodes.map(function (n) {
          n.style.width = "";
          var w = 0, rg = document.createRange();
          Array.prototype.forEach.call(n.children, function (ch) {
            rg.selectNodeContents(ch);
            w = Math.max(w, rg.getBoundingClientRect().width);
          });
          w = Math.ceil(w) || Math.ceil(n.getBoundingClientRect().width);
          n.style.width = w + "px";
          return w;
        });
        var heights = nodes.map(function (n) { return Math.ceil(n.getBoundingClientRect().height); });
        /* j counts labels; ix[j] is the milestone it names (a filtered rail names only some) */
        var ix = nodes.map(function (n) { return +n.getAttribute("data-i"); });
        function ext(j) {
          var w = widths[j], i = ix[j];
          var a = N >= 2 && i === 0 ? "left" : N >= 2 && i === last ? "right" : "center";
          var l = a === "left" ? xs[i] - G.half : a === "right" ? xs[i] + G.half - w : xs[i] - w / 2;
          l = Math.max(0, Math.min(W - w, l));
          return { iv: [l, l + w], a: a };
        }
        var aboveObs = flags.slice();
        if (todayIv) aboveObs.push(todayIv);
        var weak = function (j) { var x = ms[ix[j]]; return !(x.isNext || x.isFinal || (x.forYou && !x.done)); };
        var canAbove = function (j, iv) { return !flagged[ix[j]] && clear(iv, above, GAP) && clear(iv, aboveObs, FLAG_GAP); };
        var exts = nodes.map(function (n, j) { return ext(j); });
        var crowded = false;
        for (var i = 0; i < nodes.length; i++) {
          var e = exts[i];
          if (clear(e.iv, below, GAP)) { below.push(e.iv); tier[i] = "below"; continue; }
          crowded = true;
          /* the previous label is weaker and can go up: it does, and this one stays below */
          var p = i - 1;
          if (p >= 0 && tier[p] === "below" && weak(p) && !weak(i) && canAbove(p, exts[p].iv)) {
            below.splice(below.indexOf(exts[p].iv), 1);
            above.push(exts[p].iv); tier[p] = "above";
            if (clear(e.iv, below, GAP)) { below.push(e.iv); tier[i] = "below"; continue; }
          }
          if (canAbove(i, e.iv)) { above.push(e.iv); tier[i] = "above"; continue; }
          if (opts.drop) {
            /* a small band has no second row: the weaker of the two names gives way (never the big day) */
            if (ms[ix[i]].isFinal && p >= 0 && tier[p] === "below") { below.splice(below.indexOf(exts[p].iv), 1); tier[p] = "none"; below.push(e.iv); tier[i] = "below"; }
            else tier[i] = "none";
            continue;
          }
          if (clear(e.iv, below2, GAP)) { below2.push(e.iv); tier[i] = "below2"; continue; }
          below2.push(e.iv); tier[i] = "below2";
        }
        return { tier: tier, exts: exts, heights: heights, crowded: crowded };
      }

      host.classList.remove("has-today");
      layer.innerHTML = "";
      placeToday();
      var keepToday = todayEl;
      var nodes = build(false);
      if (keepToday) layer.appendChild(keepToday);
      var plan = place(nodes);
      if (plan.crowded) {
        /* crowded: done milestones give up their dates first, then place again */
        nodes = build(true);
        if (keepToday) layer.appendChild(keepToday);
        plan = place(nodes);
      }

      var flagBottom = G.markTop - 6;
      var belowH = 0, aboveH = 0;
      nodes.forEach(function (n, i) { if (plan.tier[i] === "below") belowH = Math.max(belowH, plan.heights[i]); });
      var below2Top = G.labelTop + belowH + 10;
      var maxBottom = G.labelTop;
      nodes.forEach(function (n, i) {
        var e = plan.exts[i], t = plan.tier[i], h = plan.heights[i];
        if (t === "none") { n.hidden = true; return; }
        var top = t === "above" ? flagBottom - h : t === "below2" ? below2Top : G.labelTop;
        n.style.left = e.iv[0] + "px";
        n.style.top = top + "px";
        n.style.textAlign = e.a;
        n.classList.add("lrl--" + t);
        if (t === "below2") n.style.setProperty("--lrl-lead", (top - (G.markTop + 2 * G.half + 6)) + "px");
        var mi = +n.getAttribute("data-i");
        n.style.setProperty("--lrl-x", (xs[mi] - e.iv[0]) + "px");
        n.style.setProperty("--rl-delay", (railEl.querySelector('.rl-item[data-i="' + mi + '"]') || { style: { getPropertyValue: function () { return "0ms"; } } }).style.getPropertyValue("--rl-delay") || "0ms");
        if (t === "above") aboveH = Math.max(aboveH, h - flagBottom);
        else maxBottom = Math.max(maxBottom, top + h);
      });

      /* make room: above the line, and below it (the month line moves down under the names) */
      var hasMonths = !!railEl.querySelector(".rl-months");
      var shift = hasMonths ? Math.max(0, maxBottom + 12 - G.monthTop) : 0;
      var railH = hasMonths ? G.height + shift : Math.max(G.heightNoMonths, maxBottom + 4);
      host.style.setProperty("--lrail-above", Math.max(0, Math.ceil(aboveH) + (aboveH > 0 ? 6 : 0)) + "px");
      host.style.setProperty("--lrail-h", railH + "px");
      host.style.setProperty("--lrail-shift", shift + "px");
      host.classList.toggle("is-crowded", plan.crowded);
      var anim = railEl.classList.contains("rl--anim");
      host.classList.toggle("is-anim", anim);
      layer.style.setProperty("--rl-elapsed", railEl.style.getPropertyValue("--rl-elapsed") || "0ms");
    }

    /* the rail redraws itself on resize and when fonts arrive: the labels follow at once */
    var mo = window.MutationObserver ? new MutationObserver(function () { layout(); }) : null;
    if (mo) mo.observe(railEl, { childList: true });
    layout();

    function onLayerClick(e) {
      var n = e.target.closest && e.target.closest(".lrl");
      if (!n) return;
      var hit = railEl.querySelector('.rl-hit[data-i="' + n.getAttribute("data-i") + '"]');
      if (hit && railOpts.interactive) hit.click();
      else if (typeof opts.onLabel === "function") opts.onLabel(n.getAttribute("data-ms"));
    }
    layer.addEventListener("click", onLayerClick);

    return {
      rail: rail,
      el: railEl,
      layout: layout,
      select: function (id) { selected = id || null; layout(); },
      update: function (p, o) {
        if (p) proj = p;
        if (o) {
          if (Object.prototype.hasOwnProperty.call(o, "selected")) selected = o.selected || null;
          o = Object.assign({}, o, { labels: "none" });
        }
        rail.update(p || null, o || null); /* redraws; the observer lays the labels out */
        layout();
      },
      destroy: function () {
        if (mo) mo.disconnect();
        layer.removeEventListener("click", onLayerClick);
        rail.destroy();
        host.innerHTML = "";
      }
    };
  }

  Lab.d4.railLabels = railLabels;
})();
