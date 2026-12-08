// Build the founder's desktop review page for the gift hybrid, in one
// self-contained file: gift/live.html.
//
//   node gift/build-live.mjs
//
// The page carries the live hybrid itself (gift-h.html, with Geist and Geist
// Mono inlined, run in one srcdoc frame at desktop size) and a scene picker in
// the order of the journey. No stills and no strips: the motion is there to be
// played. Nothing on the page loads from anywhere, and the build needs no
// browser.
//
// A srcdoc frame has no query string and cannot rewrite its address, so the
// build makes three changes to its copy of gift-h.html (the source file is
// never touched): the two font URLs become data URIs; the page reads its query
// from window.__GIFT_Q__; and a small bridge script reports scene changes to
// the review page, keeps links inside the frame and lets Replay call the
// page's own API.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
/* node build-live.mjs --film=<file> writes the film: the gift alone, playing both sides on a loop, for a deck slide */
const FILM = (process.argv.find((a) => a.startsWith("--film=")) || "").slice(7) || null;
/* --nosound leaves the sounds out (a smaller file, and no Sound button) */
const NOSOUND = process.argv.includes("--nosound");
const FONTS = path.join(HERE, "..", "fonts");
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ── the live page, made self-contained ─────────────────────────────── */
const font = async (file) => `data:font/woff2;base64,${(await readFile(path.join(FONTS, file))).toString("base64")}`;
const geist = await font("Geist.woff2");
const geistMono = await font("GeistMono.woff2");

let live = await readFile(path.join(HERE, "gift-h.html"), "utf8");
function swap(from, to) {
  if (!live.includes(from)) { console.error(`build-live: expected to find ${JSON.stringify(from)} in gift-h.html`); process.exit(1); }
  live = live.split(from).join(to);
}
swap('url("../fonts/Geist.woff2")', `url("${geist}")`);
swap('url("../fonts/GeistMono.woff2")', `url("${geistMono}")`);
swap("new URLSearchParams(location.search)", 'new URLSearchParams(typeof window.__GIFT_Q__ === "string" ? window.__GIFT_Q__ : location.search)');

/* ══ THE PLAYTHROUGH'S DRIVER ═══════════════════════════════════════
   One driver, written once and run in one of two places:
   · in the review page, reaching into the frame (the full autopilot, with the
     pointer drawn over the frame in page space), whenever the frame's document
     can be reached;
   · inside the frame itself, on commands the review page sends by
     postMessage, when it cannot (a host that sandboxes the review page without
     allow-same-origin makes the frame cross-origin). The pointer is then drawn
     inside the frame, counter-scaled to the same size on screen.
   The review page keeps the captions, the beat count, the frame's loads and
   cross-fades, and Stop, either way. This function is never run by node: its
   source is embedded in both scripts.

   E, the place it runs:
     win      the window whose motion preference it follows
     doc()    the frame's document, or null; gift() its window.__gift
     live(R)  R is still the live run
     fv()     frame px to view px (the pointer's space); pv() page px per view px
     vw() vh() the view's size; place(PT) draws the pointer at PT (view px)
     ap svg ring  the pointer's elements; mine(el) el is part of the pointer
     dip(R) rise(R)  a cut: the frame dips through its ground and comes back
     CANCEL   the value a cancelled wait rejects with */
function giftDriver(E) {
  var HOOKS = E.hooks, CANCEL = E.CANCEL;
  function Miss(msg) { this.miss = msg; }
  var ARRIVE = [0.23, 1, 0.32, 1], TRAVEL = [0.77, 0, 0.175, 1];
  var EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
  var mqR = E.win.matchMedia("(prefers-reduced-motion: reduce)");
  function reduced() { return mqR.matches; }
  function bez(p) {
    var cx = 3 * p[0], bx = 3 * (p[2] - p[0]) - cx, ax = 1 - cx - bx, cy = 3 * p[1], by = 3 * (p[3] - p[1]) - cy, ay = 1 - cy - by;
    function x(t) { return ((ax * t + bx) * t + cx) * t; }
    function y(t) { return ((ay * t + by) * t + cy) * t; }
    return function (u) {
      if (u <= 0) return 0; if (u >= 1) return 1;
      var lo = 0, hi = 1, t = u;
      for (var i = 0; i < 24; i++) { var v = x(t); if (Math.abs(v - u) < 1e-5) break; if (v < u) lo = t; else hi = t; t = (lo + hi) / 2; }
      return y(t);
    };
  }
  var travel = bez(TRAVEL), arrive = bez(ARRIVE);
  function alive(R) { if (!E.live(R)) throw CANCEL; }
  function sleep(R, ms) { return new Promise(function (res) { setTimeout(res, ms); }).then(function () { alive(R); }); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function hand(name) { try { if (E.sfx) E.sfx(name); } catch (e) { /* sound never stops the film */ } }

  /* ── the pointer ── */
  var ap = E.ap, apSvg = E.svg, ring = E.ring;
  var PT = { x: 0, y: 0, on: false };
  function place() { E.place(PT); }
  function fadeEl(el, to, d) {
    var from = parseFloat(el.ownerDocument.defaultView.getComputedStyle(el).opacity);
    el.style.opacity = String(to);
    if (!d || from === to) return Promise.resolve();
    var a = el.animate([{ opacity: from }, { opacity: to }], { duration: d, easing: EASE });
    return a.finished.catch(function () {});
  }
  function hidePointer(d) { PT.on = false; return fadeEl(ap, 0, d == null ? 140 : d); }

  /* ── the frame's document ── */
  function fdoc() { return E.doc(); }
  function gift() { return E.gift(); }
  function shown(el) {
    if (!el || !el.isConnected || el.closest("[inert]")) return false;
    var r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    var w = el.ownerDocument.defaultView, op = 1;
    if (w.getComputedStyle(el).visibility === "hidden") return false;
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) { op *= parseFloat(w.getComputedStyle(e).opacity); if (op < 0.6) return false; }
    return true;
  }
  function seek(h) {
    var d = fdoc(); if (!d) return null;
    for (var i = 0; i < h.sels.length; i++) {
      var all = d.querySelectorAll(h.sels[i]);
      for (var j = 0; j < all.length; j++) if (shown(all[j])) return all[j];
    }
    if (h.text) {
      var els = d.querySelectorAll("button, a, [role=button]");
      for (var k = 0; k < els.length; k++) if (els[k].textContent.replace(/\s+/g, " ").trim() === h.text && shown(els[k])) return els[k];
    }
    return null;
  }
  /* where the pointer aims on an element, in the frame's own coordinates */
  function aim(el, how) {
    var r = el.getBoundingClientRect();
    if (how === "field") return { x: r.left + r.width * 0.8, y: r.top + r.height * 0.55 };
    if (how === "text") return { x: r.left + Math.min(r.width * 0.62, 420), y: r.bottom - Math.min(10, r.height * 0.3) };
    return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.55 };
  }
  function toView(p) { var f = E.fv(); return { x: p.x * f, y: p.y * f }; }
  function stillFrames(d) {
    var list = d.getAnimations ? d.getAnimations() : [];
    return list.every(function (a) {
      if (a.playState !== "running") return true;
      try { if (a.effect && a.effect.target && E.mine(a.effect.target)) return true; } catch (e) {}
      try { var end = a.effect.getComputedTiming().endTime; return !isFinite(end); } catch (e) { return true; }
    });
  }
  /* wait for pred to be true twice running, polled every 80 ms, up to max; a miss message makes a timeout fatal */
  function until(R, pred, max, miss) {
    var t0 = performance.now(), ok = 0;
    return new Promise(function (res, rej) {
      (function poll() {
        if (!E.live(R)) { rej(CANCEL); return; }
        var v = false; try { v = !!pred(); } catch (e) { v = false; }
        ok = v ? ok + 1 : 0;
        if (ok >= 2) { res(true); return; }
        if (performance.now() - t0 > max) { if (miss) rej(new Miss(miss)); else res(false); return; }
        setTimeout(poll, 80);
      })();
    });
  }
  function find(R, h) {
    var el = null;
    return until(R, function () { el = seek(h); return el; }, 8000, "it could not find " + h.name + ".").then(function () { return seek(h) || el; });
  }

  /* ── pointer events into the frame, as a mouse would send them ── */
  function fire(el, type, p, extra) {
    var w = el.ownerDocument.defaultView, isP = type.indexOf("pointer") === 0;
    var C = isP ? w.PointerEvent : w.MouseEvent, down = /down$/.test(type);
    var o = { bubbles: true, cancelable: true, composed: true, view: w, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button: 0, buttons: down ? 1 : 0, detail: /^(click|mousedown|mouseup)$/.test(type) ? 1 : 0 };
    if (isP) { o.pointerId = 1; o.pointerType = "mouse"; o.isPrimary = true; o.width = 1; o.height = 1; o.pressure = down ? 0.5 : 0; }
    for (var k in extra || {}) o[k] = extra[k];
    try { el.dispatchEvent(new C(type, o)); } catch (e) { /* the frame changed under us */ }
  }
  function hover(p) {
    var d = fdoc(); if (!d) return;
    var el = d.elementFromPoint(p.x, p.y); if (!el) return;
    fire(el, "pointermove", p); fire(el, "mousemove", p);
  }

  /* ── the glide: an eased path that follows its target while it moves or scrolls ── */
  function glide(R, target) {
    var t1 = target(); if (!t1) return Promise.resolve();
    var p1 = toView(t1), f = E.fv(), pv = E.pv();
    if (!PT.on) {
      /* the pointer arrives: it fades in at rest, low and to the right of where it is going */
      PT.x = Math.min(p1.x + 180 * f, E.vw() * 0.78); PT.y = Math.min(p1.y + 140 * f, E.vh() * 0.82);
      if (PT.y < p1.y + 40 * f) PT.y = Math.max(p1.y - 120 * f, E.vh() * 0.12);
      if (reduced()) { PT.x = p1.x; PT.y = p1.y; }
      place(); PT.on = true;
      return fadeEl(ap, 1, 220).then(function () { alive(R); return reduced() ? null : glide(R, target); });
    }
    var dist = Math.hypot(p1.x - PT.x, p1.y - PT.y), distPage = dist * pv;
    if (dist < 2) return Promise.resolve();
    if (reduced()) {
      /* reduced motion: out where it is, in where it is going (opacity only) */
      return fadeEl(ap, 0, 140).then(function () { alive(R); var t = target(); if (t) { var p = toView(t); PT.x = p.x; PT.y = p.y; place(); hover(t); } return fadeEl(ap, 1, 140); }).then(function () { alive(R); });
    }
    var d = distPage < 140 ? 420 : distPage < 360 ? 600 : 900;
    /* the start is always inside the view: a pointer is never drawn in from beyond the frame */
    PT.x = Math.max(4, Math.min(E.vw() - 4, PT.x)); PT.y = Math.max(4, Math.min(E.vh() - 4, PT.y));
    var x0 = PT.x, y0 = PT.y, last = p1, t0 = performance.now(), lastHover = 0;
    /* the arc: a slight bow to one side, as a hand moves */
    var bow = Math.min(36 / pv, dist * 0.1) * (p1.x >= x0 ? -1 : 1);
    return new Promise(function (res, rej) {
      function step(now) {
        if (!E.live(R)) { rej(CANCEL); return; }
        try {
          var u = Math.min(1, (now - t0) / d), e = travel(u);
          var t = target(); if (t) last = toView(t);
          var dx = last.x - x0, dy = last.y - y0, len = Math.hypot(dx, dy) || 1;
          var arc = Math.sin(Math.PI * e) * bow;
          PT.x = x0 + dx * e + (-dy / len) * arc; PT.y = y0 + dy * e + (dx / len) * arc;
          place();
          if (now - lastHover > 50) { lastHover = now; hover({ x: PT.x / f, y: PT.y / f }); }
          if (u < 1) requestAnimationFrame(step); else { PT.x = last.x; PT.y = last.y; place(); res(); }
        } catch (err) { rej(err); }
      }
      requestAnimationFrame(step);
    });
  }

  /* ── bring an element into the frame's view: an eased scroll of its scroller.
     The pointer rides with the page it is resting on, so it never hangs over a
     place that has moved away. ── */
  function scroller(el) {
    var w = el.ownerDocument.defaultView;
    for (var e = el.parentElement; e && e !== el.ownerDocument.body; e = e.parentElement) {
      var oy = w.getComputedStyle(e).overflowY;
      if ((oy === "auto" || oy === "scroll") && e.scrollHeight > e.clientHeight + 1) return e;
    }
    return el.ownerDocument.scrollingElement;
  }
  function scrollTo(R, sc, to, ms) {
    var from = sc.scrollTop;
    if (Math.abs(to - from) < 2) return Promise.resolve(0);
    function set(y) { try { sc.scrollTo({ top: y, behavior: "instant" }); } catch (e) { sc.scrollTop = y; } }
    if (reduced()) { set(to); return sleep(R, 140).then(function () { return to - from; }); }
    var d = ms || (Math.abs(to - from) < 240 ? 640 : 1000), f = E.fv();
    /* the pointer rides with the page, unless the ride would carry it out of the view:
       then it lifts away first, and the next glide brings it back */
    var off = PT.on ? PT.y - (to - from) * f : 0, m = 12 * f;
    var lift = PT.on && (off < m || off > E.vh() - m) ? hidePointer(180) : null;
    return Promise.resolve(lift).then(function () { alive(R); return new Promise(function (res, rej) {
      var t0 = performance.now(), y0 = PT.y;
      function step(now) {
        if (!E.live(R)) { rej(CANCEL); return; }
        var u = Math.min(1, (now - t0) / d), e = travel(u);
        set(from + (to - from) * e);
        if (PT.on) { PT.y = y0 - (sc.scrollTop - from) * f; place(); }
        if (u < 1) requestAnimationFrame(step); else res(to - from);
      }
      requestAnimationFrame(step);
    }); });
  }
  function inView(R, el, pad) {
    var w = el.ownerDocument.defaultView, sc = scroller(el), r = el.getBoundingClientRect();
    var isDoc = sc === el.ownerDocument.scrollingElement;
    var top = isDoc ? 0 : sc.getBoundingClientRect().top, bottom = isDoc ? w.innerHeight : sc.getBoundingClientRect().bottom;
    var p = pad == null ? 72 : pad, delta = 0;
    if (r.bottom > bottom - p) delta = r.bottom - (bottom - p) + 24;
    else if (r.top < top + p) delta = r.top - (top + p) - 24;
    var max = sc.scrollHeight - sc.clientHeight, to = Math.max(0, Math.min(max, sc.scrollTop + delta));
    return scrollTo(R, sc, to).then(function (moved) { return moved ? sleep(R, 160) : null; });
  }

  /* ── the press: the pointer gives, a soft ring, then the real events ── */
  function pressVisual(down) {
    if (reduced()) {
      if (down) { ring.style.transform = "none"; return fadeEl(ring, 0.9, 80).then(function () { return fadeEl(ring, 0, 220); }); }
      return Promise.resolve();
    }
    if (down) {
      apSvg.animate([{ transform: "none" }, { transform: "scale(0.86)" }], { duration: 80, easing: EASE, fill: "forwards" });
      ring.animate([{ opacity: 0.9, transform: "scale(0.4)" }, { opacity: 0, transform: "scale(1.15)" }], { duration: 500, easing: EASE });
      return Promise.resolve();
    }
    var a = apSvg.animate([{ transform: "scale(0.86)" }, { transform: "none" }], { duration: 140, easing: EASE, fill: "forwards" });
    return a.finished.catch(function () {});
  }
  function press(R, h, how, cut, leave) {
    var el;
    return find(R, h).then(function (e) { el = e; return inView(R, el); })
      .then(function () { return glide(R, function () { var e = seek(h) || el; return e && e.isConnected ? aim(e, how) : null; }); })
      .then(function () { return sleep(R, 90); })
      .then(function () {
        el = seek(h) || el; if (!el || !el.isConnected) throw new Miss("it could not find " + h.name + ".");
        var p = aim(el, how), d = el.ownerDocument, hit = d.elementFromPoint(p.x, p.y);
        var t = hit && el.contains(hit) ? hit : el;
        pressVisual(true);
        /* the hand's sound, on the frame the drawn pointer gives (the playthrough only; a real press is never narrated).
           Reduced motion keeps only copy and confirm, so the hand is silent there, as its typing is (DELEGATED 32) */
        if (!reduced()) hand("press");
        fire(t, "pointerdown", p); fire(t, "mousedown", p);
        /* a mouse press moves focus without a focus ring; the prototype's own focus moves then follow suit */
        if (/^(INPUT|TEXTAREA)$/.test(el.tagName)) el.focus({ preventScroll: true });
        else if (el.matches("button, a[href]")) { try { el.focus({ preventScroll: true, focusVisible: false }); } catch (x) {} }
        /* a cut to another page dips the frame through its ground while the press is held, so it is never a hard jump */
        if (cut && PT.on) hidePointer(220);
        return (cut ? E.dip(R) : sleep(R, 150)).then(function () {
          alive(R);
          if (!t.isConnected) t = el;
          fire(t, "pointerup", p); fire(t, "mouseup", p); fire(t, "click", p);
          /* a press that hands over to the page's own motion: the hand lifts away as it plays */
          if (!cut && leave) sleep(R, 120).then(function () { if (PT.on) hidePointer(360); }, function () {});
          return Promise.all([pressVisual(false), cut ? E.rise(R) : null]);
        });
      });
  }

  /* ── typing: select what is there, clear it, then a key at a time ── */
  function setVal(el, v, type, data) {
    var w = el.ownerDocument.defaultView;
    Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, "value").set.call(el, v);
    try { el.dispatchEvent(new w.InputEvent("input", { bubbles: true, inputType: type, data: data == null ? null : data })); }
    catch (e) { el.dispatchEvent(new w.Event("input", { bubbles: true })); }
  }
  function type(R, h, text) {
    var el;
    return press(R, h, "field").then(function () { return find(R, h); }).then(function (e) {
      el = e; el.focus({ preventScroll: true });
      if (!el.value) return null;
      try { el.setSelectionRange(0, el.value.length); } catch (x) {}
      return sleep(R, reduced() ? 220 : 400).then(function () { setVal(el, "", "deleteContentBackward"); return sleep(R, 360); });
    }).then(function () {
      if (reduced()) { setVal(el, text, "insertFromPaste", text); return sleep(R, 140); }
      var chars = Array.from(text), i = 0;
      return (function next() {
        if (i >= chars.length) return Promise.resolve();
        var c = chars[i++]; el = seek(h) || el;
        setVal(el, chars.slice(0, i).join(""), "insertText", c);
        hand("key");
        try { el.setSelectionRange(i, i); } catch (x) {}
        /* natural, slightly uneven: a touch longer after a space or a separator */
        return sleep(R, rnd(45, 90) + (/[\s&\/]/.test(c) ? 60 : 0)).then(next);
      })();
    });
  }
  /* ── a look: the page eases to show an element, the pointer out of the way ── */
  function look(R, h, pad) {
    return find(R, h).then(function (el) { return inView(R, el, pad); });
  }

  /* ── what a beat waits for ── */
  function waitFor(R, b) {
    var max = b.max || 4000, u = b.until;
    if (!u) return Promise.resolve();
    if (u === "settled") return sleep(R, 140).then(function () { return until(R, function () { var d = fdoc(); return d && stillFrames(d); }, max); });
    if (u.indexOf("scene:") === 0) {
      var s = u.slice(6);
      /* reached is enough: the next beat's caption leads the page's own motion, and waits for it to settle */
      return until(R, function () { var g = gift(); return g && g.scene === s; }, max, "it did not reach the " + s + " scene.");
    }
    if (u === "sealed") return until(R, function () { var g = gift(), d = fdoc(); return g && g.openState === "sealed" && d && stillFrames(d); }, max);
    if (u === "open") return until(R, function () { var g = gift(); return g && g.openState === "open"; }, max, "the envelope did not open.");
    if (u.indexOf("gone:") === 0) { var sel = u.slice(5); return until(R, function () { var d = fdoc(); return d && !d.querySelector(sel) && stillFrames(d); }, max); }
    return Promise.resolve();
  }
  /* ── a blank form: the fields a load starts empty, cleared while the frame is dipped ── */
  function blank(R, b) {
    var d = fdoc(); if (!d) return Promise.resolve();
    (b.blank || []).forEach(function (k) {
      var h = HOOKS[k]; if (!h) return;
      for (var i = 0; i < h.sels.length; i++) { var el = d.querySelector(h.sels[i]); if (el) { if (el.value) setVal(el, "", "deleteContentBackward"); return; } }
    });
    return sleep(R, 60);
  }
  /* ── a beat's act, other than a load (the review page does those) ── */
  function act(R, b) {
    var h = b.target ? HOOKS[b.target] : null;
    if (b.act === "type") return type(R, h, b.text);
    if (b.act === "press") return press(R, h, null, b.cut, b.leave);
    if (b.act === "rest") return find(R, h).then(function (el) { return inView(R, el).then(function () { return glide(R, function () { var e = seek(h) || el; return e && e.isConnected ? aim(e, "text") : null; }); }); });
    if (b.act === "look") return (b.away && PT.on ? hidePointer(220) : Promise.resolve()).then(function () { return look(R, h, b.pad); });
    if (b.act === "away") return PT.on ? hidePointer(b.d == null ? 260 : b.d) : Promise.resolve();
    if (b.act === "top") { var d = fdoc(); return d ? scrollTo(R, d.scrollingElement, 0) : Promise.resolve(); }
    return Promise.resolve();
  }
  return { PT: PT, place: place, hidePointer: hidePointer, act: act, waitFor: waitFor, blank: blank, Miss: Miss, fadeEl: fadeEl, reduced: reduced, sleep: sleep, until: until, alive: alive, EASE: EASE };
}

/* The bridge, run inside the frame. Not part of the design. It reports scene
   changes, keeps links inside the frame, lets Replay call the page's own API,
   keeps the viewer's clipboard untouched during the playthrough, tells the
   review page when a person takes over, and, when the review page cannot
   reach in, runs the driver here on its commands. */
function giftBridge(giftDriver, HOOKS) {
  function post(m) { m.gift = 1; try { parent.postMessage(m, "*"); } catch (e) {} }
  /* Sound: the gift names its cues and the review page plays them, so the gift plays none here. A person's
     first press inside the frame also wakes the review page's sound. */
  window.__GIFT_SFX_HOST__ = true;
  addEventListener("gift:sfx", function (e) { var d = e.detail || {}; post({ type: "sfx", id: d.id, name: String(d.name || ""), due: typeof d.due === "number" ? d.due : null }); });
  function wake(e) { if (e.isTrusted) post({ type: "wake" }); }
  document.addEventListener("pointerdown", wake, true);
  document.addEventListener("keydown", wake, true);
  addEventListener("error", function (e) { post({ type: "error", message: String(e.message || e) }); });
  function sceneOf(u) { var m = /[?&]scene=([a-z-]+)/.exec(String(u || "")); return m ? m[1] : null; }
  /* The frame has no address of its own to rewrite: report the move instead. */
  var moved = function (s, t, u) { var sc = sceneOf(u); if (sc) post({ type: "moved", scene: sc }); };
  try { history.replaceState = moved; history.pushState = moved; } catch (e) {}
  /* Links stay inside the frame. A link the page does not handle itself asks
     the review page to load that scene. A web link never opens: this is a
     study, and the email's link carries a code. */
  function keep(e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a) return;
    var h = a.getAttribute("href") || "";
    if (/^(https?:|mailto:)/i.test(h)) { e.preventDefault(); return; }
    if (h.charAt(0) === "?") {
      e.preventDefault();
      if (e.type === "click" && !a.hasAttribute("data-go") && !a.hasAttribute("data-start") && !a.hasAttribute("data-act")) post({ type: "go", q: h.replace(/&amp;/g, "&") });
    }
  }
  /* While the playthrough runs, Copy shows its answer without touching the
     viewer's clipboard: neither route the page copies by reaches it. A
     person's own press copies as usual. The review page bakes the film's
     state into each load and sends it when it changes. */
  var FILM = !!window.__GIFT_FILM__;
  function film() { if (FILM) return true; try { return !!parent.__giftFilm; } catch (e) { return false; } }
  try {
    var cb = navigator.clipboard, wt = cb && cb.writeText && cb.writeText.bind(cb);
    if (wt) cb.writeText = function (t) { return film() ? Promise.resolve() : wt(t); };
  } catch (e) {}
  try {
    var ex = document.execCommand;
    document.execCommand = function (c) { if (film() && String(c).toLowerCase() === "copy") return false; return ex.apply(document, arguments); };
  } catch (e) {}
  document.addEventListener("click", keep, true);
  document.addEventListener("auxclick", keep, true);
  /* While the playthrough runs, its presses are synthetic, so the browser draws
     keyboard focus rings on the controls the page focuses after them. A mouse
     user never sees those: the film hides them on buttons and links. Fields
     keep theirs. */
  try {
    var fst = document.createElement("style");
    fst.textContent = "html[data-gift-film] :focus-visible:not(input):not(textarea):not(select) { outline: none !important; }";
    (document.head || document.documentElement).appendChild(fst);
  } catch (e) {}
  function ring(on) { try { document.documentElement.toggleAttribute("data-gift-film", !!on); } catch (e) {} }
  ring(FILM);
  /* a person's own press or key ends the playthrough; a lone modifier or a held key does not */
  function realKey(e) { return e.type !== "keydown" || (!e.repeat && !/^(Shift|Control|Alt|Meta|OS|AltGraph|CapsLock|Fn)$/.test(e.key)); }
  function mine(e) { if (e.isTrusted && film() && realKey(e)) post({ type: "mine", esc: e.key === "Escape" }); }
  document.addEventListener("pointerdown", mine, true);
  document.addEventListener("keydown", mine, true);

  /* ── the driver, here, when the review page cannot reach in ── */
  var CANCEL = { cancel: true }, CUR = null, K = 1, D = null, AP = null;
  function pointer() {
    if (AP && AP.ap.isConnected) return AP;
    var ap = document.createElement("div");
    ap.setAttribute("aria-hidden", "true");
    ap.style.cssText = "position:fixed;left:0;top:0;width:20px;height:26px;opacity:0;pointer-events:none;z-index:2147483647;transform-origin:0 0;will-change:transform,opacity;";
    ap.innerHTML = '<span style="position:absolute;left:-16px;top:-16px;width:36px;height:36px;box-sizing:border-box;border-radius:999px;border:2px solid rgba(111,104,238,0.9);box-shadow:0 0 0 1px rgba(255,255,255,0.5);opacity:0"></span>' +
      '<svg viewBox="0 0 20 26" style="display:block;width:20px;height:26px;overflow:visible;transform-origin:2px 2px;filter:drop-shadow(0 2px 4px rgba(17,17,17,0.45))"><path d="M2 2v19.2l4.9-4.6 3.3 7.3 3.4-1.5-3.3-7.2h6.8z" fill="#111111" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(ap);
    AP = { ap: ap, ring: ap.firstChild, svg: ap.lastChild };
    return AP;
  }
  function driver() {
    if (D) return D;
    var p = pointer();
    D = giftDriver({
      hooks: HOOKS, CANCEL: CANCEL, win: window,
      doc: function () { return document.body ? document : null; },
      gift: function () { return window.__gift || null; },
      live: function (R) { return R === CUR; },
      fv: function () { return 1; }, pv: function () { return K; },
      vw: function () { return innerWidth; }, vh: function () { return innerHeight; },
      place: function (PT) { var s = 1 / K; p.ap.style.transform = "translate3d(" + (PT.x - 2 * s).toFixed(2) + "px," + (PT.y - 2 * s).toFixed(2) + "px,0) scale(" + s.toFixed(4) + ")"; },
      ap: p.ap, svg: p.svg, ring: p.ring,
      mine: function (el) { return p.ap.contains(el); },
      dip: function (R) { post({ type: "dip" }); return D.sleep(R, 250); },
      rise: function () { post({ type: "rise" }); return Promise.resolve(); },
      sfx: function (n) { post({ type: "sfx", name: n, hand: 1 }); },
    });
    return D;
  }
  function halt(d) { CUR = null; if (D) D.hidePointer(d == null ? 140 : d); }
  addEventListener("message", function (e) {
    var d = e.data;
    if (e.source !== parent || !d || d.gift !== 1) return;
    if (d.type === "replay") { if (window.__gift) window.__gift.replay(); }
    else if (d.type === "film") { FILM = !!d.on; ring(FILM); if (!d.on) halt(); }
    else if (d.type === "halt") halt(d.d);
    else if (d.type === "cmd") {
      FILM = true; ring(true); K = d.k || 1;
      if (!CUR || CUR.id !== d.run) CUR = { id: d.run };
      var R = CUR, dr = driver();
      (d.op === "wait" ? dr.waitFor(R, d.b) : d.op === "blank" ? dr.blank(R, d.b) : dr.act(R, d.b)).then(function () { post({ type: "reply", id: d.id }); }, function (err) {
        if (err === CANCEL) return;
        post({ type: "reply", id: d.id, miss: err && err.miss ? err.miss : "something on the page changed." });
      });
    }
  });
  addEventListener("DOMContentLoaded", function () {
    var g = window.__gift; if (!g) return;
    post({ type: "moved", scene: g.scene });
    Promise.race([Promise.resolve(g.ready), new Promise(function (r) { setTimeout(r, 2000); })]).then(function () { post({ type: "ready", scene: g.scene }); });
  });
}

/* the stable handles in gift-h.html: data attributes and ids first, then a
   button's text as a fallback. No positions, no classes. */
const HOOKS = {
  names:   { name: "the names field", sels: ["#names", 'input[name="names"]'] },
  date:    { name: "the wedding date field", sels: ["#wedding", 'input[name="wedding"]'] },
  make:    { name: "the Make their plan button", sels: ['[data-form="give"] button[type="submit"]', 'form button[type="submit"]'], text: "Make their plan" },
  press:   { name: "the Show the link and code button", sels: ["[data-press]"], text: "Show the link and code" },
  message: { name: "the message to copy", sels: ['[data-proposal="message-1"]', '[data-copy="message"]'] },
  copy:    { name: "the Copy a message button", sels: ['[data-copy="message"]'], text: "Copy a message" },
  show:    { name: "the Show to the couple button", sels: ['[data-act="show"]'], text: "Show to the couple" },
  close:   { name: "the Close button", sels: ['[data-show] [data-act="close"]', '[data-act="close"]'], text: "Close" },
  done:    { name: "the Done button", sels: ['[data-act="done"]'], text: "Done" },
  mail:    { name: "the email’s Open your plan button", sels: ["[data-email-button]", "[data-email-body] a"], text: "Open your plan" },
  seal:    { name: "the sealed envelope", sels: ["#open-seal", "[data-open]"] },
  turn:    { name: "the Turn it over button", sels: ["[data-turn]"], text: "Turn it over" },
  start:   { name: "the Start your plan button", sels: ["[data-start]"], text: "Start your plan" },
};

const BRIDGE = `<script>
/* Review-page bridge, added by build-live.mjs. Not part of the design. */
(function () {
  window.__GIFT_Q__ = /*__GIFT_Q__*/"";
  window.__GIFT_FILM__ = /*__GIFT_FILM__*/false;
  ${giftDriver.toString()}
  ;(${giftBridge.toString()})(giftDriver, ${JSON.stringify(HOOKS)});
})();
</script>`;
if (/<\/script/i.test(BRIDGE.slice(8, -9))) { console.error("build-live: the bridge must not close its own script"); process.exit(1); }
swap('<meta charset="utf-8">', '<meta charset="utf-8">\n' + BRIDGE);

/* ── the sounds (gift/sfx): read and inlined, so the page stays whole ── */
const SFXDIR = path.join(HERE, "sfx");
const CUES = JSON.parse(await readFile(path.join(SFXDIR, "cues.json"), "utf8")).cues;
const SFXDATA = {};
/* how each file is played (skip into its attack; hold and end of a fade) comes from the gift's own SFXSHAPE line, so both players agree */
const SHAPEM = live.match(/var SFXSHAPE = (\{.*?\});/);
if (!SHAPEM) { console.error("build-live: expected to find var SFXSHAPE in gift-h.html"); process.exit(1); }
const SHAPE = JSON.parse(SHAPEM[1]);
for (const [n, c] of Object.entries(NOSOUND ? {} : CUES)) SFXDATA[n] = { b64: (await readFile(path.join(SFXDIR, c.file))).toString("base64"), gain: c.gain, seconds: c.seconds, use: c.use, shape: SHAPE[n] || null };
/* the list on the page, in the order of the journey; the hands last */
const ORDER = ["confirm", "fly", "land", "seal", "copy", "lift", "open", "rise", "rest", "turn", "start", "press", "key1", "key2", "key3", "key4"];
if (ORDER.length !== Object.keys(CUES).length || ORDER.some((n) => !CUES[n])) { console.error("build-live: gift/sfx/cues.json and the list of sounds differ"); process.exit(1); }
const SOUNDS = ORDER.map((n) => [n, CUES[n]]);

/* ── the journey, in order ──────────────────────────────────────────── */
const SCENES = [
  { group: "At the venue’s desk", items: [
    ["give", "?scene=give", "Give", "Type two names and a date. Try a couple who already have a plan (Clodagh & Marcus), or a date like 6/10/28. Then press Make their plan."],
    ["mint", "?scene=mint", "Seal it", "Plays on load: the envelope is sealed and a square flies to the shelf. Replay plays it again."],
    ["handover", "?scene=handover", "Hand over", "The envelope stays sealed. Copy a message, read the code out, show the couple, or print. Change their names or take it back from here."],
    ["show", "?scene=handover&show=1", "Show the couple", "The screen turned towards the couple. Close or Escape returns."],
    ["print", "?scene=print", "Print", "The printed card."],
    ["register", "?scene=register&arrive=done", "After Done", "A stand-in for the register, after Done on the handover."],
    ["register-started", "?scene=register&started=1", "Next visit", "The same stand-in two days later: one plan started, with the day."],
  ] },
  { group: "The couple", items: [
    ["email", "?scene=email", "The email", "The email as an opened message in a mail client, in light. Its button opens the couple’s page."],
    ["email-dark", "?scene=email&mode=dark", "The email, dark", "The same email in a dark mail client."],
    ["redeem", "?scene=redeem&idle=off", "Sealed", "The envelope waits. Click anywhere on it to open it. Replay seals it again."],
    ["redeem-idle", "?scene=redeem", "Opens by itself", "The same page, left alone: it opens after four seconds."],
    ["opened", "?scene=redeem&opened=1", "Opened", "The card out, with the seal resting on it. Press Turn it over, or Start your plan."],
    ["flipped", "?scene=flipped", "The cover", "The back of the card: the cover of their plan, with the seal pressed into it and the code as a spare key."],
    ["start", "?scene=start", "Start", "Their start page. Replay plays the hand-off: the card’s paper becomes the page."],
    ["gone", "?scene=gone", "Gone", "The kind dead end, for a plan that was taken back."],
  ] },
];
const DEFAULT = "redeem";
const picker = SCENES.map((g) => `<div class="pick__group" role="group" aria-label="${esc(g.group)}">
  <span class="lab pick__lab">${esc(g.group)}</span>
  <div class="pick__row">${g.items.map(([id, q, label]) => `<button type="button" class="chip" data-scene="${id}" data-q="${esc(q)}" aria-pressed="${id === DEFAULT}">${esc(label)}</button>`).join("")}</div>
</div>`).join("");
/* the playthrough's three controls: side, label, primary */
const PLAYS = [
  ["both", "Play both", true],
  ["venue", "Play the venue’s side", false],
  ["couple", "Play the couple’s side", false],
];
const hints = Object.fromEntries(SCENES.flatMap((g) => g.items.map(([id, , , hint]) => [id, hint])));

/* ── what the page says about the work (edited by hand at each build) ── */
let notes = { changed: [], yours: [], parked: [] };
try { notes = JSON.parse(await readFile(path.join(HERE, "live-notes.json"), "utf8")); } catch { /* no notes yet */ }
let counts = "";
try {
  const rep = JSON.parse(await readFile(path.join(HERE, "gate", "report.json"), "utf8"));
  const rows = rep.results || rep.rows || [];
  const n = (s) => rows.filter((r) => r.status === s && !r.logged).length;
  counts = `${n("pass")} of ${rows.filter((r) => !r.logged).length} measured readings pass at desktop.`;
} catch { /* no report */ }
const list = (items) => items.map((t) => `<li>${esc(t)}</li>`).join("");
const embed = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

/* ── the page's script: the frame, the picker, and the playthrough ───── */
const PAGE_JS = `(function () {
  var SRC = JSON.parse(document.getElementById("gift-src").textContent);
  var HINTS = ${embed(hints)};
  var stage = document.querySelector("[data-stage]");
  var fig = document.querySelector("[data-dev]");
  var box = fig.querySelector(".dev__box"), frame = fig.querySelector("iframe");
  var now = fig.querySelector("[data-now]"), scaleEl = fig.querySelector("[data-scale]");
  var hint = document.querySelector("[data-hint]");
  var bar = document.querySelector(".bar"), ctl = document.querySelector(".ctl"), cap = fig.querySelector(".dev__cap");
  var W = 1440, H = 900, q = "", K = 1;
  function load(next) {
    q = next; now.textContent = ""; now.classList.remove("err"); READY = false; if (!RUN) sfxHush();
    /* the film's state goes into the load, so the clipboard guard holds from its first frame */
    frame.srcdoc = SRC.replace('/*__GIFT_Q__*/""', function () { return JSON.stringify(q); }).replace("/*__GIFT_FILM__*/false", RUN ? "true" : "false");
  }
  /* the frame fits the width, and the height left under the sticky bar and the caption row */
  function fit() {
    var avail = stage.clientWidth;
    var room = Math.max(360, window.innerHeight - bar.offsetHeight - ctl.offsetHeight - (cap.offsetHeight || 26) - 20);
    var k = Math.min(1, avail / W, room / H);
    frame.width = W; frame.height = H;
    frame.style.width = W + "px"; frame.style.height = H + "px";
    frame.style.transform = "scale(" + k + ")";
    box.style.width = Math.floor(W * k) + "px"; box.style.height = Math.floor(H * k) + "px";
    fig.style.width = Math.floor(W * k) + "px";
    scaleEl.textContent = W + " × " + H + " at " + Math.round(k * 100) + "%";
    if (k !== K) { PT.x *= k / K; PT.y *= k / K; place(); K = k; }
  }
  var chips = Array.prototype.slice.call(document.querySelectorAll("[data-scene]"));
  function mark(id) {
    var chip = chips.find(function (c) { return c.dataset.scene === id; });
    if (chip) chips.forEach(function (c) { c.setAttribute("aria-pressed", String(c === chip)); });
    return chip;
  }
  function choose(id) {
    var chip = mark(id);
    if (!chip) return;
    hint.textContent = HINTS[id] || "";
    load(chip.dataset.q);
  }
  chips.forEach(function (c) { c.addEventListener("click", function () { stop(); choose(c.dataset.scene); }); });
  var sizes = Array.prototype.slice.call(document.querySelectorAll("[data-size]"));
  sizes.forEach(function (b) { b.addEventListener("click", function () {
    stop();
    var p = b.dataset.size.split("x"); W = +p[0]; H = +p[1];
    sizes.forEach(function (s) { s.setAttribute("aria-pressed", String(s === b)); });
    fit(); load(q);
  }); });
  document.querySelector("[data-replay]").addEventListener("click", function () {
    stop();
    try { frame.contentWindow.postMessage({ gift: 1, type: "replay" }, "*"); } catch (e) {}
  });
  /* the scene a playthrough has moved to, kept in the picker and the address the size switch reloads */
  var MOVED = { give: "give", mint: "mint", handover: "handover", register: "register", email: "email", redeem: "redeem", flipped: "flipped", start: "start" };
  addEventListener("message", function (e) {
    var d = e.data; if (!d || d.gift !== 1 || e.source !== frame.contentWindow) return;
    if (d.type === "moved") {
      now.classList.remove("err"); now.textContent = "Scene: " + d.scene;
      if (RUN && MOVED[d.scene]) { var c = mark(MOVED[d.scene]); if (c) q = c.dataset.q; }
    }
    else if (d.type === "ready") READY = true;
    else if (d.type === "reply") { var p = PEND[d.id]; if (p) { delete PEND[d.id]; if (d.miss) p.rej(new D.Miss(d.miss)); else p.res(); } }
    else if (d.type === "dip") { if (RUN) fadeFrame(0); }
    else if (d.type === "rise") { if (RUN) setTimeout(function () { if (RUN) fadeFrame(1); }, 80); }
    else if (d.type === "mine") { if (RUN) stop(null, !d.esc); }
    else if (d.type === "go") load(d.q);
    else if (d.type === "sfx") { if (typeof d.name === "string" && (d.name === "key" || Object.prototype.hasOwnProperty.call(SFXD, d.name))) { var rec = sfx(d.name, d.hand ? "hand" : "gift", typeof d.due === "number" ? d.due : null); if (d.id) rec.gid = d.id; } }
    else if (d.type === "wake") audio();
    else if (d.type === "error") { now.classList.add("err"); now.textContent = "Page error: " + d.message; }
  });

  /* ══ THE PLAYTHROUGH ═══════════════════════════════════════════════
     An autopilot over the real file. It drives the prototype in the frame
     as a person would: a drawn pointer glides to each control and presses
     it (real pointer and click events), text is typed into the real inputs
     a character at a time (native setter plus an input event), and the
     prototype's own animations play in between. Nothing is pre-rendered.

     The driver (giftDriver, below) runs here when the frame's document can
     be reached. When it cannot (a host that sandboxes this page without
     allow-same-origin), the same driver runs inside the frame on commands
     sent by postMessage, and draws its pointer there. The captions, the
     beat count, the loads and Stop stay here either way.

     SIDES are the two sequences, one beat per line. A beat is:
       cap    the caption, one plain sentence
       act    load (cross-fade the frame to q) · type (text into target)
              press (glide and press target) · rest (glide, no press)
              look (ease the page to show target; away: the pointer leaves first)
              away (the pointer leaves) · watch (nothing moves but the page)
       until  what to wait for after the act:
              "settled"   the frame's animations have finished
              "scene:x"   the prototype has moved to scene x (fatal on timeout)
              "sealed"    the couple's envelope is sealed and still
              "open"      window.__gift.openState is "open"
              "gone:sel"  sel has left the page
       max    the ceiling for that wait, in ms (default 4000)
       hold   ms to hold once the wait is met, so the beat can be read
       cut    true when the press changes the page: the frame dips 220 out and in
       leave  true when the press hands over to the page's own motion: the pointer lifts away
       blank  for a load: fields cleared while the frame is dipped, so the form starts empty
       lead   ms the caption shows before the pointer moves (default 220)
     Retune a beat by changing its numbers or its words. */
  var SIDES = {
    venue: [
      { cap: "At the venue’s desk, the coordinator gives a plan.", act: "load", q: "?scene=give", blank: ["names", "date"], hold: 1000 },
      { cap: "The coordinator types the couple’s names.", act: "type", target: "names", text: "Orla & Conor", hold: 600 },
      { cap: "Then their wedding date, day first.", act: "type", target: "date", text: "10/6/28", hold: 900 },
      { cap: "The coordinator makes their plan.", act: "press", target: "make", leave: true, until: "scene:mint", hold: 0 },
      { cap: "The plan is sealed, and its square goes to this year’s shelf.", act: "away", until: "settled", max: 5000, hold: 1300 },
      { cap: "The coordinator shows the link and code.", act: "press", target: "press", until: "settled", hold: 400 },
      { cap: "A message to send them, with their link, and a code to read out.", act: "rest", target: "message", hold: 2200 },
      { cap: "The coordinator copies the message.", act: "press", target: "copy", hold: 1300 },
      { cap: "Or turns the screen to the couple, to scan.", act: "press", target: "show", leave: true, until: "settled", hold: 2600 },
      { cap: "Then closes it, back to the desk.", act: "press", target: "close", until: "gone:[data-show]", hold: 500 },
      { cap: "Done marks the plan as handed over.", act: "press", target: "done", leave: true, until: "scene:register", hold: 0 },
      { cap: "The register shows it, handed over.", act: "away", until: "settled", hold: 2800 },
    ],
    couple: [
      { cap: "The couple’s email arrives.", act: "load", q: "?scene=email", until: "settled", hold: 2400 },
      { cap: "They open their plan from the email.", act: "press", target: "mail", cut: true, until: "scene:redeem", hold: 0 },
      { cap: "It arrives sealed, and waits for them.", act: "watch", until: "sealed", max: 3000, hold: 1300 },
      { cap: "The couple open it.", act: "press", target: "seal", leave: true, until: "open", max: 6000, hold: 0 },
      { cap: "Their card, with the seal resting on it.", act: "away", until: "settled", hold: 1900 },
      { cap: "They turn it over to the cover of their plan.", act: "press", target: "turn", until: "settled", hold: 3200 },
      { cap: "And back to the front.", act: "press", target: "turn", until: "settled", hold: 700 },
      { cap: "They start their plan.", act: "press", target: "start", leave: true, until: "scene:start", hold: 0 },
      { cap: "The card’s paper becomes their start page.", act: "away", until: "settled", max: 5000, hold: 3600 },
    ],
  };
  SIDES.both = SIDES.venue.concat(SIDES.couple);

  ${giftDriver.toString()}

  /* ── the driver, here: the pointer in page space, over the frame ── */
  var CANCEL = { cancel: true }, RUN = null, RUNS = 0, REMOTE = false, READY = false;
  var ap = fig.querySelector("[data-ap]");
  var D = giftDriver({
    hooks: ${JSON.stringify(HOOKS)}, CANCEL: CANCEL, win: window,
    doc: fdoc, gift: gift,
    live: function (R) { return RUN === R; },
    fv: function () { return K; }, pv: function () { return 1; },
    vw: function () { return W * K; }, vh: function () { return H * K; },
    place: function (P) { ap.style.transform = "translate3d(" + (P.x - 2).toFixed(2) + "px," + (P.y - 2).toFixed(2) + "px,0)"; },
    ap: ap, svg: ap.querySelector("svg"), ring: ap.querySelector("[data-ring]"),
    mine: function () { return false; },
    dip: function () { return fadeFrame(0); },
    rise: function (R) { return D.sleep(R, 80).then(function () { return fadeFrame(1); }); },
    sfx: function (n) { sfx(n, "hand"); },
  });
  var PT = D.PT, sleep = D.sleep, until = D.until, alive = D.alive, reduced = D.reduced, EASE = D.EASE;
  function place() { D.place(); }
  function hidePointer(d) { return D.hidePointer(d); }
  function fadeEl(el, to, d) { return D.fadeEl(el, to, d); }

  /* ── the frame: its window, its document ── */
  function fwin() { try { return frame.contentWindow; } catch (e) { return null; } }
  function fdoc() { try { var d = frame.contentDocument; return d && d.body ? d : null; } catch (e) { return null; } }
  function gift() { try { var w = fwin(); return w && w.__gift ? w.__gift : null; } catch (e) { return null; } }

  /* ── the driver, there: commands by postMessage, one answer each ── */
  var RID = 0, PEND = {};
  function tell(m) { m.gift = 1; try { frame.contentWindow.postMessage(m, "*"); } catch (e) {} }
  function rpc(R, op, b) {
    return new Promise(function (res, rej) {
      var id = ++RID, t = setTimeout(function () { if (PEND[id]) { delete PEND[id]; rej(new D.Miss("the page stopped answering.")); } }, (b.max || 8000) + 20000);
      PEND[id] = { res: function () { clearTimeout(t); res(); }, rej: function (x) { clearTimeout(t); rej(x); } };
      tell({ type: "cmd", op: op, b: b, k: K, run: R.id, id: id });
    }).then(function () { alive(R); });
  }
  function dropPending() { Object.keys(PEND).forEach(function (id) { var p = PEND[id]; delete PEND[id]; p.rej(CANCEL); }); }

  /* ── the frame's load, cross-faded ── */
  var expectLoad = false;
  function fadeFrame(to) { return fadeEl(frame, to, 220); }
  function loadScene(R, sq, b) {
    /* the pointer leaves with the old page and comes back for the next press */
    if (PT.on) hidePointer(220);
    return fadeFrame(0).then(function () {
      alive(R);
      return new Promise(function (res) {
        var done = false, t = setTimeout(function () { if (!done) { done = true; res(); } }, 6000);
        frame.addEventListener("load", function () { if (!done) { done = true; clearTimeout(t); res(); } }, { once: true });
        expectLoad = true;
        var id = Object.keys(MOVED).find(function (k) { return "?scene=" + k === sq; });
        var c = chips.find(function (x) { return x.dataset.q === sq; }) || (id && mark(id));
        if (c) mark(c.dataset.scene);
        load(sq);
      });
    }).then(function () {
      expectLoad = false; alive(R);
      /* reached: the page's own API; not reached: the bridge says it is ready */
      return until(R, function () { return fdoc() ? gift() : READY; }, 6000, "the page did not load.");
    }).then(function () {
      REMOTE = !fdoc();
      if (REMOTE) return null;
      var g = gift(), ready = g && g.ready;
      return Promise.race([Promise.resolve(ready), new Promise(function (r) { setTimeout(r, 2000); })]);
    }).then(function () {
      alive(R);
      if (!b || !b.blank) return null;
      return REMOTE ? rpc(R, "blank", b) : D.blank(R, b);
    }).then(function () { alive(R); return sleep(R, 80); }).then(function () { return fadeFrame(1); });
  }

  /* ── the caption and the beats ── */
  var cue = document.querySelector("[data-cue]"), prog = document.querySelector("[data-prog]");
  var dotsEl = document.querySelector("[data-dots]"), countEl = document.querySelector("[data-count]");
  function say(text, stopNote) {
    hint.hidden = true; cue.hidden = false; cue.classList.toggle("is-stop", !!stopNote);
    if (cue.textContent === text) return;
    cue.textContent = text;
    if (!reduced()) cue.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: EASE });
    else cue.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: EASE });
  }
  function count(i, n) {
    prog.hidden = false;
    if (dotsEl.children.length !== n) dotsEl.innerHTML = new Array(n + 1).join("<i></i>");
    Array.prototype.forEach.call(dotsEl.children, function (d, j) { d.className = j < i ? "is-done" : j === i ? "is-now" : ""; });
    countEl.textContent = (i + 1) + " of " + n;
  }
  function beat(R, b) {
    function run(op) { return REMOTE ? rpc(R, op, b) : op === "wait" ? D.waitFor(R, b) : D.act(R, b); }
    var act = b.act === "load" ? function () { return loadScene(R, b.q, b); } : b.act === "watch" ? null : function () { return run("act"); };
    return sleep(R, b.lead == null ? 220 : b.lead).then(act).then(function () { return b.until ? run("wait") : null; }).then(function () { return sleep(R, b.hold || 0); });
  }

  /* ── the three controls ── */
  var plays = Array.prototype.slice.call(document.querySelectorAll("[data-play]"));
  function controls(side) {
    plays.forEach(function (b) {
      var on = side && b.dataset.play === side;
      b.toggleAttribute("data-on", !!on);
      b.querySelector("[data-t]").textContent = on ? "Stop" : b.dataset.label;
      b.setAttribute("aria-disabled", String(!!side && !on));
      b.setAttribute("aria-pressed", String(!!on));
    });
  }
  var ORIGIN = null;
  function settleUI(note, theirs) {
    window.__giftFilm = false;
    /* focus goes back to the control that started the film, unless a person has moved it */
    var o = ORIGIN; ORIGIN = null;
    var a = document.activeElement;
    if (!theirs && o && o.isConnected && (!a || a === document.body || a === frame || a === o)) { try { o.focus({ preventScroll: true }); } catch (e) {} }
    dropPending();
    tell({ type: "film", on: false });
    controls(null);
    prog.hidden = true;
    frame.getAnimations().forEach(function (a) { a.cancel(); }); frame.style.opacity = "";
    hidePointer(140);
    if (note) say(note, true);
    else { cue.hidden = true; cue.textContent = ""; hint.hidden = false; var c = chips.find(function (x) { return x.getAttribute("aria-pressed") === "true"; }); if (c) hint.textContent = HINTS[c.dataset.scene] || ""; }
  }
  function stop(note, theirs) {
    if (!RUN) { if (!note && !cue.hidden) settleUI(null, theirs); return; }
    RUN = null; expectLoad = false; sfxHush();
    settleUI(note, theirs);
  }
  function play(side) {
    var beats = SIDES[side]; if (!beats) return;
    var R = { side: side, id: ++RUNS }; RUN = R; window.__giftFilm = true;
    var a = document.activeElement; ORIGIN = a && a !== document.body && a !== frame ? a : null;
    controls(side);
    /* the frame comes into view under the bar, with its caption */
    var y = ctl.getBoundingClientRect().top + scrollY - bar.offsetHeight;
    if (Math.abs(scrollY - y) > 4) scrollTo({ top: y, behavior: reduced() ? "auto" : "smooth" });
    var i = 0;
    (function next() {
      if (RUN !== R) return;
      if (i >= beats.length) { RUN = null; settleUI(); return; }
      var b = beats[i]; count(i, beats.length); say(b.cap); i++;
      beat(R, b).then(next, function (err) {
        if (err === CANCEL || RUN !== R) return;
        RUN = null;
        settleUI("The playthrough stopped: " + (err && err.miss ? err.miss : "something on the page changed."));
      });
    })();
  }
  plays.forEach(function (b) { b.addEventListener("click", function () {
    if (RUN) { if (RUN.side === b.dataset.play) stop(); return; }
    play(b.dataset.play);
  }); });
  addEventListener("keydown", function (e) { if (e.key === "Escape" && RUN) { e.preventDefault(); stop(); } });
  /* a person's own press or key inside the frame takes over from the playthrough
     (when the frame cannot be reached, the bridge sends "mine" instead) */
  frame.addEventListener("load", function () {
    if (RUN && !expectLoad) { stop(); return; }
    var d = fdoc(); if (!d) return;
    function mine(e) {
      if (!e.isTrusted || !RUN) return;
      if (e.type === "keydown" && (e.repeat || /^(Shift|Control|Alt|Meta|OS|AltGraph|CapsLock|Fn)$/.test(e.key))) return;
      /* Escape is the page's own stop, so focus goes back; any other key or press is theirs */
      stop(null, e.key !== "Escape");
    }
    d.addEventListener("pointerdown", mine, true);
    d.addEventListener("keydown", mine, true);
    function wakeIn(e) { if (e.isTrusted) audio(); }
    d.addEventListener("pointerdown", wakeIn, true);
    d.addEventListener("keydown", wakeIn, true);
  });

  /* ══ SOUND ═══════════════════════════════════════════════════════════
     One Web Audio context, made or resumed on the first press on this page
     (or in the frame), never before: nothing sounds on load. The sixteen
     cuts are inlined, decoded once, and played at their cues.json level
     under one quiet master. The gift names its object cues and the bridge
     carries them here; the hands (typing, presses) come from the driver,
     only while the playthrough runs. Every cue is logged with its time in
     window.__sfxLog. Refused or suspended audio is silent, never an error. */
  var SFXD = JSON.parse(document.getElementById("sfx-src").textContent);
  var SND = { on: true, ac: null, master: null, buf: {}, playing: [], key: 0 };
  try { SND.on = sessionStorage.getItem("gift-sound") !== "off"; } catch (e) { /* no storage in this frame */ }
  window.__sfxLog = [];
  function audio() {
    if (!SND.ac) {
      try {
        var C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
        SND.ac = new C(); SND.master = SND.ac.createGain(); SND.master.gain.value = 0.8; SND.master.connect(SND.ac.destination);
      } catch (e) { SND.ac = null; return null; }
      Object.keys(SFXD).forEach(function (n) {
        try {
          var s = atob(SFXD[n].b64), b = new Uint8Array(s.length);
          for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
          var p = SND.ac.decodeAudioData(b.buffer, function (x) { SND.buf[n] = x; }, function () { /* undecodable: silent */ });
          if (p && p.catch) p.catch(function () {});
        } catch (e) { /* silent */ }
      });
    }
    if (SND.ac.state === "suspended") { try { var r = SND.ac.resume(); if (r && r.catch) r.catch(function () {}); } catch (e) { /* silent */ } }
    return SND.ac;
  }
  function wake(e) { if (e.isTrusted) audio(); }
  addEventListener("pointerdown", wake, true);
  addEventListener("keydown", wake, true);
  /* a typed character is one of four takes in turn, a little off in pitch (3 per cent) and level (15 per cent) */
  /* due: when the motion the cue belongs to lands, on the shared clock; offset is how long after it the cue played here */
  function sfx(name, src, due) {
    var real = name === "key" ? "key" + (1 + (SND.key++ % 4)) : name, c = SFXD[real], now = performance.now();
    var rec = { name: real, src: src, t: now, offset: due == null ? null : Math.round((performance.timeOrigin + now - due) * 10) / 10, played: false };
    window.__sfxLog.push(rec); if (window.__sfxLog.length > 600) window.__sfxLog.shift();
    if (!c || !SND.on || !SND.ac || !SND.buf[real]) return rec;
    try {
      var ac = SND.ac;
      if (ac.state === "suspended") { var r = ac.resume(); if (r && r.catch) r.catch(function () {}); }
      var s = ac.createBufferSource(), g = ac.createGain(), key = real.indexOf("key") === 0;
      s.buffer = SND.buf[real];
      if (key) s.playbackRate.value = 1 + (Math.random() * 2 - 1) * 0.03;
      var lv = c.gain * (key ? 1 + (Math.random() * 2 - 1) * 0.15 : 1), sh = c.shape || {}, t0 = ac.currentTime;
      g.gain.value = lv;
      /* skip starts inside the file's attack; hold and end fade it to silence before its motion is done */
      if (sh.end) { g.gain.setValueAtTime(lv, t0 + sh.hold); g.gain.linearRampToValueAtTime(0, t0 + sh.end); }
      s.connect(g); g.connect(SND.master); s.start(t0, sh.skip || 0);
      if (sh.end) s.stop(t0 + sh.end + 0.02);
      s._g = g; s._src = src; s._n = real; SND.playing.push(s);
      s.onended = function () { var i = SND.playing.indexOf(s); if (i >= 0) SND.playing.splice(i, 1); };
      rec.played = ac.state === "running";
    } catch (e) { /* silent */ }
    return rec;
  }
  /* a scene replaced, or the playthrough stopped: the gift's motion sounds still in flight fade out over 40 ms, never
     cut. copy and confirm belong to the press that may replace the scene, so they always play out. */
  function sfxHush() {
    if (!SND || !SND.ac) return;
    var t = SND.ac.currentTime;
    SND.playing.filter(function (s) { return s._src === "gift" && s._n !== "copy" && s._n !== "confirm"; }).forEach(function (s) {
      try { s._g.gain.cancelScheduledValues(t); s._g.gain.setValueAtTime(s._g.gain.value, t); s._g.gain.linearRampToValueAtTime(0, t + 0.04); s.stop(t + 0.05); } catch (e) { /* ended */ }
    });
  }
  var sndBtn = document.querySelector("[data-sound]");
  function soundUI() { sndBtn.textContent = SND.on ? "Sound on" : "Sound off"; sndBtn.setAttribute("data-on", SND.on ? "1" : "0"); }
  sndBtn.addEventListener("click", function () {
    SND.on = !SND.on; soundUI();
    try { sessionStorage.setItem("gift-sound", SND.on ? "on" : "off"); } catch (e) { /* not remembered here */ }
    if (!SND.on) SND.playing.splice(0).forEach(function (s) { try { s.stop(); } catch (e) { /* ended */ } });
  });
  soundUI();
  Array.prototype.forEach.call(document.querySelectorAll("[data-sfx]"), function (b) {
    b.addEventListener("click", function () { audio(); var n = b.getAttribute("data-sfx"); setTimeout(function () { sfx(n, "list"); }, SND.buf[n] ? 0 : 120); });
  });

  new ResizeObserver(fit).observe(stage);
  addEventListener("resize", fit);
  fit();
  choose("${DEFAULT}");

  /* ── film mode (film.html): the gift alone, both sides on a loop, for a slide in a deck.
     With #wait it holds until its host posts {gift: "film", on: true}; {on: false} stops it. Sound starts off,
     because a browser lets a frame sound only after a press inside it. ── */
  if (document.documentElement.classList.contains("film")) {
    var HP = {}; location.hash.replace(/^#/, "").split("&").forEach(function (kv) { var m = kv.split("="); if (m[0]) HP[m[0]] = m[1] == null ? "1" : decodeURIComponent(m[1]); });
    var FILM = { on: !HP.wait, t: 0, side: SIDES[HP.side] ? HP.side : "both" };
    /* #pace=0.8 shortens the reading holds and caption leads only; the gift's own motion keeps its timing */
    var pace = Math.min(1, Math.max(0.6, parseFloat(HP.pace) || 1));
    if (pace < 1) Object.keys(SIDES).forEach(function (k) { if (k !== "both") SIDES[k].forEach(function (b) { if (b.hold) b.hold = Math.round(b.hold * pace); b.lead = Math.max(160, Math.round((b.lead == null ? 220 : b.lead) * pace)); }); });
    SND.on = false; soundUI();
    var go = function () { clearTimeout(FILM.t); if (FILM.on && !RUN) play(FILM.side); };
    var again = function (ms) { clearTimeout(FILM.t); FILM.t = setTimeout(go, ms); };
    var settle0 = settleUI;
    settleUI = function (note, theirs) { settle0(note, theirs); if (FILM.on) again(note ? 3000 : 2400); };
    addEventListener("message", function (e) {
      if (e.source !== window.parent || window.parent === window) return;
      var d = e.data; if (!d || d.gift !== "film") return;
      if (d.on) { FILM.on = true; if (!RUN) again(d.delay || 400); }
      else { FILM.on = false; clearTimeout(FILM.t); if (RUN) stop(null, true); }
    });
    new ResizeObserver(function () { ctl.style.width = fig.style.width; }).observe(fig);
    if (FILM.on) again(900);
  }
})();`;

const html = `<!doctype html>
<html lang="en"${FILM ? ' class="film"' : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${FILM ? "The venue’s gift, played through" : "The venue’s gift · live at desktop"}</title>
${FILM ? "" : `<meta name="claude:search" content="A design review page for a wedding venue gift flow. It runs the working prototype in one desktop frame: pick a scene, such as the sealed envelope, the card or its cover, and play it. Dark page with a scene picker, a size switch and a replay button, plus notes on what changed and what is not done.">`}
<style>
@font-face { font-family: "Geist"; src: url("${geist}") format("woff2"); font-weight: 100 900; font-display: block; }
@font-face { font-family: "Geist Mono"; src: url("${geistMono}") format("woff2"); font-weight: 100 900; font-display: block; }
:root {
  --bg: #111111; --canvas: #0f0f10; --raised: #161618;
  --fg: #ffffff; --fg2: rgba(255, 255, 255, 0.72); --fg3: rgba(255, 255, 255, 0.6);
  --rule: rgba(255, 255, 255, 0.16); --rule2: rgba(255, 255, 255, 0.36); --fill: rgba(255, 255, 255, 0.08);
  --indigo: #4f46e5; --acc: #6f68ee;
  --sans: "Geist", ui-sans-serif, system-ui, sans-serif; --mono: "Geist Mono", ui-monospace, monospace;
  --m: 48px;
}
* { box-sizing: border-box; }
[hidden] { display: none !important; }
html { background: var(--bg); }
body { margin: 0; background: var(--bg); color: var(--fg); font-family: var(--sans); font-weight: 400; font-size: 16px; line-height: 24px; -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }
::selection { background: var(--indigo); color: var(--fg); }
:focus-visible { outline: 2px solid var(--acc); outline-offset: 4px; border-radius: 4px; }
.wrap { max-width: 1536px; margin: 0 auto; padding: 0 var(--m); }
.lab { font-family: var(--mono); font-size: 11px; line-height: 16px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); }
.top { padding-block: 40px 28px; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 420px); gap: 48px; align-items: end; }
.kicker { font-family: var(--mono); font-size: 13px; line-height: 20px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--fg3); margin: 0 0 16px; }
h1 { font-weight: 600; font-size: 44px; line-height: 48px; letter-spacing: -0.03em; margin: 0; text-wrap: balance; }
.top p { margin: 0; color: var(--fg2); font-size: 15px; line-height: 22px; }
.bar { position: sticky; top: 0; z-index: 2; background: var(--bg); border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.bar__in { display: flex; flex-wrap: wrap; gap: 8px 32px; align-items: center; padding-block: 8px 12px; }
/* the playthrough: three controls, the most prominent thing in the bar */
.play { display: flex; flex-wrap: wrap; gap: 8px 24px; align-items: center; padding-block: 12px 4px; }
.play__btns { display: flex; flex-wrap: wrap; gap: 8px; }
.pbtn { appearance: none; display: inline-flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 18px 0 14px; border-radius: 8px; border: 1px solid var(--rule2); background: transparent; color: var(--fg); font: 600 15px/20px var(--sans); cursor: pointer; white-space: nowrap; transition: transform 140ms cubic-bezier(0.23, 1, 0.32, 1); }
.pbtn:hover { background: var(--fill); }
.pbtn:active { transform: scale(0.98); }
.pbtn.is-primary { background: var(--indigo); border-color: var(--indigo); }
.pbtn.is-primary:hover { background: #4338ca; border-color: #4338ca; }
.pbtn[data-on] { background: var(--fg); border-color: var(--fg); color: #111111; }
.pbtn[aria-disabled="true"] { opacity: 0.4; cursor: default; }
.pbtn[aria-disabled="true"]:hover { background: transparent; }
.pbtn.is-primary[aria-disabled="true"]:hover { background: var(--indigo); }
.pbtn svg { width: 12px; height: 12px; flex: none; fill: currentColor; }
.pbtn .i-stop { display: none; }
.pbtn[data-on] .i-play { display: none; }
.pbtn[data-on] .i-stop { display: block; }
.play__note { margin: 0; }
/* the caption over the frame, and the beats */
.ctl__say { min-width: 0; flex: 1 1 480px; }
.cue { margin: 0; min-height: 44px; display: flex; align-items: center; color: var(--fg); font-size: 20px; line-height: 28px; font-weight: 400; letter-spacing: -0.01em; text-wrap: balance; }
.cue.is-stop { color: var(--fg2); font-size: 17px; }
.prog { display: inline-flex; align-items: center; gap: 12px; margin-right: 12px; }
.prog__dots { display: inline-flex; gap: 4px; }
.prog__dots i { width: 6px; height: 6px; border-radius: 2px; background: rgba(255, 255, 255, 0.16); }
.prog__dots i.is-done { background: rgba(255, 255, 255, 0.72); }
.prog__dots i.is-now { background: var(--acc); }
/* the drawn pointer: page space, over the frame */
.dev { position: relative; }
.dev__box iframe { transition: none; }
.ap { position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none; z-index: 1; }
.ap__p { position: absolute; left: 0; top: 0; width: 20px; height: 26px; opacity: 0; will-change: transform, opacity; }
.ap__p svg { display: block; width: 20px; height: 26px; overflow: visible; transform-origin: 2px 2px; filter: drop-shadow(0 2px 4px rgba(17, 17, 17, 0.45)); }
.ap__r { position: absolute; left: -16px; top: -16px; width: 36px; height: 36px; border-radius: 999px; border: 2px solid rgba(111, 104, 238, 0.9); box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.5); opacity: 0; }
.pick__group { display: flex; align-items: center; gap: 12px; min-width: 0; }
.pick__lab { white-space: nowrap; }
.pick__row { display: flex; flex-wrap: wrap; gap: 2px; }
.chip { appearance: none; min-height: 36px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--fg2); font: 400 14px/20px var(--sans); cursor: pointer; white-space: nowrap; }
.chip:hover { color: var(--fg); background: var(--fill); }
.chip[aria-pressed="true"] { background: var(--fg); color: #111111; font-weight: 600; }
.ctl { display: flex; flex-wrap: wrap; gap: 12px 24px; align-items: center; justify-content: space-between; padding: 16px 0 12px; }
.ctl__hint { margin: 0; color: var(--fg2); font-size: 15px; line-height: 22px; max-width: 72ch; min-height: 44px; }
.ctl__btns { display: flex; gap: 8px; align-items: center; }
.btn { appearance: none; min-height: 40px; padding: 0 16px; border-radius: 8px; border: 1px solid var(--rule2); background: transparent; color: var(--fg); font: 600 14px/20px var(--sans); cursor: pointer; }
.btn:hover { background: var(--fill); }
.btn[aria-pressed="true"] { background: var(--fg); color: #111111; border-color: var(--fg); }
.stage { padding: 0 0 16px; }
.dev { margin: 0 auto; }
.dev__box { position: relative; overflow: hidden; border-radius: 12px; background: var(--canvas); box-shadow: 0 0 0 1px var(--rule), 0 40px 120px -40px rgba(0, 0, 0, 0.8); }
.dev__box iframe { position: absolute; left: 0; top: 0; border: 0; transform-origin: 0 0; background: var(--bg); }
.dev__cap { display: flex; justify-content: space-between; gap: 16px; padding: 10px 2px 0; }
.err { color: #fca5a5; }
.notes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 40px; padding: 40px 0 48px; border-top: 1px solid var(--rule); margin-top: 32px; }
.notes h2 { font-weight: 600; font-size: 20px; line-height: 28px; letter-spacing: -0.01em; margin: 8px 0 12px; }
.notes ul { margin: 0; padding: 0; list-style: none; }
.notes li { color: var(--fg2); font-size: 15px; line-height: 22px; padding: 10px 0; border-top: 1px solid var(--rule); }
.btn.is-quiet { border-color: var(--rule); color: var(--fg2); font-weight: 400; }
.btn.is-quiet[data-on="0"] { color: var(--fg3); }
.sounds { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 2fr); gap: 40px; padding: 40px 0 72px; border-top: 1px solid var(--rule); }
.sounds h2 { font-weight: 600; font-size: 20px; line-height: 28px; letter-spacing: -0.01em; margin: 8px 0 12px; }
.sounds__head p:last-child { margin: 0; color: var(--fg2); font-size: 15px; line-height: 22px; max-width: 44ch; }
.sounds__list { margin: 0; padding: 0; list-style: none; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); column-gap: 32px; }
.snd { appearance: none; width: 100%; display: flex; gap: 16px; align-items: baseline; text-align: left; padding: 10px 8px; border: 0; border-top: 1px solid var(--rule); border-radius: 0; background: transparent; color: var(--fg2); font: 400 15px/22px var(--sans); cursor: pointer; }
.snd:hover { background: var(--fill); color: var(--fg); }
.snd:active { transform: scale(0.99); }
.snd__n { flex: none; width: 64px; font-family: var(--mono); font-size: 13px; color: var(--fg); }
/* a laptop: the picker keeps to one row, so the frame keeps its size */
@media (max-width: 1480px) {
  .bar__in { column-gap: 16px; }
  .pick__group { gap: 6px; }
  .pick__lab { letter-spacing: 0.04em; }
  .chip { padding: 0 7px; }
}
@media (max-width: 1000px) {
  :root { --m: 20px; }
  .top { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  h1 { font-size: 32px; line-height: 36px; }
  .notes { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .sounds, .sounds__list { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .pick__group { flex-wrap: wrap; }
}
${FILM ? `
/* film mode: only the gift, its caption and its progress */
html.film, html.film body { height: 100%; overflow: hidden; }
html.film .top, html.film .bar, html.film .notes, html.film .sounds, html.film .dev__cap, html.film .ctl__hint,
html.film [data-size], html.film [data-replay]${NOSOUND ? ", html.film [data-sound]" : ""} { display: none !important; }
html.film main.wrap { display: flex; flex-direction: column; justify-content: center; height: 100%; box-sizing: border-box; padding: 16px 24px; max-width: none; }
html.film .stage { order: 1; padding: 0; }
html.film .ctl { order: 2; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px 0 0; margin: 0 auto; width: var(--film-w, 100%); position: static; }
html.film .cue { margin: 0; }
` : ""}
</style>
</head>
<body>
${FILM ? "" : `<header class="wrap top">
  <div>
    <p class="kicker">The venue’s gift · round two · desktop</p>
    <h1>The real file, running. Pick a scene and play it.</h1>
  </div>
  <p>This is the hybrid itself, not pictures of it. Everything works: type in the form, click the envelope, turn the card. It is built for a desk, so it is shown at desktop size and scaled to fit your window. ${esc(counts)}</p>
</header>`}

<nav class="bar" aria-label="Playthrough and scenes">
  <div class="wrap play" role="group" aria-label="Playthrough">
    <div class="play__btns">${PLAYS.map(([side, label, primary]) => `<button type="button" class="pbtn${primary ? " is-primary" : ""}" data-play="${side}" data-label="${esc(label)}"><svg class="i-play" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 1.2v9.6L10.6 6z"/></svg><svg class="i-stop" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="1.5" width="9" height="9" rx="2"/></svg><span data-t>${esc(label)}</span></button>`).join("")}</div>
    <p class="lab play__note">Plays the real file from start to finish. Escape stops it.</p>
  </div>
  <div class="wrap bar__in">${picker}</div>
</nav>

<main class="wrap">
  <div class="ctl">
    <div class="ctl__say">
      <p class="ctl__hint" data-hint aria-live="polite"></p>
      <p class="cue" data-cue aria-live="polite" hidden></p>
    </div>
    <div class="ctl__btns">
      <span class="prog" data-prog hidden><span class="prog__dots" data-dots aria-hidden="true"></span><span class="lab" data-count></span></span>
      <button type="button" class="btn" data-size="1440x900" aria-pressed="true">1440 × 900</button>
      <button type="button" class="btn" data-size="1280x720" aria-pressed="false">1280 × 720</button>
      <button type="button" class="btn" data-replay>Replay</button>
      <button type="button" class="btn is-quiet" data-sound title="Sound for the playthrough and the gift">Sound on</button>
    </div>
  </div>
  <section class="stage" data-stage aria-label="The gift, live">
    <figure class="dev" data-dev>
      <div class="dev__box"><iframe title="The gift hybrid, live at desktop size" allow="clipboard-write"></iframe></div>
      <div class="ap" aria-hidden="true"><div class="ap__p" data-ap><span class="ap__r" data-ring></span><svg viewBox="0 0 20 26"><path d="M2 2v19.2l4.9-4.6 3.3 7.3 3.4-1.5-3.3-7.2h6.8z" fill="#111111" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/></svg></div></div>
      <figcaption class="dev__cap"><span class="lab" data-now></span><span class="lab" data-scale></span></figcaption>
    </figure>
  </section>

${FILM ? "" : `  <section class="notes" aria-label="Notes on the build">
    <div><p class="lab">Round two</p><h2>What changed</h2><ul>${list(notes.changed)}</ul></div>
    <div><p class="lab">Waiting on you</p><h2>Yours to decide</h2><ul>${list(notes.yours)}</ul></div>
    <div><p class="lab">Said plainly</p><h2>Not done</h2><ul>${list(notes.parked)}</ul></div>
  </section>`}

${FILM ? "" : `  <section class="sounds" aria-labelledby="snd-h">
    <div class="sounds__head"><p class="lab">Sound</p><h2 id="snd-h">Sounds</h2>
      <p>One family, short and soft. Each sounds on the frame its object lands or starts to move. Typing and presses sound only in the playthrough; a real visitor hears the object moments. Press one to hear it.</p></div>
    <ul class="sounds__list">${SOUNDS.map(([n, c]) => `<li><button type="button" class="snd" data-sfx="${esc(n)}"><span class="snd__n">${esc(n)}</span><span class="snd__u">${esc(c.use.charAt(0).toUpperCase() + c.use.slice(1))}</span></button></li>`).join("")}</ul>
  </section>`}
</main>

<script type="application/json" id="gift-src">${embed(live)}</script>
<script type="application/json" id="sfx-src">${embed(SFXDATA)}</script>
<script>
${PAGE_JS}
</script>
</body>
</html>
`;

const out = FILM ? path.resolve(FILM) : path.join(HERE, "live.html");
await writeFile(out, html);
console.log(`build-live: wrote ${path.relative(process.cwd(), out)} (${Math.round(html.length / 1024)} KB)`);
