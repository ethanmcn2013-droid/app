/*
 * d2 shell: floor, sidebar, sheet, top bar, router, menus, palette and drawer.
 * Views register on Lab.views (see d2/CONTRACT.md); the shell calls them with ctx.
 * Classic script. Everything it shows comes from Lab.derive.
 */
(function () {
  "use strict";

  var Lab = window.Lab;
  var kit = Lab.kit;
  var D = Lab.derive;
  var d2 = (Lab.d2 = Lab.d2 || {});

  /* ── Icons: one 16px grid, 1.5 stroke, round caps and joins ─────── */

  var P = {
    home: '<path d="M2.75 7.1 8 2.75l5.25 4.35v5.65c0 .41-.34.75-.75.75H10v-3.5H6v3.5H3.5a.75.75 0 0 1-.75-.75Z"/>',
    task: '<circle cx="8" cy="8" r="5.75"/><path d="m5.6 8.1 1.65 1.6 3.15-3.3"/>',
    projects: '<path d="M2.25 4.6c0-.8.65-1.45 1.45-1.45h2.4l1.45 1.5h4.75c.8 0 1.45.65 1.45 1.45v5.3c0 .8-.65 1.45-1.45 1.45h-8.6c-.8 0-1.45-.65-1.45-1.45Z"/>',
    tasks: '<rect x="2.25" y="2.75" width="11.5" height="10.5" rx="1.75"/><path d="M6.1 2.75v10.5M9.9 2.75v10.5"/>',
    timeline: '<path d="M1.75 8h12.5"/><circle cx="3.75" cy="8" r="1.6" fill="currentColor" stroke="none"/><circle cx="8.5" cy="8" r="2.1" fill="var(--d2-icon-ground, var(--sunken))"/><path d="M12.6 5.4v5.2"/>',
    files: '<path d="M4.25 1.9h4.9l3.1 3.1v8.35c0 .41-.34.75-.75.75h-7.25a.75.75 0 0 1-.75-.75V2.65c0-.41.34-.75.75-.75Z"/><path d="M9 1.9v3.35h3.25"/>',
    analytics: '<path d="M2.5 13.25h11M4.75 10.75v-3M8 10.75V4.5M11.25 10.75v-5"/>',
    chat: '<path d="M3.25 3h9.5c.69 0 1.25.56 1.25 1.25v5.9c0 .69-.56 1.25-1.25 1.25H7.2L4.3 13.6v-2.2H3.25c-.69 0-1.25-.56-1.25-1.25v-5.9C2 3.56 2.56 3 3.25 3Z"/>',
    search: '<circle cx="7.1" cy="7.1" r="4.35"/><path d="m10.35 10.35 3.15 3.15"/>',
    sidebar: '<rect x="2" y="2.75" width="12" height="10.5" rx="2"/><path d="M6.1 2.75v10.5"/><path d="M3.9 6.1h.6M3.9 8h.6"/>',
    updown: '<path d="M5.4 6 8 3.4 10.6 6M5.4 10 8 12.6 10.6 10"/>',
    check: '<path d="M3.5 8.4 6.5 11.4 12.5 4.6"/>',
    settings: '<path d="M2.5 5h1.3M7.2 5h6.3M2.5 11h6.3M12.2 11h1.3"/><circle cx="5.5" cy="5" r="1.7"/><circle cx="10.5" cy="11" r="1.7"/>',
    plus: '<path d="M8 3.25v9.5M3.25 8h9.5"/>',
    user: '<circle cx="8" cy="5.6" r="2.6"/><path d="M3 13.5c.75-2.35 2.7-3.5 5-3.5s4.25 1.15 5 3.5"/>',
    theme: '<circle cx="8" cy="8" r="5.75"/><path d="M8 2.25a5.75 5.75 0 0 1 0 11.5Z" fill="currentColor" stroke="none"/>',
    sun: '<circle cx="8" cy="8" r="2.6"/><path d="M8 1.75v1.2M8 13.05v1.2M1.75 8h1.2M13.05 8h1.2M3.6 3.6l.85.85M11.55 11.55l.85.85M3.6 12.4l.85-.85M11.55 4.45l.85-.85"/>',
    moon: '<path d="M13.1 9.6A5.4 5.4 0 1 1 6.4 2.9a4.4 4.4 0 0 0 6.7 6.7Z"/>',
    keyboard: '<rect x="1.75" y="4" width="12.5" height="8" rx="1.75"/><path d="M4.5 6.75h.5M7.25 6.75h.5M10 6.75h1.5M5 9.4h6"/>',
    help: '<circle cx="8" cy="8" r="5.75"/><path d="M6.4 6.3a1.65 1.65 0 1 1 2.5 1.4c-.55.33-.9.7-.9 1.35"/><path d="M8 11.1v.05"/>',
    signout: '<path d="M6.5 2.75H4.1c-.75 0-1.35.6-1.35 1.35v7.8c0 .75.6 1.35 1.35 1.35h2.4"/><path d="M10.25 5.1 13.15 8l-2.9 2.9M13 8H6.5"/>',
    arrow: '<path d="M3.25 8h9.5M8.9 4.15 12.75 8 8.9 11.85"/>',
    menu: '<path d="M2.5 4.75h11M2.5 8h11M2.5 11.25h11"/>',
    close: '<path d="m4.25 4.25 7.5 7.5M11.75 4.25l-7.5 7.5"/>',
    rings: '<circle cx="6" cy="9.4" r="3.6"/><circle cx="10" cy="9.4" r="3.6"/><path d="m6.9 3.4 1.1-1.4 1.1 1.4L8 4.6Z"/>',
    grid: '<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/>',
    bolt: '<path d="M9 1.9 3.6 9h3.9l-.6 5.1L12.4 7H8.5Z"/>',
    upgrade: '<circle cx="8" cy="8" r="5.75"/><path d="M8 10.9V5.4M5.6 7.7 8 5.3l2.4 2.4"/>',
    flag: '<path d="M4 13.75V2.5M4 3h7.5l-1.6 2.6 1.6 2.6H4"/>',
  };

  function icon(name, cls) {
    return '<svg class="d2-i' + (cls ? " " + cls : "") + '" viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[name] || "") + "</svg>";
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function h(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  }

  /* ── Routes ─────────────────────────────────────────────────────── */

  /* Each state id maps to a view and to the sidebar row that is current. Overlay
     states (collapsed, switcher, account, drawer) draw Home and open their layer. */
  var ROUTES = {
    home: { view: "home", nav: "home" },
    collapsed: { view: "home", nav: "home", overlay: "collapsed" },
    switcher: { view: "home", nav: "home", overlay: "switcher" },
    account: { view: "home", nav: "home", overlay: "account" },
    drawer: { view: "home", nav: "home", overlay: "drawer" },
    tasks: { view: "tasks", nav: "tasks" },
    projects: { view: "projects", nav: "projects" },
    peek: { view: "projects", nav: "projects" },
    timeline: { view: "timeline", nav: "timeline" },
    calendar: { view: "timeline", nav: "timeline" },
    plan: { view: "timeline", nav: "project" },
    edit: { view: "timeline", nav: "project" },
    guest: { view: "timeline", nav: "project" },
  };

  /* Pages outside this round: each still navigates to a designed, honest view. */
  var NOT_THIS_ROUND = "Outside this design round. The row is here so you can see where it lives and what it holds.";
  var PAGES = {
    files: { title: "Files", icon: "files", lede: "Contracts, floor plans and mood boards, kept with the project they belong to." },
    analytics: { title: "Analytics", icon: "analytics", lede: "How the work is moving across every project, week by week." },
    chat: { title: "Chat", icon: "chat", lede: "Talk with your team beside the work, one room for the workspace and one for each person.", list: "chat" },
    "wedding-hub": { title: "Wedding hub", icon: "rings", lede: "Guest lists, seating and budgets for every wedding you run, in one place." },
    automations: { title: "Automations", icon: "bolt", lede: "Rules for the routine, like a reminder the day before a task is due. Reach them from Search." },
    settings: { title: "Settings", icon: "settings", lede: "Your notifications, your working hours and how dates read." },
    profile: { title: "Profile", icon: "user", lede: "Your name, your photo and how your team sees you." },
    help: { title: "Help", icon: "help", lede: "Short guides for the things people do most, and a way to reach us." },
    upgrade: { title: "Upgrade", icon: "upgrade", lede: "", trial: true },
    "workspace-settings": { title: "Workspace settings", icon: "settings", lede: "The Orchard's name, its members and who can see what." },
    "new-workspace": { title: "New workspace", icon: "plus", lede: "A separate place for a separate business, with its own projects and team." },
    "sign-out": { title: "Signed out", icon: "signout", lede: "In this preview nothing signs out. Open Home to carry on.", home: true },
  };
  Object.keys(PAGES).forEach(function (id) { ROUTES[id] = { view: "page:" + id, nav: id }; });

  function routeFor(state) { return ROUTES[state] || { view: state, nav: null }; }

  /* ── State held by the shell ────────────────────────────────────── */

  var S = {
    phone: false,
    collapsed: false,
    drawer: false,
    menu: null,         // { kind, el, release, button }
    palette: null,
    dialog: null,
    cleanup: null,
    renderedKey: "",
    title: "Home",
  };

  var mq = window.matchMedia("(max-width: 767px)");
  function isPhone() { return mq.matches; }

  function currentProject() {
    var id = kit.param("project", "mara-finn");
    return D.project(id) ? id : "mara-finn";
  }

  /* ── Navigation ─────────────────────────────────────────────────── */

  function navigate(state, extra) {
    closeMenu(false);
    closePalette(false);
    if (S.phone && S.drawer) setDrawer(false, false);
    var e = Object.assign({ project: null }, extra || {});
    var search = kit.href(state, e);
    try { history.pushState({ lab: true }, "", search); } catch (err) { /* file:// may refuse */ }
    if (kit.state() === state) render(true);
    else kit.setState(state, { replace: true });
    var sheet = document.getElementById("d2-sheet");
    if (sheet) { sheet.scrollTop = 0; sheet.focus({ preventScroll: true }); }
  }
  d2.navigate = navigate;

  /* ── Build the frame once ───────────────────────────────────────── */

  function countsHTML(n) {
    return '<span class="d2-count">' + n + '</span><span class="d2-dot" aria-hidden="true"></span>';
  }

  function row(nav, label, ic, opts) {
    opts = opts || {};
    var state = opts.state || nav;
    var extra = opts.project ? { project: opts.project } : null;
    var tip = label + (opts.count != null ? " · " + opts.count : "");
    return '<li><a class="d2-row' + (opts.cls ? " " + opts.cls : "") + '" href="' + esc(kit.href(state, extra || { project: null })) + '" data-nav="' + esc(nav) + '" data-state-to="' + esc(state) + '"' +
      (opts.project ? ' data-project="' + esc(opts.project) + '"' : "") + ' data-tip="' + esc(tip) + '"' +
      (opts.count != null ? ' aria-label="' + esc(label + ", " + opts.count + " " + (opts.countWord || "unread")) + '"' : "") + ">" +
      (opts.glyph || icon(ic)) + '<span class="d2-row-label">' + esc(label) + "</span>" +
      (opts.after || "") + (opts.count != null ? countsHTML(opts.count) : "") + "</a></li>";
  }

  function projectRing(p) {
    var pr = D.progress(p);
    var r = 6, c = 2 * Math.PI * r, off = c * (1 - pr.pct / 100);
    return '<svg class="d2-ring d2-p' + p.colour + '" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle class="d2-ring-track" cx="8" cy="8" r="' + r + '" fill="none" stroke-width="2"/>' +
      '<circle cx="8" cy="8" r="' + r + '" fill="none" stroke="var(--d2-project)" stroke-width="2" stroke-linecap="round" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg>';
  }

  function sidebarHTML() {
    var ws = D.workspace();
    var counts = D.sidebarCounts();
    var me = D.me();
    var trial = D.trial();
    var online = D.online();
    var html = [];
    html.push('<div class="d2-side-top">');
    html.push('<button type="button" class="d2-ws" id="d2-ws" aria-haspopup="menu" aria-expanded="false" data-tip="' + esc(ws.name) + '" data-tip-kbd="">' +
      '<span class="d2-ws-tile" aria-hidden="true">' + esc(ws.initials) + "</span>" +
      '<span class="d2-ws-text"><span class="d2-ws-name">' + esc(ws.name) + '</span><span class="d2-ws-sub">' + esc(ws.kind) + " · " + D.plural(ws.members, "member") + "</span></span>" +
      icon("updown") + '<span class="sr-only">, switch workspace</span></button>');
    html.push('<button type="button" class="d2-icon-btn d2-collapse" id="d2-collapse" aria-label="Collapse sidebar" aria-keyshortcuts="[" data-tip="Collapse sidebar" data-tip-kbd="[">' + icon("sidebar") + "</button>");
    html.push('<button type="button" class="d2-icon-btn d2-drawer-close" id="d2-drawer-close" aria-label="Close menu">' + icon("close") + "</button>");
    html.push("</div>");
    html.push('<button type="button" class="d2-search" id="d2-search" aria-keyshortcuts="Control+K" data-tip="Search" data-tip-kbd="Ctrl K">' + icon("search") + '<span class="d2-row-label">Search</span><kbd>Ctrl K</kbd></button>');

    html.push('<nav class="d2-nav" id="d2-nav" aria-label="Main"><span class="d2-marker" id="d2-marker" aria-hidden="true"></span>');
    html.push('<ul class="d2-list">' +
      row("home", "Home", "home") +
      "</ul>");
    html.push('<div class="d2-label-row" id="d2-g-work"><span>Work</span></div><ul class="d2-list" aria-labelledby="d2-g-work">' +
      row("projects", "Projects", "projects") +
      row("tasks", "Tasks", "tasks") +
      row("timeline", "Timeline", "timeline") +
      row("files", "Files", "files") +
      row("analytics", "Analytics", "analytics") +
      "</ul>");
    html.push('<div class="d2-label-row" id="d2-g-yours"><span>Your projects</span></div><ul class="d2-list" aria-labelledby="d2-g-yours">');
    /* A pinned project is its name and a ring of its board's progress. The figure
       itself ("5 of 13 tasks done") is spoken and shown in the tip; the Tasks board
       states it, so the sidebar does not repeat it in a second grammar. */
    D.pinned().forEach(function (p) {
      var pr = D.progress(p);
      html.push(row("project:" + p.id, p.name, null, {
        state: "plan", project: p.id, cls: "d2-row--project", glyph: projectRing(p),
      }).replace('data-tip="' + esc(p.name) + '"', 'data-tip="' + esc(p.name + " · " + pr.done + " of " + pr.total + " tasks done") + '" aria-label="' + esc(p.name + ", " + pr.done + " of " + pr.total + " tasks done") + '"'));
    });
    html.push('<li class="d2-pair">' +
      '<a class="d2-row" href="' + esc(kit.href("projects", { project: null })) + '" data-nav="all-projects" data-state-to="projects" data-tip="All projects">' + icon("grid") + '<span class="d2-row-label">All projects</span></a>' +
      '<span class="d2-pair-sep" aria-hidden="true"></span>' +
      '<a class="d2-row" href="' + esc(kit.href("wedding-hub", { project: null })) + '" data-nav="wedding-hub" data-state-to="wedding-hub" data-tip="Wedding hub">' + icon("rings") + '<span class="d2-row-label">Wedding hub</span></a>' +
      "</li></ul>");
    var faces = '<span class="d2-faces" aria-hidden="true">' + online.map(function (p) {
      return '<span class="d2-face">' + esc(p.initials) + '<span class="d2-presence"></span></span>';
    }).join("") + "</span>";
    var onlineNames = online.map(function (p) { return p.name.split(" ")[0]; });
    var onlineText = onlineNames.length ? onlineNames.join(" and ") + " online" : "No one else online";
    html.push('<ul class="d2-list">' + row("chat", "Chat", "chat", { count: counts.chat, after: faces })
      .replace('data-tip="Chat · ' + counts.chat + '"', 'data-tip="Chat · ' + counts.chat + " unread · " + esc(onlineText) + '"')
      .replace('aria-label="Chat, ' + counts.chat + ' unread"', 'aria-label="Chat, ' + counts.chat + " unread, " + esc(onlineText) + '"') + "</ul>");
    html.push("</nav>");

    /* Foot: the trial card and the profile, like a signature. */
    var r = 14, c = 2 * Math.PI * r, frac = trial.daysLeft / trial.days, off = c * (1 - frac);
    var trialText = trial.daysLeft + " of " + trial.days + " days left";
    html.push('<div class="d2-side-foot">');
    html.push('<div class="d2-trial" role="group" aria-label="' + esc(trial.label) + '">' +
      '<div class="d2-trial-ring" id="d2-trial-ring" data-tip="' + esc(trial.label) + '" style="--d2-ring-len:' + c.toFixed(2) + ";--d2-ring-off:" + off.toFixed(2) + '">' +
      '<svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><circle class="track" cx="17" cy="17" r="' + r + '" fill="none" stroke-width="2.5"/>' +
      '<circle class="fill" cx="17" cy="17" r="' + r + '" fill="none" stroke-width="2.5" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '"/></svg>' +
      '<span class="d2-trial-num" aria-hidden="true">' + trial.daysLeft + "</span>" +
      '<button type="button" class="d2-trial-hit" data-go-page="upgrade" aria-label="' + esc(trial.label + ". Upgrade") + '" data-tip="' + esc(trial.label) + '"></button></div>' +
      '<div class="d2-trial-text"><span class="d2-trial-title">' + esc(trial.plan) + '</span><span class="d2-trial-sub">' + esc(trialText) + "</span></div>" +
      '<button type="button" class="d2-btn d2-btn--line" data-go-page="upgrade">' + esc(trial.action) + "</button></div>");
    html.push('<button type="button" class="d2-me" id="d2-me" aria-haspopup="menu" aria-expanded="false" data-tip="' + esc(me.name + " · online") + '">' +
      '<span class="d2-avatar" aria-hidden="true">' + esc(me.initials) + '<span class="d2-presence"></span></span>' +
      '<span class="d2-me-text"><span class="d2-me-name">' + esc(me.name) + '</span><span class="d2-me-role">' + esc(me.role) + "</span></span>" +
      icon("updown") + '<span class="sr-only">, online. Open your menu</span></button>');
    html.push("</div>");
    return html.join("");
  }

  /* ── The sidebar's figures stay true when the world changes ─────────
     The sidebar is drawn once; the pinned projects' rings are the figures in it a
     change anywhere can move. One listener, from any view. */
  function syncSidebar() {
    D.pinned().forEach(function (p) {
      var row = document.querySelector('.d2-row[data-nav="project:' + p.id + '"]');
      if (!row) return;
      var pr = D.progress(p);
      var arcs = row.querySelectorAll(".d2-ring circle");
      var arc = arcs[arcs.length - 1];
      if (arc) arc.setAttribute("stroke-dashoffset", (2 * Math.PI * 6 * (1 - pr.pct / 100)).toFixed(2));
      row.setAttribute("aria-label", p.name + ", " + pr.done + " of " + pr.total + " tasks done");
      row.setAttribute("data-tip", p.name + " · " + pr.done + " of " + pr.total + " tasks done");
    });
  }
  d2.syncSidebar = syncSidebar;

  /* ── Rails: run something after every draw ─────────────────────────
     Lab.rail redraws itself (a resize, the fonts arriving, an update) by replacing
     the host's children. fn(host) runs after each of those draws, before paint. */
  function afterRail(host, fn) {
    var run = function () { if (host.__rail && host.isConnected) fn(host); };
    var mo = new MutationObserver(run);
    mo.observe(host, { childList: true });
    run();
    return function () { mo.disconnect(); };
  }
  d2.afterRail = afterRail;

  /* ── Every milestone keeps its name on a full rail ──────────────────
     The shared rail falls back to Master 4's priority set when two labels would
     touch, which drops names. Where the rail is the coordinator's own working view
     (the plan, the peek) every mark is named instead: each label wraps to two lines
     inside the mark spacing minus 16px; the first and last hug their edges and their
     neighbours lean away from them; if two still meet, the date line goes (the month
     line already says it), and only then does the title take a third line. Every
     check is on the text as drawn, with a 12px gap. */
  var GAP = 12;
  function textExtent(lab, scale) {
    var r = document.createRange();
    var lo = Infinity, hi = -Infinity;
    Array.prototype.forEach.call(lab.querySelectorAll(".rl-title, .rl-date"), function (el) {
      if (el.hidden || !el.firstChild) return;
      r.selectNodeContents(el);
      Array.prototype.forEach.call(r.getClientRects(), function (b) { if (b.width) { lo = Math.min(lo, b.left); hi = Math.max(hi, b.right); } });
    });
    return [lo / scale, hi / scale];
  }
  function fitLabels(host, opts) {
    opts = opts || {};
    var api = host.__rail;
    if (!api || !api.model || !host.classList.contains("rl--h")) return;
    if (!host.classList.contains("rl--full") && !opts.any) return;
    var ms = api.model.ms;
    var items = Array.prototype.slice.call(host.querySelectorAll(".rl-list > .rl-item"));
    var n = items.length, last = n - 1;
    if (n < 2 || n !== ms.length) return;
    var half = 14;
    var xs = items.map(function (li) { return parseFloat(li.style.left) + half; });
    var s = (xs[last] - xs[0]) / last;
    var w0 = Math.max(56, Math.min(156, Math.floor(s - 16)));
    var top = 64;
    var scale = host.getBoundingClientRect().width / (host.offsetWidth || 1) || 1;
    var labels = items.map(function (li, i) {
      var x = ms[i];
      var old = li.querySelector(".rl-label");
      if (old) { var t0 = parseFloat(old.style.top); if (t0) top = t0; old.remove(); }
      var tip = li.querySelector(".rl-tip");
      if (tip) tip.remove();
      var strong = x.isNext || x.isFinal || (x.forYou && !x.done);
      var lab = document.createElement("span");
      lab.className = "rl-label d2-fit" + (x.done && !x.isFinal ? " rl-label--done" : "") + (strong ? " rl-label--strong" : "");
      lab.setAttribute("aria-hidden", "true");
      lab.innerHTML = '<span class="rl-title">' + esc(x.title) + '</span><span class="rl-date">' + esc(Lab.rail.fmt.dm(x.t) + (x.state === "passed" ? " · Deadline passed" : "")) + "</span>";
      li.appendChild(lab);
      return lab;
    });
    var anchor = items.map(function (_, i) { return i === 0 ? "left" : i === last ? "right" : "center"; });
    var width = items.map(function () { return w0; });
    var level = items.map(function () { return 0; });
    function put(i) {
      var lab = labels[i], a = anchor[i], w = width[i];
      lab.style.top = top + "px";
      lab.style.width = w + "px";
      lab.style.left = (a === "left" ? 0 : a === "right" ? 2 * half - w : half - w / 2) + "px";
      lab.style.textAlign = a;
    }
    labels.forEach(function (_, i) { put(i); });
    for (var pass = 0; pass < 8; pass++) {
      var base = host.getBoundingClientRect().left / scale;
      var ext = labels.map(function (lab) { var e = textExtent(lab, scale); return [e[0] - base, e[1] - base]; });
      var hit = false;
      for (var i = 0; i < last; i++) {
        if (ext[i][1] + GAP <= ext[i + 1][0]) continue;
        hit = true;
        var a = i, b = i + 1;
        var step = Math.max(level[a], level[b]);
        if (step === 0) {
          /* Lean away from the edge that is pinned. */
          if (b === last && anchor[a] === "center") anchor[a] = "right";
          else if (a === 0 && anchor[b] === "center") anchor[b] = "left";
          else if (anchor[a] === "center" && anchor[b] === "center") { anchor[a] = "right"; anchor[b] = "left"; }
          level[a] = level[b] = 1;
        } else if (step === 1) {
          labels[a].classList.add("is-nodate"); labels[b].classList.add("is-nodate");
          level[a] = level[b] = 2;
        } else {
          var over = ext[a][1] + GAP - ext[b][0];
          width[a] = Math.max(48, width[a] - Math.ceil(over / 2) - 2);
          width[b] = Math.max(48, width[b] - Math.ceil(over / 2) - 2);
          labels[a].classList.add("is-three"); labels[b].classList.add("is-three");
          level[a] = level[b] = 3;
        }
        put(a); put(b);
      }
      if (!hit) break;
    }
    host.setAttribute("data-fit", "all");
  }
  d2.fitLabels = fitLabels;
  /* The guest page is Master 4's own; it is only touched when two labels really meet. */
  d2.guardGuestLabels = function (host) {
    var labels = Array.prototype.slice.call(host.querySelectorAll(".rl-list > .rl-item > .rl-label"));
    if (labels.length < 2) return;
    var scale = host.getBoundingClientRect().width / (host.offsetWidth || 1) || 1;
    var ext = labels.map(function (l) { return textExtent(l, scale); }).sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 1; i < ext.length; i++) {
      if (ext[i][0] < ext[i - 1][1] + GAP) { fitLabels(host); return; }
    }
  };

  /* ── One line for today, the same on every page ─────────────────── */
  function todayLine(withTime) {
    return "Today · " + kit.fmtLong(kit.now()) + (withTime ? " · " + kit.fmtTime(kit.now()) : "");
  }
  d2.todayLine = todayLine;

  /* ── The portfolio in one place: Home, Projects and Timeline agree ── */
  function portfolio() {
    var needs = {};
    D.needsALook().forEach(function (n) { if (n.kind === "project") needs[n.projectId] = true; });
    var big = D.nextBigDay();
    return { active: D.activeProjects().length, needsIds: needs, needsALook: Object.keys(needs).length, nextBigDay: big };
  }
  d2.portfolio = portfolio;

  function build(root) {
    root.innerHTML =
      '<a class="d2-skip" href="#d2-sheet">Skip to content</a>' +
      '<div class="d2-app" id="d2-app">' +
      '<header class="d2-phonebar" id="d2-phonebar" data-ground="floor">' +
      '<button type="button" class="d2-icon-btn" id="d2-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="d2-side">' + icon("menu") + "</button>" +
      '<div class="d2-phonebar-title" id="d2-phonebar-title"></div>' +
      '<div class="d2-phonebar-end" id="d2-phonebar-end"></div>' +
      "</header>" +
      '<aside class="d2-side" id="d2-side" data-ground="floor" aria-label="Sidebar">' + sidebarHTML() + "</aside>" +
      '<main class="d2-sheet" id="d2-sheet" tabindex="-1">' +
      '<div class="d2-bar" id="d2-bar"><nav class="d2-crumbs" id="d2-crumbs" aria-label="Breadcrumb"></nav><div class="d2-bar-end" id="d2-bar-end"></div></div>' +
      '<div class="d2-view" id="d2-view"></div>' +
      "</main>" +
      "</div>" +
      '<div class="d2-layer" id="d2-layer"></div>';
  }

  /* ── The top bar ────────────────────────────────────────────────── */

  var barState = null;

  function setBar(opts) {
    opts = opts || {};
    barState = opts;
    var crumbs = document.getElementById("d2-crumbs");
    var end = document.getElementById("d2-bar-end");
    var ws = D.workspace();
    var list = [{ label: ws.name, state: "home" }].concat(opts.crumbs || []);
    var title = opts.title || (list.length ? list[list.length - 1].label : "Home");
    list = list.concat([{ label: title, current: true }]);
    crumbs.innerHTML = list.map(function (c, i) {
      var sep = i ? '<span class="d2-crumb-sep" aria-hidden="true">/</span>' : "";
      if (c.current) return sep + '<span class="d2-crumb" aria-current="page">' + esc(c.label) + "</span>";
      return sep + '<a class="d2-crumb" href="' + esc(kit.href(c.state || "home", c.project ? { project: c.project } : { project: null })) + '" data-state-to="' + esc(c.state || "home") + '"' + (c.project ? ' data-project="' + esc(c.project) + '"' : "") + ">" + esc(c.label) + "</a>";
    }).join("");
    end.innerHTML = "";
    var pend = document.getElementById("d2-phonebar-end");
    pend.innerHTML = "";
    var a = opts.action;
    if (a) {
      var b = h("button", "d2-btn d2-btn--main", (a.icon !== false ? icon(a.icon || "plus") : "") + "<span>" + esc(a.label) + "</span>");
      b.type = "button";
      b.addEventListener("click", function () { runAction(a); });
      end.appendChild(b);
      var pb = h("button", "d2-btn d2-btn--main", icon(a.icon || "plus"));
      pb.type = "button";
      pb.setAttribute("aria-label", a.label);
      pb.addEventListener("click", function () { runAction(a); });
      pend.appendChild(pb);
    }
    var pt = document.getElementById("d2-phonebar-title");
    pt.innerHTML = '<span class="d2-ws-tile" aria-hidden="true">' + esc(ws.initials) + "</span><span>" + esc(title) + "</span>";
    S.title = title;
    document.title = title + " · Signal Studio";
  }

  function runAction(a) {
    if (typeof a.onClick === "function") return a.onClick();
    if (a.go) return navigate(a.go, a.project ? { project: a.project } : null);
    toast(a.toast || (a.label + " opens its form here. The form is outside this design round."));
  }

  /* ── Rendering a view ───────────────────────────────────────────── */

  function placeholderView(id) {
    var pg = PAGES[id];
    return function (el, ctx) {
      ctx.bar({ title: pg.title, action: pg.home ? { label: "Open Home", icon: "home", go: "home" } : { label: "New task", toast: "New task opens the task form. It is outside this design round." } });
      var html = ['<div class="d2-page d2-place">', '<span class="d2-place-icon">' + icon(pg.icon) + "</span>", '<p class="d2-eyebrow">' + esc(todayLine()) + "</p>", '<h1 class="d2-display d2-place-title">' + esc(pg.title) + "</h1>"];
      if (pg.trial) {
        var t = D.trial();
        html.push('<p class="d2-lede">' + esc(t.label) + ". Your projects, tasks and shared pages stay exactly as they are when the trial ends.</p>");
        html.push('<div class="d2-place-facts"><div class="d2-place-fact"><span class="d2-figure mono">' + t.daysLeft + '</span><span class="d2-label">days left</span></div>' +
          '<div class="d2-place-fact"><span class="d2-figure mono">' + esc(kit.fmtShort(t.ends)) + '</span><span class="d2-label">the trial ends</span></div></div>');
        html.push('<p class="d2-place-note">' + icon("help") + "<span>Plans and prices are not part of this preview.</span></p>");
      } else {
        html.push('<p class="d2-lede">' + esc(pg.lede) + "</p>");
        if (pg.list === "chat") {
          html.push('<ul class="d2-rows d2-place-list">' + Lab.world.chat.map(function (c) {
            var who = c.with ? D.person(c.with) : null;
            return '<li><div class="d2-rowbtn" style="cursor:default"><span class="d2-avatar" style="width:28px;height:28px;font-size:11px">' + esc(who ? who.initials : D.workspace().initials) +
              (who && who.online ? '<span class="d2-presence" style="width:8px;height:8px;box-shadow:0 0 0 2px var(--sheet)"></span>' : "") + '</span><span class="t">' + esc(c.title) + '</span><span class="m mono">' + (c.unread ? esc(c.unread + " unread") : "") + "</span></div></li>";
          }).join("") + "</ul>");
        }
        html.push('<p class="d2-place-note">' + icon("help") + "<span>" + esc(NOT_THIS_ROUND) + "</span></p>");
      }
      html.push('<div class="d2-place-actions"><a class="d2-btn d2-btn--line" href="' + esc(kit.href("home", { project: null })) + '" data-state-to="home">' + icon("home") + "<span>Back to Home</span></a></div>");
      html.push("</div>");
      el.innerHTML = html.join("");
    };
  }

  function navKeyFor(state, route) {
    if (route.nav === "project") {
      var pid = currentProject();
      var p = D.project(pid);
      return p && p.pinned ? "project:" + pid : "timeline";
    }
    return route.nav;
  }

  function render(force) {
    var state = kit.state();
    var route = routeFor(state);
    /* Overlay states draw Home: opening or closing one never redraws the sheet. */
    var key = (route.overlay ? "home" : state) + "|" + currentProject() + "|" + (S.phone ? "p" : "d");
    if (!force && key === S.renderedKey) return;
    var prevKey = S.renderedKey;
    S.renderedKey = key;
    /* A state that is the same page in another pose (the peek opening or closing,
       a milestone opening for editing) redraws quietly: no sheet entrance. */
    var POSE = { projects: "projects", peek: "projects", plan: "plan", edit: "plan" };
    var pk = prevKey.split("|");
    var quiet = !!prevKey && !!POSE[d2.prevState] && POSE[d2.prevState] === POSE[state] &&
      pk[1] === currentProject() && pk[2] === (S.phone ? "p" : "d");

    var viewEl = document.getElementById("d2-view");
    var sheet = document.getElementById("d2-sheet");
    if (typeof S.cleanup === "function") { try { S.cleanup(); } catch (e) { setTimeout(function () { throw e; }); } }
    S.cleanup = null;
    viewEl.textContent = "";
    viewEl.removeAttribute("data-immersive");
    document.documentElement.classList.remove("d2-immersive");

    var fn = null;
    if (route.view.indexOf("page:") === 0) fn = placeholderView(route.view.slice(5));
    else if (typeof Lab.views[route.view] === "function") fn = Lab.views[route.view];
    else fn = Lab.views.home;
    viewEl.setAttribute("data-view", route.view);

    setBar({ title: "Home" });
    var ctx = {
      state: state,
      prev: d2.prevState || null,
      view: route.view,
      theme: kit.theme(),
      first: !prevKey,
      quiet: quiet,
      todayLine: todayLine,
      portfolio: portfolio,
      world: Lab.world,
      derive: D,
      kit: kit,
      rail: Lab.rail,
      m4: Lab.m4,
      isPhone: S.phone,
      project: currentProject(),
      navigate: navigate,
      sheet: sheet,
      bar: setBar,
      immersive: function (on) {
        document.documentElement.classList.toggle("d2-immersive", !!on);
      },
      toast: toast,
      announce: kit.announce,
      icon: icon,
      esc: esc,
    };
    try {
      S.cleanup = fn(viewEl, ctx) || null;
    } catch (e) {
      setTimeout(function () { throw e; });
    }
    d2.prevState = state;

    viewEl.classList.remove("is-entering");
    if (!kit.reducedMotion() && !quiet) {
      void viewEl.offsetWidth;
      viewEl.classList.add("is-entering");
    }
    setActive(navKeyFor(state, route));
    if (prevKey) kit.announce(S.title);
  }

  /* ── Active marker: one pill that glides between rows ───────────── */

  function setActive(key) {
    var nav = document.getElementById("d2-nav");
    var marker = document.getElementById("d2-marker");
    if (!nav) return;
    var rows = nav.querySelectorAll(".d2-row");
    var target = null;
    Array.prototype.forEach.call(rows, function (r) {
      var on = r.getAttribute("data-nav") === key;
      if (on) { r.setAttribute("aria-current", "page"); target = r; } else r.removeAttribute("aria-current");
    });
    S.activeKey = key;
    placeMarker(target, marker, nav);
  }

  function placeMarker(target, marker, nav) {
    marker = marker || document.getElementById("d2-marker");
    nav = nav || document.getElementById("d2-nav");
    if (!marker) return;
    if (!target) target = S.activeKey ? nav.querySelector('.d2-row[data-nav="' + S.activeKey + '"]') : null;
    if (!target) { marker.classList.remove("is-on"); return; }
    var nr = nav.getBoundingClientRect();
    var tr = target.getBoundingClientRect();
    var x = tr.left - nr.left + nav.scrollLeft;
    var y = tr.top - nr.top + nav.scrollTop;
    marker.style.transform = "translate(" + x + "px," + y + "px)";
    marker.style.width = tr.width + "px";
    marker.style.height = tr.height + "px";
    marker.classList.add("is-on");
  }
  function marker(instant) {
    var m = document.getElementById("d2-marker");
    if (!m) return;
    if (instant) m.classList.remove("is-ready");
    placeMarker();
    if (instant) requestAnimationFrame(function () { requestAnimationFrame(function () { m.classList.add("is-ready"); }); });
  }

  /* ── Tooltip ────────────────────────────────────────────────────── */

  var tipEl = null, tipFor = null;
  function showTip(target) {
    var always = target.classList.contains("d2-icon-btn") || target.classList.contains("d2-trial-hit") || target.id === "d2-trial-ring";
    var collapsed = S.collapsed && !S.phone && target.closest && target.closest(".d2-side");
    if (!collapsed && !always) return;
    if (S.phone) return;
    var text = target.getAttribute("data-tip");
    if (!text) return;
    var kbd = target.getAttribute("data-tip-kbd");
    if (!tipEl) {
      tipEl = h("div", "d2-tip");
      tipEl.setAttribute("aria-hidden", "true");
      document.getElementById("d2-layer").appendChild(tipEl);
    }
    tipEl.innerHTML = "<span>" + esc(text) + "</span>" + (kbd ? "<kbd>" + esc(kbd) + "</kbd>" : "");
    var r = target.getBoundingClientRect();
    var below = !collapsed;
    tipEl.classList.toggle("is-below", below);
    tipEl.classList.remove("is-on");
    tipEl.style.left = "0px"; tipEl.style.top = "0px";
    var tw = tipEl.offsetWidth, th = tipEl.offsetHeight;
    if (below) {
      tipEl.style.left = Math.max(8, Math.min(window.innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + "px";
      tipEl.style.top = (r.bottom + 8) + "px";
    } else {
      var side = document.getElementById("d2-side").getBoundingClientRect();
      tipEl.style.left = (side.right + 10) + "px";
      tipEl.style.top = Math.round(r.top + r.height / 2 - th / 2) + "px";
    }
    tipFor = target;
    requestAnimationFrame(function () { if (tipFor === target) tipEl.classList.add("is-on"); });
  }
  function hideTip() { tipFor = null; if (tipEl) tipEl.classList.remove("is-on"); }

  /* ── Toast ──────────────────────────────────────────────────────── */

  var toastTimer = null;
  function toast(text) {
    var layer = document.getElementById("d2-layer");
    var old = layer.querySelector(".d2-toast");
    if (old) old.remove();
    var t = h("div", "d2-toast", "<span>" + esc(text) + "</span>");
    t.setAttribute("aria-hidden", "true");
    layer.appendChild(t);
    kit.announce(text);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.remove(); }, 3600);
  }
  d2.toast = toast;

  /* ── Menus: switcher and account ────────────────────────────────── */

  function menuItems(menu) {
    return Array.prototype.slice.call(menu.querySelectorAll('[role^="menuitem"]'));
  }

  function wireMenuKeys(menu) {
    menu.addEventListener("keydown", function (e) {
      var items = menuItems(menu);
      var i = items.indexOf(document.activeElement);
      var next = null;
      if (e.key === "ArrowDown") next = items[(i + 1) % items.length];
      else if (e.key === "ArrowUp") next = items[(i - 1 + items.length) % items.length];
      else if (e.key === "Home") next = items[0];
      else if (e.key === "End") next = items[items.length - 1];
      else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && document.activeElement && document.activeElement.closest(".d2-seg")) {
        var seg = Array.prototype.slice.call(document.activeElement.closest(".d2-seg").querySelectorAll("button"));
        var j = seg.indexOf(document.activeElement);
        next = seg[(j + (e.key === "ArrowRight" ? 1 : seg.length - 1)) % seg.length];
      }
      if (next) { e.preventDefault(); next.focus(); }
    });
  }

  function openMenu(kind, opts) {
    opts = opts || {};
    if (S.menu && S.menu.kind === kind) return;
    closeMenu(false);
    hideTip();
    var button = document.getElementById(kind === "switcher" ? "d2-ws" : "d2-me");
    var layer = document.getElementById("d2-layer");
    var menu = h("div", "d2-menu");
    menu.setAttribute("role", "menu");
    menu.setAttribute("tabindex", "-1");
    menu.id = kind === "switcher" ? "d2-ws-menu" : "d2-me-menu";
    menu.setAttribute("data-ground", "floor");
    button.setAttribute("aria-controls", menu.id);

    if (kind === "switcher") {
      menu.setAttribute("aria-label", "Workspaces");
      var html = ['<div class="d2-menu-label" aria-hidden="true"><span>Workspaces</span><span class="mono">' + D.workspaces().length + "</span></div>"];
      D.workspaces().forEach(function (w) {
        html.push('<button type="button" class="d2-item d2-item--ws" role="menuitemradio" aria-checked="' + (w.current ? "true" : "false") + '" tabindex="-1" data-ws="' + esc(w.id) + '">' +
          '<span class="d2-ws-tile' + (w.current ? "" : " d2-ws-tile--quiet") + '" aria-hidden="true">' + esc(w.initials) + "</span>" +
          '<span class="d2-item-label"><span class="d2-item-name">' + esc(w.name) + '</span><span class="d2-item-meta">' + esc(w.kind + " · " + D.plural(w.members, "member")) + "</span></span>" +
          (w.current ? '<span class="d2-item-check">' + icon("check") + "</span>" : "") + "</button>");
      });
      html.push('<div class="d2-menu-sep" role="separator"></div>');
      html.push('<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="workspace-settings">' + icon("settings") + '<span class="d2-item-label">Workspace settings</span></button>');
      html.push('<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="new-workspace">' + icon("plus") + '<span class="d2-item-label">New workspace</span></button>');
      menu.innerHTML = html.join("");
      menu.style.width = "288px";
    } else {
      var me = D.me();
      menu.setAttribute("aria-label", "Your menu");
      var t = kit.theme();
      menu.innerHTML =
        '<div class="d2-menu-head"><span class="d2-avatar" aria-hidden="true">' + esc(me.initials) + '<span class="d2-presence" style="box-shadow:0 0 0 2px var(--surface)"></span></span>' +
        '<span class="d2-me-text"><span class="d2-me-name">' + esc(me.name) + '</span><span class="d2-me-role">' + esc(me.role + " · online") + "</span></span></div>" +
        '<div class="d2-menu-sep" role="separator"></div>' +
        '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="profile">' + icon("user") + '<span class="d2-item-label">Profile</span></button>' +
        '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="settings">' + icon("settings") + '<span class="d2-item-label">Settings</span></button>' +
        '<div class="d2-item d2-item--theme" role="group" aria-label="Theme">' + icon("theme") + '<span class="d2-item-label">Theme</span>' +
        '<span class="d2-seg">' +
        '<button type="button" role="menuitemradio" tabindex="-1" aria-checked="' + (t === "dark") + '" data-theme-to="dark">' + icon("moon") + "Dark</button>" +
        '<button type="button" role="menuitemradio" tabindex="-1" aria-checked="' + (t === "light") + '" data-theme-to="light">' + icon("sun") + "Light</button>" +
        "</span></div>" +
        '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-shortcuts>' + icon("keyboard") + '<span class="d2-item-label">Shortcuts</span><kbd>?</kbd></button>' +
        '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="help">' + icon("help") + '<span class="d2-item-label">Help</span></button>' +
        '<div class="d2-menu-sep" role="separator"></div>' +
        '<button type="button" class="d2-item" role="menuitem" tabindex="-1" data-page="sign-out">' + icon("signout") + '<span class="d2-item-label">Sign out</span></button>';
      menu.style.width = "256px";
    }
    layer.appendChild(menu);

    /* Place it: below the switcher, above the profile; beside the rail when collapsed. */
    var r = button.getBoundingClientRect();
    var mw = menu.offsetWidth, mh = menu.offsetHeight;
    var railMode = S.collapsed && !S.phone;
    var left, top;
    if (kind === "switcher") {
      left = railMode ? r.right + 10 : r.left;
      top = railMode ? r.top : r.bottom + 6;
      menu.style.setProperty("--d2-origin", "top left");
    } else {
      left = railMode ? r.right + 10 : r.left;
      top = railMode ? r.bottom - mh : r.top - mh - 6;
      menu.style.setProperty("--d2-origin", railMode ? "bottom left" : "bottom left");
    }
    left = Math.max(8, Math.min(window.innerWidth - mw - 8, left));
    top = Math.max(8, Math.min(window.innerHeight - mh - 8, top));
    menu.style.left = left + "px";
    menu.style.top = top + "px";

    button.setAttribute("aria-expanded", "true");
    wireMenuKeys(menu);
    menu.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.hasAttribute("data-theme-to")) {
        kit.setTheme(b.getAttribute("data-theme-to"));
        Array.prototype.forEach.call(menu.querySelectorAll("[data-theme-to]"), function (x) { x.setAttribute("aria-checked", String(x === b)); });
        kit.announce((b.getAttribute("data-theme-to") === "dark" ? "Dark" : "Light") + " theme");
        return;
      }
      if (b.hasAttribute("data-ws")) {
        var w = D.workspaces().filter(function (x) { return x.id === b.getAttribute("data-ws"); })[0];
        closeMenu(true);
        if (w && !w.current) toast(w.name + " is a sample workspace. Only The Orchard opens in this preview.");
        return;
      }
      if (b.hasAttribute("data-shortcuts")) { closeMenu(false); openShortcuts(button); return; }
      if (b.hasAttribute("data-page")) { closeMenu(false); navigate(b.getAttribute("data-page")); }
    });

    var checked = menu.querySelector('[aria-checked="true"]') || menuItems(menu)[0];
    var release = kit.trap(menu, {
      opener: button,
      onClose: function () { closeMenu(true); },
      initial: opts.fromUrl ? menu : checked,
    });
    S.menu = { kind: kind, el: menu, release: release, button: button, fromUrl: !!opts.fromUrl };
  }

  function closeMenu(returnFocus) {
    if (!S.menu) return;
    var m = S.menu;
    S.menu = null;
    m.button.setAttribute("aria-expanded", "false");
    m.el.remove();
    m.release(returnFocus !== false);
    var st = kit.state();
    if ((st === "switcher" && m.kind === "switcher") || (st === "account" && m.kind === "account")) kit.setState("home", { replace: true });
  }

  /* ── Shortcuts dialog ───────────────────────────────────────────── */

  function openShortcuts(opener) {
    closePalette(false);
    var layer = document.getElementById("d2-layer");
    var scrim = h("div", "d2-scrim");
    var dlg = h("div", "d2-dialog");
    dlg.setAttribute("role", "dialog");
    dlg.setAttribute("aria-modal", "true");
    dlg.setAttribute("aria-labelledby", "d2-keys-title");
    dlg.setAttribute("tabindex", "-1");
    var keys = [["Search", ["Ctrl", "K"]], ["Collapse or open the sidebar", ["["]], ["Show these shortcuts", ["?"]], ["Close a menu or dialog", ["Esc"]]];
    dlg.innerHTML = '<h2 id="d2-keys-title">Shortcuts</h2><button type="button" class="d2-icon-btn" aria-label="Close" data-close>' + icon("close") + "</button>" +
      '<ul class="d2-keys">' + keys.map(function (k) {
        return "<li><span>" + esc(k[0]) + "</span><span>" + k[1].map(function (x) { return "<kbd>" + esc(x) + "</kbd>"; }).join("") + "</span></li>";
      }).join("") + "</ul>";
    layer.appendChild(scrim);
    layer.appendChild(dlg);
    function close() { scrim.remove(); dlg.remove(); release(); S.dialog = null; }
    var release = kit.trap(dlg, { opener: opener || document.activeElement, onClose: close, initial: dlg });
    scrim.addEventListener("click", close);
    dlg.querySelector("[data-close]").addEventListener("click", close);
    S.dialog = { close: close };
  }

  /* ── Command palette ────────────────────────────────────────────── */

  function paletteSource() {
    var pages = [
      ["home", "Home", "home"], ["projects", "Projects", "projects"],
      ["tasks", "Tasks", "tasks"], ["timeline", "Timeline", "timeline"], ["files", "Files", "files"],
      ["analytics", "Analytics", "analytics"], ["chat", "Chat", "chat"], ["wedding-hub", "Wedding hub", "rings"],
    ].map(function (p) { return { group: "Go to", label: p[1], icon: p[2], state: p[0] }; });
    var projects = D.timelineOrder().map(function (p) {
      return { group: "Projects", label: p.name, swatch: p.colour, meta: D.countdown(p).label, state: "plan", project: p.id };
    });
    var tasks = D.tasks({ open: true }).map(function (t) {
      return { group: "Tasks", label: t.title, icon: "task", meta: D.project(t.projectId).name + " · " + D.dueLabel(t), state: "tasks", project: t.projectId, searchOnly: true };
    });
    var actions = [
      { group: "Do", label: "New task", icon: "plus", toast: "New task opens the task form. It is outside this design round." },
      { group: "Do", label: "New project", icon: "plus", toast: "New project opens the project form. It is outside this design round." },
      { group: "Do", label: "Automations", icon: "bolt", state: "automations" },
      { group: "Do", label: kit.theme() === "dark" ? "Switch to the light theme" : "Switch to the dark theme", icon: "theme", theme: true },
      { group: "Do", label: "Show shortcuts", icon: "keyboard", shortcuts: true, kbd: "?" },
    ];
    return pages.concat(projects, actions, tasks);
  }

  function openPalette() {
    if (S.palette) return;
    closeMenu(false);
    hideTip();
    if (S.phone && S.drawer) setDrawer(false, false);
    var opener = document.activeElement;
    var layer = document.getElementById("d2-layer");
    var scrim = h("div", "d2-scrim");
    var box = h("div", "d2-palette");
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Search");
    box.innerHTML = '<div class="d2-palette-field">' + icon("search") +
      '<input class="d2-palette-input" id="d2-palette-input" type="text" role="combobox" aria-expanded="true" aria-controls="d2-palette-list" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search projects, tasks and pages" aria-label="Search projects, tasks and pages">' +
      "<kbd>Esc</kbd></div>" +
      '<div class="d2-palette-list" id="d2-palette-list" role="listbox" aria-label="Results"></div>' +
      '<div class="d2-palette-foot" aria-hidden="true"><span><kbd>↑</kbd><kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span></div>';
    layer.appendChild(scrim);
    layer.appendChild(box);
    var input = box.querySelector("input");
    var list = box.querySelector(".d2-palette-list");
    var source = paletteSource();
    var shown = [];
    var active = 0;

    function draw() {
      var q = input.value.trim().toLowerCase();
      shown = source.filter(function (o) {
        if (!q) return !o.searchOnly && o.group !== "Tasks";
        return (o.label + " " + (o.meta || "")).toLowerCase().indexOf(q) >= 0;
      }).slice(0, q ? 12 : 30);
      if (active >= shown.length) active = 0;
      if (!shown.length) {
        list.innerHTML = '<p class="d2-palette-empty">Nothing matches “' + esc(input.value.trim()) + "”. Try a project, a task or a page.</p>";
        input.removeAttribute("aria-activedescendant");
        return;
      }
      var html = [], last = null;
      shown.forEach(function (o, i) {
        if (o.group !== last) { html.push('<div class="d2-palette-group" role="presentation">' + esc(o.group) + "</div>"); last = o.group; }
        html.push('<div class="d2-opt" role="option" id="d2-opt-' + i + '" data-i="' + i + '" aria-selected="' + (i === active) + '">' +
          (o.swatch ? '<span class="d2-opt-swatch d2-swatch d2-p' + o.swatch + '"></span>' : icon(o.icon || "arrow")) +
          '<span class="d2-opt-label">' + esc(o.label) + "</span>" +
          (o.meta ? '<span class="d2-opt-meta">' + esc(o.meta) + "</span>" : "") + (o.kbd ? "<kbd>" + esc(o.kbd) + "</kbd>" : "") + "</div>");
      });
      list.innerHTML = html.join("");
      input.setAttribute("aria-activedescendant", "d2-opt-" + active);
    }
    function move(d) {
      if (!shown.length) return;
      active = (active + d + shown.length) % shown.length;
      Array.prototype.forEach.call(list.querySelectorAll(".d2-opt"), function (x) { x.setAttribute("aria-selected", String(Number(x.getAttribute("data-i")) === active)); });
      input.setAttribute("aria-activedescendant", "d2-opt-" + active);
      var el = document.getElementById("d2-opt-" + active);
      if (el) el.scrollIntoView({ block: "nearest" });
    }
    function choose(o) {
      if (!o) return;
      close(false);
      if (o.theme) { kit.setTheme(kit.theme() === "dark" ? "light" : "dark"); return; }
      if (o.shortcuts) { openShortcuts(opener); return; }
      if (o.toast) { toast(o.toast); if (opener && opener.focus) opener.focus(); return; }
      navigate(o.state, o.project ? { project: o.project } : null);
    }
    input.addEventListener("input", function () { active = 0; draw(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); choose(shown[active]); }
    });
    list.addEventListener("mousemove", function (e) {
      var opt = e.target.closest(".d2-opt");
      if (!opt) return;
      var i = Number(opt.getAttribute("data-i"));
      if (i !== active) { active = i; move(0); }
    });
    list.addEventListener("click", function (e) {
      var opt = e.target.closest(".d2-opt");
      if (opt) choose(shown[Number(opt.getAttribute("data-i"))]);
    });
    scrim.addEventListener("click", function () { close(true); });
    var release = kit.trap(box, { opener: opener, onClose: function () { close(true); }, initial: input });
    function close(returnFocus) {
      if (!S.palette) return;
      S.palette = null;
      scrim.remove(); box.remove();
      release(returnFocus !== false);
    }
    S.palette = { close: close };
    draw();
  }
  function closePalette(returnFocus) { if (S.palette) S.palette.close(returnFocus); }
  d2.openPalette = openPalette;

  /* ── Collapse and drawer ────────────────────────────────────────── */

  function applyCollapsed() {
    document.documentElement.classList.toggle("d2-collapsed", S.collapsed && !S.phone);
    var b = document.getElementById("d2-collapse");
    if (b) {
      b.setAttribute("aria-label", S.collapsed ? "Expand sidebar" : "Collapse sidebar");
      b.setAttribute("data-tip", S.collapsed ? "Expand sidebar" : "Collapse sidebar");
      b.setAttribute("aria-expanded", String(!S.collapsed));
    }
    /* In the rail every row needs an accessible name; labels are hidden visually only. */
  }

  function setCollapsed(on, opts) {
    opts = opts || {};
    if (S.phone) return;
    S.collapsed = !!on;
    closeMenu(false);
    hideTip();
    applyCollapsed();
    var st = kit.state();
    if (!on && st === "collapsed") kit.setState("home", { replace: true });
    else if (on && st === "home") kit.setState("collapsed", { replace: true });
    kit.announce(on ? "Sidebar collapsed" : "Sidebar expanded");
    /* Follow the width transition, then settle the marker. */
    var start = performance.now();
    (function follow() {
      placeMarker();
      if (performance.now() - start < 300) requestAnimationFrame(follow);
    })();
  }

  var drawerRelease = null, drawerScrim = null;
  function setDrawer(open, returnFocus) {
    var side = document.getElementById("d2-side");
    var btn = document.getElementById("d2-menu-btn");
    if (!S.phone) open = false;
    if (open === S.drawer) return;
    S.drawer = open;
    document.documentElement.classList.toggle("d2-drawer-open", open);
    btn.setAttribute("aria-expanded", String(open));
    if (open) {
      side.removeAttribute("inert");
      side.setAttribute("role", "dialog");
      side.setAttribute("aria-modal", "true");
      drawerScrim = h("div", "d2-drawer-scrim");
      drawerScrim.addEventListener("click", function () { setDrawer(false); });
      document.getElementById("d2-app").appendChild(drawerScrim);
      drawerRelease = kit.trap(side, { opener: btn, onClose: function () { setDrawer(false); }, initial: side.querySelector('[aria-current="page"]') || undefined, focus: !S.drawerFromUrl });
      if (S.drawerFromUrl) { side.setAttribute("tabindex", "-1"); side.focus({ preventScroll: true }); }
      S.drawerFromUrl = false;
      requestAnimationFrame(function () { marker(true); });
    } else {
      side.removeAttribute("role");
      side.removeAttribute("aria-modal");
      if (S.phone) side.setAttribute("inert", "");
      if (drawerScrim) { drawerScrim.remove(); drawerScrim = null; }
      if (drawerRelease) { drawerRelease(returnFocus !== false); drawerRelease = null; }
      if (kit.state() === "drawer") kit.setState("home", { replace: true });
    }
  }

  function applyPhone() {
    var was = S.phone;
    S.phone = isPhone();
    var side = document.getElementById("d2-side");
    if (S.phone) { if (!S.drawer) side.setAttribute("inert", ""); }
    else { side.removeAttribute("inert"); if (S.drawer) setDrawer(false, false); }
    applyCollapsed();
    return was !== S.phone;
  }

  /* ── Events ─────────────────────────────────────────────────────── */

  function isTyping(t) {
    return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable);
  }

  function wire() {
    var app = document.getElementById("d2-app");

    /* Any [data-state-to] link navigates, keeping a real href for new tabs. */
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest && e.target.closest("[data-state-to]");
      if (a) {
        e.preventDefault();
        navigate(a.getAttribute("data-state-to"), a.hasAttribute("data-project") ? { project: a.getAttribute("data-project") } : null);
        return;
      }
      var g = e.target.closest && e.target.closest("[data-go-page]");
      if (g) { e.preventDefault(); navigate(g.getAttribute("data-go-page")); }
    });

    document.getElementById("d2-ws").addEventListener("click", function () {
      if (S.menu && S.menu.kind === "switcher") closeMenu(true); else openMenu("switcher");
    });
    document.getElementById("d2-me").addEventListener("click", function () {
      if (S.menu && S.menu.kind === "account") closeMenu(true); else openMenu("account");
    });
    document.getElementById("d2-collapse").addEventListener("click", function () { setCollapsed(!S.collapsed); });
    document.getElementById("d2-search").addEventListener("click", openPalette);
    document.getElementById("d2-menu-btn").addEventListener("click", function () { setDrawer(!S.drawer); });
    document.getElementById("d2-drawer-close").addEventListener("click", function () { setDrawer(false); });

    /* Close a menu when the pointer goes elsewhere. */
    document.addEventListener("pointerdown", function (e) {
      if (S.menu && !S.menu.el.contains(e.target) && !S.menu.button.contains(e.target)) closeMenu(false);
    });

    /* Tooltips: hover and keyboard focus. */
    var side = document.getElementById("d2-side");
    side.addEventListener("mouseover", function (e) { var t = e.target.closest("[data-tip]"); if (t && t !== tipFor) showTip(t); });
    side.addEventListener("mouseleave", hideTip);
    side.addEventListener("focusin", function (e) { var t = e.target.closest("[data-tip]"); if (t && t.matches(":focus-visible")) showTip(t); });
    side.addEventListener("focusout", hideTip);
    side.addEventListener("click", hideTip);

    /* Keys: Ctrl K, [ and ?. */
    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        if (S.palette) closePalette(true); else openPalette();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target) || S.palette || S.dialog) return;
      if (e.key === "[") { e.preventDefault(); if (S.phone) setDrawer(!S.drawer); else setCollapsed(!S.collapsed); }
      else if (e.key === "?") { e.preventDefault(); closeMenu(false); openShortcuts(document.activeElement); }
    });

    /* The bar earns a hairline only once the page scrolls under it. */
    var sheet = document.getElementById("d2-sheet");
    sheet.addEventListener("scroll", function () { sheet.classList.toggle("is-scrolled", sheet.scrollTop > 4); }, { passive: true });

    /* Rows in the nav that scroll keep the marker attached. */
    document.getElementById("d2-nav").addEventListener("scroll", function () { marker(true); }, { passive: true });

    var onMq = function () {
      if (applyPhone()) { closeMenu(false); closePalette(false); render(true); }
      marker(true);
    };
    if (mq.addEventListener) mq.addEventListener("change", onMq); else mq.addListener(onMq);
    window.addEventListener("resize", function () { if (S.menu) closeMenu(false); marker(true); });

    kit.onState(function (next) { applyOverlay(next); render(); });
    window.addEventListener("popstate", function () { render(); });
    kit.onTheme(function () { if (S.palette) { closePalette(false); } });
  }

  function applyOverlay(state) {
    var o = (ROUTES[state] || {}).overlay;
    if (o === "collapsed" && !S.collapsed) { S.collapsed = true; applyCollapsed(); }
  }

  /* ── Boot ───────────────────────────────────────────────────────── */

  function boot() {
    var root = document.getElementById("d2-root");
    build(root);
    S.phone = isPhone();
    var state = kit.state();
    var o = (ROUTES[state] || {}).overlay;
    S.collapsed = o === "collapsed";
    applyPhone();
    wire();
    D.onChange(syncSidebar);
    render(true);
    marker(true);

    /* The trial ring fills once per visit. */
    var ring = document.getElementById("d2-trial-ring");
    if (ring && !kit.reducedMotion()) ring.classList.add("is-filling");

    if (o === "switcher" || o === "account") {
      requestAnimationFrame(function () { openMenu(o, { fromUrl: true }); });
    } else if (o === "drawer" && S.phone) {
      S.drawerFromUrl = true;
      requestAnimationFrame(function () { setDrawer(true); });
    }
    document.fonts && document.fonts.ready && document.fonts.ready.then(function () { marker(true); });
  }

  d2.icon = icon;
  d2.esc = esc;
  d2.h = h;
  d2.setBar = setBar;
  d2.PAGES = PAGES;
  d2.ROUTES = ROUTES;
  d2.openMenu = openMenu;

  kit.ready(boot);
})();
