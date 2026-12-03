/*
 * Lab.kit: the small page kit every artboard shares. Classic script, no
 * dependencies, no module syntax (artboards open from file://).
 *
 * Load it in <head>, after world.js if the page uses the pinned clock, so the
 * theme and state are on <html> before the first paint:
 *
 *   <script src="shared/world.js"></script>
 *   <script src="shared/kit.js"></script>
 *
 * The full API is in shared/README.md, section "Kit".
 */
(function () {
  "use strict";

  var Lab = (window.Lab = window.Lab || {});
  Lab.views = Lab.views || {};

  var root = document.documentElement;
  var THEMES = ["dark", "light"];
  var DEFAULT_THEME = "dark";
  var DEFAULT_STATE = "home";
  /* Every state id in the brief (desk and phone). Unknown ids are still accepted. */
  var STATES = ["home", "tasks", "projects", "peek", "timeline", "calendar", "plan", "edit",
    "guest", "collapsed", "switcher", "account", "drawer"];
  /* The brief's pinned clock: Thursday 16 July 2026, 09:10, Europe/Dublin.
     Lab.world.today wins when present. */
  var PINNED = "2026-07-16T09:10";

  /* ── URL, theme and state ─────────────────────────────────────── */

  function params() {
    return new URLSearchParams(window.location.search);
  }

  function param(name, fallback) {
    var value = params().get(name);
    return value == null || value === "" ? fallback : value;
  }

  /* ?theme= wins; ?v=dark|light is the gate's alias (the audit can only pass ?v=). */
  function readTheme() {
    var t = param("theme", null);
    if (THEMES.indexOf(t) < 0) t = param("v", null);
    return THEMES.indexOf(t) < 0 ? DEFAULT_THEME : t;
  }

  var listeners = [];
  var current = { state: param("state", DEFAULT_STATE), theme: readTheme() };
  root.setAttribute("data-theme", current.theme);
  root.setAttribute("data-state", current.state);

  function writeUrl(changes, replace) {
    var url = new URL(window.location.href);
    Object.keys(changes).forEach(function (k) { url.searchParams.set(k, changes[k]); });
    try {
      window.history[replace === false ? "pushState" : "replaceState"]({ lab: true }, "", url.href);
    } catch (e) { /* some file:// contexts refuse history writes; the attribute still moves */ }
  }

  function state() { return current.state; }
  function theme() { return current.theme; }

  /* Move to a state: URL (replaceState by default; { replace: false } pushes a
     history entry), <html data-state>, then every onState listener. */
  function setState(id, opts) {
    opts = opts || {};
    var prev = current.state;
    if (!id || id === prev) return prev;
    current.state = id;
    root.setAttribute("data-state", id);
    if (opts.url !== false) writeUrl({ state: id }, opts.replace);
    listeners.slice().forEach(function (fn) {
      try { fn(id, prev); } catch (e) { setTimeout(function () { throw e; }); }
    });
    return id;
  }

  /* fn(next, prev) on every state change. Returns an unsubscribe function. */
  function onState(fn) {
    listeners.push(fn);
    return function () { listeners = listeners.filter(function (f) { return f !== fn; }); };
  }

  var themeListeners = [];
  function setTheme(t, opts) {
    opts = opts || {};
    if (THEMES.indexOf(t) < 0 || t === current.theme) return current.theme;
    current.theme = t;
    root.setAttribute("data-theme", t);
    if (opts.url !== false) writeUrl({ theme: t }, true);
    themeListeners.slice().forEach(function (fn) { fn(t); });
    return t;
  }
  function onTheme(fn) {
    themeListeners.push(fn);
    return function () { themeListeners = themeListeners.filter(function (f) { return f !== fn; }); };
  }

  /* Back and forward restore a pushed state. */
  window.addEventListener("popstate", function () {
    setState(param("state", DEFAULT_STATE), { url: false });
    setTheme(readTheme(), { url: false });
  });

  /* ── Views and routing ────────────────────────────────────────── */

  /* Directions fill Lab.views (e.g. Lab.views.home = function (el, ctx) {...}). */
  function views() { return Lab.views; }

  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn, { once: true });
    else fn();
  }

  /* A link to a state of this artboard: keeps the theme, drops ?v=.
     href('tasks') -> '?state=tasks&theme=dark'; href('plan', { project: 'mara-finn' }). */
  function href(id, extra) {
    var url = new URL(window.location.href);
    url.searchParams.delete("v");
    url.searchParams.set("state", id);
    url.searchParams.set("theme", current.theme);
    Object.keys(extra || {}).forEach(function (k) {
      if (extra[k] == null) url.searchParams.delete(k);
      else url.searchParams.set(k, extra[k]);
    });
    return url.search;
  }

  /* Navigate the way a person does: a history entry, so Back returns. */
  function go(id, opts) {
    return setState(id, Object.assign({ replace: false }, opts || {}));
  }

  /*
   * Draw the current state into el, and again on every state change.
   *   Lab.kit.mount(document.getElementById('app'), {
   *     alias: { peek: 'projects', calendar: 'timeline', edit: 'plan',
   *              collapsed: 'home', switcher: 'home', account: 'home', drawer: 'home' },
   *     fallback: 'home',
   *   });
   * The view for a state is Lab.views[state], else Lab.views[alias[state]], else
   * Lab.views[fallback]. It is called as view(el, ctx) with
   * ctx = { state, prev, view, theme, kit, derive, world, first }; whatever it
   * returns, if a function, is called before the next view draws (a cleanup).
   * With keep: true the element is not emptied between draws (the view
   * updates in place, e.g. to animate the sidebar collapsing).
   * Returns { redraw(), destroy() }.
   */
  function mount(el, opts) {
    opts = opts || {};
    var alias = opts.alias || {};
    var fallback = opts.fallback || DEFAULT_STATE;
    var cleanup = null;
    var first = true;
    var prevState = null;
    function viewFor(id) {
      var v = Lab.views;
      if (typeof v[id] === "function") return id;
      if (alias[id] && typeof v[alias[id]] === "function") return alias[id];
      if (typeof v[fallback] === "function") return fallback;
      return null;
    }
    function draw(next, prev) {
      var name = viewFor(next);
      if (typeof cleanup === "function") { try { cleanup(); } catch (e) { setTimeout(function () { throw e; }); } }
      cleanup = null;
      if (!opts.keep) el.textContent = "";
      el.setAttribute("data-view", name || "");
      if (!name) return;
      cleanup = Lab.views[name](el, {
        state: next, prev: prev, view: name, theme: current.theme, kit: Lab.kit,
        derive: Lab.derive, world: Lab.world, first: first,
      });
      first = false;
      prevState = next;
    }
    var off = onState(function (next, prev) { draw(next, prev); });
    ready(function () { draw(current.state, null); });
    return {
      redraw: function () { draw(current.state, prevState); },
      destroy: function () { off(); if (typeof cleanup === "function") cleanup(); cleanup = null; },
    };
  }

  /* Any element with data-go="<state>" navigates there on click (sidebar rows,
     breadcrumbs, "See it as a guest"). Links keep a real href for new tabs. */
  document.addEventListener("click", function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var target = event.target && event.target.closest ? event.target.closest("[data-go]") : null;
    if (!target) return;
    event.preventDefault();
    go(target.getAttribute("data-go"));
  });

  /* ── Escape and focus ─────────────────────────────────────────── */

  /* A stack: the most recently opened layer hears Escape first, and only it. */
  var escapeStack = [];
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape" || !escapeStack.length) return;
    var top = escapeStack[escapeStack.length - 1];
    event.preventDefault();
    event.stopPropagation();
    top(event);
  });

  /* fn(event) when Escape is pressed while this is the top layer. Returns a remover. */
  function onEscape(fn) {
    escapeStack.push(fn);
    return function () { escapeStack = escapeStack.filter(function (f) { return f !== fn; }); };
  }

  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), ' +
    'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

  function focusables(container) {
    return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), function (el) {
      return el.offsetWidth > 0 || el.offsetHeight > 0 || el.getClientRects().length > 0;
    });
  }

  /*
   * Keep Tab inside a menu, drawer or sheet while it is open.
   *   var release = Lab.kit.trap(panel, { opener: button, onClose: close, initial: panel.querySelector("input") });
   *   release();   // removes the trap and returns focus to the opener
   * opener defaults to whatever had focus when trap() ran. With onClose, Escape
   * calls onClose (which should call release). initial: element to focus first
   * (default: the first focusable, or the container itself with tabindex -1).
   */
  function trap(container, opts) {
    opts = opts || {};
    var opener = opts.opener || document.activeElement;
    var removeEscape = opts.onClose ? onEscape(function () { opts.onClose(); }) : null;

    function onKey(event) {
      if (event.key !== "Tab") return;
      var list = focusables(container);
      if (!list.length) { event.preventDefault(); container.focus(); return; }
      var first = list[0], last = list[list.length - 1];
      if (event.shiftKey && (document.activeElement === first || !container.contains(document.activeElement))) {
        event.preventDefault(); last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !container.contains(document.activeElement))) {
        event.preventDefault(); first.focus();
      }
    }
    document.addEventListener("keydown", onKey, true);

    var start = opts.initial || focusables(container)[0];
    if (!start) {
      if (!container.hasAttribute("tabindex")) container.setAttribute("tabindex", "-1");
      start = container;
    }
    if (opts.focus !== false) start.focus({ preventScroll: true });

    var released = false;
    return function release(returnFocus) {
      if (released) return;
      released = true;
      document.removeEventListener("keydown", onKey, true);
      if (removeEscape) removeEscape();
      if (returnFocus !== false && opener && typeof opener.focus === "function" && document.contains(opener)) {
        opener.focus({ preventScroll: true });
      }
    };
  }

  /* ── Announcements ────────────────────────────────────────────── */

  var region = null;
  /* Say text once through one polite live region (created on first use). */
  function announce(text) {
    if (!region) {
      region = document.createElement("div");
      region.className = "sr-only";
      region.setAttribute("role", "status");
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-atomic", "true");
      region.setAttribute("data-lab-live", "");
      (document.body || root).appendChild(region);
    }
    region.textContent = "";
    setTimeout(function () { region.textContent = String(text); }, 60);
  }

  function reducedMotion() {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* ── Dates (en-IE, from the pinned clock) ─────────────────────── */

  var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  var MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
    "September", "October", "November", "December"];

  /* A Date from 'YYYY-MM-DD', 'YYYY-MM-DDTHH:MM' or a Date, read as local wall time
     (never UTC, so a calendar day never slips). */
  function toDate(value) {
    if (value instanceof Date) return new Date(value.getTime());
    var m = String(value).match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) return new Date(NaN);
    return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
  }

  /* The pinned now: Lab.world.today when present, else the brief's clock. */
  function now() {
    var w = window.Lab && window.Lab.world;
    return toDate((w && (w.now || w.today)) || PINNED);
  }

  function today() {
    var n = now();
    return new Date(n.getFullYear(), n.getMonth(), n.getDate());
  }

  /* 'YYYY-MM-DD' for a date. */
  function iso(value) {
    var d = toDate(value);
    if (isNaN(d.getTime())) return "";
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }

  /* Whole calendar days from a to b (b later is positive). DST-safe. */
  function daysBetween(a, b) {
    var x = toDate(a), y = toDate(b);
    var ux = Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
    var uy = Date.UTC(y.getFullYear(), y.getMonth(), y.getDate());
    return Math.round((uy - ux) / 86400000);
  }

  /* Days from today to a date (positive = ahead, negative = past). */
  function daysFromToday(value) { return daysBetween(today(), value); }

  /* Every formatter returns '' for a missing or unreadable date (a cancelled
     milestone has date: null), never 'undefined NaN'. */
  function valid(d) { return !isNaN(d.getTime()); }

  /* ' 2027' when the date is not in the pinned year (opts.year: true always, false never).
     Matches Lab.derive.format.short, so a 2027 date reads the same on every screen. */
  function yearSuffix(d, opts) {
    var y = opts && opts.year;
    if (y === true || (y !== false && d.getFullYear() !== now().getFullYear())) return " " + d.getFullYear();
    return "";
  }

  function fmtDay(value, opts) {   /* 'Sat 3 Oct'; 'Sat 17 Apr 2027' outside the pinned year */
    var d = toDate(value);
    if (!valid(d)) return "";
    return DAYS[d.getDay()].slice(0, 3) + " " + d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + yearSuffix(d, opts);
  }
  function fmtLong(value) {  /* 'Saturday 3 October 2026' */
    var d = toDate(value);
    if (!valid(d)) return "";
    return DAYS[d.getDay()] + " " + d.getDate() + " " + MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function fmtShort(value, opts) { /* '3 Oct'; opts.year as fmtDay, default never */
    var d = toDate(value);
    if (!valid(d)) return "";
    return d.getDate() + " " + MONTHS[d.getMonth()].slice(0, 3) + (opts && opts.year != null ? yearSuffix(d, opts) : "");
  }
  function fmtWeekday(value) { /* 'Saturday' */
    var d = toDate(value);
    return valid(d) ? DAYS[d.getDay()] : "";
  }
  function fmtMonth(value) { /* 'October 2026' */
    var d = toDate(value);
    if (!valid(d)) return "";
    return MONTHS[d.getMonth()] + " " + d.getFullYear();
  }
  function fmtTime(value) {  /* '15:30' from 'HH:MM', 'YYYY-MM-DDTHH:MM' or a Date */
    if (value == null || value === "") return "";
    if (/^\d{1,2}:\d{2}$/.test(String(value))) {
      var p = String(value).split(":");
      return pad(+p[0]) + ":" + p[1];
    }
    var d = toDate(value);
    if (!valid(d)) return "";
    return pad(d.getHours()) + ":" + pad(d.getMinutes());
  }

  /*
   * 'today', 'tomorrow', 'in 16 days', '3 days late'.
   * opts.past: 'late' (default, for deadlines) or 'ago' ('yesterday', '3 days ago').
   */
  function relative(value, opts) {
    var n = daysFromToday(value);
    if (isNaN(n)) return "";
    var past = (opts && opts.past) || "late";
    if (n === 0) return "today";
    if (n === 1) return "tomorrow";
    if (n > 1) return "in " + n + " days";
    if (past === "ago") return n === -1 ? "yesterday" : -n + " days ago";
    return plural(-n, "day", "days") + " late";
  }

  /* plural(1, 'task') -> '1 task'; plural(8, 'task') -> '8 tasks';
     plural(2, 'person', 'people') -> '2 people'. */
  function plural(n, one, many) {
    return n + " " + (n === 1 ? one : (many || one + "s"));
  }

  Lab.kit = {
    states: STATES.slice(),
    params: params,
    param: param,
    state: state,
    setState: setState,
    onState: onState,
    theme: theme,
    setTheme: setTheme,
    onTheme: onTheme,
    views: views,
    ready: ready,
    href: href,
    go: go,
    mount: mount,
    onEscape: onEscape,
    trap: trap,
    focusables: focusables,
    announce: announce,
    reducedMotion: reducedMotion,
    toDate: toDate,
    now: now,
    today: today,
    iso: iso,
    daysBetween: daysBetween,
    daysFromToday: daysFromToday,
    fmtDay: fmtDay,
    fmtLong: fmtLong,
    fmtShort: fmtShort,
    fmtWeekday: fmtWeekday,
    fmtMonth: fmtMonth,
    fmtTime: fmtTime,
    relative: relative,
    plural: plural,
  };
})();
