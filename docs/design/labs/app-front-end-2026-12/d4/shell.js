/*
 * d4 shell: the sidebar, the top bar, the phone bar, the router, menus, the search palette,
 * the drawer and the bottom sheet. Views register on Lab.views (see d4/CONTRACT.md).
 * Classic script; every fact comes from Lab.derive, every date from Lab.kit.
 */
(function () {
  "use strict";

  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};
  var kit, D;

  /* ── icons: one 20px grid, 1.5 stroke, round joins ─────────────────── */
  var P = {
    home: '<path d="M3.5 9 10 3.5 16.5 9v6.5a1 1 0 0 1-1 1H12.5v-4.5h-5v4.5H4.5a1 1 0 0 1-1-1Z"/>',
    projects: '<rect x="3.5" y="3.5" width="5.5" height="5.5" rx="1.5"/><rect x="11" y="3.5" width="5.5" height="5.5" rx="1.5"/><rect x="3.5" y="11" width="5.5" height="5.5" rx="1.5"/><rect x="11" y="11" width="5.5" height="5.5" rx="1.5"/>',
    tasks: '<rect x="3" y="3.5" width="3.8" height="13" rx="1.2"/><rect x="8.1" y="3.5" width="3.8" height="8" rx="1.2"/><rect x="13.2" y="3.5" width="3.8" height="10.5" rx="1.2"/>',
    timeline: '<path d="M2.5 10h3.2M8.3 10h3.4M14.3 10h3.2"/><circle cx="7" cy="10" r="1.3" fill="currentColor"/><circle cx="13" cy="10" r="2.6"/><path d="M13 3.5v2"/>',
    files: '<path d="M5 2.5h6l4 4v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-13a1 1 0 0 1 1-1Z"/><path d="M11 2.5v4h4"/>',
    pencil: '<path d="M4 16h3l8.5-8.5a2.12 2.12 0 0 0-3-3L4 13Z"/><path d="m11 6 3 3"/>',
    analytics: '<path d="M4.5 16v-5M10 16V5M15.5 16V8.5"/>',
    chat: '<path d="M4 4.5h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H9.5L5.5 17.5v-3H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z"/>',
    hub: '<circle cx="7.5" cy="10.5" r="4"/><circle cx="12.5" cy="10.5" r="4"/><path d="m10 3.5 1 1.5M10 3.5 9 5"/>',
    search: '<circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.8 3.8"/>',
    panel: '<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M8 3.5v13"/><path d="m13.5 8.5-1.5 1.5 1.5 1.5"/>',
    panelOpen: '<rect x="2.5" y="3.5" width="15" height="13" rx="2.5"/><path d="M8 3.5v13"/><path d="m12 8.5 1.5 1.5-1.5 1.5"/>',
    updown: '<path d="m7 7.5 3-3 3 3M7 12.5l3 3 3-3"/>',
    plus: '<path d="M10 4.5v11M4.5 10h11"/>',
    settings: '<path d="M3.5 6h7.5M15 6h1.5M3.5 14h1.5M9 14h7.5"/><circle cx="13" cy="6" r="2"/><circle cx="7" cy="14" r="2"/>',
    profile: '<circle cx="10" cy="7" r="3"/><path d="M4 16.5c1-3 3.4-4.5 6-4.5s5 1.5 6 4.5"/>',
    theme: '<circle cx="10" cy="10" r="6.5"/><path d="M10 3.5a6.5 6.5 0 0 1 0 13Z" fill="currentColor" stroke="none"/>',
    keyboard: '<rect x="2.5" y="5" width="15" height="10" rx="2"/><path d="M6 8.5h.01M9 8.5h.01M12 8.5h.01M14.5 8.5h.01M7 12h6"/>',
    help: '<circle cx="10" cy="10" r="6.5"/><path d="M8.2 8.2a1.9 1.9 0 0 1 3.6.7c0 1.3-1.8 1.5-1.8 2.7"/><path d="M10 13.8h.01"/>',
    signout: '<path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/><path d="m12 6.5 3.5 3.5-3.5 3.5M15.5 10H8"/>',
    check: '<path d="m5 10.5 3.5 3.5L15 6.5"/>',
    menu: '<path d="M3.5 6h13M3.5 10h13M3.5 14h13"/>',
    close: '<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>',
    arrow: '<path d="M4 10h12M11 5l5 5-5 5"/>',
    chevron: '<path d="m8 5 5 5-5 5"/>',
    calendar: '<rect x="3" y="4.5" width="14" height="12" rx="2"/><path d="M3 8.5h14M7 2.5v4M13 2.5v4"/>',
    flag: '<path d="M5.5 17V3.5M5.5 4h8.5l-2 3 2 3H5.5"/>',
    eye: '<path d="M2.5 10S5 4.5 10 4.5 17.5 10 17.5 10 15 15.5 10 15.5 2.5 10 2.5 10Z"/><circle cx="10" cy="10" r="2.5"/>',
    up: '<path d="M10 15.5v-11M5.5 9 10 4.5 14.5 9"/>',
    bolt: '<path d="M11 2.5 4.5 11H10l-1 6.5L15.5 9H10Z"/>',
    warn: '<path d="M10 3.5 17 16H3Z"/><path d="M10 8.5v3M10 13.8h.01"/>',
    clock: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/>',
    workspace: '<rect x="3.5" y="3.5" width="13" height="13" rx="3"/><path d="M10 7v6M7 10h6"/>'
  };
  function icon(name, cls) {
    return '<svg class="' + (cls || "ic") + '" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + (P[name] || "") + "</svg>";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }

  /* ── state → view, state → sidebar row ─────────────────────────────── */
  var HOME_FAMILY = { home: 1, collapsed: 1, switcher: 1, account: 1, drawer: 1 };
  var VIEW_OF = {
    home: "home", collapsed: "home", switcher: "home", account: "home", drawer: "home",
    tasks: "tasks", projects: "projects", peek: "projects",
    timeline: "timeline", calendar: "timeline", plan: "timeline", edit: "timeline", guest: "timeline"
  };
  function viewOf(state) {
    if (VIEW_OF[state]) return VIEW_OF[state];
    if (Lab.views[state]) return state;
    return "home";
  }
  function rowOf(state) {
    if (HOME_FAMILY[state]) return "home";
    if (state === "peek") return "projects";
    if (state === "calendar") return "timeline";
    if (state === "plan" || state === "edit" || state === "guest") return "pin:" + projectParam();
    return state;
  }
  function projectParam() { return kit.param("project", "mara-finn"); }

  var mqPhone = window.matchMedia("(max-width: 767px)");
  function isPhone() { return mqPhone.matches; }

  /* ── shell state ───────────────────────────────────────────────────── */
  var S = { collapsed: false, drawer: false, view: null, state: null, cleanup: null, seen: {}, menu: null, palette: null, sheet: null };
  var el = {};

  /* ── the sidebar ───────────────────────────────────────────────────── */
  function rowHTML(id, label, ic, count, extra) {
    var c = count != null ? '<span class="row__count">' + count + '</span><span class="row__dot" aria-hidden="true"></span>' : "";
    var tip = label + (count != null ? " · " + count : "");
    var aria = count != null ? ' aria-label="' + esc(label + ", " + count) + '"' : "";
    return '<a class="row" href="' + kit.href(id) + '" data-go="' + id + '" data-row="' + id + '" data-tip="' + esc(tip) + '"' + aria + (extra || "") + ">" +
      icon(ic) + '<span class="row__label">' + esc(label) + "</span>" + c + "</a>";
  }

  var DOT = { done: "done", finalDone: "done", passed: "done", next: "next", finalNext: "next", final: "final", forYou: "for", upcoming: "" };
  function dots(p) {
    return D.rail(p).map(function (r) { return '<i class="pd' + (DOT[r.state] ? " pd--" + DOT[r.state] : "") + '"></i>'; }).join("");
  }

  function sidebarHTML() {
    var ws = D.workspace(), me = D.me(), counts = D.sidebarCounts(), trial = D.trial();
    var parts = trial.label.split(" · ");
    var pct = trial.daysLeft / trial.days;
    var C = 2 * Math.PI * 15;
    var pins = D.pinned().map(function (p) {
      var pr = D.progress(p), cd = D.countdown(p);
      var label = p.name + ", " + cd.label + ", " + D.milestoneProgress(p).label;
      return '<a class="row prow" href="' + kit.href("plan", { project: p.id }) + '" data-pin="' + p.id + '" data-row="pin:' + p.id + '" data-tip="' + esc(p.name + " · " + cd.label) + '" aria-label="' + esc(label) + '">' +
        '<span class="tile c-' + p.colour + '" aria-hidden="true">' + esc(p.name.charAt(0)) + "</span>" +
        '<span class="prow__text"><span class="prow__name">' + esc(p.name) + '</span>' +
          '<span class="prow__meta" aria-hidden="true"><span class="prow__dots">' + dots(p) + '</span><span class="prow__days">' + cd.days + "d</span></span></span></a>";
    }).join("");
    var online = D.online();
    var faces = online.map(function (p) { return '<span class="face" title="' + esc(p.name) + '">' + esc(p.initials) + "</span>"; }).join("");
    var onlineNames = online.map(function (p) { return p.name.split(" ")[0]; }).join(" and ") + (online.length === 1 ? " is online" : " are online");
    var onlineText = online.length + " online";

    return '' +
      '<div class="side__top">' +
        '<button class="ws" type="button" id="ws-btn" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(ws.name + ", " + ws.kind + ". Switch workspace") + '" data-tip="' + esc(ws.name) + '">' +
          '<span class="tile c-' + ws.colour + '" aria-hidden="true">' + esc(ws.initials) + "</span>" +
          '<span class="ws__text"><span class="ws__name">' + esc(ws.name) + '</span><span class="ws__kind">' + esc(ws.kind + " · " + kit.plural(ws.members, "person", "people")) + "</span></span>" +
          icon("updown", "ws__chev") +
        "</button>" +
        '<button class="iconbtn collapse-btn" type="button" id="collapse-btn" aria-keyshortcuts="[" aria-label="Collapse sidebar" data-tip="Collapse sidebar  [">' + icon("panel") + "</button>" +
        '<button class="iconbtn drawer-close" type="button" id="drawer-close" aria-label="Close menu">' + icon("close") + "</button>" +
      "</div>" +
      '<button class="search" type="button" id="search-btn" aria-keyshortcuts="Control+K" aria-label="Search, Control K" data-tip="Search  Ctrl K">' + icon("search") + '<span class="search__label">Search</span><span class="kbd" aria-hidden="true">Ctrl K</span></button>' +
      '<div class="side__scroll nav-host" id="nav-host">' +
        '<span class="nav-plate" id="nav-plate" aria-hidden="true"></span>' +
        '<nav aria-label="Main">' +
          '<div class="nav">' +
            rowHTML("home", "Home", "home") +
          "</div>" +
          '<div class="nav" role="group" aria-labelledby="nl-work"><div class="nav__label" id="nl-work"><span>Work</span></div>' +
            rowHTML("projects", "Projects", "projects") +
            rowHTML("tasks", "Tasks", "tasks") +
            rowHTML("timeline", "Timeline", "timeline") +
            rowHTML("files", "Files", "files") +
            rowHTML("analytics", "Analytics", "analytics") +
          "</div>" +
          '<div class="nav" role="group" aria-labelledby="nl-pins"><div class="nav__label" id="nl-pins"><span>Your projects</span></div>' +
            pins +
            '<div class="pair">' + rowHTML("projects", "All projects", "projects", null, ' data-row-alt="1"').replace('data-row="projects"', 'data-row="all"') + rowHTML("hub", "Wedding hub", "hub") + "</div>" +
          "</div>" +
          '<div class="nav">' +
            rowHTML("chat", "Chat", "chat", counts.chat) +
            '<div class="online" title="' + esc(onlineNames) + '"><span class="faces" aria-hidden="true">' + faces + '</span><span aria-hidden="true">' + esc(onlineText) + '</span><span class="sr-only">' + esc(onlineNames) + "</span></div>" +
          "</div>" +
        "</nav>" +
      "</div>" +
      '<div class="side__foot">' +
        '<div class="trial">' +
          '<span class="ring" aria-hidden="true"><svg viewBox="0 0 36 36"><circle class="ring__track" cx="18" cy="18" r="15"/><circle class="ring__arc" cx="18" cy="18" r="15" stroke-dasharray="' + (C * pct).toFixed(2) + " " + C.toFixed(2) + '"/></svg><span class="ring__num">' + trial.daysLeft + "</span></span>" +
          '<span class="trial__plan">' + esc(parts[0]) + "</span>" +
          '<a class="btn btn--quiet btn--sm" href="' + kit.href("upgrade") + '" data-go="upgrade" aria-label="' + esc(trial.action + ", " + trial.label) + '">' + esc(trial.action) + "</a>" +
          '<span class="trial__left">' + esc(parts[1] || "") + "</span>" +
          '<a class="trial-open" href="' + kit.href("upgrade") + '" data-go="upgrade" aria-label="' + esc(trial.label + ". " + trial.action) + '" data-tip="' + esc(trial.label) + '"></a>' +
        "</div>" +
        '<button class="me" type="button" id="me-btn" aria-haspopup="menu" aria-expanded="false" aria-label="' + esc(me.name + ", " + me.role + ", online. Account menu") + '" data-tip="' + esc(me.name + " · online") + '">' +
          '<span class="avatar" aria-hidden="true">' + esc(me.initials) + '<i class="avatar__dot"></i></span>' +
          '<span class="me__text"><span class="me__name">' + esc(me.name) + '</span><span class="me__role">' + esc(me.role) + "</span></span>" +
          icon("updown", "ws__chev") +
        "</button>" +
      "</div>";
  }

  function markActive(state, glide) {
    var id = rowOf(state);
    var rows = el.side.querySelectorAll("[data-row]");
    var hit = null;
    Array.prototype.forEach.call(rows, function (r) {
      var on = r.getAttribute("data-row") === id;
      if (on) { r.setAttribute("aria-current", "page"); hit = r; } else r.removeAttribute("aria-current");
    });
    placePlate(hit, glide);
  }
  function placePlate(row, glide) {
    var plate = el.plate;
    if (!plate) return;
    if (!row) { plate.classList.remove("is-on"); return; }
    if (!glide) plate.style.transition = "none";
    plate.style.transform = "translate(" + (row.offsetLeft - 10) + "px," + row.offsetTop + "px)";
    plate.style.width = row.offsetWidth + "px";
    plate.style.height = row.offsetHeight + "px";
    plate.style.left = "10px";
    plate.style.right = "auto";
    plate.classList.add("is-on");
    if (!glide) { plate.getBoundingClientRect(); plate.style.transition = ""; }
  }
  function replate() {
    var cur = el.side.querySelector('[data-row][aria-current="page"]');
    placePlate(cur, false);
  }

  /* ── collapse ──────────────────────────────────────────────────────── */
  function setCollapsed(on, opts) {
    opts = opts || {};
    S.collapsed = !!on;
    var apply = S.collapsed && !isPhone();
    el.app.classList.toggle("is-collapsed", apply);
    var b = document.getElementById("collapse-btn");
    if (b) {
      b.setAttribute("aria-label", S.collapsed ? "Expand sidebar" : "Collapse sidebar");
      b.setAttribute("data-tip", S.collapsed ? "Expand sidebar  [" : "Collapse sidebar  [");
      b.innerHTML = icon(S.collapsed ? "panelOpen" : "panel");
    }
    replate();
    setTimeout(replate, 240);
    if (opts.sync !== false && HOME_FAMILY[kit.state()] && kit.state() !== "switcher" && kit.state() !== "account") {
      kit.setState(S.collapsed ? "collapsed" : "home", { replace: true });
    }
    if (opts.say) kit.announce(S.collapsed ? "Sidebar collapsed" : "Sidebar expanded");
  }

  /* ── menus ─────────────────────────────────────────────────────────── */
  /* openMenu({ anchor, label, html, place: 'below'|'above'|'right', floor, onClose, width, maxHeight })
     returns close(), with the menu element as close.el. Arrow keys, Home and End move between items; Escape closes and returns focus. */
  function openMenu(o) {
    closeMenu(false);
    var m = document.createElement("div");
    m.className = "menu";
    m.setAttribute("role", "menu");
    m.setAttribute("aria-label", o.label);
    if (o.floor) m.setAttribute("data-ground", "floor");
    m.innerHTML = o.html;
    document.body.appendChild(m);
    var r = o.anchor.getBoundingClientRect();
    var w = Math.max(o.width || 0, 240);
    m.style.width = w + "px";
    if (o.maxHeight) { m.style.maxHeight = o.maxHeight + "px"; m.style.overflowY = "auto"; }
    var place = o.place || "below";
    if (S.collapsed && !isPhone() && o.anchor.closest && o.anchor.closest(".side")) place = place === "above" ? "right-up" : "right";
    if (place === "below") { m.style.left = r.left + "px"; m.style.top = (r.bottom + 6) + "px"; m.style.setProperty("--origin", "top left"); }
    else if (place === "above") { m.style.left = r.left + "px"; m.style.bottom = (window.innerHeight - r.top + 6) + "px"; m.style.setProperty("--origin", "bottom left"); }
    else if (place === "right") { m.style.left = (r.right + 10) + "px"; m.style.top = r.top + "px"; m.style.setProperty("--origin", "top left"); }
    else { m.style.left = (r.right + 10) + "px"; m.style.bottom = (window.innerHeight - r.bottom) + "px"; m.style.setProperty("--origin", "bottom left"); }
    var maxL = window.innerWidth - w - 8;
    if (parseFloat(m.style.left) > maxL) m.style.left = Math.max(8, maxL) + "px";
    o.anchor.setAttribute("aria-expanded", "true");

    function items() { return Array.prototype.slice.call(m.querySelectorAll('[role^="menuitem"]')); }
    m.addEventListener("keydown", function (e) {
      var list = items(); var i = list.indexOf(document.activeElement);
      var k = e.key;
      if (k === "ArrowDown" || k === "ArrowUp" || k === "Home" || k === "End") {
        e.preventDefault();
        var n = k === "Home" ? 0 : k === "End" ? list.length - 1 : k === "ArrowDown" ? (i + 1) % list.length : (i - 1 + list.length) % list.length;
        list[n].focus();
      } else if (k === "ArrowRight" || k === "ArrowLeft") {
        /* inside a segmented row, left and right move between its two options */
        if (document.activeElement && document.activeElement.closest(".seg")) {
          e.preventDefault();
          var segs = Array.prototype.slice.call(document.activeElement.closest(".seg").querySelectorAll("button"));
          var j = segs.indexOf(document.activeElement);
          segs[(j + (k === "ArrowRight" ? 1 : -1) + segs.length) % segs.length].focus();
        }
      }
    });
    var release = null;
    var state = { el: m, anchor: o.anchor, onClose: o.onClose, release: null };
    function close(returnFocus) {
      if (S.menu !== state) return;
      S.menu = null;
      document.removeEventListener("pointerdown", outside, true);
      o.anchor.setAttribute("aria-expanded", "false");
      if (state.release) state.release(returnFocus !== false);
      m.remove();
      if (o.onClose) o.onClose();
    }
    function outside(e) { if (!m.contains(e.target) && !o.anchor.contains(e.target)) close(false); }
    state.close = close;
    S.menu = state;
    var first = m.querySelector('[role^="menuitem"][aria-checked="true"]') || items()[0];
    if (o.focus === "container") { m.setAttribute("tabindex", "-1"); first = m; }
    state.release = kit.trap(m, { opener: o.anchor, onClose: function () { close(true); }, initial: first, focus: o.focus !== false });
    setTimeout(function () { document.addEventListener("pointerdown", outside, true); }, 0);
    close.el = m;
    return close;
  }
  function closeMenu(returnFocus) { if (S.menu) S.menu.close(returnFocus); }

  function switcherHTML() {
    var list = D.workspaces().map(function (w) {
      return '<button class="menu__item" type="button" role="menuitemradio" aria-checked="' + (w.current ? "true" : "false") + '" data-ws="' + w.id + '">' +
        '<span class="tile c-' + w.colour + '" style="width:28px;height:28px" aria-hidden="true">' + esc(w.initials) + "</span>" +
        '<span class="menu__text"><span>' + esc(w.name) + '</span><span class="menu__sub">' + esc(w.kind + " · " + kit.plural(w.members, "person", "people")) + "</span></span>" +
        (w.current ? icon("check", "menu__check") : "") + "</button>";
    }).join("");
    return '<div class="menu__label">Workspaces</div>' + list + '<div class="menu__sep" role="separator"></div>' +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="workspace">' + icon("settings") + "<span>Workspace settings</span></button>" +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="newworkspace">' + icon("plus") + "<span>New workspace</span></button>";
  }
  function openSwitcher(opts) {
    opts = opts || {};
    var a = document.getElementById("ws-btn");
    openMenu({
      anchor: a, label: "Workspaces", html: switcherHTML(), place: "below", floor: true, width: a.offsetWidth + 36, focus: opts.focus,
      onClose: function () { if (kit.state() === "switcher") kit.setState(S.collapsed ? "collapsed" : "home", { replace: true }); }
    });
    wireMenuActions(S.menu.el);
    if (opts.sync !== false && HOME_FAMILY[kit.state()]) kit.setState("switcher", { replace: true });
  }

  function accountHTML() {
    var me = D.me(), t = kit.theme();
    return '<div class="menu__head"><span class="avatar" aria-hidden="true">' + esc(me.initials) + '<i class="avatar__dot"></i></span>' +
      '<span class="menu__text" style="display:flex;flex-direction:column"><b style="font-size:14px;line-height:18px">' + esc(me.name) + '</b><span class="menu__sub" style="font-size:12px;line-height:16px;color:var(--ink-3)">' + esc(me.role + " · online") + "</span></span></div>" +
      '<div class="menu__sep" role="separator"></div>' +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="profile">' + icon("profile") + "<span>Profile</span></button>" +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="settings">' + icon("settings") + "<span>Settings</span></button>" +
      '<div class="menu__item" role="group" aria-label="Theme" style="cursor:default">' + icon("theme") + "<span>Theme</span>" +
        '<span class="seg">' +
          '<button type="button" role="menuitemradio" aria-checked="' + (t === "dark") + '" data-theme-set="dark">Dark</button>' +
          '<button type="button" role="menuitemradio" aria-checked="' + (t === "light") + '" data-theme-set="light">Light</button>' +
        "</span></div>" +
      '<button class="menu__item" type="button" role="menuitem" data-shortcuts="1">' + icon("keyboard") + '<span>Shortcuts</span><span class="kbd" aria-hidden="true">?</span></button>' +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="help">' + icon("help") + "<span>Help</span></button>" +
      '<div class="menu__sep" role="separator"></div>' +
      '<button class="menu__item" type="button" role="menuitem" data-go-menu="signout">' + icon("signout") + "<span>Sign out</span></button>";
  }
  function openAccount(opts) {
    opts = opts || {};
    var a = document.getElementById("me-btn");
    openMenu({
      anchor: a, label: "Account", html: accountHTML(), place: "above", floor: true, width: 256, focus: opts.focus,
      onClose: function () { if (kit.state() === "account") kit.setState(S.collapsed ? "collapsed" : "home", { replace: true }); }
    });
    wireMenuActions(S.menu.el);
    if (opts.sync !== false && HOME_FAMILY[kit.state()]) kit.setState("account", { replace: true });
  }

  function wireMenuActions(m) {
    m.addEventListener("click", function (e) {
      var t = e.target.closest("button");
      if (!t) return;
      if (t.hasAttribute("data-theme-set")) {
        var th = t.getAttribute("data-theme-set");
        kit.setTheme(th);
        Array.prototype.forEach.call(m.querySelectorAll("[data-theme-set]"), function (b) { b.setAttribute("aria-checked", String(b === t)); });
        kit.announce((th === "dark" ? "Dark" : "Light") + " theme");
        return;
      }
      if (t.hasAttribute("data-ws")) {
        var id = t.getAttribute("data-ws");
        closeMenu(false);
        if (id !== D.workspace().id) navigate("workspace", { ws: id });
        return;
      }
      if (t.hasAttribute("data-shortcuts")) { closeMenu(false); openShortcuts(t); return; }
      var go = t.getAttribute("data-go-menu");
      if (go) { closeMenu(false); closeDrawer(false); navigate(go); }
    });
  }

  /* ── the drawer (phone) ────────────────────────────────────────────── */
  function openDrawer(opts) {
    opts = opts || {};
    if (S.drawer) return;
    S.drawer = true;
    el.app.classList.add("is-drawer");
    var scrim = document.createElement("div");
    scrim.className = "drawer-scrim";
    scrim.addEventListener("click", function () { closeDrawer(true); });
    document.body.appendChild(scrim);
    S.drawerScrim = scrim;
    el.side.setAttribute("role", "dialog");
    el.side.setAttribute("aria-modal", "true");
    el.side.setAttribute("aria-label", "Menu");
    el.side.setAttribute("tabindex", "-1");
    S.drawerRelease = kit.trap(el.side, { opener: document.getElementById("pb-menu"), onClose: function () { closeDrawer(true); }, initial: opts.quiet ? el.side : null, focus: opts.focus !== false });
    var b = document.getElementById("pb-menu"); if (b) b.setAttribute("aria-expanded", "true");
    setTimeout(function () { replate(); syncMore(); }, 0);
    if (opts.sync !== false && HOME_FAMILY[kit.state()]) kit.setState("drawer", { replace: true });
  }
  function closeDrawer(returnFocus) {
    if (!S.drawer) return;
    S.drawer = false;
    el.app.classList.remove("is-drawer");
    if (S.drawerScrim) S.drawerScrim.remove();
    el.side.removeAttribute("role"); el.side.removeAttribute("aria-modal"); el.side.setAttribute("aria-label", "Sidebar");
    if (S.drawerRelease) S.drawerRelease(returnFocus !== false);
    var b = document.getElementById("pb-menu"); if (b) b.setAttribute("aria-expanded", "false");
    if (kit.state() === "drawer") kit.setState("home", { replace: true });
  }

  /* ── the search palette (Ctrl K) ───────────────────────────────────── */
  function paletteItems() {
    var items = [];
    D.timelineOrder().forEach(function (p) {
      var cd = D.countdown(p);
      items.push({ group: "Projects", label: p.name, sub: p.eventTitle || p.name, days: cd.days, meta: kit.fmtDay(cd.date), pc: p.colour, go: "plan", extra: { project: p.id } });
    });
    [["home", "Home", "home"], ["projects", "Projects", "projects"], ["tasks", "Tasks", "tasks"],
      ["timeline", "Timeline", "timeline"], ["calendar", "Timeline calendar", "calendar"], ["files", "Files", "files"],
      ["analytics", "Analytics", "analytics"], ["chat", "Chat", "chat"], ["hub", "Wedding hub", "hub"]].forEach(function (r) {
      items.push({ group: "Go to", label: r[1], icon: r[2] === "calendar" ? "calendar" : r[2], go: r[0] });
    });
    items.push({ group: "Do", label: "New task", icon: "plus", go: "tasks", extra: { compose: "1" } });
    items.push({ group: "Do", label: "New project", icon: "projects", go: "projects", extra: { compose: "1" } });
    items.push({ group: "Do", label: "Automations", sub: "Rules that move cards and send reminders", icon: "bolt", go: "automations" });
    items.push({ group: "Do", label: "Switch to " + (kit.theme() === "dark" ? "light" : "dark") + " theme", icon: "theme", run: function () { kit.setTheme(kit.theme() === "dark" ? "light" : "dark"); } });
    items.push({ group: "Do", label: "Keyboard shortcuts", icon: "keyboard", run: function () { openShortcuts(); } });
    return items;
  }
  function openPalette() {
    if (S.palette) return;
    closeMenu(false);
    var opener = document.activeElement;
    var scrim = document.createElement("div");
    scrim.className = "scrim palette-scrim";
    var box = document.createElement("div");
    box.className = "palette";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Search");
    box.innerHTML = '<div class="palette__field">' + icon("search") +
      '<input type="text" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-autocomplete="list" placeholder="Search projects, pages and actions" aria-label="Search projects, pages and actions" autocomplete="off" spellcheck="false">' +
      '<span class="kbd" aria-hidden="true">Esc</span></div>' +
      '<div class="palette__list" id="pal-list" role="listbox" aria-label="Results"></div>' +
      '<div class="palette__foot" aria-hidden="true"><span><span class="kbd">↑</span><span class="kbd">↓</span> to move</span><span><span class="kbd">Enter</span> to open</span><span><span class="kbd">Esc</span> to close</span></div>';
    document.body.appendChild(scrim);
    document.body.appendChild(box);
    var input = box.querySelector("input"), list = box.querySelector(".palette__list");
    var all = paletteItems(), shown = [], sel = 0;
    function draw() {
      var q = input.value.trim().toLowerCase();
      shown = all.filter(function (it) { return !q || (it.label + " " + (it.sub || "") + " " + it.group).toLowerCase().indexOf(q) > -1; });
      if (sel >= shown.length) sel = Math.max(0, shown.length - 1);
      if (!shown.length) { list.innerHTML = '<p class="palette__empty">Nothing matches “' + esc(input.value) + '”. Try a project, a page or an action.</p>'; input.removeAttribute("aria-activedescendant"); return; }
      var h = "", g = null;
      shown.forEach(function (it, i) {
        if (it.group !== g) { g = it.group; h += '<div class="palette__group" role="presentation">' + esc(g) + "</div>"; }
        var lead = it.days != null
          ? '<span class="palette__days">' + it.days + "<small>days</small></span>"
          : icon(it.icon || "arrow");
        var end = it.days != null ? '<span class="swatch c-' + it.pc + '" aria-hidden="true"></span><span class="palette__meta">' + esc(it.meta) + "</span>" : (it.sub ? '<span class="palette__meta" style="font-family:var(--font-sans)">' + esc(it.sub) + "</span>" : "");
        h += '<button type="button" class="palette__item" role="option" id="pal-' + i + '" data-i="' + i + '" aria-selected="' + (i === sel) + '" tabindex="-1">' + lead +
          '<span class="palette__text">' + esc(it.label) + "</span>" + end + "</button>";
      });
      list.innerHTML = h;
      input.setAttribute("aria-activedescendant", "pal-" + sel);
    }
    function move(d) {
      if (!shown.length) return;
      sel = (sel + d + shown.length) % shown.length;
      Array.prototype.forEach.call(list.querySelectorAll(".palette__item"), function (b) { b.setAttribute("aria-selected", String(+b.getAttribute("data-i") === sel)); });
      input.setAttribute("aria-activedescendant", "pal-" + sel);
      var cur = list.querySelector('[data-i="' + sel + '"]'); if (cur) cur.scrollIntoView({ block: "nearest" });
    }
    function run(it) {
      close(false);
      if (!it) return;
      if (it.run) it.run(); else { closeDrawer(false); navigate(it.go, it.extra); }
    }
    input.addEventListener("input", function () { sel = 0; draw(); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter") { e.preventDefault(); run(shown[sel]); }
    });
    list.addEventListener("click", function (e) { var b = e.target.closest(".palette__item"); if (b) run(shown[+b.getAttribute("data-i")]); });
    list.addEventListener("mousemove", function (e) { var b = e.target.closest(".palette__item"); if (b && +b.getAttribute("data-i") !== sel) { sel = +b.getAttribute("data-i"); move(0); } });
    scrim.addEventListener("click", function () { close(true); });
    var release = kit.trap(box, { opener: opener, onClose: function () { close(true); }, initial: input });
    function close(returnFocus) {
      if (!S.palette) return;
      S.palette = null;
      release(returnFocus !== false);
      box.remove(); scrim.remove();
    }
    S.palette = { close: close };
    draw();
  }

  function openShortcuts(opener) {
    var rows = [["Ctrl K", "Search projects, pages and actions"], ["[", "Collapse or expand the sidebar"], ["?", "Show these shortcuts"], ["Esc", "Close a menu, a sheet or this panel"], ["↑ ↓", "Move inside a menu or a list"]];
    var scrim = document.createElement("div"); scrim.className = "scrim palette-scrim";
    var box = document.createElement("div"); box.className = "palette"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "sc-h");
    box.innerHTML = '<div class="palette__field">' + icon("keyboard") + '<h2 id="sc-h" style="flex:1;font-size:17px;line-height:24px">Shortcuts</h2><button class="iconbtn" type="button" aria-label="Close shortcuts">' + icon("close") + "</button></div>" +
      '<div class="palette__list">' + rows.map(function (r) { return '<div class="palette__item" style="cursor:default"><span class="palette__text">' + esc(r[1]) + '</span><span class="kbd">' + esc(r[0]) + "</span></div>"; }).join("") + "</div>";
    document.body.appendChild(scrim); document.body.appendChild(box);
    var release;
    function close() { release(true); box.remove(); scrim.remove(); }
    scrim.addEventListener("click", close);
    box.querySelector(".iconbtn").addEventListener("click", close);
    release = kit.trap(box, { opener: opener || document.activeElement, onClose: close });
  }

  /* ── the bottom sheet (phone peeks, anything that rises from below) ── */
  /* openSheet({ title, render(body, close), opener, onClose, label }) returns close(). */
  function openSheet(o) {
    if (S.sheet) S.sheet.close(false);
    var scrim = document.createElement("div"); scrim.className = "scrim sheet-scrim";
    var box = document.createElement("section"); box.className = "bsheet";
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", o.label || o.title || "Details");
    box.innerHTML = '<div class="bsheet__grab" aria-hidden="true"><i></i></div><div class="bsheet__head"><h2>' + esc(o.title || "") + '</h2><button class="iconbtn iconbtn--lg" type="button" aria-label="Close">' + icon("close") + '</button></div><div class="bsheet__body"></div>';
    document.body.appendChild(scrim); document.body.appendChild(box);
    var body = box.querySelector(".bsheet__body");
    var cleanup = null, release;
    function close(returnFocus) {
      if (!S.sheet || S.sheet.box !== box) return;
      S.sheet = null;
      if (typeof cleanup === "function") cleanup();
      release(returnFocus !== false);
      box.remove(); scrim.remove();
      if (o.onClose) o.onClose();
    }
    S.sheet = { box: box, close: close };
    scrim.addEventListener("click", function () { close(true); });
    box.querySelector(".bsheet__head .iconbtn").addEventListener("click", function () { close(true); });
    cleanup = o.render ? o.render(body, close) : null;
    release = kit.trap(box, { opener: o.opener, onClose: function () { close(true); }, focus: o.focus });
    return close;
  }

  /* ── top bar and phone bar ─────────────────────────────────────────── */
  function todayLabel() { return kit.fmtDay(kit.now()) + " · " + D.nowTime(); }
  function resolve(v, ctx) { return typeof v === "function" ? v(ctx) : v; }

  function drawBars(top) {
    var crumbs = top.crumbs || [{ label: D.workspace().name, go: "home" }, { label: top.title }];
    var c = crumbs.map(function (cr, i) {
      var last = i === crumbs.length - 1;
      var sep = i ? '<span class="crumbs__sep" aria-hidden="true">' + icon("chevron") + "</span>" : "";
      if (last || !cr.go) return sep + '<span' + (last ? ' aria-current="page"' : "") + ">" + esc(cr.label) + "</span>";
      return sep + '<a href="' + kit.href(cr.go, cr.extra) + '" data-go="' + cr.go + '">' + esc(cr.label) + "</a>";
    }).join("");
    var a = top.action;
    var act = a ? '<button class="btn btn--primary btn--sm" type="button" id="main-act">' + icon(a.icon || "plus") + "<span>" + esc(a.label) + "</span></button>" : "";
    el.top.innerHTML = '<nav class="crumbs" aria-label="Breadcrumb">' + c + "</nav>" +
      '<span class="topbar__today" title="Today"><i aria-hidden="true"></i><span><span class="sr-only">Today is </span>' + esc(todayLabel()) + "</span></span>" +
      '<div class="topbar__act">' + act + "</div>";
    var pAct = a ? '<button class="btn btn--primary btn--icon" type="button" id="pb-act" aria-label="' + esc(a.label) + '">' + icon(a.icon || "plus") + "</button>" : "";
    el.phone.innerHTML = '<button class="iconbtn iconbtn--lg" type="button" id="pb-menu" aria-label="Open menu" aria-expanded="' + S.drawer + '" aria-controls="side">' + icon("menu") + "</button>" +
      '<div class="phonebar__title"><b>' + esc(top.title) + "</b><span>" + esc(todayLabel()) + "</span></div>" + pAct;
    function fire() { if (!a) return; if (a.onClick) a.onClick(); else if (a.go) navigate(a.go, a.extra); }
    var b1 = document.getElementById("main-act"); if (b1) b1.addEventListener("click", fire);
    var b2 = document.getElementById("pb-act"); if (b2) b2.addEventListener("click", fire);
    document.getElementById("pb-menu").addEventListener("click", function () { if (S.drawer) closeDrawer(true); else openDrawer(); });
    document.title = top.title + " · Signal Studio";
  }

  /* ── the router ────────────────────────────────────────────────────── */
  function navigate(id, extra) {
    if (extra) {
      try {
        var u = new URL(window.location.href);
        Object.keys(extra).forEach(function (k) { if (extra[k] == null) u.searchParams.delete(k); else u.searchParams.set(k, extra[k]); });
        window.history.replaceState({ lab: true }, "", u.href);
      } catch (e) { /* file:// may refuse; the state still moves */ }
    }
    if (id === kit.state()) { render(id, id, true); return; }
    kit.go(id);
  }

  function ctxFor(state, prev, name) {
    var ctx = {
      state: state, prev: prev, view: name, first: !S.seen[name], theme: kit.theme(),
      world: Lab.world, derive: D, kit: kit, rail: Lab.rail, m4: Lab.m4, d4: Lab.d4,
      isPhone: isPhone(), reduced: kit.reducedMotion(), project: projectParam(),
      sheet: el.sheet, scroller: el.view, navigate: navigate, announce: kit.announce,
      openSheet: openSheet, openMenu: openMenu, icon: icon, esc: esc
    };
    ctx.setTop = function (patch) { S.top = Object.assign({}, S.top, patch); drawBars(S.top); };
    return ctx;
  }

  function render(state, prev, force) {
    var name = viewOf(state);
    var spec = Lab.views[name] || Lab.views.home;
    var same = S.view === name;
    S.state = state;
    markActive(state, !!prev);
    if (same && !force) {
      if (HOME_FAMILY[state] && HOME_FAMILY[prev]) { syncOverlays(state); return; }
      if (typeof spec.update === "function") {
        var c0 = ctxFor(state, prev, name);
        S.top = { title: resolve(spec.title, c0), crumbs: resolve(spec.crumbs, c0), action: resolve(spec.action, c0) };
        drawBars(S.top);
        if (spec.update(el.view, c0) !== false) { syncOverlays(state); return; }
      }
    }
    if (typeof S.cleanup === "function") { try { S.cleanup(); } catch (e) { setTimeout(function () { throw e; }); } }
    S.cleanup = null;
    var ctx = ctxFor(state, prev, name);
    S.top = { title: resolve(spec.title, ctx) || "Home", crumbs: resolve(spec.crumbs, ctx), action: resolve(spec.action, ctx) };
    var bare = resolve(spec.chrome, ctx) === "bare";
    el.app.classList.toggle("is-bare", bare);
    drawBars(S.top);
    el.view.textContent = "";
    el.view.scrollTop = 0;
    el.view.setAttribute("data-view", name);
    el.view.classList.remove("view-in");
    if (prev && !ctx.reduced) { void el.view.offsetWidth; el.view.classList.add("view-in"); }
    S.cleanup = spec.render ? spec.render(el.view, ctx) : null;
    S.seen[name] = true;
    S.view = name;
    if (prev) { el.view.focus({ preventScroll: true }); kit.announce(S.top.title); }
    syncOverlays(state);
  }

  /* Overlay states draw over Home; leaving one closes it. */
  function syncOverlays(state) {
    if (state === "collapsed" && !S.collapsed) setCollapsed(true, { sync: false });
    if (state === "switcher" && !(S.menu && S.menu.anchor.id === "ws-btn")) openSwitcher({ sync: false, focus: "container" });
    if (state === "account" && !(S.menu && S.menu.anchor.id === "me-btn")) openAccount({ sync: false, focus: "container" });
    if (state === "drawer" && isPhone() && !S.drawer) openDrawer({ sync: false, quiet: true });
    if (state !== "switcher" && S.menu && S.menu.anchor.id === "ws-btn" && HOME_FAMILY[state]) closeMenu(false);
    if (state !== "account" && S.menu && S.menu.anchor.id === "me-btn" && HOME_FAMILY[state]) closeMenu(false);
    if (state !== "drawer" && S.drawer && HOME_FAMILY[state]) closeDrawer(false);
  }

  /* ── placeholder pages for rows outside this round ─────────────────── */
  function placeholder(id, o) {
    Lab.views[id] = {
      title: o.title,
      crumbs: o.crumbs,
      action: o.action || null,
      render: function (root, ctx) {
        var body = o.body ? o.body(ctx) : "";
        root.innerHTML = '<div class="page"><div class="ph">' +
          '<div class="ph__mark">' + icon(o.icon) + '<span class="t-label">' + esc(o.kicker || o.title) + "</span></div>" +
          '<h1 class="t-title">' + esc(resolve(o.heading, ctx) || o.title) + "</h1>" +
          '<p class="t-lead" style="margin-top:12px;max-width:620px">' + esc(resolve(o.lead, ctx)) + "</p>" + body +
          (o.note === false ? "" : '<div class="ph__note"><p class="t-body">' + esc(o.note || "This page sits outside this round of design, which covers Home, Projects, Tasks and Timeline. The row is here so the sidebar works end to end.") + "</p>" +
            '<p style="margin-top:10px"><a class="link" href="' + kit.href("home") + '" data-go="home">Back to Home' + icon("arrow") + "</a></p></div>") +
          "</div></div>";
      }
    };
  }
  function definePlaceholders() {
    placeholder("chat", {
      title: "Chat", icon: "chat", heading: function () { return kit.plural(D.sidebarCounts().chat, "unread message") ; },
      lead: function () { var o = D.online(); return o.map(function (p) { return p.name; }).join(" and ") + (o.length === 1 ? " is" : " are") + " online now."; },
      note: "Chat sits outside this round of design. Its row, count and who is online are here so the sidebar reads true."
    });
    placeholder("files", { title: "Files", icon: "files", lead: "Quotes, contracts, floor plans and photos, filed by project so the team finds them in one place." });
    placeholder("analytics", { title: "Analytics", icon: "analytics", lead: "How the team's weeks add up over a season: what got done, what slipped and when." });
    placeholder("hub", { title: "Wedding hub", icon: "hub", lead: "Guest lists, seating and budgets for every wedding, side by side." });
    placeholder("settings", { title: "Settings", icon: "settings", lead: "Your name, your notifications and how dates and times show." });
    placeholder("profile", { title: "Profile", icon: "profile", heading: function () { return D.me().name; }, lead: function () { var m = D.me(); return m.role + " at " + D.workspace().name + ". Online now."; } });
    placeholder("help", { title: "Help", icon: "help", lead: "Short guides for the things a coordinator does every week, and a way to ask a person." });
    placeholder("workspace", {
      title: "Workspace", icon: "workspace", heading: function () { var w = kit.param("ws", ""); var x = D.workspaces().filter(function (y) { return y.id === w; })[0]; return x ? x.name : D.workspace().name + " settings"; },
      lead: function () { var w = kit.param("ws", ""); var x = D.workspaces().filter(function (y) { return y.id === w; })[0]; return x ? x.name + " is a " + x.kind.toLowerCase() + " workspace with " + kit.plural(x.members, "person", "people") + ". This sample only holds The Orchard's projects, so switching stops here." : "Name, members, invitations and the plan for " + D.workspace().name + "."; }
    });
    placeholder("newworkspace", { title: "New workspace", icon: "plus", lead: "A separate place with its own projects and people, for a second business or a side venture." });
    placeholder("upgrade", { title: "Upgrade", icon: "up", heading: function () { return D.trial().label; }, lead: "Plans and prices are still being decided. This sample shows where the choice will live.", note: "Pricing is a founder decision and sits outside this exploration." });
    placeholder("automations", { title: "Automations", icon: "bolt", lead: "Rules that move a card or send a reminder when something changes. Reachable from search, not the sidebar." });
    placeholder("signout", { title: "Sign out", icon: "signout", heading: "You are still signed in", lead: "This is a sample, so signing out changes nothing. In the app it ends this session on this device." });
  }

  /* ── numerals: the countdown figure and its once-a-day roll ────────── */
  function numeralHTML(value, cls) {
    var s = String(value);
    return '<span class="numeral ' + (cls || "") + '" data-value="' + esc(s) + '">' + s.split("").map(function (ch) { return '<span class="numeral__d">' + esc(ch) + "</span>"; }).join("") + "</span>";
  }
  /* Changes the figure from yesterday's value to today's: only changed digits move, old up and out,
     new up and in, 400ms on the ease-out curve, 80ms apart from the right. Never counts. */
  function roll(numEl, from, lead) {
    if (!numEl || kit.reducedMotion()) return;
    var base = lead == null ? 160 : lead;
    var to = numEl.getAttribute("data-value"), f = String(from);
    var digits = numEl.querySelectorAll(".numeral__d");
    var pad = Math.max(0, f.length - to.length);
    f = f.slice(pad);
    Array.prototype.forEach.call(digits, function (d, i) {
      var old = f.charAt(i - (to.length - f.length));
      if (!old || old === d.textContent) return;
      var delay = (digits.length - 1 - i) * 80 + base;
      var o = document.createElement("span");
      o.className = "numeral__old"; o.setAttribute("aria-hidden", "true"); o.textContent = old;
      d.appendChild(o);
      o.animate([{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(-0.32em)", opacity: 0 }], { duration: 400, delay: delay, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" });
      var first = d.firstChild;
      var n = document.createElement("span"); n.className = "numeral__new"; n.textContent = first.nodeValue; d.replaceChild(n, first);
      n.style.display = "inline-block";
      n.animate([{ transform: "translateY(0.32em)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 400, delay: delay + 40, easing: "cubic-bezier(0.23, 1, 0.32, 1)", fill: "both" });
      setTimeout(function () { o.remove(); }, delay + 480);
    });
  }

  /* ── the once-a-day roll ────────────────────────────────────────────
     The numeral changes on a new day, and only then. The last day this person saw the app is kept
     in localStorage ("lab.d4.lastSeen"); ?lastSeen=YYYY-MM-DD stands in for it so the moment can be
     photographed. When it is earlier than today the figure rolls from what they last saw, one step
     a day, three steps at most; otherwise it is still. The first numeral drawn on a day takes the
     roll; every later one that day is still. Under reduced motion it is always still. */
  var LAST_KEY = "lab.d4.lastSeen";
  var seenDay;
  function lastSeen() {
    if (seenDay !== undefined) return seenDay;
    var q = kit.param("lastSeen", "");
    if (/^\d{4}-\d{2}-\d{2}$/.test(q)) seenDay = q;
    else { try { seenDay = window.localStorage.getItem(LAST_KEY) || null; } catch (e) { seenDay = null; } }
    return seenDay;
  }
  function markSeen() {
    seenDay = D.today();
    try { window.localStorage.setItem(LAST_KEY, seenDay); } catch (e) { /* storage refused: stay still next time too */ }
  }
  function dayRoll(numEl, days, cls) {
    var last = lastSeen(), today = D.today();
    var gap = last && last < today ? D.daysBetween(last, today) : 0;
    markSeen();
    if (!numEl || gap < 1 || kit.reducedMotion()) return false;
    var steps = Math.min(3, gap), seq = [];
    for (var s = steps; s >= 0; s--) seq.push(days + s);
    var i = 1, cur = numEl;
    (function step() {
      if (!cur.isConnected) return;
      var holder = document.createElement("span");
      holder.innerHTML = numeralHTML(seq[i], cls);
      var next = holder.firstChild;
      cur.parentNode.replaceChild(next, cur);
      cur = next;
      roll(cur, seq[i - 1], 0);
      i += 1;
      if (i < seq.length) setTimeout(step, 560);
    })();
    return true;
  }

  /* The drawer's list fades at its foot while there is more below, so a phone user knows to scroll. */
  function syncMore() {
    var h = el.navHost;
    if (!h) return;
    h.classList.toggle("is-more", h.scrollTop + h.clientHeight < h.scrollHeight - 2);
  }

  /* ── boot ──────────────────────────────────────────────────────────── */
  function boot() {
    kit = Lab.kit; D = Lab.derive;
    el.app = document.getElementById("app");
    el.side = document.getElementById("side");
    el.phone = document.getElementById("phonebar");
    el.sheet = document.getElementById("sheet");
    el.top = document.getElementById("topbar");
    el.view = document.getElementById("view");
    definePlaceholders();

    el.side.innerHTML = sidebarHTML();
    el.plate = document.getElementById("nav-plate");
    el.navHost = document.getElementById("nav-host");
    el.navHost.addEventListener("scroll", syncMore, { passive: true });

    document.getElementById("collapse-btn").addEventListener("click", function () { setCollapsed(!S.collapsed, { say: true }); });
    document.getElementById("drawer-close").addEventListener("click", function () { closeDrawer(true); });
    document.getElementById("search-btn").addEventListener("click", function () { closeDrawer(false); openPalette(); });
    document.getElementById("ws-btn").addEventListener("click", function () { if (S.menu && S.menu.anchor.id === "ws-btn") closeMenu(true); else openSwitcher(); });
    document.getElementById("me-btn").addEventListener("click", function () { if (S.menu && S.menu.anchor.id === "me-btn") closeMenu(true); else openAccount(); });
    el.side.addEventListener("click", function (e) {
      var pin = e.target.closest("[data-pin]");
      if (pin && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); closeDrawer(false); navigate("plan", { project: pin.getAttribute("data-pin") }); return; }
      if (e.target.closest("[data-go]")) closeDrawer(false);
    });

    /* A [data-go] link that names a project (data-project) carries it to the next view. Runs in the
       capture phase, before the kit's own [data-go] handler navigates. */
    document.addEventListener("click", function (e) {
      var a = e.target && e.target.closest ? e.target.closest("[data-go][data-project]") : null;
      if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      try {
        var u = new URL(window.location.href);
        u.searchParams.set("project", a.getAttribute("data-project"));
        window.history.replaceState({ lab: true }, "", u.href);
      } catch (err) { /* file:// may refuse */ }
    }, true);

    document.addEventListener("keydown", function (e) {
      var typing = e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable);
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) { e.preventDefault(); if (S.palette) S.palette.close(true); else openPalette(); return; }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "[" && !isPhone() && !S.palette) { e.preventDefault(); setCollapsed(!S.collapsed, { say: true }); }
      else if (e.key === "?" && !S.palette) { e.preventDefault(); openShortcuts(); }
    });

    var onMQ = function () {
      if (!isPhone()) closeDrawer(false);
      el.app.classList.toggle("is-collapsed", S.collapsed && !isPhone());
      if (S.top) drawBars(S.top);
      replate();
    };
    if (mqPhone.addEventListener) mqPhone.addEventListener("change", onMQ); else mqPhone.addListener(onMQ);
    window.addEventListener("resize", function () { replate(); syncMore(); });

    kit.onState(function (next, prev) { render(next, prev); });
    kit.onTheme(function () { if (S.top) drawBars(S.top); });
    D.onChange && D.onChange(function () { /* counts in the sidebar follow the world */
      var host = document.getElementById("nav-host"); if (!host) return;
      var c = D.sidebarCounts();
      [["chat", c.chat]].forEach(function (x) {
        var row = el.side.querySelector('[data-row="' + x[0] + '"]'); if (!row) return;
        var r = row.querySelector(".row__count"); if (r) r.textContent = x[1];
        var lbl = row.querySelector(".row__label");
        if (lbl) { row.setAttribute("aria-label", lbl.textContent + ", " + x[1]); row.setAttribute("data-tip", lbl.textContent + " · " + x[1]); }
      });
      /* pinned projects: their days and their line of marks follow the plan */
      D.pinned().forEach(function (p) {
        var row = el.side.querySelector('[data-pin="' + p.id + '"]'); if (!row) return;
        var cd = D.countdown(p);
        var days = row.querySelector(".prow__days"); if (days) days.textContent = cd.days + "d";
        var line = row.querySelector(".prow__dots"); if (line) line.innerHTML = dots(p);
        row.setAttribute("aria-label", p.name + ", " + cd.label + ", " + D.milestoneProgress(p).label);
        row.setAttribute("data-tip", p.name + " · " + cd.label);
      });
    });

    var st = kit.state();
    if (st === "collapsed") setCollapsed(true, { sync: false });
    render(st, null);
    syncMore();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { replate(); syncMore(); });
  }

  Lab.d4 = {
    boot: boot, icon: icon, esc: esc, navigate: function (id, extra) { navigate(id, extra); },
    openMenu: openMenu, closeMenu: closeMenu, openSheet: openSheet, openPalette: openPalette,
    numeralHTML: numeralHTML, roll: roll, dayRoll: dayRoll, isPhone: isPhone, viewOf: viewOf,
    setCollapsed: function (on) { setCollapsed(on, { say: true }); }
  };
})();
