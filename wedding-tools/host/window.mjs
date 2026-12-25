/* ===== a window of their own =====
   The tools were written for a page that is all theirs: they listen at `window` and `document`, ask who has the keyboard, and hang things into `document.body`. In the app they stand in a shadow root in the middle of somebody
   else's page. This makes a window and a document for them that end at the edge of that root, so their code runs as it is. frame/frame.js takes both, and hands them on to the tool that is up.

   WHAT HAPPENS INSIDE is heard at the shadow root, because there the target is the real one. The page above it only sees the host.
   WHAT HAPPENS OUTSIDE is heard at the page's own window, and only what a tool can have to do with (OUTSIDE below). Every event comes once: from inside, the page's window sees the host as its target, and that is how the two are told apart.
   THE KEYBOARD outside is theirs only while nobody writes there and nothing of the app lies open. Inside, the app doesn't hear what they type (hush).
   WHO HAS THE KEYBOARD: `document.activeElement` is what has it inside. When a row of the app's sidebar has it, or a field out there, it is an element that is none of theirs (away): they know then that it isn't lost, and leave it alone.
   HOW WIDE IT IS: `innerWidth` is the width the demo's window has when its page is as wide as this one (widths.mjs). What is placed against the edge of the real window asks for `realWidth`. */
import { lookAt } from "./widths.mjs";

/* the page's own events. The rest are about something that was touched, and have a target */
const PAGE = new Set(["resize", "popstate", "hashchange", "pageshow", "pagehide", "storage", "online", "offline", "visibilitychange", "beforeprint", "afterprint", "focus", "blur"]);
const OUTSIDE = new Set(["pointerdown", "pointerup", "pointermove", "pointerover", "pointercancel", "mousedown", "mouseup", "click", "dblclick", "wheel", "touchstart", "touchend", "touchcancel"]), KEYS = new Set(["keydown", "keyup", "paste"]);
/* the browser takes these three for passive at a window, and not at anything else */
const EASY = new Set(["wheel", "touchstart", "touchmove"]);
/** Somebody is writing in it. */
export const WRITES = 'input:not([type="checkbox"], [type="radio"], [type="button"]), textarea, select, [contenteditable=""], [contenteditable="true"]';
const APART = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [aria-modal="true"], dialog', OPEN = '[aria-modal="true"], dialog[open]', HIS = /^(Enter| |Arrow(Up|Down|Left|Right)|Home|End|Page(Up|Down))$/;

const copyOf = { popstate: (e) => new PopStateEvent("popstate", { state: e.state, hasUAVisualTransition: !!e.hasUAVisualTransition /* the browser has already shown the way back, under a finger that swiped */ }), hashchange: (e) => new HashChangeEvent("hashchange", { oldURL: e.oldURL, newURL: e.newURL }), storage: (e, store) => { const key = store.own ? store.own(e.key) : e.key; return key === null && e.key !== null ? null : new StorageEvent("storage", { key, oldValue: e.oldValue, newValue: e.newValue, url: e.url }); } }; // what is kept has other names in the app, and somebody else's is not for them

/** `address`: what stands for `location` and `history`. `store`: what stands for `localStorage`. `side()`: how wide the app's sidebar is. `after`: what the host does once the tools have heard an event of the page. */
export const makeWindow = ({ host, root, html, body, head, address, store, side, after = {}, real = window }) => {
  const page = real.document, find = page.querySelector.bind(page), bus = new EventTarget(), ends = new Set(), clocks = { Timeout: new Set(), AnimationFrame: new Set(), IdleCallback: new Set() }; let event;

  /* ---------- listening ---------- */
  const heard = { window: [], document: [] }, capture = (o) => o === true || !!o?.capture, inside = (e) => e.target === host;
  /* a key pressed outside is theirs, unless somebody writes there, something of the app lies open, the app has had it, or it is one that belongs to the button it was pressed on */
  const mine = (e) => { const t = e.target; if (e.defaultPrevented) return false; if (!(t instanceof real.Element) || t.contains(host)) return !find(OPEN); return !t.closest(WRITES) && !t.closest(APART) && !HIS.test(e.key || ""); };
  const on = (level, type, f, o) => {
    if (typeof f !== "function" || heard[level].some((l) => l.type === type && l.f === f && l.capture === capture(o))) return;
    const l = { type, f, capture: capture(o), at: [] }, me = level === "window" ? W : D, put = (target, g) => { const how = { capture: l.capture, passive: o?.passive ?? (EASY.has(type) ? true : undefined) }; target.addEventListener(type, g, how); l.at.push(() => target.removeEventListener(type, g, how)); };
    const call = (e) => { if (o?.once) drop(level, l); const was = event; event = e; try { return f.call(me, e); } finally { event = was; } };
    if (PAGE.has(type)) { put(bus, call); own(type); } else {
      put(level === "window" ? root : html, call); const out = OUTSIDE.has(type) ? () => true : KEYS.has(type) ? mine : null;
      if (out) put(level === "window" ? real : page, (e) => { if (!inside(e) && out(e)) call(e); });
    }
    heard[level].push(l);
  };
  const drop = (level, l) => { const i = heard[level].indexOf(l); if (i < 0) return; heard[level].splice(i, 1); for (const f of l.at) f(); };
  const off = (level, type, f, o) => { const l = heard[level].find((l) => l.type === type && l.f === f && l.capture === capture(o)); if (l) drop(level, l); };
  /* the page's own events, once each, however many listen. tell(): the same from the host, such as a resize when the sidebar is folded */
  const owns = new Set(), own = (type) => { if (owns.has(type)) return; owns.add(type); const at = type === "visibilitychange" ? page : real, f = (e) => { address.heard(type, e, tell); after[type]?.(); }; at.addEventListener(type, f); ends.add(() => at.removeEventListener(type, f)); };
  const tell = (type, e) => { const x = e && copyOf[type] ? copyOf[type](e, store) : new Event(type); if (x) bus.dispatchEvent(x); };
  /* where the keyboard went is nobody's business outside, and the ground of the tools is nothing one can go to: both read as nowhere, as they do in a page of their own */
  const nowhere = (e) => { if (e.target === body) return void e.stopImmediatePropagation(); const to = e.relatedTarget; if (to && (to === body || !root.contains(to))) Object.defineProperty(e, "relatedTarget", { value: null }); };
  for (const type of ["focusin", "focusout"]) root.addEventListener(type, nowhere, true);

  /* ---------- its clocks: whatever still runs when they leave stops ---------- */
  const clock = (kind, set, clear) => [(f, ...a) => { const id = real[set]((...x) => { clocks[kind].delete(id); f(...x); }, ...a); clocks[kind].add(id); return id; }, (id) => { clocks[kind].delete(id); real[clear](id); }];
  const [setTimeout, clearTimeout] = clock("Timeout", "setTimeout", "clearTimeout"), [requestAnimationFrame, cancelAnimationFrame] = clock("AnimationFrame", "requestAnimationFrame", "cancelAnimationFrame");
  const [requestIdleCallback, cancelIdleCallback] = real.requestIdleCallback ? clock("IdleCallback", "requestIdleCallback", "cancelIdleCallback") : []; // Safari has none, and the frame knows that

  /* ---------- the two themselves ---------- */
  const over = (own, under) => { const bound = new Map(); return new Proxy(own, {
    get: (_, k) => { if (Object.hasOwn(own, k)) return own[k]; const v = under[k]; if (typeof v !== "function" || v.prototype) return v; let b = bound.get(k); if (!b || b.v !== v) bound.set(k, b = { v, f: v.bind(under) }); return b.f; }, // a class stays what it is
    set: (_, k, v) => { if (Object.hasOwn(own, k)) own[k] = v; else under[k] = v; return true; }, has: (_, k) => k in own || k in under,
    defineProperty: (_, k, d) => Reflect.defineProperty(own, k, d) }); };
  const away = page.createElement("wt-away"), holder = () => { const e = page.activeElement; return root.activeElement || (e && e !== page.body && e !== host && e.matches(":focus-visible") ? away : body); }; head.append(away); // something that was only pressed with the mouse has a focus nobody uses
  const at = (x, y) => { const e = root.elementFromPoint(x, y); return e && root.contains(e) ? e : null; };
  /* the letters are the page's own, and so is what the keyboard on a phone leaves of it, and whether somebody wants less motion. What waits for them is let go with everything else, or every wedding they leave would stay in the memory, and go on drawing */
  const lent = (thing) => {
    if (!thing) return thing; let waits;
    return over({
      addEventListener: (...a) => { thing.addEventListener(...a); if (!waits) { waits = []; ends.add(() => { for (const w of waits.splice(0)) thing.removeEventListener(...w); }); } waits.push(a); },
      removeEventListener: (type, f, o) => { thing.removeEventListener(type, f, o); const i = waits ? waits.findIndex((a) => a[0] === type && a[1] === f) : -1; if (i >= 0) waits.splice(i, 1); },
    }, thing);
  };
  const D = over({
    documentElement: html, body, head, fonts: lent(page.fonts), defaultView: null, get activeElement() { return holder(); }, get title() { return address.title; }, set title(v) { address.title = v; },
    addEventListener: (...a) => on("document", ...a), removeEventListener: (...a) => off("document", ...a), querySelector: (q) => root.querySelector(q), querySelectorAll: (q) => root.querySelectorAll(q), getElementById: (id) => root.getElementById(id),
    elementFromPoint: at, getAnimations: () => root.getAnimations(), getSelection: () => W.getSelection(),
  }, page);
  const W = over({
    document: D, location: address.location, history: address.history, localStorage: store, get event() { return event || real.event; }, get innerWidth() { return lookAt(real.innerWidth, side()); }, get innerHeight() { return real.innerHeight; }, get realWidth() { return real.innerWidth; },
    addEventListener: (...a) => on("window", ...a), removeEventListener: (...a) => off("window", ...a), setTimeout, clearTimeout, requestAnimationFrame, cancelAnimationFrame, requestIdleCallback, cancelIdleCallback,
    visualViewport: lent(real.visualViewport), matchMedia: (q) => lent(real.matchMedia(q)), getSelection: () => (root.getSelection ? root.getSelection() : real.getSelection()), // Chrome keeps what is marked in a shadow root apart
  }, real);
  D.defaultView = W; if (real.top === real) Object.defineProperty(W, "top", { value: W });

  /** The same as tell(), before the browser draws: what they put off to the next frame when they hear it is done in this one. */
  const tellNow = (type) => {
    const asked = new Map(), { requestAnimationFrame: ask, cancelAnimationFrame: drop } = W; let last = 0;
    W.requestAnimationFrame = (f) => { asked.set((last -= 1), f); return last; }; W.cancelAnimationFrame = (id) => { if (!asked.delete(id)) drop(id); };
    try { tell(type); } finally { W.requestAnimationFrame = ask; }
    try { for (const [id, f] of asked) { asked.delete(id); f(real.performance.now()); } } finally { W.cancelAnimationFrame = drop; }
  };

  /** Nothing of theirs hears anything any more, and nothing goes on. */
  const shut = () => { for (const level of ["window", "document"]) for (const l of [...heard[level]]) drop(level, l); for (const f of ends) f(); ends.clear(); for (const type of ["focusin", "focusout"]) root.removeEventListener(type, nowhere, true); for (const [kind, clear] of [["Timeout", "clearTimeout"], ["AnimationFrame", "cancelAnimationFrame"], ["IdleCallback", "cancelIdleCallback"]]) { for (const id of clocks[kind]) real[clear](id); clocks[kind].clear(); } };
  return { W, D, tell, tellNow, shut };
};
