/*
 * d1 shell: the floor and sheet, the sidebar (every row working), the workspace
 * switcher, the profile menu, Search (Ctrl K) as a command palette, the slim top
 * bar, the phone bar and drawer, the router, and the shared parts every d1 view
 * reuses (icons, rings, sparklines, ticking figures, segment bars, the rail stack).
 *
 * Views register on Lab.views (see d1/CONTRACT.md). Classic script; no modules,
 * no network. Every fact comes from Lab.derive; Lab.kit formats dates.
 */
(function () {
  "use strict";

  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};
  var D = Lab.derive;
  var K = Lab.kit;
  var d1 = (Lab.d1 = Lab.d1 || {});

  /* ── small helpers ─────────────────────────────────────────────── */

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  var PHONE_Q = window.matchMedia ? window.matchMedia("(max-width: 767px)") : { matches: false, addEventListener: function () {} };
  function isPhone() { return !!PHONE_Q.matches; }
  function reduced() { return K.reducedMotion(); }

  d1.esc = esc;
  d1.isPhone = isPhone;

  /*
   * Facts derive does not name yet (see notes/d1-shared-defects.md). Each is a
   * thin read of a Lab.derive list, kept here so Home, Projects and Timeline ask
   * one place and can never disagree.
   */
  d1.facts = {
    /* Off track and at risk projects, in derive's order. */
    projectsOffCourse: function () {
      return D.needsALook().filter(function (x) { return x.kind === "project"; }).map(function (x) { return D.project(x.projectId); });
    },
    /* Live shared pages and the guests who follow them. */
    liveShares: function () { return D.activeProjects().filter(function (p) { return D.share(p).live; }); },
    followingTotal: function () { return d1.facts.liveShares().reduce(function (a, p) { return a + D.share(p).following; }, 0); },
    /* Colleagues online (everyone but you), from derive's own list. */
    othersOnline: function (ids) { return D.online().filter(function (p) { return !ids || ids.indexOf(p.id) >= 0; }); }
  };

  /* Why a project is off course, in a few words: "3 late tasks", "A date passed". */
  d1.standingWhy = function (st) {
    if (!st || st.tone !== "warn") return "";
    if (st.late) return D.plural(st.late, "late task");
    var n = st.passed ? st.passed.length : 0;
    return n === 1 ? "A date passed" : n ? n + " dates passed" : "";
  };

  /* ── icons: one 16px grid, 1.5 stroke, round joins ─────────────── */

  var P = {
    home: '<path d="M2.5 7.1 8 2.5l5.5 4.6v5.9a.5.5 0 0 1-.5.5H10V10H6v3.5H3a.5.5 0 0 1-.5-.5z"/>',
    task: '<circle cx="8" cy="8" r="5.5"/><path d="m5.6 8.1 1.6 1.6 3.2-3.4"/>',
    projects: '<path d="M2.5 4.5a1 1 0 0 1 1-1h2.8l1.5 1.5h4.7a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/>',
    tasks: '<rect x="2.5" y="2.5" width="3" height="8" rx="1"/><rect x="6.5" y="2.5" width="3" height="11" rx="1"/><rect x="10.5" y="2.5" width="3" height="5.5" rx="1"/>',
    timeline: '<path d="M1.75 8h.6M5.9 8h.85M11.6 8h2.65"/><circle cx="4.1" cy="8" r="1.6" fill="currentColor"/><circle cx="9.2" cy="8" r="2.4"/>',
    files: '<path d="M4 1.75h4.75L12.5 5.5v7.75a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V2.75a1 1 0 0 1 1-1z"/><path d="M8.75 1.75V5.5h3.75"/>',
    analytics: '<path d="M3 13.5V9.5M6.5 13.5V5M10 13.5V7.5M13.5 13.5V2.5"/>',
    chat: '<path d="M2.5 4a1.5 1.5 0 0 1 1.5-1.5h8A1.5 1.5 0 0 1 13.5 4v6a1.5 1.5 0 0 1-1.5 1.5H7.2L4.5 13.8v-2.3H4A1.5 1.5 0 0 1 2.5 10z"/>',
    search: '<circle cx="7" cy="7" r="4.5"/><path d="m10.4 10.4 3.1 3.1"/>',
    sidebar: '<rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M6 2.5v11"/>',
    updown: '<path d="M5.5 6 8 3.5 10.5 6M5.5 10 8 12.5 10.5 10"/>',
    plus: '<path d="M8 3.25v9.5M3.25 8h9.5"/>',
    settings: '<path d="M2.5 5h6M11.5 5h2M2.5 11h2M7.5 11h6"/><circle cx="10" cy="5" r="1.5"/><circle cx="6" cy="11" r="1.5"/>',
    user: '<circle cx="8" cy="5.5" r="2.5"/><path d="M3 13.5c.8-2.4 2.8-3.5 5-3.5s4.2 1.1 5 3.5"/>',
    theme: '<circle cx="8" cy="8" r="5.5"/><path d="M8 2.5a5.5 5.5 0 0 1 0 11z" fill="currentColor"/>',
    keyboard: '<rect x="1.75" y="4" width="12.5" height="8" rx="1.5"/><path d="M4.5 7h.01M7 7h.01M9.5 7h.01M12 7h.01M5.5 9.75h5"/>',
    help: '<circle cx="8" cy="8" r="5.5"/><path d="M6.4 6.4a1.7 1.7 0 0 1 3.3.5c0 1.1-1.7 1.4-1.7 2.5M8 11.3h.01"/>',
    signout: '<path d="M6.5 2.5h-3a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h3"/><path d="m10.5 5 3 3-3 3M13.5 8H6"/>',
    check: '<path d="m3.5 8.5 3 3 6-7"/>',
    arrow: '<path d="M3 8h10M9 4l4 4-4 4"/>',
    chev: '<path d="M6 3.5 10.5 8 6 12.5"/>',
    menu: '<path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11"/>',
    close: '<path d="m4 4 8 8M12 4l-8 8"/>',
    grid: '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
    hub: '<circle cx="6" cy="8.5" r="3.5"/><circle cx="10" cy="8.5" r="3.5"/><path d="M6.5 2.5 8 4l1.5-1.5"/>',
    warn: '<path d="M8 2.5 14 13H2z"/><path d="M8 6.75v2.75M8 11.25h.01"/>',
    wait: '<path d="M4.5 2.5h7M4.5 13.5h7M5.5 2.5v1.8L8 8l2.5-3.7V2.5M5.5 13.5v-1.8L8 8l2.5 3.7v1.8"/>',
    bolt: '<path d="M9 1.75 3.5 9H8l-1 5.25L12.5 7H8z"/>',
    calendar: '<rect x="2.5" y="3.5" width="11" height="10" rx="1.5"/><path d="M2.5 6.75h11M5.5 2v3M10.5 2v3"/>',
    flag: '<path d="M4 14V2.5"/><path d="M4 3h8l-2 2.75 2 2.75H4"/>',
    up: '<circle cx="8" cy="8" r="5.5"/><path d="M8 10.75v-5.5M5.6 7.6 8 5.25l2.4 2.35"/>',
    dot: '<circle cx="8" cy="8" r="2.5" fill="currentColor"/>',
    folderplus: '<path d="M2.5 4.5a1 1 0 0 1 1-1h2.8l1.5 1.5h4.7a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1z"/><path d="M8 7.25v3.5M6.25 9h3.5"/>',
    link: '<path d="M6.8 9.2a2.5 2.5 0 0 0 3.5 0l2-2a2.5 2.5 0 0 0-3.5-3.5l-.6.6"/><path d="M9.2 6.8a2.5 2.5 0 0 0-3.5 0l-2 2a2.5 2.5 0 0 0 3.5 3.5l.6-.6"/>'
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || "") + '" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[name] || P.dot) + "</svg>";
  }
  d1.icon = icon;
  d1.ICONS = Object.keys(P);

  /* ── rings, sparklines, segment bars ───────────────────────────── */

  /* A progress ring. pct 0..100. The arc colour is --pc (a project) or --ink. */
  function ring(pct, size, stroke, label) {
    size = size || 16; stroke = stroke || 2;
    var r = (size - stroke) / 2; var c = 2 * Math.PI * r;
    var off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
    return '<svg class="d1-ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '"' +
      (label ? ' role="img" aria-label="' + esc(label) + '"' : ' aria-hidden="true"') + ">" +
      '<circle class="d1-ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '"/>' +
      '<circle class="d1-ring-arc" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" stroke-width="' + stroke + '" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg>';
  }
  function setRing(svg, pct) {
    var arc = svg && svg.querySelector(".d1-ring-arc"); if (!arc) return;
    var c = parseFloat(arc.getAttribute("stroke-dasharray"));
    arc.setAttribute("stroke-dashoffset", (c * (1 - Math.max(0, Math.min(100, pct)) / 100)).toFixed(2));
  }
  d1.ring = ring;
  d1.setRing = setRing;

  /* An eight-week sparkline (oldest first). Returns HTML; the last point is a dot. */
  function spark(values, opts) {
    opts = opts || {};
    var h = opts.height || 36;
    var lo = Math.min.apply(null, values); var hi = Math.max.apply(null, values);
    if (opts.zero) lo = 0;
    var span = hi - lo || 1;
    var pts = values.map(function (v, i) {
      var x = values.length > 1 ? (i / (values.length - 1)) * 100 : 50;
      var y = 4 + (1 - (v - lo) / span) * (h - 8);
      return [x, y];
    });
    var line = pts.map(function (p) { return p[0].toFixed(2) + "," + p[1].toFixed(2); }).join(" ");
    var area = "0," + h + " " + line + " 100," + h;
    var last = pts[pts.length - 1];
    return '<div class="d1-sparkwrap' + (opts.warn ? " d1-sparkwrap--warn" : "") + '" style="height:' + h + 'px" aria-hidden="true">' +
      '<svg class="d1-spark' + (opts.warn ? " d1-spark--warn" : "") + '" viewBox="0 0 100 ' + h + '" preserveAspectRatio="none" height="' + h + '">' +
      '<polygon class="d1-spark-area" points="' + area + '"/>' +
      '<line class="d1-spark-base" x1="0" x2="100" y1="' + (h - 0.5) + '" y2="' + (h - 0.5) + '"/>' +
      '<polyline points="' + line + '"/></svg>' +
      '<span class="d1-spark-dot" style="left:' + last[0] + "%;top:" + last[1] + 'px"></span></div>';
  }
  d1.spark = spark;

  /* Parts of a whole, labelled where they sit. parts: [{ key, value, label }]. */
  function segbar(parts, opts) {
    opts = opts || {};
    return '<div class="d1-segbar' + (opts.cls ? " " + opts.cls : "") + '" role="img" aria-label="' + esc(opts.label || parts.map(function (p) { return p.value + " " + p.label; }).join(", ")) + '">' +
      parts.map(function (p) {
        return '<span data-k="' + esc(p.key) + '" style="flex-grow:' + p.value + ";" + (p.value ? "" : "min-width:0;") + '"></span>';
      }).join("") + "</div>";
  }
  function setSegbar(bar, parts) {
    if (!bar) return;
    parts.forEach(function (p) {
      var s = bar.querySelector('[data-k="' + p.key + '"]');
      if (s) { s.style.flexGrow = p.value; s.style.minWidth = p.value ? "" : "0"; }
    });
  }
  d1.segbar = segbar;
  d1.setSegbar = setSegbar;

  /* ── ticking figures ───────────────────────────────────────────── */

  /* A figure whose digits roll to the new value when a fact changes. Never on load. */
  function fig(value, cls) {
    var s = String(value);
    return '<span class="d1-tick' + (cls ? " " + cls : "") + '" data-v="' + esc(s) + '"><span class="sr-only">' + esc(s) + "</span>" +
      s.split("").map(function (ch) { return '<span class="d1-tick-d" aria-hidden="true"><span>' + esc(ch) + "</span></span>"; }).join("") + "</span>";
  }
  function tickTo(node, value) {
    if (!node) return;
    var next = String(value); var prev = node.getAttribute("data-v") || "";
    if (next === prev) return;
    node.setAttribute("data-v", next);
    var up = Number(next) >= Number(prev);
    var width = Math.max(next.length, prev.length);
    var a = prev.padStart(width, " "); var b = next.padStart(width, " ");
    var html = '<span class="sr-only">' + esc(next) + "</span>";
    var moving = [];
    for (var i = 0; i < width; i++) {
      var o = a[i]; var n = b[i];
      if (n === " ") continue;
      if (o === n || reduced()) { html += '<span class="d1-tick-d" aria-hidden="true"><span>' + esc(n) + "</span></span>"; continue; }
      moving.push(i);
      html += '<span class="d1-tick-d" aria-hidden="true" data-move="1">' +
        (o !== " " ? '<span class="d1-tick-old">' + esc(o) + "</span>" : "") +
        '<span class="d1-tick-new" style="transform:translateY(' + (up ? "100%" : "-100%") + ');opacity:0">' + esc(n) + "</span></span>";
    }
    node.innerHTML = html;
    if (!moving.length) return;
    node.getBoundingClientRect();
    requestAnimationFrame(function () {
      $$('[data-move="1"]', node).forEach(function (d) {
        var o = d.querySelector(".d1-tick-old"); var n = d.querySelector(".d1-tick-new");
        if (o) { o.style.transform = "translateY(" + (up ? "-100%" : "100%") + ")"; o.style.opacity = "0"; }
        if (n) { n.style.transform = "none"; n.style.opacity = "1"; }
      });
      setTimeout(function () {
        $$('[data-move="1"]', node).forEach(function (d) {
          var o = d.querySelector(".d1-tick-old"); if (o) o.remove();
          d.removeAttribute("data-move");
        });
      }, 460);
    });
  }
  d1.fig = fig;
  d1.tickTo = tickTo;

  /* ── the rail stack: every project's Master 4 marks on one time axis ── */

  var DAY = 86400000;
  function tOf(iso) { var a = String(iso).slice(0, 10).split("-").map(Number); return Date.UTC(a[0], a[1] - 1, a[2]); }
  function isoOfT(t) { var d = new Date(Math.round(t / DAY) * DAY); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); }
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function isPastS(s) { return s === "done" || s === "finalDone" || s === "passed"; }
  function isNextS(s) { return s === "next" || s === "finalNext"; }
  function isFinalS(s) { return s === "final" || s === "finalNext" || s === "finalDone"; }

  /* Ranges, relative to the pinned day. Changing range glides the today line. */
  var RANGES = [
    { id: "quarter", label: "3 months", aria: "The next three months" },
    { id: "half", label: "6 months", aria: "The next six months" },
    { id: "year", label: "This year", aria: "This calendar year" },
    { id: "all", label: "All dates", aria: "Every date in every project" }
  ];
  function rangeSpan(id, projects) {
    var T = tOf(D.today());
    if (id === "quarter") return { from: T - 14 * DAY, to: T + 92 * DAY };
    if (id === "half") return { from: T - 21 * DAY, to: T + 175 * DAY };
    if (id === "year") { var y = new Date(T).getUTCFullYear(); return { from: Date.UTC(y, 0, 1), to: Date.UTC(y, 11, 31) }; }
    var lo = T, hi = T;
    (projects || D.activeProjects()).forEach(function (p) {
      D.milestones(p).forEach(function (m) { var t = tOf(m.date); if (t < lo) lo = t; if (t > hi) hi = t; });
    });
    var a = new Date(lo); var b = new Date(hi);
    return { from: Date.UTC(a.getUTCFullYear(), a.getUTCMonth(), 1), to: Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + 1, 0) };
  }
  /* The axis: x(date) as a percentage of the track, the month ticks, and the day under
     any point. A range is a preset id, { from, to } as dates, or { fromT, toT } in ms
     (the peek uses exact ms so today stays on the same pixel while the axis spreads). */
  function axis(range, projects) {
    var s;
    if (range && typeof range === "object") s = range.fromT != null ? { from: range.fromT, to: range.toT } : { from: tOf(range.from), to: tOf(range.to) };
    else s = rangeSpan(range || "half", projects);
    var span = s.to - s.from;
    var x = function (iso) { return ((tOf(iso) - s.from) / span) * 100; };
    var ticks = [];
    var d = new Date(s.from);
    var m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
    if (m < s.from) m = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    var multiYear = new Date(s.from).getUTCFullYear() !== new Date(s.to).getUTCFullYear();
    while (m <= s.to) {
      var md = new Date(m);
      ticks.push({ iso: isoOfT(m), x: ((m - s.from) / span) * 100, label: MON[md.getUTCMonth()] + (multiYear && md.getUTCMonth() === 0 ? " " + md.getUTCFullYear() : ""), jan: md.getUTCMonth() === 0 });
      m = Date.UTC(md.getUTCFullYear(), md.getUTCMonth() + 1, 1);
    }
    return {
      from: isoOfT(s.from), to: isoOfT(s.to), fromT: s.from, toT: s.to, span: span, x: x, ticks: ticks, today: x(D.today()),
      dayAt: function (pct) { return isoOfT(s.from + (Math.max(0, Math.min(100, pct)) / 100) * span); }
    };
  }

  function clampPct(v) { return Math.max(0, Math.min(100, v)); }

  /* Month labels for an axis of width w: every month that has room for its word. The
     today chip lives on its own tier above, so it never hides a month. */
  function monthLabels(ax, w, cls) {
    var last = -1e9; var html = "";
    ax.ticks.forEach(function (t) {
      var px = (t.x / 100) * w;
      var lw = t.label.length * 7.4 + 8;
      if (px < -1 || px + lw > w + 6 || px - last < 40) return;
      html += '<span class="' + cls + (t.jan ? " is-jan" : "") + '" style="left:' + t.x + '%">' + esc(t.label) + "</span>";
      last = px;
    });
    /* The first month of runway is the one a coordinator needs most: if the range opens
       mid-month, name that month at the left edge when there is room before the first tick. */
    var first = ax.ticks.length ? (ax.ticks[0].x / 100) * w : w;
    if (first > 44) {
      var lab = MON[new Date(ax.fromT).getUTCMonth()];
      html = '<span class="' + cls + ' is-lead" style="left:0%">' + esc(lab) + "</span>" + html;
    }
    return html;
  }

  /*
   * The scrubber: one vertical line through every row of a stack, a date pill on the
   * axis tier, the marks within three days of it raised to full ink with their names
   * beside them, and one readout line in the panel's sub-line. Pointer, or the tier
   * focused and the arrow keys (a week a step). cfg: { host, tier, layer, axis(),
   * rows() -> [{ el, track, name, marks: [{ el, iso, title }] }], readout }.
   */
  function scrubber(cfg) {
    var line = el("span", "d1-scrub");
    line.setAttribute("aria-hidden", "true");
    line.innerHTML = '<span class="d1-scrub-pill"></span>';
    cfg.layer.appendChild(line);
    var pill = line.firstChild;
    var tier = cfg.tier;
    var readout = cfg.readout || null;
    var orig = readout ? readout.innerHTML : null;
    var cur = null; var on = false; var focused = false;
    tier.tabIndex = 0;
    tier.setAttribute("role", "slider");
    tier.setAttribute("aria-label", "Move along the timeline. Arrow keys step a week.");
    tier.setAttribute("aria-valuemin", "0");

    function rows() { return cfg.rows(); }
    function labIn(track) {
      var l = track.querySelector(":scope > .d1-scrub-lab");
      if (!l) { l = el("span", "d1-scrub-lab"); l.setAttribute("aria-hidden", "true"); track.appendChild(l); }
      return l;
    }
    function show(iso) {
      var ax = cfg.axis();
      if (iso < ax.from) iso = ax.from;
      if (iso > ax.to) iso = ax.to;
      cur = iso;
      var x = ax.x(iso);
      line.style.left = x + "%";
      pill.textContent = K.fmtDay(iso);
      pill.setAttribute("data-a", x < 8 ? "l" : x > 92 ? "r" : "c");
      var from = D.addDays(iso, -3); var to = D.addDays(iso, 3);
      var count = 0; var names = [];
      rows().forEach(function (r) {
        var hits = [];
        r.marks.forEach(function (m) {
          var hit = m.iso >= from && m.iso <= to;
          m.el.classList.toggle("is-hit", hit);
          if (hit) hits.push(m);
        });
        r.el.classList.toggle("has-hit", hits.length > 0);
        var lab = labIn(r.track);
        if (hits.length) {
          var hx = ax.x(hits[0].iso);
          lab.innerHTML = hits.map(function (m) { return "<b>" + esc(m.title) + '</b><span class="d1-fig-xs">' + esc(K.fmtShort(m.iso)) + "</span>"; }).join('<span class="d1-scrub-sep"></span>');
          lab.style.left = hx + "%";
          lab.setAttribute("data-a", hx > 62 ? "r" : "l");
          lab.setAttribute("data-on", "true");
          count += hits.length; names.push(r.name);
        } else lab.removeAttribute("data-on");
      });
      var text = (from.slice(5, 7) === to.slice(5, 7) ? Number(from.slice(8)) : K.fmtShort(from)) + " to " + K.fmtShort(to) + " · " +
        (count ? D.plural(count, "date") + " · " + names.join(", ") : "No dates");
      if (readout) { readout.textContent = text; readout.classList.add("is-scrub"); }
      tier.setAttribute("aria-valuemax", String(D.daysBetween(ax.from, ax.to)));
      tier.setAttribute("aria-valuenow", String(D.daysBetween(ax.from, iso)));
      tier.setAttribute("aria-valuetext", K.fmtDay(iso) + ". " + text);
      if (!on) { line.setAttribute("data-on", "true"); cfg.host.setAttribute("data-scrub", "true"); on = true; }
    }
    function hide() {
      if (!on) return;
      on = false;
      line.removeAttribute("data-on");
      cfg.host.removeAttribute("data-scrub");
      rows().forEach(function (r) {
        r.el.classList.remove("has-hit");
        r.marks.forEach(function (m) { m.el.classList.remove("is-hit"); });
        var l = r.track.querySelector(":scope > .d1-scrub-lab"); if (l) l.removeAttribute("data-on");
      });
      if (readout) { readout.innerHTML = orig; readout.classList.remove("is-scrub"); }
    }
    function onMove(e) {
      if (e.pointerType === "touch") return;
      if (e.target && e.target.closest && e.target.closest("[data-noscrub]")) { if (!focused) hide(); return; }
      var r = tier.getBoundingClientRect();
      var hr = cfg.host.getBoundingClientRect();
      /* The layer spans exactly the axis, so it maps a pointer to a day. */
      var lr = cfg.layer.getBoundingClientRect();
      if (e.clientX < lr.left - 2 || e.clientX > lr.right + 2 || e.clientY < r.top || e.clientY > hr.bottom) { if (!focused) hide(); return; }
      show(cfg.axis().dayAt(((e.clientX - lr.left) / lr.width) * 100));
    }
    function onLeave() { if (focused) show(cur || D.today()); else hide(); }
    function onKey(e) {
      var step = { ArrowRight: 7, ArrowLeft: -7, ArrowUp: 7, ArrowDown: -7, PageUp: 28, PageDown: -28 }[e.key];
      var ax = cfg.axis();
      if (step) { e.preventDefault(); show(D.addDays(cur || D.today(), step)); }
      else if (e.key === "Home") { e.preventDefault(); show(ax.from); }
      else if (e.key === "End") { e.preventDefault(); show(ax.to); }
      else if (e.key === "Escape" && on) { e.preventDefault(); e.stopPropagation(); tier.blur(); }
    }
    function onFocus() { focused = true; show(cur || D.today()); }
    function onBlur() { focused = false; hide(); }
    cfg.host.addEventListener("pointermove", onMove);
    cfg.host.addEventListener("pointerleave", onLeave);
    tier.addEventListener("keydown", onKey);
    tier.addEventListener("focus", onFocus);
    tier.addEventListener("blur", onBlur);
    return {
      refresh: function () { if (on && cur) show(cur); },
      hide: hide,
      destroy: function () {
        cfg.host.removeEventListener("pointermove", onMove);
        cfg.host.removeEventListener("pointerleave", onLeave);
        tier.removeEventListener("keydown", onKey);
        tier.removeEventListener("focus", onFocus);
        tier.removeEventListener("blur", onBlur);
        if (readout && on) readout.innerHTML = orig;
        line.remove();
      }
    };
  }
  d1.scrubber = scrubber;

  /*
   * Lab.d1.stack.render(el, projects, opts) draws one row per project on a shared
   * axis with one today line. opts: range ('quarter'|'half'|'year'|'all', { from, to }
   * or { fromT, toT }), size ('mini' | 'full'), labels ('next' | 'all' | 'none'),
   * name, end, selected, href(project), onSelect, onHover, caption, dense (40px mini
   * rows), tier (the today tier, default true), scrub (the scrubber, default true on a
   * desk), maxLanes (full rows: label lanes under the line, default 4).
   * Returns { el, axis, range, setRange(r), spread(from, to), update(), setProjects(list),
   * select(id), destroy() }.
   */
  function stackRender(host, projects, opts) {
    opts = Object.assign({ range: "half", size: "mini", labels: "next", name: true, end: true, selected: null, tier: true, scrub: !isPhone(), dense: false, maxLanes: 4 }, opts || {});
    var inst = { el: host, range: opts.range };
    var list = projects.slice();
    var full = opts.size === "full";
    var lanesOn = full && opts.labels === "all";
    host.classList.add("d1-st");
    host.setAttribute("data-size", opts.size);
    if (!opts.name) host.classList.add("d1-st--noname");
    if (!opts.end) host.classList.add("d1-st--noend");
    if (!opts.tier) host.classList.add("d1-st--notier");
    if (opts.dense) host.classList.add("d1-st--dense");
    var refs = {};
    var scrub = null;

    function rowHTML(p) {
      var rail = D.rail(p);
      var cd = D.countdown(p);
      var st = D.standing(p);
      var next = D.nextMilestone(p);
      var marks = rail.map(function (r, i) {
        var m = r.milestone;
        return '<span class="d1-st-m" data-i="' + i + '" data-date="' + esc(m.date) + '" data-state="' + esc(r.state) + '" data-title="' + esc(m.name) + '" data-tip="' + esc(m.name + " · " + K.fmtDay(m.date) + " · " + r.status) + '">' + Lab.rail.markHTML(r.state, full && !reduced()) + "</span>";
      }).join("");
      var labels = "";
      if (opts.labels !== "none") {
        rail.forEach(function (r, i) {
          var nx = isNextS(r.state); var past = isPastS(r.state); var fy = r.state === "forYou"; var fin = isFinalS(r.state);
          if (opts.labels === "next" && !nx) return;
          var pri = fin ? 0 : nx ? 1 : fy ? 2 : past ? 4 : 3;
          var when = opts.labels === "next" ? K.relative(r.milestone.date) : K.fmtShort(r.milestone.date) + (past ? "" : " · " + K.relative(r.milestone.date));
          var tag = opts.labels === "all" && (nx || fy) ? '<i class="d1-st-tag' + (nx ? " is-next" : "") + '">' + esc(nx ? (r.days === 0 ? "Today" : "Next") : r.status) + "</i>" : "";
          labels += '<span class="d1-st-lab' + (nx ? " d1-st-lab--next" : "") + (fin || fy ? " d1-st-lab--strong" : "") + (past ? " d1-st-lab--done" : "") + '" data-i="' + i + '" data-pri="' + pri + '" data-date="' + esc(r.milestone.date) + '">' +
            "<b>" + tag + esc(r.milestone.name) + '</b><span class="d1-fig-xs">' + esc(when) + "</span></span>";
        });
      }
      var aria = p.name + ". " + (next ? "Next: " + next.name + ", " + K.fmtDay(next.date) + ", " + K.relative(next.date) + ". " : "") +
        "Big day " + K.fmtDay(p.date) + ", " + cd.label + ". " + st.label + ".";
      var href = opts.href ? opts.href(p) : K.href("plan", { project: p.id });
      return '<a class="d1-st-row' + (opts.selected === p.id ? " is-selected" : "") + '" href="' + esc(href) + '" data-pid="' + esc(p.id) + '" data-to aria-label="' + esc(aria) + '">' +
        (opts.name ? '<span class="d1-st-name"><span class="d1-swatch" data-pc="' + p.colour + '"></span><span class="d1-st-nametext"><b>' + esc(p.name) + '</b><span class="d1-st-sub' + (st.tone === "warn" ? " d1-warn" : "") + '">' + esc(st.label) + (d1.standingWhy(st) ? '<span class="d1-st-why"> · ' + esc(d1.standingWhy(st)) + "</span>" : "") + "</span></span></span>" : "") +
        '<span class="d1-st-track rl ' + (full ? "rl--compact" : "rl--mini") + '" aria-hidden="true">' +
        '<span class="d1-st-line"></span><span class="d1-st-done"></span><span class="d1-st-run"></span>' + marks + labels +
        '<span class="d1-st-over d1-st-over--l"></span><span class="d1-st-over d1-st-over--r"></span></span>' +
        (opts.end ? '<span class="d1-st-end"><span class="d1-st-days"><span class="d1-fig-m">' + esc(cd.days) + '</span><small>' + (cd.days === 1 ? " day" : " days") + '</small></span><span class="d1-st-date">' + esc(K.fmtDay(p.date)) + "</span></span>" : "") +
        "</a>";
    }

    function ownRows() { return $$(":scope > .d1-st-body > .d1-st-rows > [role='listitem'] > .d1-st-row", host); }

    function build() {
      if (scrub) { scrub.destroy(); scrub = null; }
      host.innerHTML =
        '<div class="d1-st-head"><span class="d1-st-hname" aria-hidden="true">' + (opts.name ? "Project" : "") + '</span><span class="d1-st-axis">' + (opts.tier ? '<span class="d1-st-tier"></span>' : "") + '<span class="d1-st-months" aria-hidden="true"></span></span><span class="d1-st-hend" aria-hidden="true">' + (opts.end ? "Big day" : "") + "</span></div>" +
        '<div class="d1-st-body"><div class="d1-st-layer" aria-hidden="true"><span class="d1-st-past"></span><span class="d1-st-grid"></span><span class="d1-st-today">' + (opts.tier ? '<span class="d1-st-todaychip">Today · ' + esc(K.fmtShort(D.today())) + "</span>" : "") + "</span></div>" +
        '<div class="d1-st-rows" role="list" aria-label="' + esc(opts.caption || "Projects on one timeline") + '">' + list.map(function (p) { return '<div role="listitem">' + rowHTML(p) + "</div>"; }).join("") + "</div></div>" +
        '<div class="d1-st-tip" role="presentation"></div>';
      refs.axis = $(":scope > .d1-st-head .d1-st-axis", host);
      refs.months = $(":scope > .d1-st-head .d1-st-months", host);
      refs.tier = $(":scope > .d1-st-head .d1-st-tier", host);
      refs.layer = $(":scope > .d1-st-body > .d1-st-layer", host);
      refs.grid = $(".d1-st-grid", refs.layer);
      refs.today = $(".d1-st-today", refs.layer);
      refs.past = $(".d1-st-past", refs.layer);
      refs.tip = $(":scope > .d1-st-tip", host);
      place(true);
      if (opts.scrub && opts.tier && refs.tier) {
        var panel = host.closest(".d1-panel");
        scrub = scrubber({
          host: host, tier: refs.tier, layer: refs.layer,
          axis: function () { return inst.axis; },
          readout: opts.readout === false ? null : (opts.readout || (panel ? $(".d1-panel-head .d1-sub", panel) : null)),
          rows: function () {
            return ownRows().map(function (row) {
              var p = D.project(row.getAttribute("data-pid"));
              var track = $(".d1-st-track", row);
              return { el: row, track: track, name: p ? p.name : "", marks: $$(".d1-st-m", track).map(function (m) { return { el: m, iso: m.getAttribute("data-date"), title: m.getAttribute("data-title") }; }) };
            });
          }
        });
      }
    }

    /* Full rows name every date: labels hang from their marks on short stems, in lanes
       under the line, in Master 4's order (final, next, for guests, then the rest),
       each in the first lane where neither it nor a stem crosses another. */
    function laneLabels(row, tw) {
      var y = parseFloat(getComputedStyle(host).getPropertyValue("--st-y")) || 22;
      var LANE0 = y + 18, LANE_H = 40;
      var labs = $$(".d1-st-lab", row).map(function (l) {
        var x = inst.axis.x(l.getAttribute("data-date"));
        return { el: l, x: x, px: (x / 100) * tw, w: l.offsetWidth, pri: Number(l.getAttribute("data-pri")) };
      }).filter(function (L) {
        var inside = L.x >= -0.3 && L.x <= 100.3;
        if (!inside) { L.el.style.left = L.x + "%"; L.el.style.opacity = "0"; L.el.setAttribute("data-hidden", ""); }
        return inside;
      });
      labs.sort(function (a, b) { return a.px - b.px; });
      /* A label hangs on a stem from its mark. In lane k it may not overlap another label
         in lane k, its stem may not cross a label in a lane above it, and it may not cover
         the stem of a label below it. Labels left of a pivot open to the right, labels
         right of it open to the left, and the lanes step down away from the pivot, so
         neighbours stair-step instead of hiding each other. Every pivot is tried; the
         layout that names the most (Master 4's order breaks ties) in the fewest lanes wins. */
      function fits(placed, k, a, b, px) {
        return placed.every(function (P) {
          if (P.k === k) return b + 12 <= P.a || a >= P.b + 12;
          if (P.k < k) return px < P.a - 6 || px > P.b + 6;
          return P.px < a - 6 || P.px > b + 6;
        });
      }
      function attempt(pivot, drop) {
        var order = [];
        for (var d = 0; d < labs.length; d++) {
          var li = pivot - 1 - d; var ri = pivot + d;
          if (li >= 0) order.push(li);
          if (ri < labs.length) order.push(ri);
        }
        var placed = []; var res = {}; var depth = -1; var missing = 0; var cost = 0;
        order.forEach(function (i) {
          var L = labs[i];
          if (drop[i]) return;
          var left = i < pivot;
          var cands = left ? [["l", L.px, L.px + L.w], ["r", L.px - L.w, L.px]] : [["r", L.px - L.w, L.px], ["l", L.px, L.px + L.w]];
          var pick = null;
          for (var k = 0; k < opts.maxLanes && !pick; k++) {
            for (var c = 0; c < 2 && !pick; c++) {
              var a = cands[c][1]; var b = cands[c][2];
              if (a < -2 || b > tw + 2) continue;
              if (fits(placed, k, a, b, L.px)) pick = { k: k, side: cands[c][0], a: a, b: b, px: L.px };
            }
          }
          if (pick) { placed.push(pick); res[i] = pick; depth = Math.max(depth, pick.k); }
          else { missing++; cost += 10 - L.pri; }
        });
        return { res: res, depth: depth, missing: missing, cost: cost };
      }
      var best = null;
      var drop = {};
      for (var round = 0; round <= labs.length; round++) {
        best = null;
        for (var pv = 0; pv <= labs.length; pv++) {
          var r = attempt(pv, drop);
          if (!best || r.cost < best.cost || (r.cost === best.cost && r.depth < best.depth)) best = r;
        }
        if (!best.missing) break;
        /* Something could not be named: let the least important label go (an unnamed one
           first among equals), and lay the rest out again. */
        var cand = -1;
        labs.forEach(function (L, i) {
          if (drop[i]) return;
          if (cand < 0 || L.pri > labs[cand].pri || (L.pri === labs[cand].pri && !best.res[i] && best.res[cand])) cand = i;
        });
        if (cand < 0) break;
        drop[cand] = true;
      }
      /* When labels are wider than the gaps between marks, a pivot cannot name them all.
         Then read the cover order instead: a label that spans another mark hangs below
         that mark's label, so every stem stays clear. Try each split of opening right
         and opening left, and keep the shallowest layout that names every mark. */
      function dagAttempt(split) {
        var spans = labs.map(function (L, i) {
          var left = i < split;
          for (var t = 0; t < 2; t++) {
            var a = left ? L.px : L.px - L.w; var b = left ? L.px + L.w : L.px;
            if (a >= -2 && b <= tw + 2) return { side: left ? "l" : "r", a: a, b: b };
            left = !left;
          }
          return null;
        });
        if (spans.some(function (x) { return !x; })) return null;
        var n = labs.length; var covers = []; var coveredBy = []; var i, j;
        for (i = 0; i < n; i++) { covers.push([]); coveredBy.push([]); }
        for (i = 0; i < n; i++) for (j = 0; j < n; j++) {
          if (i !== j && labs[j].px >= spans[i].a - 6 && labs[j].px <= spans[i].b + 6) { covers[i].push(j); coveredBy[j].push(i); }
        }
        var wait = covers.map(function (c) { return c.length; });
        var queue = []; var order = [];
        for (i = 0; i < n; i++) if (!wait[i]) queue.push(i);
        while (queue.length) {
          var q = queue.shift(); order.push(q);
          coveredBy[q].forEach(function (k) { if (--wait[k] === 0) queue.push(k); });
        }
        if (order.length < n) return null;
        var placed = []; var res = {}; var depth = -1;
        for (var o = 0; o < order.length; o++) {
          var ix = order[o]; var sp = spans[ix]; var lo = 0;
          covers[ix].forEach(function (c) { lo = Math.max(lo, res[c].k + 1); });
          var pick = null;
          for (var k = lo; k < opts.maxLanes && !pick; k++) {
            if (fits(placed, k, sp.a, sp.b, labs[ix].px)) pick = { k: k, side: sp.side, a: sp.a, b: sp.b, px: labs[ix].px };
          }
          if (!pick) return null;
          placed.push(pick); res[ix] = pick; depth = Math.max(depth, pick.k);
        }
        return { res: res, depth: depth, missing: 0, cost: 0 };
      }
      var dropped = Object.keys(drop).length > 0;
      if (best && (dropped || best.missing)) {
        var dagBest = null;
        for (var sp = 0; sp <= labs.length; sp++) {
          var dr = dagAttempt(sp);
          if (dr && (!dagBest || dr.depth < dagBest.depth)) dagBest = dr;
        }
        if (dagBest) best = dagBest;
      }
      var used = best ? best.depth : -1;
      labs.forEach(function (L, i) {
        var pick = best && best.res[i];
        L.el.style.left = L.x + "%";
        L.el.style.opacity = pick ? "1" : "0";
        L.el.toggleAttribute("data-hidden", !pick);
        if (pick) {
          var top = LANE0 + pick.k * LANE_H;
          L.el.style.top = top + "px";
          L.el.style.setProperty("--stem", top - y + "px");
          L.el.classList.toggle("is-right", pick.side === "r");
        }
      });
      row.style.height = (used < 0 ? y + 24 : LANE0 + (used + 1) * LANE_H) + "px";
    }

    function place(still) {
      var ax = axis(inst.range, opts.allProjects || list);
      inst.axis = ax;
      if (still) host.setAttribute("data-still", "true");
      var w = refs.axis.clientWidth || 600;
      refs.months.innerHTML = monthLabels(ax, w, "d1-st-month");
      refs.grid.innerHTML = ax.ticks.map(function (t) { return '<span class="d1-st-gl' + (t.jan ? " is-jan" : "") + '" style="left:' + t.x + '%"></span>'; }).join("");
      var tx = ax.today;
      refs.today.style.left = tx + "%";
      refs.today.style.opacity = tx < 0 || tx > 100 ? "0" : "1";
      var chip = $(".d1-st-todaychip", refs.today);
      if (chip) {
        var cw = chip.offsetWidth; var tpx = (tx / 100) * w;
        var shift = Math.max(0, cw / 2 + 4 - tpx - 16) - Math.max(0, tpx + cw / 2 + 4 - w - 16);
        chip.style.transform = "translateX(calc(-50% + " + Math.round(shift) + "px))";
      }
      refs.past.style.width = clampPct(tx) + "%";
      ownRows().forEach(function (row) {
        var p = D.project(row.getAttribute("data-pid"));
        var rail = D.rail(p);
        if (!rail.length) return;
        var first = ax.x(rail[0].milestone.date); var last = ax.x(rail[rail.length - 1].milestone.date);
        var lastDone = -1;
        rail.forEach(function (r, i) { if (isPastS(r.state)) lastDone = i; });
        var line = $(".d1-st-line", row); var done = $(".d1-st-done", row);
        line.style.left = clampPct(first) + "%"; line.style.width = Math.max(0, clampPct(last) - clampPct(first)) + "%";
        var de = lastDone >= 0 ? ax.x(rail[lastDone].milestone.date) : first;
        done.style.left = clampPct(first) + "%"; done.style.width = Math.max(0, clampPct(de) - clampPct(first)) + "%";
        var run = $(".d1-st-run", row);
        var nx = -1;
        rail.forEach(function (r) { if (nx < 0 && isNextS(r.state)) nx = ax.x(r.milestone.date); });
        if (nx >= 0 && tx <= 100) { run.style.left = clampPct(tx) + "%"; run.style.width = Math.max(0, clampPct(nx) - clampPct(tx)) + "%"; run.style.opacity = "1"; }
        else run.style.opacity = "0";
        var before = 0;
        $$(".d1-st-m", row).forEach(function (m) {
          var x = ax.x(m.getAttribute("data-date"));
          m.style.left = x + "%";
          m.style.opacity = x < -0.5 || x > 100.5 ? "0" : "1";
          if (x < -0.5) before++;
        });
        var tw = $(".d1-st-track", row).clientWidth || w;
        if (lanesOn) {
          if (!inst.freeze) laneLabels(row, tw);
          else $$(".d1-st-lab", row).forEach(function (lab) { lab.style.left = ax.x(lab.getAttribute("data-date")) + "%"; });
        } else {
          var taken = [];
          $$(".d1-st-lab", row).forEach(function (lab) {
            var x = ax.x(lab.getAttribute("data-date"));
            var inside = x >= 0 && x <= 100;
            var lw = lab.offsetWidth || 120;
            var px = (x / 100) * tw;
            var right = px + lw > tw - 4;
            var a = right ? px - lw + 6 : px - 6;
            var b = a + lw;
            var clash = taken.some(function (iv) { return a < iv[1] + 8 && b > iv[0] - 8; });
            lab.style.left = x + "%";
            lab.classList.toggle("is-right", right);
            lab.style.opacity = inside && !clash ? "1" : "0";
            if (inside && !clash) taken.push([a, b]);
          });
        }
        var finalOut = last > 100.5;
        var ol = $(".d1-st-over--l", row); var or = $(".d1-st-over--r", row);
        ol.textContent = full && before ? before + " earlier" : "";
        ol.style.opacity = full && before ? "1" : "0";
        or.style.opacity = finalOut ? "1" : "0";
        or.setAttribute("title", finalOut ? "Big day " + K.fmtDay(p.date) : "");
      });
      if (scrub) scrub.refresh();
      if (still) { host.getBoundingClientRect(); requestAnimationFrame(function () { host.removeAttribute("data-still"); }); }
    }

    build();

    var tip = refs.tip;
    function onOver(e) {
      if (host.hasAttribute("data-scrub")) { tip.removeAttribute("data-open"); return; }
      var m = e.target.closest && e.target.closest(".d1-st-m");
      if (!m || !host.contains(m) || m.closest(".d1-st") !== host) { tip.removeAttribute("data-open"); return; }
      tip.textContent = m.getAttribute("data-tip");
      var hr = host.getBoundingClientRect(); var mr = m.getBoundingClientRect();
      tip.style.left = Math.min(Math.max(8, mr.left + mr.width / 2 - hr.left), hr.width - 8) + "px";
      tip.style.top = mr.top - hr.top - 8 + "px";
      tip.setAttribute("data-open", "true");
    }
    function onOut(e) { if (!e.relatedTarget || !host.contains(e.relatedTarget) || !e.relatedTarget.closest(".d1-st-m")) tip.removeAttribute("data-open"); }
    host.addEventListener("mouseover", onOver);
    host.addEventListener("mouseout", onOut);
    function ownRow(t) { var row = t.closest && t.closest(".d1-st-row"); return row && row.closest(".d1-st") === host ? row : null; }
    function onClick(e) {
      var row = ownRow(e.target);
      if (!row || !opts.onSelect) return;
      e.preventDefault(); e.stopPropagation();
      opts.onSelect(D.project(row.getAttribute("data-pid")), row, e);
    }
    host.addEventListener("click", onClick, true);
    function onEnter(e) {
      var row = ownRow(e.target);
      if (row && opts.onHover) opts.onHover(D.project(row.getAttribute("data-pid")), row, e);
    }
    host.addEventListener("mouseover", onEnter);
    host.addEventListener("mousemove", onEnter);
    host.addEventListener("focusin", onEnter);
    var lastW = 0;
    var ro = window.ResizeObserver ? new ResizeObserver(function () { var w = host.clientWidth; if (Math.abs(w - lastW) < 0.5) return; lastW = w; place(true); }) : null;
    if (ro) ro.observe(host);

    inst.setRange = function (r) { if (r === inst.range) return; inst.range = r; place(false); };
    /* The peek: lay the rows out at `to` (lanes and height), jump to `from` without
       motion, then glide to `to`. Labels fade in once the marks have spread. */
    inst.spread = function (from, to) {
      inst.range = to; place(true);
      if (reduced()) return;
      inst.freeze = true; inst.range = from;
      host.setAttribute("data-spread", "from");
      place(true);
      inst.freeze = false;
      host.getBoundingClientRect();
      requestAnimationFrame(function () { requestAnimationFrame(function () { inst.range = to; host.removeAttribute("data-spread"); place(false); }); });
    };
    inst.update = function () { build(); };
    inst.setProjects = function (next) { list = next.slice(); build(); };
    inst.select = function (id) { ownRows().forEach(function (r) { r.classList.toggle("is-selected", r.getAttribute("data-pid") === id); }); };
    inst.rows = ownRows;
    inst.destroy = function () { if (scrub) scrub.destroy(); if (ro) ro.disconnect(); host.removeEventListener("mouseover", onOver); host.removeEventListener("mouseout", onOut); host.removeEventListener("click", onClick, true); host.removeEventListener("mouseover", onEnter); host.removeEventListener("mousemove", onEnter); host.removeEventListener("focusin", onEnter); host.innerHTML = ""; };
    return inst;
  }

  /* A range control for a stack: a segmented control that calls onPick(id). */
  function rangeControl(current, onPick) {
    var wrap = el("div", "d1-seg");
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", "Time range");
    wrap.innerHTML = RANGES.map(function (r) { return '<button type="button" data-range="' + r.id + '" aria-pressed="' + (r.id === current) + '" aria-label="' + esc(r.aria) + '">' + esc(r.label) + "</button>"; }).join("");
    wrap.addEventListener("click", function (e) {
      var b = e.target.closest("[data-range]"); if (!b) return;
      $$("[data-range]", wrap).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      onPick(b.getAttribute("data-range"));
    });
    return wrap;
  }

  d1.stack = { render: stackRender, axis: axis, RANGES: RANGES, rangeControl: rangeControl, monthLabels: monthLabels, tOf: tOf, isoOfT: isoOfT, DAY: DAY };

  /* ── the shell ─────────────────────────────────────────────────── */

  /* States that are a view plus a shell overlay, and states that share a view. */
  var VIEW_OF = { peek: "projects", calendar: "timeline", edit: "plan", collapsed: "home", switcher: "home", account: "home", drawer: "home" };
  var OVERLAY = { switcher: 1, account: 1, drawer: 1 };

  var S = {
    root: null, side: null, main: null, top: null, view: null, phonebar: null,
    collapsed: false, open: null, viewId: null, cleanup: null, paramsKey: "",
    release: null, removeEsc: null, tipEl: null, palette: null
  };

  function counts() { return D.sidebarCounts(); }

  var NAV_TOP = [
    { id: "home", label: "Home", icon: "home" }
  ];
  /* Counts in the Work group: live projects, open tasks, and days to the next big day. */
  var NAV_WORK = [
    { id: "projects", label: "Projects", icon: "projects", count: function () { return D.activeProjects().length; }, meta: "live" },
    { id: "tasks", label: "Tasks", icon: "tasks", count: function () { return D.kpis().open.value; }, meta: "open" },
    { id: "timeline", label: "Timeline", icon: "timeline" },
    { id: "files", label: "Files", icon: "files" },
    { id: "analytics", label: "Analytics", icon: "analytics" }
  ];

  function navRow(r) {
    var c = r.count ? r.count() : null;
    return '<a class="d1-nrow" href="' + esc(K.href(r.id)) + '" data-to data-nav="' + r.id + '" data-tip="' + esc(r.label) + '"' + (c != null ? ' data-tip-meta="' + esc(c + (r.meta ? " " + r.meta : "")) + '"' : "") + ' aria-label="' + esc(r.label + (c != null ? ", " + c + (r.meta ? " " + r.meta : "") : "")) + '">' +
      '<span class="d1-nrow-icon">' + icon(r.icon) + "</span>" +
      '<span class="d1-nrow-label">' + esc(r.label) + "</span>" +
      (c != null ? '<span class="d1-nrow-count' + (r.strong && c ? " d1-nrow-count--strong" : "") + '" data-count="' + r.id + '">' + fig(c) + "</span>" : "") + "</a>";
  }

  /* A pinned project: an ink ring of tasks done around a 6px swatch of its colour
     (identity, never state), the name, and days to the big day. Collapsed, the ring
     grows to hold the project's initial. */
  function pinMeta(p) { var pr = D.progress(p); var cd = D.countdown(p); return pr.pct + "% done · " + cd.days + (cd.days === 1 ? " day" : " days"); }
  function pinAria(p) { var pr = D.progress(p); var cd = D.countdown(p); return p.name + ", " + pr.pct + "% of tasks done (" + pr.done + " of " + pr.total + "), big day " + cd.label; }
  function pinRow(p) {
    var pr = D.progress(p); var cd = D.countdown(p);
    return '<a class="d1-nrow d1-pin" href="' + esc(K.href("plan", { project: p.id })) + '" data-to data-nav="pin-' + p.id + '" data-pc="' + p.colour + '" data-tip="' + esc(p.name) + '" data-tip-meta="' + esc(pinMeta(p)) + '" data-tip-always aria-label="' + esc(pinAria(p)) + '">' +
      '<span class="d1-nrow-icon d1-pin-ring" data-ring="' + p.id + '"><span class="d1-pin-s">' + ring(pr.pct, 16, 2) + '<span class="d1-pin-sw"></span></span>' +
        '<span class="d1-pin-l">' + ring(pr.pct, 26, 2) + '<b class="d1-pin-i">' + esc(p.name.charAt(0)) + "</b></span></span>" +
      '<span class="d1-nrow-label">' + esc(p.name) + "</span>" +
      '<span class="d1-nrow-count" data-days="' + p.id + '">' + fig(cd.days) + '<span aria-hidden="true">d</span></span></a>';
  }

  function onlineText() {
    var on = D.online();
    var names = on.map(function (p) { return p.name.split(" ")[0]; });
    if (!names.length) return "No one else is online";
    if (names.length === 1) return names[0] + " is online";
    return names.slice(0, -1).join(", ") + " and " + names[names.length - 1] + " are online";
  }

  function sidebarHTML() {
    var ws = D.workspace(); var me = D.me(); var tr = D.trial(); var c = counts();
    var pins = D.pinned();
    var wsSub = ws.kind + " · " + D.plural(ws.members, "person", "people");
    return '' +
      '<div class="d1-side-top">' +
        '<button type="button" class="d1-ws" id="d1-ws" aria-haspopup="menu" aria-expanded="false" aria-controls="d1-menu-ws" data-tip="' + esc(ws.name) + '" data-tip-meta="Switch workspace" aria-label="' + esc(ws.name + ", " + wsSub + ". Switch workspace") + '">' +
          '<span class="d1-ws-tile" data-pc="' + ws.colour + '">' + esc(ws.initials) + "</span>" +
          '<span class="d1-ws-text"><span class="d1-ws-name">' + esc(ws.name) + '</span><span class="d1-ws-sub">' + esc(wsSub) + "</span></span>" +
          icon("updown", "d1-ws-chev") +
        "</button>" +
        '<button type="button" class="d1-iconbtn d1-drawer-close" id="d1-drawer-close" aria-label="Close menu">' + icon("close") + "</button>" +
        '<button type="button" class="d1-iconbtn d1-collapse" id="d1-collapse" aria-label="Collapse sidebar" aria-keyshortcuts="[" data-tip="Expand sidebar" data-tip-meta="[">' + icon("sidebar") + "</button>" +
      "</div>" +
      '<button type="button" class="d1-search" id="d1-search" aria-haspopup="dialog" aria-keyshortcuts="Control+K" data-tip="Search" data-tip-meta="Ctrl K" aria-label="Search">' + icon("search") + '<span class="d1-search-label">Search</span><span class="d1-kbd">Ctrl K</span></button>' +
      '<nav class="d1-nav" id="d1-nav" aria-label="Main">' +
        '<span class="d1-marker" id="d1-marker" aria-hidden="true"></span>' +
        "<div>" + NAV_TOP.map(navRow).join("") + "</div>" +
        '<div class="d1-group" role="group" aria-labelledby="d1-g-work"><div class="d1-group-label" id="d1-g-work">Work</div>' + NAV_WORK.map(navRow).join("") + "</div>" +
        '<div class="d1-group" role="group" aria-labelledby="d1-g-pins"><div class="d1-group-label" id="d1-g-pins"><span>Your projects</span><span class="d1-fig-xs">' + pins.length + " pinned</span></div>" +
          pins.map(pinRow).join("") +
          '<div class="d1-pairrow">' +
            '<a class="d1-nrow" href="' + esc(K.href("projects")) + '" data-to data-nav="allprojects" data-tip="All projects" data-tip-meta="' + D.projects().length + '" aria-label="All projects, ' + D.projects().length + '"><span class="d1-nrow-icon">' + icon("grid") + '</span><span class="d1-nrow-label">All projects</span></a>' +
            '<a class="d1-nrow" href="' + esc(K.href("hub")) + '" data-to data-nav="hub" data-tip="Wedding hub" aria-label="Wedding hub"><span class="d1-nrow-icon">' + icon("hub") + '</span><span class="d1-nrow-label">Wedding hub</span></a>' +
          "</div>" +
        "</div>" +
        '<div class="d1-group">' +
          navRow({ id: "chat", label: "Chat", icon: "chat", count: function () { return c.chat; } }) +
          '<a class="d1-online" href="' + esc(K.href("chat")) + '" data-to data-tip="' + esc(onlineText()) + '" aria-label="' + esc(onlineText()) + '">' +
            '<span class="d1-online-faces" aria-hidden="true">' + D.online().map(function (p) { return '<span class="d1-avatar">' + esc(p.initials) + '<span class="d1-presence"></span></span>'; }).join("") + "</span>" +
            '<span class="d1-online-text">' + esc(onlineText()) + "</span></a>" +
        "</div>" +
      "</nav>" +
      '<div class="d1-side-foot">' +
        '<div class="d1-trial">' +
          '<span class="d1-trial-ring" data-tip="' + esc(tr.label) + '" role="img" aria-label="' + esc(tr.label) + '">' + ring((tr.daysLeft / tr.days) * 100, 34, 3) + '<b aria-hidden="true">' + tr.daysLeft + "</b></span>" +
          '<span class="d1-trial-title d1-trial-text">' + esc(tr.plan) + '</span><span class="d1-trial-sub d1-trial-text"><span class="mono">' + tr.daysLeft + " of " + tr.days + "</span> days left</span>" +
          '<a class="d1-btn d1-btn--sm" href="' + esc(K.href("upgrade")) + '" data-to data-nav="upgrade">' + esc(tr.action) + "</a>" +
        "</div>" +
        '<button type="button" class="d1-me" id="d1-me" aria-haspopup="menu" aria-expanded="false" aria-controls="d1-menu-me" data-tip="' + esc(me.name) + '" data-tip-meta="Online" aria-label="' + esc(me.name + ", " + me.role + ", online. Account menu") + '">' +
          '<span class="d1-avatar d1-avatar--lg d1-avatar--me">' + esc(me.initials) + '<span class="d1-presence"></span></span>' +
          '<span class="d1-me-text"><span class="d1-me-name">' + esc(me.name) + '</span><span class="d1-me-role">' + esc(me.role) + " · Online</span></span>" +
          icon("updown", "d1-me-chev") +
        "</button>" +
      "</div>";
  }

  /* ── the active marker ─────────────────────────────────────────── */

  function moveMarker(still) {
    var marker = $("#d1-marker"); var nav = $("#d1-nav");
    if (!marker || !nav) return;
    var cur = $('.d1-nrow[aria-current="page"]', nav);
    if (!cur || isPhone()) { marker.style.opacity = "0"; return; }
    var nr = nav.getBoundingClientRect(); var rr = cur.getBoundingClientRect();
    var y = rr.top - nr.top + nav.scrollTop + (rr.height - 16) / 2;
    var x = 2;
    if (still || reduced()) marker.setAttribute("data-still", "true");
    marker.style.transform = "translate(" + x + "px," + y + "px)";
    marker.style.opacity = "1";
    if (still) { marker.getBoundingClientRect(); requestAnimationFrame(function () { marker.removeAttribute("data-still"); }); }
  }

  function setActive(navId, still) {
    $$(".d1-nrow", S.side).forEach(function (r) {
      if (r.getAttribute("data-nav") === navId) r.setAttribute("aria-current", "page");
      else r.removeAttribute("aria-current");
    });
    moveMarker(still);
  }

  /* ── tooltips (the icon rail, and anything with data-tip-always) ── */

  function showTip(target) {
    if (!S.tipEl) return;
    var always = target.hasAttribute("data-tip-always");
    if (!always && (!S.collapsed || isPhone() || !S.side.contains(target))) return hideTip();
    var text = target.getAttribute("data-tip"); if (!text) return hideTip();
    var meta = target.getAttribute("data-tip-meta");
    if (target.id === "d1-collapse") text = S.collapsed ? "Expand sidebar" : "Collapse sidebar";
    S.tipEl.innerHTML = esc(text) + (meta ? '<span class="d1-tip-meta">' + esc(meta) + "</span>" : "");
    var r = target.getBoundingClientRect();
    S.tipEl.style.left = r.right + 10 + "px";
    S.tipEl.style.top = r.top + r.height / 2 - 14 + "px";
    S.tipEl.setAttribute("data-open", "true");
  }
  function hideTip() { if (S.tipEl) S.tipEl.removeAttribute("data-open"); }

  /* ── menus: the switcher and the profile ───────────────────────── */

  function menuKeys(menu, e) {
    var items = $$('[role="menuitem"], [role="menuitemradio"]', menu).filter(function (x) { return x.offsetParent !== null; });
    var i = items.indexOf(document.activeElement);
    var k = e.key;
    if (k === "ArrowDown" || k === "ArrowUp" || k === "Home" || k === "End") {
      e.preventDefault();
      var n = k === "Home" ? 0 : k === "End" ? items.length - 1 : k === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
      if (i < 0) n = k === "ArrowUp" ? items.length - 1 : 0;
      items[n].focus();
    } else if ((k === "ArrowLeft" || k === "ArrowRight") && document.activeElement && document.activeElement.getAttribute("role") === "menuitemradio") {
      e.preventDefault();
      var radios = $$('[role="menuitemradio"][data-theme-pick]', menu);
      var j = radios.indexOf(document.activeElement);
      if (j >= 0) radios[(j + (k === "ArrowRight" ? 1 : -1) + radios.length) % radios.length].focus();
    }
  }

  function switcherHTML() {
    return '<div class="d1-menu-label" id="d1-ws-label">Workspaces</div>' +
      D.workspaces().map(function (w) {
        return '<button type="button" class="d1-mi d1-mi--ws" role="menuitemradio" aria-checked="' + !!w.current + '" data-ws="' + esc(w.id) + '">' +
          '<span class="d1-ws-tile" data-pc="' + w.colour + '">' + esc(w.initials) + "</span>" +
          '<span class="d1-mi-text"><span class="d1-mi-name">' + esc(w.name) + '</span><span class="d1-mi-sub">' + esc(w.kind + " · " + D.plural(w.members, "person", "people")) + "</span></span>" +
          (w.current ? icon("check", "d1-mi-check") : "") + "</button>";
      }).join("") +
      '<div class="d1-menu-sep" role="separator"></div>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="workspace-settings">' + icon("settings") + '<span class="d1-mi-text">Workspace settings</span></button>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="workspace-new">' + icon("plus") + '<span class="d1-mi-text">New workspace</span></button>';
  }

  function accountHTML() {
    var me = D.me(); var ws = D.workspace(); var th = K.theme();
    return '<div class="d1-menu-head"><span class="d1-avatar d1-avatar--lg d1-avatar--me">' + esc(me.initials) + '<span class="d1-presence" style="box-shadow:0 0 0 2px var(--surface)"></span></span>' +
      '<span class="d1-me-text"><span class="d1-me-name">' + esc(me.name) + '</span><span class="d1-me-role">' + esc(me.role + " · " + ws.name) + "</span></span></div>" +
      '<div class="d1-menu-sep" role="separator"></div>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="profile">' + icon("user") + '<span class="d1-mi-text">Profile</span></button>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="settings">' + icon("settings") + '<span class="d1-mi-text">Settings</span></button>' +
      '<div class="d1-mi-theme" role="group" aria-labelledby="d1-theme-label">' + icon("theme") + '<span class="d1-grow" id="d1-theme-label">Theme</span>' +
        '<span class="d1-seg">' +
          '<button type="button" role="menuitemradio" data-theme-pick="dark" aria-checked="' + (th === "dark") + '">Dark</button>' +
          '<button type="button" role="menuitemradio" data-theme-pick="light" aria-checked="' + (th === "light") + '">Light</button>' +
        "</span></div>" +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="shortcuts">' + icon("keyboard") + '<span class="d1-mi-text">Shortcuts</span><span class="d1-kbd">?</span></button>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="help">' + icon("help") + '<span class="d1-mi-text">Help</span></button>' +
      '<div class="d1-menu-sep" role="separator"></div>' +
      '<button type="button" class="d1-mi" role="menuitem" data-go-to="signout">' + icon("signout") + '<span class="d1-mi-text">Sign out</span></button>';
  }

  function placeMenu(menu, opener, kind) {
    var r = opener.getBoundingClientRect();
    var phone = isPhone();
    if (kind === "switcher") {
      menu.style.left = Math.max(8, r.left) + "px";
      menu.style.top = r.bottom + 6 + "px";
      menu.style.width = Math.max(264, phone ? r.width : 264) + "px";
    } else {
      menu.classList.add("d1-menu--up");
      menu.style.left = Math.max(8, r.left) + "px";
      menu.style.bottom = window.innerHeight - r.top + 6 + "px";
      menu.style.width = (S.collapsed && !phone ? 248 : Math.max(232, r.width)) + "px";
      if (S.collapsed && !phone) { menu.style.left = r.right + 10 + "px"; menu.style.bottom = window.innerHeight - r.bottom + "px"; }
    }
  }

  function openMenu(kind, fromState) {
    if (S.open === kind) return;
    closeMenu(true);
    var opener = kind === "switcher" ? $("#d1-ws") : $("#d1-me");
    var menu = el("div", "d1-menu");
    menu.id = kind === "switcher" ? "d1-menu-ws" : "d1-menu-me";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", kind === "switcher" ? "Workspaces" : "Account");
    menu.innerHTML = kind === "switcher" ? switcherHTML() : accountHTML();
    S.root.appendChild(menu);
    placeMenu(menu, opener, kind);
    opener.setAttribute("aria-expanded", "true");
    S.open = kind;
    S.menu = menu;
    hideTip();
    var first = kind === "switcher" ? $('[aria-checked="true"]', menu) : $('[role="menuitem"]', menu);
    S.release = K.trap(menu, { opener: opener, initial: first, onClose: function () { closeMenu(); } });
    menu.addEventListener("keydown", function (e) { menuKeys(menu, e); });
    menu.addEventListener("click", function (e) {
      var t = e.target.closest("button"); if (!t) return;
      if (t.hasAttribute("data-theme-pick")) {
        K.setTheme(t.getAttribute("data-theme-pick"));
        $$("[data-theme-pick]", menu).forEach(function (b) { b.setAttribute("aria-checked", String(b === t)); });
        K.announce((t.getAttribute("data-theme-pick") === "dark" ? "Dark" : "Light") + " theme");
        return;
      }
      if (t.hasAttribute("data-ws")) {
        var w = t.getAttribute("data-ws");
        closeMenu(false, true);
        if (w === D.workspace().id) { K.announce("You are in " + D.workspace().name); return; }
        navigate("workspace", { ws: w });
        return;
      }
      if (t.hasAttribute("data-go-to")) { var to = t.getAttribute("data-go-to"); closeMenu(false, true); navigate(to); }
    });
    setTimeout(function () { document.addEventListener("pointerdown", outside, true); }, 0);
    if (!fromState && (K.state() === "home" || K.state() === "collapsed") && !S.collapsed && kind && OVERLAY[kind]) {
      S.syncing = true; K.setState(kind); S.syncing = false;
    }
  }

  function outside(e) {
    if (!S.menu) return;
    if (S.menu.contains(e.target)) return;
    var opener = S.open === "switcher" ? $("#d1-ws") : $("#d1-me");
    if (opener && opener.contains(e.target)) return;
    closeMenu(false, true);
  }

  function closeMenu(quiet, noFocus) {
    document.removeEventListener("pointerdown", outside, true);
    if (!S.open || S.open === "drawer") return;
    var kind = S.open;
    var opener = kind === "switcher" ? $("#d1-ws") : $("#d1-me");
    if (opener) opener.setAttribute("aria-expanded", "false");
    if (S.menu) S.menu.remove();
    S.menu = null;
    S.open = null;
    if (S.release) { var r = S.release; S.release = null; r(!noFocus); }
    if (quiet !== true && K.state() === kind) { S.syncing = true; K.setState("home"); S.syncing = false; }
  }

  /* ── the phone drawer ──────────────────────────────────────────── */

  function openDrawer(fromState) {
    if (S.open === "drawer") return;
    closeMenu(true);
    S.root.setAttribute("data-drawer", "true");
    var scrim = el("div", "d1-drawer-scrim");
    scrim.addEventListener("click", function () { closeDrawer(); });
    S.root.appendChild(scrim);
    S.scrim = scrim;
    S.open = "drawer";
    S.side.setAttribute("aria-modal", "true");
    S.side.setAttribute("role", "dialog");
    S.side.setAttribute("aria-label", "Menu");
    S.release = K.trap(S.side, { opener: $("#d1-menu-btn"), initial: $('.d1-nrow[aria-current="page"]', S.side) || $("#d1-search"), onClose: function () { closeDrawer(); } });
    if (!fromState && K.state() === "home") { S.syncing = true; K.setState("drawer"); S.syncing = false; }
  }
  function closeDrawer(noFocus) {
    if (S.open !== "drawer") return;
    S.root.removeAttribute("data-drawer");
    if (S.scrim) S.scrim.remove();
    S.scrim = null;
    S.open = null;
    S.side.removeAttribute("aria-modal");
    S.side.removeAttribute("role");
    S.side.removeAttribute("aria-label");
    if (S.release) { var r = S.release; S.release = null; r(!noFocus); }
    if (K.state() === "drawer") { S.syncing = true; K.setState("home"); S.syncing = false; }
  }

  /* ── collapse ──────────────────────────────────────────────────── */

  function setCollapsed(on, fromState) {
    if (isPhone()) return;
    S.collapsed = !!on;
    S.root.setAttribute("data-collapsed", String(S.collapsed));
    var b = $("#d1-collapse");
    if (b) { b.setAttribute("aria-label", S.collapsed ? "Expand sidebar" : "Collapse sidebar"); b.setAttribute("aria-expanded", String(!S.collapsed)); }
    hideTip();
    setTimeout(function () { moveMarker(true); }, 240);
    moveMarker(true);
    if (!fromState) {
      var st = K.state();
      if (S.collapsed && st === "home") { S.syncing = true; K.setState("collapsed"); S.syncing = false; }
      else if (!S.collapsed && st === "collapsed") { S.syncing = true; K.setState("home"); S.syncing = false; }
      K.announce(S.collapsed ? "Sidebar collapsed" : "Sidebar expanded");
    }
  }

  /* ── the command palette ───────────────────────────────────────── */

  var PAGES = [
    { id: "home", label: "Home", icon: "home" }, { id: "projects", label: "Projects", icon: "projects" },
    { id: "tasks", label: "Tasks", icon: "tasks" }, { id: "timeline", label: "Timeline", icon: "timeline" },
    { id: "calendar", label: "Calendar", icon: "calendar" }, { id: "files", label: "Files", icon: "files" },
    { id: "analytics", label: "Analytics", icon: "analytics" },
    { id: "chat", label: "Chat", icon: "chat" }, { id: "hub", label: "Wedding hub", icon: "hub" },
    { id: "automations", label: "Automations", icon: "bolt" }, { id: "settings", label: "Settings", icon: "settings" },
    { id: "shortcuts", label: "Shortcuts", icon: "keyboard" }, { id: "help", label: "Help", icon: "help" }
  ];

  function paletteItems(q) {
    q = (q || "").trim().toLowerCase();
    var match = function (s) { return !q || String(s).toLowerCase().indexOf(q) >= 0; };
    var groups = [];
    var actions = [
      { kind: "go", to: "tasks", params: { compose: "1" }, label: "New task", icon: "plus", meta: "N" },
      { kind: "go", to: "projects", params: { compose: "1" }, label: "New project", icon: "folderplus" },
      { kind: "go", to: "automations", label: "Set up an automation", icon: "bolt" }
    ].filter(function (a) { return match(a.label); });
    var pages = PAGES.filter(function (p) { return match(p.label); }).map(function (p) { return { kind: "go", to: p.id, label: p.label, icon: p.icon }; });
    var projects = D.projects().filter(function (p) { return match(p.name) || match(p.eventTitle); }).map(function (p) {
      return { kind: "go", to: "plan", params: { project: p.id }, label: p.name, sw: p.colour, meta: p.wrapped ? "Wrapped" : D.countdown(p).days + (D.countdown(p).days === 1 ? " day" : " days") };
    });
    var tasks = q ? D.tasks({ open: true }).filter(function (t) { return match(t.title); }).slice(0, 6).map(function (t) {
      return { kind: "go", to: "tasks", params: { project: t.projectId, task: t.id }, label: t.title, icon: "task", meta: D.dueLabel(t) };
    }) : [];
    if (!q) {
      groups.push({ name: "Go to", items: pages.slice(0, 7) });
      groups.push({ name: "Projects", items: projects.slice(0, 6) });
      groups.push({ name: "Do", items: actions });
    } else {
      if (actions.length) groups.push({ name: "Do", items: actions });
      if (pages.length) groups.push({ name: "Go to", items: pages });
      if (projects.length) groups.push({ name: "Projects", items: projects });
      if (tasks.length) groups.push({ name: "Tasks", items: tasks });
    }
    return groups;
  }

  function openPalette() {
    if (S.palette) return;
    closeMenu(true, true);
    if (S.open === "drawer") closeDrawer(true);
    var opener = document.activeElement;
    var scrim = el("div", "d1-scrim");
    var dlg = el("div", "d1-palette");
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-modal", "true");
    dlg.setAttribute("aria-label", "Search");
    dlg.innerHTML =
      '<div class="d1-palette-in">' + icon("search") +
      '<input id="d1-pal-input" type="text" role="combobox" aria-expanded="true" aria-controls="d1-pal-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search projects, tasks and pages" aria-label="Search projects, tasks and pages">' +
      '<span class="d1-kbd">Esc</span></div>' +
      '<div class="d1-palette-list" id="d1-pal-list" role="listbox" aria-label="Results"></div>' +
      '<div class="d1-palette-foot"><span><span class="d1-kbd">↑</span><span class="d1-kbd">↓</span> to move</span><span><span class="d1-kbd">Enter</span> to open</span><span><span class="d1-kbd">Esc</span> to close</span></div>';
    S.root.appendChild(scrim);
    S.root.appendChild(dlg);
    S.palette = { dlg: dlg, scrim: scrim, sel: 0, flat: [] };
    var input = $("#d1-pal-input", dlg);
    var listEl = $("#d1-pal-list", dlg);
    function draw() {
      var groups = paletteItems(input.value);
      var flat = [];
      var html = "";
      groups.forEach(function (g, gi) {
        html += '<div class="d1-palette-group" id="d1-pg-' + gi + '" role="presentation">' + esc(g.name) + "</div>";
        g.items.forEach(function (it) {
          var i = flat.length; flat.push(it);
          html += '<div class="d1-opt" role="option" id="d1-opt-' + i + '" data-i="' + i + '" aria-selected="false">' +
            (it.sw ? '<span class="d1-swatch" data-pc="' + it.sw + '" style="margin:0 3px"></span>' : icon(it.icon)) +
            '<span class="d1-opt-text">' + esc(it.label) + "</span>" + (it.meta ? '<span class="d1-opt-meta">' + esc(it.meta) + "</span>" : "") + "</div>";
        });
      });
      if (!flat.length) html = '<div class="d1-palette-empty">Nothing matches “' + esc(input.value) + "”. Try a project, a task or a page.</div>";
      listEl.innerHTML = html;
      S.palette.flat = flat;
      select(0);
    }
    function select(i) {
      var n = S.palette.flat.length; if (!n) { input.removeAttribute("aria-activedescendant"); return; }
      i = (i + n) % n; S.palette.sel = i;
      $$(".d1-opt", listEl).forEach(function (o) { o.setAttribute("aria-selected", String(Number(o.getAttribute("data-i")) === i)); });
      var cur = $("#d1-opt-" + i, listEl);
      input.setAttribute("aria-activedescendant", "d1-opt-" + i);
      if (cur) cur.scrollIntoView({ block: "nearest" });
    }
    function choose(i) {
      var it = S.palette.flat[i]; if (!it) return;
      closePalette(true);
      navigate(it.to, it.params || {});
    }
    input.addEventListener("input", draw);
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); select(S.palette.sel + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); select(S.palette.sel - 1); }
      else if (e.key === "Enter") { e.preventDefault(); choose(S.palette.sel); }
    });
    listEl.addEventListener("mousemove", function (e) { var o = e.target.closest(".d1-opt"); if (o) select(Number(o.getAttribute("data-i"))); });
    listEl.addEventListener("click", function (e) { var o = e.target.closest(".d1-opt"); if (o) choose(Number(o.getAttribute("data-i"))); });
    scrim.addEventListener("click", function () { closePalette(); });
    draw();
    S.palette.release = K.trap(dlg, { opener: opener && opener !== document.body ? opener : $("#d1-search"), initial: input, onClose: function () { closePalette(); } });
  }
  function closePalette(noFocus) {
    if (!S.palette) return;
    S.palette.dlg.remove(); S.palette.scrim.remove();
    var r = S.palette.release; S.palette = null;
    if (r) r(!noFocus);
  }
  d1.openSearch = openPalette;

  /* ── navigation ────────────────────────────────────────────────── */

  /* Navigate as a person does (a history entry), with optional URL parameters. */
  function navigate(id, params) {
    params = params || {};
    var url = new URL(window.location.href);
    url.searchParams.delete("v");
    url.searchParams.set("state", id);
    url.searchParams.set("theme", K.theme());
    ["project", "task", "ws", "compose", "range", "view", "milestone", "add", "filter"].forEach(function (k) { if (!(k in params)) url.searchParams.delete(k); });
    Object.keys(params).forEach(function (k) { if (params[k] == null) url.searchParams.delete(k); else url.searchParams.set(k, params[k]); });
    try { window.history.pushState({ lab: true }, "", url.href); } catch (e) { /* file:// may refuse */ }
    if (S.open === "drawer") closeDrawer(true);
    if (K.state() === id) { draw(id, id, true); return; }
    K.setState(id, { url: false });
  }
  d1.navigate = navigate;

  /* ── the top bar and the view's main action ────────────────────── */

  function crumbsHTML(crumbs) {
    return crumbs.map(function (c, i) {
      var last = i === crumbs.length - 1;
      var sep = i ? '<svg class="d1-crumb-sep" viewBox="0 0 12 16" aria-hidden="true"><path d="M8 3.5 4 12.5" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/></svg>' : "";
      if (last) return sep + '<span aria-current="page">' + esc(c.label) + "</span>";
      return sep + '<a href="' + esc(K.href(c.to || "home", c.params || {})) + '" data-to>' + esc(c.label) + "</a>";
    }).join("");
  }

  function setTop(entry, ctx) {
    var title = typeof entry.title === "function" ? entry.title(ctx) : entry.title || "Signal Studio";
    var crumbs = typeof entry.crumbs === "function" ? entry.crumbs(ctx) : entry.crumbs;
    if (!crumbs) crumbs = [{ label: D.workspace().name, to: "home" }, { label: title }];
    var action = typeof entry.action === "function" ? entry.action(ctx) : entry.action;
    document.title = title + " · Signal Studio";
    $("#d1-crumbs").innerHTML = crumbsHTML(crumbs);
    $("#d1-phone-title").textContent = title;
    var sub = $("#d1-phone-sub"); if (sub) { sub.textContent = ""; sub.hidden = true; }
    var slot = $("#d1-action"); var pslot = $("#d1-phone-action");
    slot.innerHTML = ""; pslot.innerHTML = "";
    S.actionKey = null;
    if (action) {
      var mk = function (phone) {
        var b = el("button", "d1-btn d1-btn--main" + (phone ? " d1-btn--sm" : ""));
        b.type = "button";
        b.innerHTML = icon(action.icon || "plus") + "<span>" + esc(phone && action.short ? action.short : action.label) + "</span>" + (action.key && !phone ? '<span class="d1-kbd">' + esc(action.key) + "</span>" : "");
        if (action.key) b.setAttribute("aria-keyshortcuts", action.key);
        b.addEventListener("click", function () { runAction(action, ctx); });
        return b;
      };
      slot.appendChild(mk(false));
      pslot.appendChild(mk(true));
      S.actionKey = action.key ? { key: action.key.toLowerCase(), run: function () { runAction(action, ctx); } } : null;
    }
  }
  function runAction(action, ctx) {
    if (typeof action.run === "function") action.run(ctx);
    else if (action.to) navigate(action.to, action.params || {});
  }

  /* ── drawing a view ────────────────────────────────────────────── */

  function entryFor(viewId) {
    var v = Lab.views[viewId];
    if (!v) return null;
    if (typeof v === "function") return { title: viewId, render: v };
    return v;
  }

  function viewIdFor(state) {
    var v = VIEW_OF[state] || state;
    if (Lab.views[v]) return v;
    return Lab.views.missing ? "missing" : "home";
  }

  function makeCtx(state, prev, viewId) {
    return {
      state: state, prev: prev, view: viewId, theme: K.theme(), first: S.first,
      kit: K, derive: D, world: Lab.world, rail: Lab.rail, m4: Lab.m4, d1: d1,
      isPhone: isPhone(), params: K.params(), param: function (k, f) { return K.param(k, f); },
      navigate: navigate, sheet: S.view, main: S.main,
      top: {
        setTitle: function (t) { document.title = t + " · Signal Studio"; $("#d1-phone-title").textContent = t; },
        setSub: function (t) { var sub = $("#d1-phone-sub"); if (sub) { sub.textContent = t || ""; sub.hidden = !t; } },
        setCrumbs: function (c) { $("#d1-crumbs").innerHTML = crumbsHTML(c); },
        setAction: function (a) { var keep = $("#d1-crumbs").innerHTML; setTop({ title: document.title.replace(/ · Signal Studio$/, ""), action: a }, null); $("#d1-crumbs").innerHTML = keep; },
        /* Demote the view's ink-filled action to an outline while another act (an editor's Save) is the main one. */
        demote: function (on) { $$("#d1-action .d1-btn--main, #d1-phone-action .d1-btn--main").forEach(function (b) { b.classList.toggle("is-demoted", !!on); }); }
      }
    };
  }

  function draw(state, prev, force) {
    var viewId = viewIdFor(state);
    var entry = entryFor(viewId);
    var key = K.params().toString().replace(/(^|&)(state|theme|v)=[^&]*/g, "");
    var same = viewId === S.viewId && key === S.paramsKey && !force;

    /* Shell overlays that ride on top of a view. */
    if (state === "collapsed" && !S.collapsed) setCollapsed(true, true);
    if (S.open && S.open !== state && OVERLAY[S.open] && !S.syncing) {
      if (S.open === "drawer") closeDrawer(true); else closeMenu(true, true);
    }

    if (!same) {
      if (typeof S.cleanup === "function") { try { S.cleanup(); } catch (e) { setTimeout(function () { throw e; }); } }
      S.cleanup = null;
      S.view.textContent = "";
      S.view.scrollTop = 0;
      S.view.setAttribute("data-view", viewId);
      S.root.setAttribute("data-chrome", entry && entry.chrome === "none" ? "none" : "full");
      var ctx = makeCtx(state, prev, viewId);
      setTop(entry || {}, ctx);
      setActive(entry && entry.nav ? (typeof entry.nav === "function" ? entry.nav(ctx) : entry.nav) : viewId, S.first);
      if (entry && entry.render) S.cleanup = entry.render(S.view, ctx);
      S.viewId = viewId;
      S.paramsKey = key;
      S.first = false;
    } else if (entry && typeof entry.update === "function") {
      entry.update(S.view, makeCtx(state, prev, viewId));
    }

    if (!S.syncing) {
      if (state === "switcher") openMenu("switcher", true);
      else if (state === "account") openMenu("account", true);
      else if (state === "drawer" && isPhone()) openDrawer(true);
    }
  }
  d1.redraw = function () { draw(K.state(), K.state(), true); };

  /* ── keyboard ──────────────────────────────────────────────────── */

  function typing(t) { return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); }
  function onKey(e) {
    var k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === "k" || k === "K")) { e.preventDefault(); if (S.palette) closePalette(); else openPalette(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (S.palette) return;
    if (k === "[" && !isPhone()) { e.preventDefault(); setCollapsed(!S.collapsed); return; }
    if (k === "?" ) { e.preventDefault(); navigate("shortcuts"); return; }
    if (S.actionKey && k.toLowerCase() === S.actionKey.key && !S.open) { e.preventDefault(); S.actionKey.run(); }
  }

  /* ── live counts: the sidebar ticks when a fact changes ────────── */

  function refreshCounts() {
    var c = counts();
    var map = { chat: c.chat, projects: D.activeProjects().length, tasks: D.kpis().open.value };
    Object.keys(map).forEach(function (k) {
      var n = $('[data-count="' + k + '"] .d1-tick', S.side);
      if (n) tickTo(n, map[k]);
    });
    D.pinned().forEach(function (p) {
      var holder = $('[data-ring="' + p.id + '"]', S.side);
      var pr = D.progress(p); var cd = D.countdown(p);
      if (holder) $$("svg", holder).forEach(function (svg) { setRing(svg, pr.pct); });
      var days = $('[data-days="' + p.id + '"] .d1-tick', S.side);
      if (days) tickTo(days, cd.days);
      var row = $('[data-nav="pin-' + p.id + '"]', S.side);
      if (row) {
        row.setAttribute("data-tip-meta", pinMeta(p));
        row.setAttribute("aria-label", pinAria(p));
      }
    });
    var tasksRow = $('[data-nav="tasks"]', S.side);
    if (tasksRow) { tasksRow.setAttribute("data-tip-meta", map.tasks + " open"); tasksRow.setAttribute("aria-label", "Tasks, " + map.tasks + " open"); }
  }

  /* ── boot ──────────────────────────────────────────────────────── */

  function boot() {
    var root = el("div", "d1");
    root.id = "d1";
    root.setAttribute("data-collapsed", "false");
    root.innerHTML =
      '<header class="d1-phonebar" data-ground="floor">' +
        '<button type="button" class="d1-iconbtn" id="d1-menu-btn" aria-label="Open menu" aria-controls="d1-side">' + icon("menu") + "</button>" +
        '<span class="d1-phonebar-title"><span class="d1-ws-tile" data-pc="' + D.workspace().colour + '" aria-hidden="true">' + esc(D.workspace().initials) + '</span><span class="d1-phonebar-tt"><b id="d1-phone-title">Home</b><span class="d1-phonebar-sub" id="d1-phone-sub" hidden></span></span></span>' +
        '<span id="d1-phone-action"></span>' +
      "</header>" +
      '<aside class="d1-side" id="d1-side" data-ground="floor" aria-label="Sidebar">' + sidebarHTML() + "</aside>" +
      '<div class="d1-main" id="d1-main">' +
        '<header class="d1-top"><nav class="d1-crumbs" id="d1-crumbs" aria-label="Breadcrumb"></nav>' +
          '<span class="d1-today" title="The pinned clock for this preview"><span>Today</span><span class="d1-today-sep"></span><b>' + esc(K.fmtDay(D.today())) + "</b><span>" + esc(D.format.time(D.nowTime())) + "</span></span>" +
          '<span id="d1-action"></span></header>' +
        '<main class="d1-view" id="d1-view" tabindex="-1"></main>' +
      "</div>" +
      '<div class="d1-tip" id="d1-tip" role="presentation" aria-hidden="true"></div>';
    document.body.appendChild(root);
    S.root = root; S.side = $("#d1-side"); S.main = $("#d1-main"); S.view = $("#d1-view"); S.tipEl = $("#d1-tip");
    S.first = true;

    $("#d1-ws").addEventListener("click", function () { if (S.open === "switcher") closeMenu(); else openMenu("switcher"); });
    $("#d1-me").addEventListener("click", function () { if (S.open === "account") closeMenu(); else openMenu("account"); });
    $("#d1-collapse").addEventListener("click", function () { setCollapsed(!S.collapsed); });
    $("#d1-search").addEventListener("click", openPalette);
    $("#d1-menu-btn").addEventListener("click", function () { openDrawer(); });
    $("#d1-drawer-close").addEventListener("click", function () { closeDrawer(); });
    var trialRing = $(".d1-trial-ring", S.side);
    trialRing.addEventListener("click", function () { if (S.collapsed) navigate("upgrade"); });

    /* Links with data-to navigate in place (keeping their parameters). */
    root.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest("a[data-to]");
      if (!a) return;
      e.preventDefault();
      var u = new URL(a.getAttribute("href"), window.location.href);
      var params = {};
      u.searchParams.forEach(function (v, k) { if (k !== "state" && k !== "theme" && k !== "v") params[k] = v; });
      navigate(u.searchParams.get("state") || "home", params);
    });

    S.side.addEventListener("mouseover", function (e) { var t = e.target.closest("[data-tip]"); if (t) showTip(t); else hideTip(); });
    S.side.addEventListener("mouseleave", hideTip);
    S.side.addEventListener("focusin", function (e) { var t = e.target.closest("[data-tip]"); if (t) showTip(t); });
    S.side.addEventListener("focusout", hideTip);
    $("#d1-nav").addEventListener("scroll", function () { moveMarker(true); });

    document.addEventListener("keydown", onKey);
    K.onState(function (next, prev) { if (!S.syncing) draw(next, prev); });
    K.onTheme(function () {
      $$("[data-theme-pick]").forEach(function (b) { b.setAttribute("aria-checked", String(b.getAttribute("data-theme-pick") === K.theme())); });
    });
    D.onChange(refreshCounts);
    var onBp = function () {
      if (S.open === "drawer" && !isPhone()) closeDrawer(true);
      if (isPhone() && S.collapsed) { S.collapsed = false; root.setAttribute("data-collapsed", "false"); }
      draw(K.state(), K.state(), true);
    };
    if (PHONE_Q.addEventListener) PHONE_Q.addEventListener("change", onBp);
    window.addEventListener("resize", function () { moveMarker(true); });

    draw(K.state(), null, true);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveMarker(true); });
  }

  d1.boot = boot;
  K.ready(boot);

  /* ── placeholder pages: rows whose pages are outside this round ── */

  function page(spec) {
    return {
      title: spec.title,
      nav: spec.nav || spec.id,
      chrome: spec.chrome,
      action: spec.action,
      crumbs: spec.crumbs,
      render: function (host, ctx) {
        var wrap = el("div", "d1-page");
        wrap.innerHTML = '<div class="d1-page-head"><div class="d1-grow"><h1 class="d1-h1">' + esc(spec.heading || spec.title) + "</h1>" +
          (spec.lede ? '<p class="d1-lede">' + esc(typeof spec.lede === "function" ? spec.lede(ctx) : spec.lede) + "</p>" : "") + "</div></div>";
        host.appendChild(wrap);
        if (spec.body) spec.body(wrap, ctx);
      }
    };
  }
  function empty(iconName, title, text, btn) {
    return '<div class="d1-panel"><div class="d1-empty"><span class="d1-empty-icon">' + icon(iconName) + '</span><h2 class="d1-h2">' + esc(title) + '</h2><p class="d1-body d1-soft" style="max-width:520px">' + esc(text) + "</p>" +
      (btn ? '<a class="d1-btn" href="' + esc(K.href(btn.to, btn.params || {})) + '" data-to>' + esc(btn.label) + icon("arrow") + "</a>" : "") + "</div></div>";
  }
  d1.page = page;
  d1.empty = empty;

  function timeOf(at) { return String(at).slice(11, 16); }

  var placeholders = [
    { id: "files", title: "Files", lede: "Contracts, menus, floor plans and photos for every project, in one place.",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("files", "No files in " + D.workspace().name + " yet", "Attach a file to any task and it collects here, sorted by project. Guests never see these.", { label: "Open Tasks", to: "tasks" })); } },
    { id: "analytics", title: "Analytics", lede: "How work moves across your projects, week by week.",
      body: function (w) {
        var k = D.kpis();
        w.insertAdjacentHTML("beforeend", '<div class="d1-panel"><div class="d1-facts">' + ["open", "due", "late", "done"].map(function (key) {
          var x = k[key];
          return '<div class="d1-fact"><span class="d1-label">' + esc(x.label) + '</span><span class="d1-fig-l' + (key === "late" && x.value ? " d1-warn" : "") + '">' + x.value + '</span><span class="d1-micro d1-muted" style="display:block;margin-top:6px">' + esc(x.changeLabel) + "</span></div>";
        }).join("") + "</div></div>" +
        '<p class="d1-small d1-muted" style="margin-top:16px">The same four figures sit on Home. A week-by-week report of them, per project and per person, belongs on this page.</p>');
      } },
    { id: "chat", title: "Chat", lede: function () { return onlineText() + ". " + D.plural(counts().chat, "unread message") + "."; },
      action: { label: "New message", icon: "chat", short: "New" },
      body: function (w) {
        var rows = (Lab.world.chat || []).map(function (c) {
          return '<div class="d1-row">' + icon(c.kind === "task" ? "task" : "chat", "d1-row-icon") + '<span style="flex:1 1 auto" class="d1-body">' + esc(c.title) + "</span>" +
            (c.unread ? '<span class="d1-fig-xs">' + esc(c.unread) + " unread</span>" : '<span class="d1-fig-xs d1-muted">Read</span>') + "</div>";
        }).join("");
        w.insertAdjacentHTML("beforeend", '<div class="d1-panel">' + rows + "</div>");
      } },
    { id: "hub", title: "Wedding hub", lede: "Every wedding in one place: the couples, their big days and the pages their guests follow.",
      body: function (w) {
        var rows = D.activeProjects().filter(function (p) { return p.kind === "wedding"; }).map(function (p) {
          var cd = D.countdown(p); var sh = D.share(p);
          return '<a class="d1-row d1-row--link" href="' + esc(K.href("plan", { project: p.id })) + '" data-to><span class="d1-tile" data-pc="' + p.colour + '">' + esc(p.name.charAt(0)) + '</span><span style="flex:1 1 auto"><span class="d1-h3" style="display:block">' + esc(p.eventTitle) + '</span><span class="d1-micro d1-muted">' + esc(K.fmtDay(p.date) + " · " + (sh.live ? sh.followersText : "Not shared yet")) + '</span></span><span class="d1-fig-m">' + cd.days + '<small class="d1-micro d1-muted"> days</small></span></a>';
        }).join("");
        w.insertAdjacentHTML("beforeend", '<div class="d1-panel">' + rows + "</div>");
      } },
    { id: "upgrade", title: "Upgrade", nav: "upgrade", lede: function () { var t = D.trial(); return t.label + ". Your trial ends " + K.fmtLong(t.ends) + "."; },
      body: function (w) {
        w.insertAdjacentHTML("beforeend", empty("up", "Keep everything you have made", "Choosing a plan keeps " + D.workspace().name + " as it is: " + D.plural(D.activeProjects().length, "live project") + ", " + D.plural(Lab.world.people.length, "person", "people") + " and every shared page guests follow. Plan names and prices here are sample wording.", { label: "Back to Home", to: "home" }));
      } },
    { id: "automations", title: "Automations", nav: "automations", lede: "Small rules that do the routine for you, like a reminder to the team a week before a deadline.",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("bolt", "No automations yet", "Automations live here and in Search. Start from a task you repeat for every event.", { label: "Open Tasks", to: "tasks" })); } },
    { id: "settings", title: "Settings", nav: "settings", lede: "Your account, notifications and how Signal Studio looks.",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("settings", "Settings", "Change your name, email, notifications and theme. The theme is also in your profile menu.", { label: "Back to Home", to: "home" })); } },
    { id: "profile", title: "Profile", nav: "profile", lede: function () { var m = D.me(); return m.name + " · " + m.role + " · " + D.workspace().name; },
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("user", "Your profile", "Your name, photo and role, as your team and guests see them.", { label: "Back to Home", to: "home" })); } },
    { id: "help", title: "Help", nav: "help", lede: "Short answers to common questions, and a way to reach a person.",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("help", "How can we help?", "Search the guides or write to us. A person reads every message.", { label: "Open Shortcuts", to: "shortcuts" })); } },
    { id: "shortcuts", title: "Shortcuts", nav: "shortcuts", lede: "Keys that save a click.",
      body: function (w) {
        var rows = [["Ctrl K", "Search projects, tasks and pages"], ["[", "Collapse or expand the sidebar"], ["N", "New task, where a page offers one"], ["Esc", "Close a menu, search or panel"], ["↑ ↓", "Move through a menu or results"], ["?", "Show this page"]];
        w.insertAdjacentHTML("beforeend", '<div class="d1-panel">' + rows.map(function (r) { return '<div class="d1-row"><span class="d1-body" style="flex:1 1 auto">' + esc(r[1]) + '</span><span class="d1-kbd">' + esc(r[0]) + "</span></div>"; }).join("") + "</div>");
      } },
    { id: "workspace", title: "Workspace", nav: "home", lede: function (ctx) { var w = D.workspaces().filter(function (x) { return x.id === ctx.param("ws"); })[0] || D.workspace(); return w.name + " · " + w.kind + " · " + D.plural(w.members, "person", "people"); },
      body: function (w, ctx) { var x = D.workspaces().filter(function (y) { return y.id === ctx.param("ws"); })[0] || D.workspace(); w.insertAdjacentHTML("beforeend", empty("grid", x.name + " has its own projects and people", "In this preview only " + D.workspace().name + " holds projects. Switch back any time from the top of the sidebar.", { label: "Back to " + D.workspace().name, to: "home" })); } },
    { id: "workspace-settings", title: "Workspace settings", nav: "home", lede: function () { return "Name, people and billing for " + D.workspace().name + "."; },
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("settings", "Workspace settings", "Rename the workspace, invite people and choose who can edit.", { label: "Back to Home", to: "home" })); } },
    { id: "workspace-new", title: "New workspace", nav: "home", lede: "A workspace keeps one business's projects and people together.",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("plus", "Start a new workspace", "Give it a name and invite your team. Your projects in " + D.workspace().name + " stay where they are.", { label: "Back to Home", to: "home" })); } },
    { id: "signout", title: "Signed out", chrome: "none", nav: "home",
      body: function (w) {
        w.className = "d1-page d1-signedout";
        w.innerHTML = '<div class="d1-panel" style="max-width:420px;margin:18vh auto 0"><div class="d1-empty"><span class="d1-empty-icon">' + icon("signout") + '</span><h1 class="d1-h2">You are signed out</h1><p class="d1-body d1-soft">Sign in again to get back to ' + esc(D.workspace().name) + '.</p><a class="d1-btn d1-btn--main" href="' + esc(K.href("home")) + '" data-to>Sign in again</a></div></div>';
      } },
    { id: "missing", title: "Not found", nav: "home",
      body: function (w) { w.insertAdjacentHTML("beforeend", empty("help", "This page does not exist", "The link may be old. Home has everything that is next.", { label: "Back to Home", to: "home" })); } }
  ];
  placeholders.forEach(function (spec) { if (!Lab.views[spec.id]) Lab.views[spec.id] = page(spec); });
})();
