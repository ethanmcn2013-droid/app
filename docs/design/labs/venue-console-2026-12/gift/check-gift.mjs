#!/usr/bin/env node
/* gift/check-gift.mjs — the gate for the gift study (W0).
   Desktop only: 1440x900 (D1), 1280x800 (D2), and 1280x720 where an assertion names it.
   Run from the lab folder:  node gift/check-gift.mjs [--stage=all|W1] [--only=OPEN,HIT-01] [--rev=<commit>] [--frames] [--list]
   One browser, one page at a time, under the lab lock gift/.shoot.lock. Every threshold comes from gate/limits.json.
   The code and the link are built from parts here, as the build builds them, and never written whole. */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL, fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const GIFT = path.dirname(fileURLToPath(import.meta.url));
const GATE = path.join(GIFT, "gate");
const LOCK = path.join(GIFT, ".shoot.lock");
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(GATE, f), "utf8")); } catch (e) { if (d !== undefined) return d; throw e; } };
const git = (args) => execFileSync("git", args, { cwd: GIFT, stdio: ["ignore", "pipe", "ignore"] }).toString();
const REPO = git(["rev-parse", "--show-toplevel"]).trim();
const CODE = ["VENUE", "RCNW6", "GFTH8"].join("-");
const CODE_PARTS = [CODE.split("-")[1], CODE.split("-")[2]];
const LINK = ["https:", "", "app.signalstudio.ie", "redeem", CODE].join("/");

/* ── arguments ──────────────────────────────────────────────────────── */
const ARGV = {};
for (const a of process.argv.slice(2)) { const m = a.match(/^--([a-z]+)(?:=(.*))?$/); if (!m) usage("unknown argument " + a); ARGV[m[1]] = m[2] === undefined ? true : m[2]; }
const KNOWN = ["file", "rev", "stage", "only", "frames", "label", "list", "json"];
for (const k of Object.keys(ARGV)) if (!KNOWN.includes(k)) usage("unknown flag --" + k);
function usage(msg) { console.error("usage: " + msg); process.exit(2); }
const STAGES = readJSON("stages.json").order;
const STAGE = ARGV.stage === undefined || ARGV.stage === true ? "all" : ARGV.stage;
if (STAGE !== "all" && !STAGES.includes(STAGE)) usage("--stage must be all or one of " + STAGES.join(", "));
const FILE = ARGV.file && ARGV.file !== true ? ARGV.file : "gift-h.html";
const LIM = readJSON("limits.json");
const SEL = readJSON("selectors.json");
const WORDS = readJSON("words.json");
const RUNS = process.env.GIFT_RUNS || path.join(os.tmpdir(), "gift-runs");

/* limits by key: a missing key is a fault of the gate, never a silent default */
function L(key) {
  let v = LIM; for (const k of key.split(".")) { if (v == null || !(k in v)) throw new Error("limits.json has no key " + key); v = v[k]; }
  return v;
}
const hasKey = (key) => { let v = LIM; for (const k of key.split(".")) { if (v == null || !(k in v)) return false; v = v[k]; } return true; };

/* ── sizes, contexts, states ────────────────────────────────────────── */
/* desktop only (founder's cut, 7 Dec): D1 and D2; 1280x720 only where an assertion names it */
const SZ = { D1: "1440x900", D2: "1280x800", D3: "1280x720" };
const D1ONLY = [SZ.D1], DESK = [SZ.D1, SZ.D2];
const wh = (s) => s.split("x").map(Number);
const CONTEXTS = {
  desk: {}, reduced: { reducedMotion: "reduce" },
  forced: { forcedColors: "active" }, print: {}, close: { deviceScaleFactor: 3 },
};
const STATES = [
  ["give", "scene=give"], ["mint", "scene=mint"], ["handover", "scene=handover"], ["handover-show", "scene=handover&show=1"],
  ["print", "scene=print"], ["email", "scene=email"], ["email-dark", "scene=email&mode=dark"], ["email-first", "scene=email&frame=first"],
  ["email-images-off", "scene=email&images=off"], ["email-text", "scene=email&text=1"],
  /* W0 section 6: every settled-state assertion on the couple's page runs on ?opened=1; the sealed page is its own state */
  ["redeem", "scene=redeem&opened=1"], ["redeem-nonames", "scene=redeem&names=0&opened=1"], ["redeem-sealed", "scene=redeem&idle=off"],
  ["flipped", "scene=flipped"], ["flipped-nonames", "scene=flipped&names=0"],
  ["start", "scene=start"], ["gone", "scene=gone"], ["gone-started", "scene=gone&why=started"],
  /* W5a (4.10, "Asked of W0"): the register stand-in after Done, and on the venue's next visit */
  ["register", "scene=register&arrive=done"], ["register-started", "scene=register&started=1"],
].map(([name, q]) => ({ name, q, scene: q.match(/scene=(\w+)/)[1] }));
const ST = Object.fromEntries(STATES.map((s) => [s.name, s]));
const KNOWN_SCENES = [...new Set(STATES.map((s) => s.scene))];
/* the sealed page, where the waiting, the control and the opening are measured (W0 section 6) */
const SEALED = ST["redeem-sealed"];
const COUPLE = ["redeem", "redeem-nonames", "redeem-sealed", "flipped", "flipped-nonames", "start", "gone", "gone-started"];

/* ── the in-page library (4.7), injected as window.__gate ───────────── */
function INIT(S) {
  if (window.__gate) return;
  const G = (window.__gate = { anims: [], rates: [], trans: [], copies: [], prints: 0, addrs: [location.href], addrT: [0], sel: S.sel, code: S.code, parts: S.parts });
  G.lim = (k) => { if (!(k in S.lim)) throw new Error("limits-pending.json has no key " + k); return S.lim[k]; };
  let firstR; G.first = new Promise((r) => (firstR = r));
  const now = () => performance.now();
  /* M8: every animate call, with its keyframes read back */
  const oA = Element.prototype.animate;
  Element.prototype.animate = function (kf, o) {
    const a = oA.call(this, kf, o);
    try {
      const opt = typeof o === "number" ? { duration: o } : o || {};
      const k = a.effect.getKeyframes(), t = a.effect.getTiming(), props = new Set();
      k.forEach((f) => Object.keys(f).forEach((p) => { if (!["offset", "computedOffset", "easing", "composite"].includes(p)) props.add(p); }));
      G.anims.push({ t: now(), el: this, pseudo: opt.pseudoElement || null, d: +t.duration, delay: +t.delay, easing: t.easing, fill: t.fill,
        iterations: t.iterations, props: [...props], kf: k.length, offsets: k.map((f) => f.computedOffset), kfEasings: [...new Set(k.map((f) => f.easing))], id: a.id || "", anim: a,
        vals: k.map((f) => JSON.stringify(Object.fromEntries(Object.entries(f).filter(([p]) => !["offset", "computedOffset", "easing", "composite"].includes(p))))) });
      firstR();
    } catch (e) { /* the log never breaks the page */ }
    return a;
  };
  const rec = (anim, how, value) => { const r = G.anims.find((x) => x.anim === anim); G.rates.push({ t: now(), how, value, role: r ? G.roleOf(r.el) : "?" }); };
  const AP = Animation.prototype, oU = AP.updatePlaybackRate, oR = AP.reverse, pd = Object.getOwnPropertyDescriptor(AP, "playbackRate");
  AP.updatePlaybackRate = function (v) { rec(this, "update", v); return oU.call(this, v); };
  AP.reverse = function () { rec(this, "reverse", -pd.get.call(this)); return oR.call(this); };
  Object.defineProperty(AP, "playbackRate", { configurable: true, enumerable: pd.enumerable, get: pd.get, set(v) { rec(this, "set", v); pd.set.call(this, v); } });
  addEventListener("transitionrun", (e) => { G.trans.push({ t: now(), prop: e.propertyName, el: e.target, d: getComputedStyle(e.target).transitionDuration }); }, true);
  const oS = DataTransfer.prototype.setData;
  DataTransfer.prototype.setData = function (f, v) { G.copies.push({ t: now(), how: "setData", text: String(v) }); return oS.call(this, f, v); };
  try { const c = navigator.clipboard; if (c && c.writeText) { const w = c.writeText.bind(c); c.writeText = (s) => { G.copies.push({ t: now(), how: "writeText", text: String(s) }); return w(s).catch(() => {}); }; } } catch (e) { /* none */ }
  window.print = () => { G.prints++; };
  ["replaceState", "pushState"].forEach((k) => { const o = history[k].bind(history); history[k] = (s, t, u) => { const r = o(s, t, u); G.addrs.push(location.href); G.addrT.push(performance.now()); return r; }; });

  /* the role map (4.6) */
  G.split = (s) => { const m = s.match(/^(.*?)(::(?:before|after))$/); return m ? [m[1], m[2]] : [s, null]; };
  G.q = (role) => { const r = G.sel[role]; if (!r) return null; for (const s of r.selectors) { const [h, ps] = G.split(s); const el = document.querySelector(h); if (el) return ps ? { host: el, pseudo: ps, isPseudo: true } : el; } return null; };
  G.qa = (role) => { const r = G.sel[role]; if (!r) return []; for (const s of r.selectors) { const [h] = G.split(s); const l = [...document.querySelectorAll(h)]; if (l.length) return l; } return []; };
  const BROAD = ["env-any", "flap-any", "front-any", "seal-any", "kit", "words", "seats", "kit-first", "light", "object"];
  G.roleOf = (el) => {
    if (!el || el.nodeType !== 1) return "?";
    for (const pass of [0, 1]) for (const [role, r] of Object.entries(G.sel)) {
      if ((pass === 0) === BROAD.includes(role)) continue;
      for (const s of r.selectors) { const [h, ps] = G.split(s); if (ps) continue; try { if (el.matches(h)) return role; } catch (e) { /* bad */ } }
    }
    return el.classList && el.classList[0] ? "." + el.classList[0] : el.tagName.toLowerCase();
  };
  /* M2 painted */
  G.cs = (el, p) => getComputedStyle(el, p || null);
  G.effOpacity = (el) => { let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= +G.cs(e).opacity; return o; };
  G.facing = (el) => {
    let m = new DOMMatrix(G.cs(el).transform === "none" ? undefined : G.cs(el).transform), p = el.parentElement;
    while (p && G.cs(p).transformStyle === "preserve-3d") { const t = G.cs(p).transform; m = new DOMMatrix(t === "none" ? undefined : t).multiply(m); p = p.parentElement; }
    return m.m33 >= 0;
  };
  G.inset = (cp, a) => { const m = cp.match(/^inset\(([^)]*)\)/); if (!m) return null;
    const v = m[1].split(/\s+round\s+/)[0].trim().split(/\s+/); const [t, r = t, b = t, l = r] = v;
    const px = (x, dim) => (/%$/.test(x) ? (parseFloat(x) / 100) * dim : parseFloat(x));
    return { t: px(t, a.offsetHeight), r: px(r, a.offsetWidth), b: px(b, a.offsetHeight), l: px(l, a.offsetWidth) }; };
  G.rect = (el) => {
    if (!el) return null;
    if (el.isPseudo) return G.pseudoRect(el);
    if (!el.isConnected || !el.getClientRects().length) return null;
    const b = el.getBoundingClientRect(); let x0 = b.left, y0 = b.top, x1 = b.right, y1 = b.bottom;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = G.cs(e); if (c.clip && /^rect\(0(px)?,? 0(px)?,? 0(px)?,? 0(px)?\)$/.test(c.clip.replace(/\s+/g, " "))) return null; }
    const own = G.cs(el).clipPath; const oi = own && own !== "none" ? G.inset(own, el) : null;
    if (oi) { const k = el.offsetWidth ? b.width / el.offsetWidth : 1; x0 += oi.l * k; x1 -= oi.r * k; y0 += oi.t * k; y1 -= oi.b * k; }
    for (let a = el.parentElement; a && a !== document.documentElement; a = a.parentElement) {
      const c = G.cs(a), ar = a.getBoundingClientRect();
      if (/hidden|clip/.test(c.overflowX) || /hidden|clip/.test(c.overflowY)) {
        if (/hidden|clip/.test(c.overflowX)) { x0 = Math.max(x0, ar.left); x1 = Math.min(x1, ar.right); }
        if (/hidden|clip/.test(c.overflowY)) { y0 = Math.max(y0, ar.top); y1 = Math.min(y1, ar.bottom); }
      }
      const ins = c.clipPath && c.clipPath !== "none" ? G.inset(c.clipPath, a) : null;
      if (ins) { const k = a.offsetWidth ? ar.width / a.offsetWidth : 1; x0 = Math.max(x0, ar.left + ins.l * k); x1 = Math.min(x1, ar.right - ins.r * k); y0 = Math.max(y0, ar.top + ins.t * k); y1 = Math.min(y1, ar.bottom - ins.b * k); }
    }
    if (x1 - x0 <= 0 || y1 - y0 <= 0) return null;
    return { left: x0, top: y0, right: x1, bottom: y1, width: x1 - x0, height: y1 - y0 };
  };
  G.painted = (el) => {
    if (!el) return null;
    if (el.isPseudo) return G.pseudoRect(el);
    if (!el.isConnected) return null;
    if (G.effOpacity(el) <= 0.05) return null;
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
      const c = G.cs(e);
      if (c.visibility === "hidden" || c.display === "none") return null;
      if (c.backfaceVisibility === "hidden" && !G.facing(e)) return null;
    }
    return G.rect(el);
  };
  G.pseudoRect = (o) => {
    const c = G.cs(o.host, o.pseudo);
    if (c.content === "none" || c.content === "normal" || c.display === "none") return null;
    const hr = G.painted(o.host); if (!hr) return null;
    const w = parseFloat(c.width), h = parseFloat(c.height); if (!(w > 0 && h > 0)) return null;
    const hb = o.host.getBoundingClientRect(), lft = parseFloat(c.left), tp = parseFloat(c.top);
    const left = hb.left + (isNaN(lft) ? 0 : lft), top = hb.top + (isNaN(tp) ? 0 : tp);
    return { left, top, right: left + w, bottom: top + h, width: w, height: h };
  };
  G.draws = (el) => {
    if (el instanceof SVGGeometryElement) return true;
    if ([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return true;
    const c = G.cs(el), bg = c.backgroundColor.match(/[\d.]+/g);
    if (bg && (bg.length < 4 || +bg[3] > 0) && c.backgroundColor !== "transparent") return true;
    return c.backgroundImage !== "none" || c.boxShadow !== "none";
  };
  G.isLight = (el) => G.qa("light").some((l) => l === el || l.contains(el));
  /* M3 parts */
  G.parts = (root) => { if (!root) return []; const out = []; [root, ...root.querySelectorAll("*")].forEach((el) => { if (G.isLight(el) || !G.draws(el)) return; const r = G.painted(el); if (r) { const b = el.getBoundingClientRect(); out.push({ role: G.roleOf(el), r, b: { left: b.left, top: b.top, right: b.right, bottom: b.bottom } }); } }); return out; };
  /* the box that clips a part: the nearest clipping ancestor's rect, cut to the window. A part's unclamped transformed box
     against this box is what is cut (OPEN-09); G.rect, which clamps to the same ancestors, can never see it */
  G.clipBox = (el) => { let x0 = 0, y0 = 0, x1 = innerWidth, y1 = innerHeight;
    for (let a = el && el.parentElement; a && a !== document.documentElement; a = a.parentElement) { const c = G.cs(a); if (/hidden|clip/.test(c.overflowX + c.overflowY)) { const r = a.getBoundingClientRect(); x0 = Math.max(x0, r.left); y0 = Math.max(y0, r.top); x1 = Math.min(x1, r.right); y1 = Math.min(y1, r.bottom); } }
    return { left: x0, top: y0, right: x1, bottom: y1 }; };
  G.union = (list) => { if (!list.length) return null; const u = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity }; list.forEach((p) => { const r = p.r || p; u.left = Math.min(u.left, r.left); u.top = Math.min(u.top, r.top); u.right = Math.max(u.right, r.right); u.bottom = Math.max(u.bottom, r.bottom); }); u.width = u.right - u.left; u.height = u.bottom - u.top; return u; };
  /* M4 hit-map */
  G.okAt = (el, x, y) => {
    const h = document.elementFromPoint(x, y); if (!h) return "offscreen";
    if (h === el || el.contains(h)) return true;
    const lab = h.closest && h.closest("label"); if (lab && (lab.contains(el) || (el.id && lab.htmlFor === el.id))) return true;
    return G.roleOf(h);
  };
  G.hit = (el, scroll = true, cols = 10, rows = 3) => {
    if (!el) return null;
    if (scroll) el.scrollIntoView({ block: "center", inline: "nearest" });
    const b = el.getBoundingClientRect(), ys = [b.top + 4, (b.top + b.bottom) / 2, b.bottom - 4], grid = [];
    let ok = 0; const blockers = {};
    for (let j = 0; j < rows; j++) { const row = []; for (let i = 0; i < cols; i++) { const r = G.okAt(el, b.left + ((i + 0.5) * b.width) / cols, ys[j]); if (r === true) ok++; else blockers[r] = (blockers[r] || 0) + 1; row.push(r === true ? 1 : r); } grid.push(row); }
    const mid = grid[1].filter((v) => v !== 1).length;
    return { ok, of: cols * rows, midBlocked: mid, blockers, rect: [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10) };
  };
  /* M5 target */
  G.target = (el, scroll = true) => {
    if (!el) return null;
    if (scroll) el.scrollIntoView({ block: "center", inline: "nearest" });
    const b = el.getBoundingClientRect(), cx = (b.left + b.right) / 2, cy = (b.top + b.bottom) / 2;
    if (G.okAt(el, cx, cy) !== true) return { w: 0, h: 0 };
    const reach = (dx, dy, max) => { let n = 0; while (n < max && G.okAt(el, cx + dx * (n + 1), cy + dy * (n + 1)) === true) n++; return n; };
    return { w: reach(-1, 0, b.width / 2 + 40) + reach(1, 0, b.width / 2 + 40) + 1, h: reach(0, -1, b.height / 2 + 40) + reach(0, 1, b.height / 2 + 40) + 1 };
  };
  /* M6 stepped, M7 live */
  G.steps = (probe, from, to, step) => { const rows = []; for (let t = from; t <= to + 1e-9; t += step) { window.__gift.at(t); rows.push([Math.round(t), probe(t)]); } return rows; };
  G.live = (probe, ms) => { if (!(Number.isFinite(ms) && ms > 0)) throw new Error("live: bad duration " + ms);
    return new Promise((done) => { const rows = [], t0 = performance.now(); let last = t0, late = 0;
      const tick = (n) => { if (n - last > G.lim("M7.lateFrameMs")) late++; last = n; rows.push([Math.round(n - t0), probe(n - t0)]); n - t0 < ms ? requestAnimationFrame(tick) : done({ rows, late }); };
      requestAnimationFrame(tick); }); };
  G.since = (i) => G.anims.slice(i);
  G.total = (list) => list.reduce((m, a) => Math.max(m, a.delay + a.d), 0);
  /* M9 angles and scale */
  G.mx = (el) => { const t = el && G.cs(el).transform; return new DOMMatrix(!t || t === "none" ? undefined : t); };
  G.rotX = (el) => { const m = G.mx(el); return (Math.atan2(m.m23, m.m22) * 180) / Math.PI; };
  G.rotY = (el) => { const m = G.mx(el); return Math.abs((Math.atan2(m.m31, m.m33) * 180) / Math.PI); };
  G.scale = (el) => { const m = G.mx(el); return Math.hypot(m.a, m.b); };
  G.renderSize = (el) => { let k = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) k *= G.scale(e); return parseFloat(G.cs(el).fontSize) * k; };
  /* M12 text surfaces */
  G.visible = (root) => (root ? root.innerText || "" : "");
  G.hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { if (e.getAttribute("aria-hidden") === "true" || e.hasAttribute("inert")) return true; const c = G.cs(e); if (c.display === "none" || c.visibility === "hidden") return true; } return false; };
  G.exposed = (root) => {
    root = root || document.body; const out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) { const p = n.parentElement; if (!p || /^(SCRIPT|STYLE)$/.test(p.tagName) || !n.textContent.trim() || G.hidden(p)) continue; out.push(n.textContent.trim()); }
    [root, ...root.querySelectorAll("*")].forEach((el) => { if (G.hidden(el)) return; ["aria-label", "alt", "title"].forEach((a) => { if (el.getAttribute(a)) out.push(el.getAttribute(a)); });
      ["aria-describedby", "aria-labelledby"].forEach((a) => (el.getAttribute(a) || "").split(/\s+/).forEach((id) => { const t = id && document.getElementById(id); if (t) out.push(t.textContent.trim()); })); });
    return out;
  };
  G.h1s = () => [...document.querySelectorAll("h1")].filter((h) => !G.hidden(h)).length;
  G.leaves = (root) => { const out = []; if (!root) return out; [root, ...root.querySelectorAll("*")].forEach((el) => {
    if (/^(SCRIPT|STYLE)$/.test(el.tagName) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
    const c = G.cs(el), r = G.painted(el);
    out.push({ el, role: G.roleOf(el), text: [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim(), r, size: parseFloat(c.fontSize),
      weight: +c.fontWeight, family: c.fontFamily, color: c.color, rendered: G.renderSize(el), op: G.effOpacity(el) }); }); return out; };
  /* M13 surface scan */
  G.scan = () => {
    const s = [document.title, location.href, ...G.addrs];
    document.querySelectorAll("*").forEach((el) => { for (const a of el.attributes) s.push(a.value);
      ["::before", "::after"].forEach((p) => { const c = G.cs(el, p).content; if (c && c !== "none" && c !== "normal") s.push(c); }); });
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode()); ) { const p = n.parentElement; if (p && /^(SCRIPT|STYLE)$/.test(p.tagName)) continue; s.push(n.textContent); }
    try { for (let i = 0; i < localStorage.length; i++) s.push(localStorage.key(i), localStorage.getItem(localStorage.key(i))); } catch (e) { /* none */ }
    try { for (let i = 0; i < sessionStorage.length; i++) s.push(sessionStorage.key(i), sessionStorage.getItem(sessionStorage.key(i))); } catch (e) { /* none */ }
    try { s.push(document.cookie); } catch (e) { /* none */ }
    G.copies.forEach((c) => s.push(c.text));
    return s;
  };
  G.r1 = (r) => (r ? { top: Math.round(r.top * 10) / 10, bottom: Math.round(r.bottom * 10) / 10, left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10 } : null);
}

/* ── results, owners, stages ────────────────────────────────────────── */
const CAT = [];
function def(o) { CAT.push({ ownerFor: [], from: [], closes: [], sizes: [], scenes: [], limit: "", ...o }); }
const round = (v) => (typeof v === "number" ? Math.round(v * 10) / 10 : Array.isArray(v) ? v.map(round) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, round(x)])) : v);
function R(id, scene, size, status, value, limit, extra) { return { id, scene, size, status, value: value === undefined ? null : round(value), limit: limit || "", ...(extra || {}) }; }
const ok = (cond) => (cond ? "pass" : "fail");
function ownerOf(a, r) {
  for (const o of a.ownerFor) { if (Object.entries(o.match).every(([k, v]) => (k === "clause" ? r.id === a.id + "." + v : r[k] === v))) return o.owner; }
  return a.owner;
}
function isDue(owner) { if (STAGE === "all" || owner === "KEEP") return true; return STAGES.indexOf(owner) <= STAGES.indexOf(STAGE); }

/* ── the browser: one Chromium, one context and one page at a time ──── */
class Gate {
  constructor(browser, url, outDir) { this.browser = browser; this.url = url; this.out = outDir; this.cur = null; this.net = []; this.errs = []; this.frames = []; this.legacy = {}; this.witness = {}; }
  async ctx(name) {
    if (this.cur && this.cur.name === name) return this.cur;
    if (this.cur) await this.cur.context.close();
    const context = await this.browser.newContext({ ...CONTEXTS[name], viewport: { width: 1440, height: 900 } });
    await context.addInitScript(INIT, { sel: SEL, code: CODE, parts: CODE_PARTS, lim: LIMV });
    const page = await context.newPage(), spare = await context.newPage();
    page.on("console", (m) => { this.console.push(m.text()); if (m.type() === "error") this.errs.push("console: " + m.text()); });
    page.on("pageerror", (e) => this.errs.push("pageerror: " + e.message));
    page.on("requestfailed", (r) => this.errs.push("requestfailed: " + r.url().split("/").pop()));
    page.on("request", (r) => this.net.push(r.url()));
    this.cur = { name, context, page, spare };
    return this.cur;
  }
  async close() { if (this.cur) { try { await this.cur.context.close(); } catch (e) { /* closed */ } this.cur = null; } }
  /* M1: load a state at a size; settled unless told otherwise */
  async load(ctxName, size, q, { settle = true, wait = "load" } = {}) {
    const { page } = await this.ctx(ctxName); const [w, h] = wh(size);
    const vs = page.viewportSize(); if (!vs || vs.width !== w || vs.height !== h) await page.setViewportSize({ width: w, height: h });
    this.net = []; this.errs = []; this.console = [];
    await page.goto(this.url + "?" + q, { waitUntil: wait });
    if (wait === "commit") return page;
    const fonts = await page.evaluate(async (st) => {
      await document.fonts.ready;
      /* a face this state never sets is not fetched by itself: ask for both, so a missing file shows */
      await Promise.all([document.fonts.load("600 17px Geist"), document.fonts.load('400 13px "Geist Mono"')]).catch(() => {});
      const f = [document.fonts.check("600 17px Geist"), document.fonts.check('400 13px "Geist Mono"')];
      if (window.__gift && window.__gift.ready) await window.__gift.ready;
      if (st && window.__gift) window.__gift.settle();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (st) scrollTo(0, 0);
      return f;
    }, settle);
    this.fonts = fonts;
    return page;
  }
  async ev(fn, arg) { return this.cur.page.evaluate(fn, arg); }
  /* M10: pixels through a canvas on the spare page */
  async px(clip, fn, arg, page) {
    page = page || this.cur.page;
    const buf = await page.screenshot({ clip: { x: Math.max(0, clip.x), y: Math.max(0, clip.y), width: Math.max(1, clip.width), height: Math.max(1, clip.height) } });
    return this.cur.spare.evaluate(async ({ b64, src, arg, lim }) => {
      const PL = (k) => { if (!(k in lim)) throw new Error("limits-pending.json has no key " + k); return lim[k]; }, G = { lim: PL }, DIFFSUM = PL("M14.diffSum");
      const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height);
      const f = eval("(" + src + ")"); return f(d, arg);
    }, { b64: buf.toString("base64"), src: fn.toString(), arg, lim: LIMV });
  }
  async pair(clip, css, fn, arg) {
    const page = this.cur.page; const a = await page.screenshot({ clip });
    const h = await page.addStyleTag({ content: css }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
    const b = await page.screenshot({ clip }); await h.evaluate((n) => n.remove());
    return this.cur.spare.evaluate(async ({ a, b, src, arg, lim }) => {
      const PL = (k) => { if (!(k in lim)) throw new Error("limits-pending.json has no key " + k); return lim[k]; }, G = { lim: PL }, DIFFSUM = PL("M14.diffSum");
      const read = async (b64) => { const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
      const f = eval("(" + src + ")"); return f(await read(a), await read(b), arg);
    }, { a: a.toString("base64"), b: b.toString("base64"), src: fn.toString(), arg, lim: LIMV });
  }
  /* A failure frame (4.10): the page while the failing condition still holds, a 2 px #ef4444 outline injected round each
     offending rect (trap 17: the outline is one of the three things the gate may inject). Named by id, scene, size and
     role; capped per assertion, never across the run. rects are viewport rects of the page as it is now. */
  async shootNow(r, rects) {
    if (!ARGV.frames || !this.cur) return null;
    const base = r.id.split(".")[0]; this.perId = this.perId || {}; if ((this.perId[base] || 0) >= PL("frames.perAssertion")) return null;
    const name = [r.id, r.scene, r.size, r.role || ""].filter(Boolean).join("-").replace(/[^\w.-]+/g, "_") + ".png";
    if (this.frames.includes(name)) return name;
    try {
      const page = this.cur.page, list = (rects || []).filter((x) => x && Number.isFinite(x.left) && Number.isFinite(x.top));
      if (list.length) await page.evaluate((list) => { for (const q of list) { const d = document.createElement("div"); d.className = "__gate_box";
        d.style.cssText = "position:fixed;pointer-events:none;outline:2px solid #ef4444;z-index:2147483647;left:" + q.left + "px;top:" + q.top + "px;width:" + Math.max(1, q.right - q.left) + "px;height:" + Math.max(1, q.bottom - q.top) + "px"; document.body.appendChild(d); } }, list);
      await page.screenshot({ path: path.join(this.out, name) });
      if (list.length) await page.evaluate(() => document.querySelectorAll(".__gate_box").forEach((d) => d.remove()));
      this.perId[base] = (this.perId[base] || 0) + 1; this.frames.push(name); return name;
    } catch (e) { return null; /* a frame is evidence, never a result */ }
  }
  /* after an assertion has returned: put the page back into the failing state where the result says how (its scene and
     size, and for a stepped moment the time), then shoot. A result already framed in place is left as it is. */
  async failFrame(r) {
    if (!ARGV.frames || r.frame || !this.cur) return;
    try {
      const st = ST[r.scene], [w] = /^\d+x\d+$/.test(r.size) ? wh(r.size) : [null];
      if (st && w) {
        const cx = r.ctx || (r.role === "reduced" ? "reduced" : "desk"), m = r.moment && MOMENTS[r.moment];
        if (m && r.at != null) { const page = await this.load(cx, r.size, m.q, m.wait ? { wait: "commit" } : {});
          await page.evaluate(async ({ trigger, wait, t }) => { const G = window.__gate; if (wait) await G.first; else eval("(" + trigger + ")")(G); window.__gift.at(t); }, { trigger: m.trigger ? m.trigger.toString() : null, wait: !!m.wait, t: r.at });
        } else if (!r.inPlace) await this.load(cx, r.size, st.q);
      }
      r.frame = await this.shootNow(r, r.rect ? [r.rect] : r.rects || []);
    } catch (e) { /* evidence only */ }
  }
  async shot(name, opts) { if (!ARGV.frames) return; try { await this.cur.page.screenshot({ path: path.join(this.out, name), ...(opts || {}) }); this.frames.push(name); } catch (e) { /* evidence only */ } }
}
/* a real pointer click at the centre of a role's element, scrolled into view first (the role map, never a bare selector) */
async function clickRole(g, role) { const c = await g.ev((role) => { const e = window.__gate.q(role); if (!e) return null; e.scrollIntoView({ block: "center", inline: "nearest" }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, role);
  if (!c) throw new Error("role " + role + " does not resolve"); await g.cur.page.mouse.click(c[0], c[1]); }
/* stepping a moment (M6), clamped one step before its end, from a trigger run inside the page */
async function stepMoment(page, { trigger, probe, wait, step, from = 0, to, arg }) {
  return page.evaluate(async ({ trigger, probe, wait, step, from, to, arg }) => {
    const G = window.__gate; const pr = eval("(" + probe + ")");
    let i0 = G.anims.length;
    if (wait) { await G.first; i0 = 0; } else eval("(" + trigger + ")")(G, arg);
    const list = G.since(i0), end = G.total(list), last = Math.min(to == null ? Infinity : to, end - step);
    const rows = G.steps((t) => pr(G, t, arg), from, last, step);
    return { rows, end, n: list.length };
  }, { trigger: trigger ? trigger.toString() : null, probe: probe.toString(), wait: !!wait, step, from, to: to == null ? null : to, arg });
}
async function liveMoment(page, { trigger, probe, ms, arg, wait }) {
  return page.evaluate(async ({ trigger, probe, ms, arg, wait }) => {
    const G = window.__gate; const pr = eval("(" + probe + ")");
    if (wait) await G.first; else if (trigger) eval("(" + trigger + ")")(G, arg);
    return G.live((t) => pr(G, t, arg), ms);
  }, { trigger: trigger ? trigger.toString() : null, probe: probe.toString(), ms, arg, wait: !!wait });
}
/* a series that never changes is the gate's own fault (trap 1): error, never a number */
const constant = (vals) => vals.length > 1 && vals.every((v) => JSON.stringify(v) === JSON.stringify(vals[0]));
/* The one guard every motion and opening assertion passes its series through (trap 1, 4.4 error): zero samples, a role
   that never resolves, a series that never changes, or a zero peak is error with the reason, never pass and never fail.
   pick(v) reads the moving quantity of one sample; null means the role did not resolve in that sample. */
function guard(id, scene, size, rows, pick, extra, still) {
  if (!rows || !rows.length) return R(id, scene, size, "error", "nothing to measure: no samples (no animation logged for the moment)", "", extra);
  if (pick) {
    const xs = rows.map((r) => pick(r[1])), got = xs.filter((x) => x != null);
    if (!got.length) return R(id, scene, size, "error", "nothing to measure: the role never resolved in " + rows.length + " samples", "", extra);
    /* a reduced-motion clause expects a still: its series may be constant, but it must still have resolved and been sampled */
    if (!still && got.length > 1 && constant(got)) return R(id, scene, size, "error", "nothing to measure: a constant series over " + got.length + " samples", "", extra);
    if (got.length < 2) return R(id, scene, size, "error", "nothing to measure: one sample only", "", extra);
  }
  return null;
}
function zeroPeak(id, scene, size, peak, what, extra) { return Number.isFinite(peak) && peak > 0 ? null : R(id, scene, size, "error", "nothing to measure: a zero peak (" + what + ")", "", extra); }
/* the opening's moving quantity: the union of the object's painted parts and the flap's angle */
const openPick = (v) => (v.u || v.flap != null ? [v.u, v.flap] : null);
/* the gate's guard proves itself on every run: a constant series and an empty one must both read error */
function selfTest() {
  const c = guard("self", "-", "-", [[0, { a: 1 }], [10, { a: 1 }], [20, { a: 1 }]], (v) => v.a), e = guard("self", "-", "-", [], (v) => v.a), z = zeroPeak("self", "-", "-", 0, "test");
  const n = guard("self", "-", "-", [[0, { a: null }], [10, { a: null }]], (v) => v.a), okRow = guard("self", "-", "-", [[0, { a: 1 }], [10, { a: 2 }]], (v) => v.a);
  const pass = c && c.status === "error" && e && e.status === "error" && z && z.status === "error" && n && n.status === "error" && okRow === null;
  return { pass, constant: c && c.status, empty: e && e.status, zeroPeak: z && z.status, unresolved: n && n.status, moving: okRow ? okRow.status : "measured" };
}
function speeds(rows, f, dtMs) { const v = []; for (let i = 1; i < rows.length; i++) v.push([rows[i][0], f(rows[i][1], rows[i - 1][1]) / ((rows[i][0] - rows[i - 1][0]) / 1000)]); return v; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ── lock, memory, file ─────────────────────────────────────────────── */
let lockTimer = null, revFile = null, browser = null;
function cleanup() { if (lockTimer) clearInterval(lockTimer); try { fs.rmSync(LOCK, { recursive: true, force: true }); } catch (e) { /* gone */ } if (revFile) try { fs.rmSync(revFile, { force: true }); } catch (e) { /* gone */ } }
async function takeLock() {
  const t0 = Date.now();
  for (;;) {
    try { fs.mkdirSync(LOCK); break; } catch (e) {
      try { const st = fs.statSync(LOCK); if (Date.now() - st.mtimeMs > 6 * 60 * 1000) { fs.rmSync(LOCK, { recursive: true, force: true }); continue; } } catch (e2) { continue; }
      if (Date.now() - t0 > 10 * 60 * 1000) { console.error("lock: gift/.shoot.lock held for ten minutes"); process.exit(3); }
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  lockTimer = setInterval(() => { try { const n = new Date(); fs.utimesSync(LOCK, n, n); } catch (e) { /* gone */ } }, 60 * 1000);
}
async function memoryFloor() {
  const t0 = Date.now();
  while (os.freemem() < 600 * 1024 * 1024) { if (Date.now() - t0 > 120 * 1000) { console.error("memory: under 600 MB free for two minutes; nothing launched"); cleanup(); process.exit(4); } await new Promise((r) => setTimeout(r, 3000)); }
}

/* ══ THE CATALOGUE ═════════════════════════════════════════════════════ */
/* CATALOGUE-START */
/* The lock (brief T1 and section 9) is held in gate/lock.json. The brief is read once, only to check that the file still
   says what the brief says: S-01 and S-03 read error, with the reason, if the brief cannot be parsed or differs. */
const LOCKV = readJSON("lock.json");
function lockAgainstBrief() {
  try {
    const BRIEF = fs.readFileSync(path.join(GIFT, "GIFT-BRIEF.md"), "utf8");
    const i1 = BRIEF.indexOf("**T1"), i2 = BRIEF.indexOf("**T2"); if (i1 < 0 || i2 < 0) return "the brief has no T1 or T2 block";
    const t1 = BRIEF.slice(i1, i2), nums = (s) => (s.match(/\d+/g) || []).map(Number), need = (m, what) => { if (!m) throw new Error("the brief's " + what + " cannot be read"); return m[1]; };
    const lad = BRIEF.match(/\*\*The ladder, in milliseconds:\*\*([^]*?)Delays are not durations/);
    const brief = { colours: [...t1.matchAll(/`(#[0-9a-fA-F]{6})`/g)].map((m) => m[1].toLowerCase()), ramp: nums(need(t1.match(/sizes\s+([\d,\s]+and\s+\d+)\s+only/), "size ramp")),
      weights: nums(need(t1.match(/weights\s+(\d+\s+and\s+\d+)/), "weights")), radii: nums(need(t1.match(/Radii\s+([\d,\s]+or\s+\d+)/), "radii")), ladder: nums(need(lad, "ladder")) };
    const off = Object.keys(brief).filter((k) => JSON.stringify(brief[k]) !== JSON.stringify(LOCKV[k]));
    return off.length ? "gate/lock.json differs from the brief in " + off.join(", ") : null;
  } catch (e) { return String(e.message || e); }
}
/* Numbers section 7 writes into a row itself, and the windows and waits a probe needs, that 4.8 gives no key: held in
   gate/limits-pending.json by row until the plan rules (see the file's why). Read by key; a missing key throws. */
const PEND = readJSON("limits-pending.json").values;
const LIMV = Object.fromEntries(Object.entries(PEND).map(([k, v]) => [k, v.v]));
function PL(key) { if (!(key in PEND)) throw new Error("limits-pending.json has no key " + key); return PEND[key].v; }
const CTRL = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]';
const wordRe = (w) => new RegExp("(^|[^\\p{L}\\p{N}])" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+") + "(?=$|[^\\p{L}\\p{N}])", "iu");
/* the one allowed address may be split over text nodes; it is removed whole before any word rule */
const ALLOWED_RE = new RegExp(WORDS.allowedAddress.split("/").map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\/\\s*"), "g");
const stripAllowed = (s) => s.replace(ALLOWED_RE, " ");
const norm = (s) => String(s).replace(/\s+/g, " ").trim();
const hexOf = (c) => { const m = String(c).match(/[\d.]+/g); if (!m) return String(c).toLowerCase(); return "#" + m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, "0")).join(""); };
const sweepRow = (o) => def({ section: "sweep", ...o });

/* ── S: the file's text ──────────────────────────────────────────────── */
const styleText = (text) => [...text.matchAll(/<style[^>]*>([^]*?)<\/style>/g)].map((m) => m[1]).join("\n");
const scriptText = (text) => [...text.matchAll(/<script[^>]*>([^]*?)<\/script>/g)].map((m) => m[1]).join("\n");
const inlineStyles = (text) => [...text.matchAll(/style="([^"]*)"/g)].map((m) => m[1]).join(";\n");
def({ id: "S-01", section: "S", owner: "KEEP", closes: ["keep 10"], sizes: ["file"], limit: "every colour literal one of the 18 of brief T1; system colours only in @media (forced-colors: active)",
  run: async ({ text }) => {
    const lockErr = lockAgainstBrief(); if (lockErr) return [R("S-01", "file", "file", "error", lockErr)];
    const off = [];
    for (const m of text.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g)) {
      const before = text.slice(Math.max(0, m.index - 1), m.index); if (/[\w&]/.test(before)) continue;
      let h = m[1].toLowerCase(); if (h.length <= 4) h = h.slice(0, 3).split("").map((c) => c + c).join(""); else h = h.slice(0, 6);
      /* the one recorded exception (DELEGATED row 28): a provider-mark colour, as the fill of a path inside an svg of the provider-mark class */
      const pm = SEL["provider-mark"], tag = text.slice(text.lastIndexOf("<", m.index), text.indexOf(">", m.index) + 1), svgOpen = text.lastIndexOf("<svg", m.index), svgTag = text.slice(svgOpen, text.indexOf(">", svgOpen) + 1);
      if (pm && pm.colours.includes("#" + h) && /^<path\b/.test(tag) && /\bfill="#/.test(tag) && text.indexOf("</svg>", svgOpen) > m.index && /\bclass="su-gm"/.test(svgTag)) continue;
      if (!LOCKV.colours.includes("#" + h)) off.push("#" + m[1]);
    }
    for (const m of text.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g)) { const h = hexOf(m[0]); if (!LOCKV.colours.includes(h)) off.push(m[0] + ")"); }
    const css = styleText(text), sys = /\b(Canvas|CanvasText|LinkText|VisitedText|ActiveText|ButtonFace|ButtonText|ButtonBorder|Field|FieldText|Highlight|HighlightText|SelectedItem|SelectedItemText|Mark|MarkText|GrayText|AccentColor|AccentColorText)\b/;
    const outside = css.replace(/@media[^{]*forced-colors[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "");
    const sysHits = outside.split(/[;{}]/).filter((d) => /:/.test(d) && sys.test(d.split(":").slice(1).join(":"))).map((d) => d.trim());
    return [R("S-01", "file", "file", ok(!off.length && !sysHits.length), { off: [...new Set(off)], system: sysHits, colours: LOCKV.colours.length }, "the 18 of T1")];
  } });
def({ id: "S-02", section: "S", owner: "KEEP", closes: ["keep 10"], sizes: ["file"], limit: "no filter, backdrop-filter, mix-blend-mode, color-mix(, position: fixed, @keyframes, infinite",
  run: async ({ text }) => {
    const src = styleText(text) + "\n" + inlineStyles(text) + "\n" + scriptText(text);
    const pats = { filter: /(^|[\s;{"'])filter\s*:|style\.filter\b/m, "backdrop-filter": /backdrop-filter/, "mix-blend-mode": /mix-blend-mode/, "color-mix(": /color-mix\(/,
      "position: fixed": /position\s*:\s*fixed|position\s*=\s*["']fixed/, "@keyframes": /@keyframes/, infinite: /\binfinite\b/ };
    const hits = Object.entries(pats).filter(([, re]) => re.test(src)).map(([k]) => k);
    return [R("S-02", "file", "file", ok(!hits.length), { hits })];
  } });
def({ id: "S-03", section: "S", owner: "KEEP", closes: ["keep 10"], sizes: ["file"], limit: "font sizes on the T1 ramp, weights 400/600, radii on the T1 ladder, times on the section 9 ladder",
  run: async ({ text }) => {
    const lockErr = lockAgainstBrief(); if (lockErr) return [R("S-03", "file", "file", "error", lockErr)];
    /* an @font-face weight range is a descriptor of the font file, not a weight in use */
    const src = (styleText(text) + "\n" + inlineStyles(text) + "\n" + scriptText(text)).replace(/@font-face\s*\{[^}]*\}/g, ""), off = [];
    for (const m of src.matchAll(/font-size\s*:\s*([\d.]+)px/g)) if (!LOCKV.ramp.includes(+m[1])) off.push("font-size " + m[1]);
    for (const m of src.matchAll(/fontSize\s*=\s*["']?([\d.]+)px/g)) if (!LOCKV.ramp.includes(+m[1])) off.push("fontSize " + m[1]);
    for (const m of src.matchAll(/font-weight\s*:\s*(\d+)/g)) if (!LOCKV.weights.includes(+m[1])) off.push("font-weight " + m[1]);
    for (const m of src.matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;}"]+)/g)) for (const v of m[1].trim().split(/[\s/]+/)) {
      if (/%$/.test(v)) off.push("radius " + v); else if (/px$/.test(v) && !LOCKV.radii.includes(+parseFloat(v))) off.push("radius " + v); else if (v === "0") continue;
    }
    for (const m of src.matchAll(/(?:transition|animation)(?:-duration|-delay)?\s*:\s*([^;}"]+)/g)) for (const t of m[1].matchAll(/([\d.]+)(ms|s)\b/g)) { const ms = t[2] === "s" ? +t[1] * 1000 : +t[1]; if (!LOCKV.ladder.includes(ms)) off.push("time " + t[0]); }
    for (const m of src.matchAll(/duration\s*:\s*(\d+)\b/g)) if (!LOCKV.ladder.includes(+m[1])) off.push("duration " + m[1]);
    for (const m of src.matchAll(/\bd\s*:\s*(\d+)\b/g)) if (!LOCKV.ladder.includes(+m[1])) off.push("d " + m[1]);
    return [R("S-03", "file", "file", ok(!off.length), { off: [...new Set(off)], ramp: LOCKV.ramp, radii: LOCKV.radii, ladder: LOCKV.ladder })];
  } });
def({ id: "S-04", section: "S", owner: "KEEP", closes: ["keep 10"], sizes: ["file"], limit: "no remote or stored anything; no iterations",
  run: async ({ text }) => {
    const pats = ["<script src", "<link", "fetch(", "XMLHttpRequest", "WebSocket", "sendBeacon", "import(", "localStorage", "sessionStorage", "indexedDB", "document.cookie", "iterations"];
    const hits = pats.filter((p) => text.includes(p));
    /* a same-document fragment (an SVG pattern's url(#id)) is neither remote nor stored */
    const urls = [...text.matchAll(/url\(\s*["']?([^"')]+)/g)].map((m) => m[1]).filter((u) => !/^\.\.\/fonts\/(Geist|GeistMono)\.woff2$/.test(u) && !/^#[\w-]*$/.test(u));
    return [R("S-04", "file", "file", ok(!hits.length && !urls.length), { hits, urls })];
  } });
def({ id: "S-05", section: "S", owner: "KEEP", closes: ["words"], sizes: ["file"], limit: "no em or en dash character",
  run: async ({ text }) => { const n = (text.match(/[\u2013\u2014]/g) || []).length; return [R("S-05", "file", "file", ok(!n), { dashes: n })]; } });
def({ id: "S-06", section: "S", owner: "KEEP", closes: ["decision 5"], sizes: ["file"], limit: "no words.json money word in the source, comments stripped, bare free left out",
  run: async ({ text }) => {
    /* the empty cost slot's hook, data-cost, is the name W0 and W4 give it (COPY-05's cost-slot), not a word on the page */
    const src = text.replace(/\/\*[^]*?\*\//g, " ").replace(/<!--[^]*?-->/g, " ").replace(/\bdata-cost\b/g, " ");
    const words = WORDS.money.filter((w) => !WORDS.sourceSkip.includes(w));
    const hits = words.filter((w) => wordRe(w).test(src));
    const pats = WORDS.moneyPatterns.map((p) => new RegExp(p.replace("$", ""), "iu")).filter((re) => re.test(src)).map(String);
    return [R("S-06", "file", "file", ok(!hits.length && !pats.length), { hits, patterns: pats })];
  } });

/* ── G0 and the floor sweep: every state; fit at D1 and D2, the rest at D1 ── */
sweepRow({ id: "G0-01", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, limit: "both faces loaded; no failed request",
  sweep: async (g, st, size) => { const failed = g.errs.filter((e) => e.startsWith("requestfailed")); return [R("G0-01", st.name, size, ok(g.fonts[0] && g.fonts[1] && !failed.length), { fonts: g.fonts, failed })]; } });
sweepRow({ id: "G0-02", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, limit: "no console error or page error",
  sweep: async (g, st, size) => { const e = g.errs.filter((x) => !x.startsWith("requestfailed")); return [R("G0-02", st.name, size, ok(!e.length), { errors: e.slice(0, 5) })]; } });
sweepRow({ id: "G0-03", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, limit: "only file: addresses: the page and the two fonts",
  sweep: async (g, st, size) => {
    const res = await g.ev(() => performance.getEntriesByType("resource").map((e) => e.name));
    const off = [...g.net, ...res].filter((u) => !u.startsWith("file:"));
    const extra = res.filter((u) => !/\/fonts\/(Geist|GeistMono)\.woff2$/.test(u));
    return [R("G0-03", st.name, size, ok(!off.length && !extra.length), { remote: off.length, other: extra.map((u) => u.split("/").pop()) })];
  } });
sweepRow({ id: "G0-04", owner: "KEEP", closes: ["floor"], sizes: DESK, limit: "scrollWidth - innerWidth <= G0-04.overflowPx",
  sweep: async (g, st, size) => { const v = await g.ev(() => document.documentElement.scrollWidth - innerWidth); return [R("G0-04", st.name, size, ok(v <= PL("G0-04.overflowPx")), { over: v })]; } });
sweepRow({ id: "G0-05", owner: "KEEP", closes: ["floor"], sizes: D1ONLY, limit: "visible text over G0-05.minChars characters; exactly one h1 exposed",
  sweep: async (g, st, size) => { const v = await g.ev(() => ({ chars: window.__gate.visible(document.body).trim().length, h1: window.__gate.h1s() }));
    return [R("G0-05", st.name, size, ok(v.chars > PL("G0-05.minChars") && v.h1 === 1), v)]; } });
sweepRow({ id: "G0-07", owner: "KEEP", closes: ["protects the gate"], sizes: D1ONLY, limit: "every role declared here resolves; every scene known",
  sweep: async (g, st, size) => {
    const declared = Object.entries(SEL).filter(([, r]) => (r.in || []).includes(st.name)).map(([k]) => k);
    const v = await g.ev((roles) => ({ missing: roles.filter((r) => { const x = window.__gate.q(r); return !x || (x.host && !x.host); }), scenes: window.__gift ? window.__gift.scenes : null }), declared);
    const unknown = v.scenes ? v.scenes.filter((s) => !KNOWN_SCENES.includes(s)) : ["__gift missing"];
    return [R("G0-07", st.name, size, ok(!v.missing.length && !unknown.length), { missing: v.missing, unknown, declared: declared.length })];
  } });
sweepRow({ id: "G0-08", owner: "KEEP", closes: ["lock T1", "rules-23"], sizes: D1ONLY, limit: "painted text: size on the T1 ramp, weight 400 or 600, Geist or Geist Mono",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => window.__gate.leaves(document.body).filter((l) => l.r).map((l) => [l.role, l.size, l.weight, l.family.split(",")[0].replace(/["']/g, "").trim()]));
    const off = v.filter(([, s, w, f]) => !LOCKV.ramp.includes(s) || !LOCKV.weights.includes(w) || !LOCKV.families.includes(f));
    return [R("G0-08", st.name, size, ok(!off.length), { leaves: v.length, off: off.slice(0, 8) })];
  } });
sweepRow({ id: "G0-09", owner: "KEEP", closes: ["lock T1"], sizes: D1ONLY, limit: "every painted element's four corner radii on the T1 ladder, no percentage",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const G = window.__gate, out = []; document.querySelectorAll("body *").forEach((el) => { if (el instanceof SVGElement && !(el instanceof SVGSVGElement)) return;
      const c = G.cs(el); const rs = [c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]; if (rs.every((r) => r === "0px")) return;
      if (!G.painted(el)) return; out.push([G.roleOf(el), rs]); }); return out; });
    const off = v.filter(([, rs]) => rs.some((r) => r.split(" ").some((x) => /%/.test(x) || !LOCKV.radii.includes(parseFloat(x))))).map(([r, rs]) => r + " " + rs.join("/"));
    return [R("G0-09", st.name, size, ok(!off.length), { rounded: v.length, off: [...new Set(off)].slice(0, 8) })];
  } });
sweepRow({ id: "G0-10", owner: "KEEP", closes: ["lock T1", "R08"], sizes: D1ONLY, limit: "every painted text leaf at effective opacity exactly 1",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => window.__gate.leaves(document.body).filter((l) => l.r && l.op < 1).map((l) => [l.role, Math.round(l.op * 1000) / 1000, l.text.slice(0, 24)]));
    return [R("G0-10", st.name, size, ok(!v.length), { dimmed: v.slice(0, 8) })];
  } });

/* HIT-01, HIT-02: every painted control. One result per state and size for the controls that pass (their roles listed,
   so the ratchet holds each), and one result per control that does not. */
async function controls(g, how) {
  return g.ev(({ sel, how }) => {
    const G = window.__gate, seen = {}, out = [];
    for (const el of document.querySelectorAll(sel)) {
      /* a control under an inert or hidden region cannot be reached and is not one of the page's controls */
      if (el.disabled || G.hidden(el) || !G.painted(el)) continue;
      if (how === "target" && el.tagName === "A" && el.parentElement && /^(P|SPAN|LI)$/.test(el.parentElement.tagName) && el.parentElement.textContent.trim().length > el.textContent.trim().length + 2) continue;
      let role = G.roleOf(el); seen[role] = (seen[role] || 0) + 1; if (seen[role] > 1) role += "#" + seen[role];
      const v = how === "hit" ? G.hit(el) : G.target(el); scrollTo(0, 0);
      out.push({ role, v, r: G.r1(el.getBoundingClientRect()), name: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40) });
    }
    return out;
  }, { sel: CTRL, how });
}
sweepRow({ id: "HIT-01", owner: "W1", closes: ["14", "R01"], sizes: DESK, limit: "hit.cols x hit.rows of the grid reach the control",
  sweep: async (g, st, size) => {
    const all = L("hit.cols") * L("hit.rows"), cs = await controls(g, "hit"), out = [];
    const good = cs.filter((c) => c.v.ok === all);
    out.push(R("HIT-01", st.name, size, "pass", { controls: cs.length, passing: good.map((c) => c.role) }, all + " of " + all));
    for (const c of cs.filter((c) => c.v.ok !== all)) out.push(R("HIT-01", st.name, size, "fail", { ok: c.v.ok, mid: c.v.midBlocked, blockers: c.v.blockers, rect: c.v.rect, name: c.name }, all + " of " + all, { role: c.role, rect: c.r }));
    return out;
  } });
sweepRow({ id: "HIT-02", owner: "W1", ownerFor: [{ match: { scene: "flipped", role: "copy-code" }, owner: "W4-2" }], closes: ["R06", "keep 10"], sizes: DESK, limit: "effective target at least hit.minTarget square",
  sweep: async (g, st, size) => {
    const m = L("hit.minTarget"), cs = await controls(g, "target"), out = [];
    const good = cs.filter((c) => c.v.w >= m && c.v.h >= m);
    out.push(R("HIT-02", st.name, size, "pass", { controls: cs.length, passing: good.map((c) => c.role) }, ">= " + m));
    for (const c of cs.filter((c) => !(c.v.w >= m && c.v.h >= m))) out.push(R("HIT-02", st.name, size, "fail", { w: c.v.w, h: c.v.h, name: c.name }, ">= " + m, { role: c.role, rect: c.r }));
    return out;
  } });

/* ── custody and words, in the sweep ──────────────────────────────── */
const codeHits = (strings) => { const s = strings.join("\n"); return [CODE, ...CODE_PARTS].filter((x) => s.includes(x)); };
sweepRow({ id: "CUST-01", owner: "KEEP", closes: ["keep 10", "T4"], sizes: D1ONLY, scenes: ["give", "mint", "start", "gone", "gone-started"], limit: "the code and its parts nowhere",
  sweep: async (g, st, size) => {
    const out = [], hits = codeHits([...(await g.ev(() => window.__gate.scan())), ...g.console, ...g.net]);
    out.push(R("CUST-01", st.name, size, ok(!hits.length), { hits: hits.length }));
    if (st.name === "mint") {
      const page = await g.load("desk", size, st.q, { wait: "commit" });
      const first = await page.evaluate(async () => { await window.__gate.first; return window.__gate.scan(); });
      const h2 = codeHits([...first, ...g.console]);
      out.push(R("CUST-01", st.name, size, ok(!h2.length), { hits: h2.length }, "", { role: "first-frame" }));
      await g.load("desk", size, st.q);
    }
    return out;
  } });
const CODE_STATES = ["handover", "handover-show", "print", "email", "email-dark", "email-first", "email-images-off", "email-text", "flipped", "flipped-nonames"];
sweepRow({ id: "CUST-02", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, limit: "the code as text only where T4 allows it; never in a title or a live sentence",
  sweep: async (g, st, size) => {
    const v = await g.ev(({ code }) => { const G = window.__gate;
      const painted = G.leaves(document.body).filter((l) => l.r).map((l) => l.text).join("\n"), exp = G.exposed(document.body).join("\n");
      return { painted: painted.split(code).length - 1, exposed: exp.split(code).length - 1, title: document.title.includes(code), live: (window.__gate.q("live") || { textContent: "" }).textContent.includes(code) }; }, { code: CODE });
    const allowed = CODE_STATES.includes(st.name);
    const pass = !v.title && !v.live && (allowed || (v.painted === 0 && v.exposed === 0));
    return [R("CUST-02", st.name, size, ok(pass), { ...v, allowed })];
  } });
sweepRow({ id: "CUST-04", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, limit: "no name and no code in any address or image address, but the couple's own link",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const s = [...window.__gate.addrs]; document.querySelectorAll("[src],[href],[srcset],[poster],[style]").forEach((el) => { ["src", "href", "srcset", "poster"].forEach((a) => el.getAttribute(a) && s.push(el.getAttribute(a))); const st = el.getAttribute("style") || ""; (st.match(/url\([^)]*\)/g) || []).forEach((u) => s.push(u)); }); return s; });
    const strip = v.map((u) => u.split(LINK).join("")), names = WORDS.coupleNames.flatMap((n) => [n, encodeURIComponent(n)]);
    const bad = strip.filter((u) => [CODE, ...CODE_PARTS, ...names].some((x) => u.includes(x)));
    return [R("CUST-04", st.name, size, ok(!bad.length), { addresses: v.length, bad: bad.length })];
  } });
sweepRow({ id: "CUST-05", owner: "KEEP", closes: ["keep 8", "keep 9", "T5"], sizes: D1ONLY, scenes: ["handover-show", ...COUPLE], limit: "no other couple, no venue number; the privacy sentence as locked",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const G = window.__gate, root = st0(); function st0() { return G.q("show-view") || document.body; }
      const attrs = []; root.querySelectorAll("*").forEach((el) => { for (const a of el.attributes) attrs.push(a.value); });
      const p = G.q("priv"); return { text: [...G.exposed(root), ...attrs].join("\n"), priv: p ? p.textContent.trim() : null }; });
    const others = WORDS.otherCouples.filter((n) => v.text.includes(n) || n.split(/\s*&\s*/).some((x) => wordRe(x).test(v.text)));
    const nums = [/\bof 80\b/i, /\bplans? left\b/i, /\bplan \d+/i].filter((re) => re.test(v.text)).map(String);
    const lock = readJSON("copy-lock.json").find((c) => c.id === "privacy").text;
    const privOk = v.priv == null || norm(v.priv) === norm(lock) || norm(v.priv).startsWith(norm(lock));
    return [R("CUST-05", st.name, size, ok(!others.length && !nums.length && privOk), { others, numbers: nums, privacy: privOk })];
  } });
/* the surfaces a person reads or hears (COPY-01 to COPY-03) */
async function surfaces(g) {
  return g.ev(() => { const G = window.__gate; return [document.title, G.visible(document.body), ...G.exposed(document.body), ...G.copies.map((c) => c.text), (G.q("live") || {}).textContent || ""].join("\n"); });
}
sweepRow({ id: "COPY-01", owner: "KEEP", closes: ["words", "T2"], sizes: D1ONLY, limit: "no words.json banned word",
  sweep: async (g, st, size) => { const s = stripAllowed(await surfaces(g)); const hits = WORDS.banned.filter((w) => wordRe(w).test(s)); return [R("COPY-01", st.name, size, ok(!hits.length), { hits })]; } });
sweepRow({ id: "COPY-02", owner: "KEEP", closes: ["words"], sizes: D1ONLY, limit: "no exclamation mark, em dash or en dash",
  sweep: async (g, st, size) => { const s = await surfaces(g); const hits = (s.match(/[!\u2013\u2014]/g) || []); return [R("COPY-02", st.name, size, ok(!hits.length), { hits: [...new Set(hits)] })]; } });
sweepRow({ id: "COPY-03", owner: "KEEP", closes: ["words", "decision 5"], sizes: D1ONLY, limit: "no words.json money word or sum",
  sweep: async (g, st, size) => { const s = stripAllowed(await surfaces(g)); const hits = WORDS.money.filter((w) => wordRe(w).test(s)); const pats = WORDS.moneyPatterns.filter((p) => new RegExp(p, "iu").test(s));
    return [R("COPY-03", st.name, size, ok(!hits.length && !pats.length), { hits, patterns: pats })]; } });
sweepRow({ id: "COPY-04", owner: "W5b", closes: ["13", "decision 5"], sizes: D1ONLY, scenes: ["redeem", "flipped", "email", "print"], limit: "18 months: redeem one, flipped at most one, email none, the sheet none",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const G = window.__gate, s = G.q("sheet"); return { page: (G.visible(document.body).match(/18 months/g) || []).length, sheet: s ? (s.innerText.match(/18 months/g) || []).length : null }; });
    const n = st.name === "print" ? v.sheet : v.page, pass = st.name === "redeem" ? n === 1 : st.name === "flipped" ? n <= 1 : n === 0;
    return [R("COPY-04", st.name, size, ok(pass), { count: n })];
  } });
sweepRow({ id: "COPY-05", owner: "KEEP", ownerFor: [{ match: { clause: "cost-slot" }, owner: "W4-2" }], closes: ["13", "decision 5"], sizes: D1ONLY, scenes: [...COUPLE, "email", "email-text", "print"], limit: "no wording about what the couple pays, shown or hidden; cost-slot empty and hidden",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const G = window.__gate, cs = G.qa("cost-slot"); return { text: G.scan().join("\n"), slots: cs.map((e) => ({ text: e.textContent.trim(), display: G.cs(e).display })) }; });
    const s = stripAllowed(v.text), hits = WORDS.money.filter((w) => wordRe(w).test(s)), pats = WORDS.moneyPatterns.filter((p) => new RegExp(p, "iu").test(s));
    const props = readJSON("proposals.json", []).filter((p) => WORDS.money.some((w) => wordRe(w).test(p.text || "")));
    const out = [R("COPY-05", st.name, size, ok(!hits.length && !pats.length && !props.length), { hits, patterns: pats })];
    if (!SEL["cost-slot"]) { if (/^redeem$|^flipped$/.test(st.name)) out.push(R("COPY-05.cost-slot", st.name, size, "absent", "no role cost-slot")); }
    else if ((SEL["cost-slot"].in || []).includes(st.name)) out.push(R("COPY-05.cost-slot", st.name, size, ok(v.slots.length === 1 && !v.slots[0].text && v.slots[0].display === "none"), { slots: v.slots }));
    return out;
  } });
sweepRow({ id: "COPY-06", owner: "KEEP", closes: ["invented data", "sentence case"], sizes: D1ONLY, limit: "every address, domain, code and mid-sentence capital is in words.json names",
  sweep: async (g, st, size) => {
    const s = (await surfaces(g)).split(LINK).join(" "), found = new Set();
    for (const m of s.matchAll(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g)) found.add(m[0]);
    for (const m of s.replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, " ").matchAll(/\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(ie|com|org|net|io|app)\b/gi)) found.add(m[0]);
    for (const m of s.matchAll(/\b[A-Z0-9]{4,}(-[A-Z0-9]{4,})+\b/g)) if (m[0] !== CODE) found.add(m[0]);
    for (const line of s.split(/\n/)) for (const sent of line.split(/(?<=[.?:·])\s+/)) { const ws = sent.trim().split(/\s+/); ws.slice(1).forEach((w) => { const c = w.replace(/^[("'\u2018\u201c]+|[)"'.,;:?\u2019\u201d]+$/g, ""); if (/^\p{Lu}/u.test(c) && !/^[\p{Lu}0-9'’.\-]+$/u.test(c)) found.add(c); }); }
    /* (a word in capitals throughout is a label set in capitals by CSS, which innerText applies; it is not a capital in a sentence) */
    /* an address or a domain has no case: one set in capitals by CSS is still the listed one */
    const off = [...found].filter((x) => !WORDS.names.includes(x) && !(/[.@]/.test(x) && WORDS.names.includes(x.toLowerCase())));
    return [R("COPY-06", st.name, size, ok(!off.length), { off })];
  } });
sweepRow({ id: "COPY-07", owner: "KEEP", closes: ["mono rule"], sizes: D1ONLY, limit: "Geist Mono never ends a sentence; no segment between middle dots over COPY-07.maxWords words",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => window.__gate.leaves(document.body).filter((l) => l.r && /Geist Mono/.test(l.family)).map((l) => l.text));
    const off = v.filter((t) => /[.?]$/.test(t.trim()) || t.split("·").some((seg) => seg.trim().split(/\s+/).filter(Boolean).length > PL("COPY-07.maxWords")));
    return [R("COPY-07", st.name, size, ok(!off.length), { mono: v.length, off: off.slice(0, 5) })];
  } });
sweepRow({ id: "COPY-08", owner: "KEEP", closes: ["T3"], sizes: D1ONLY, limit: "no dd/dd, no four groups of four digits, the code never regrouped",
  sweep: async (g, st, size) => {
    const s = (await surfaces(g)).split(LINK).join(" "), strip = s.split(CODE).join(" ");
    const bad = [/\d{2}\/\d{2}/.test(s) && "dd/dd", /\d{4}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}/.test(s) && "4x4", CODE_PARTS.some((p) => strip.includes(p)) && "regrouped"].filter(Boolean);
    return [R("COPY-08", st.name, size, ok(!bad.length), { bad })];
  } });
sweepRow({ id: "COPY-09", owner: "KEEP", closes: ["keep 8"], sizes: D1ONLY, limit: "each copy-lock sentence present word for word where declared",
  sweep: async (g, st, size) => {
    const mine = readJSON("copy-lock.json").filter((c) => c.scene === st.name); if (!mine.length) return [];
    const s = norm(await g.ev(() => window.__gate.visible(document.body) + "\n" + window.__gate.exposed(document.body).join("\n")));
    const missing = mine.filter((c) => !s.includes(norm(c.text))).map((c) => c.id);
    return [R("COPY-09", st.name, size, ok(!missing.length), { locked: mine.length, missing })];
  } });
sweepRow({ id: "COPY-10", owner: "KEEP", closes: ["decision 8"], sizes: D1ONLY, limit: "every data-proposal element has a proposed entry and every entry its element",
  sweep: async (g, st, size) => {
    const props = readJSON("proposals.json", []);
    const v = await g.ev(() => [...document.querySelectorAll("[data-proposal]")].map((e) => ({ id: e.getAttribute("data-proposal"), text: e.textContent.trim() })));
    const ex = await g.ev(() => window.__gate.exposed(document.body).join("\n"));
    const orphan = v.filter((e) => !props.some((p) => p.id === e.id && p.status === "proposed"));
    const here = props.filter((p) => p.scene === st.name), unfound = here.filter((p) => (p.spoken ? !norm(ex).includes(norm(p.text)) : !v.some((e) => e.id === p.id && norm(e.text) === norm(p.text))));
    g.proposalsFound = g.proposalsFound || props.map((p) => ({ ...p, found: false }));
    for (const p of here) if (!unfound.includes(p)) g.proposalsFound.find((x) => x.id === p.id).found = true;
    return [R("COPY-10", st.name, size, ok(!orphan.length && !unfound.length), { elements: v.length, orphan: orphan.map((e) => e.id), unfound: unfound.map((p) => p.id) })];
  } });
/* the words of every state, for baseline-copy.json and the report's copy.new and copy.gone */
async function collectCopy(g, st, size) {
  if (size !== SZ.D1) return;
  const t = await g.ev(() => window.__gate.visible(document.body));
  const sents = t.split(/\n+/).flatMap((l) => l.split(/(?<=[.?])\s+(?=\p{Lu})/u)).map(norm).filter((x) => x.length > 1).map((x) => x.split(LINK).join("<link>").split(CODE).join("<code>"));
  g.copyNow = g.copyNow || {}; g.copyNow[st.name] = [...new Set([...(g.copyNow[st.name] || []), ...sents])].sort();
}
sweepRow({ id: "A11Y-03", owner: "W1", closes: ["R10"], sizes: D1ONLY, limit: "one main, holding the h1",
  sweep: async (g, st, size) => { await collectCopy(g, st, size); const v = await g.ev(() => { const m = [...document.querySelectorAll("main")].filter((e) => !window.__gate.hidden(e)), h = [...document.querySelectorAll("h1")].find((e) => !window.__gate.hidden(e)); return { mains: m.length, holds: !!(m[0] && h && m[0].contains(h)) }; });
    return [R("A11Y-03", st.name, size, ok(v.mains === 1 && v.holds), v)]; } });
sweepRow({ id: "A11Y-06", owner: "W1", closes: ["R08"], sizes: D1ONLY, limit: "no exposed text at effective opacity under M2.opacityFloor outside .sr",
  sweep: async (g, st, size) => {
    const v = await g.ev((f) => { const G = window.__gate, out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n; (n = w.nextNode()); ) { const p = n.parentElement; if (!p || !n.textContent.trim() || /^(SCRIPT|STYLE)$/.test(p.tagName) || G.hidden(p) || p.closest(".sr")) continue; if (G.effOpacity(p) < f) out.push(G.roleOf(p) + ": " + n.textContent.trim().slice(0, 20)); } return out; }, PL("M2.opacityFloor"));
    return [R("A11Y-06", st.name, size, ok(!v.length), { faint: v.slice(0, 6) })];
  } });
sweepRow({ id: "KEEP-05", owner: "KEEP", closes: ["keep 5"], sizes: D1ONLY, limit: "envelope and front white, liner and back indigo; every indigo class in indigo.json",
  sweep: async (g, st, size) => {
    const INDIGO = ["#4f46e5", "#6f68ee", "#4338ca", "#6366f1"];
    const v = await g.ev((IND) => { const G = window.__gate, hex = (c) => { const m = String(c).match(/[\d.]+/g); return m ? "#" + m.slice(0, 3).map((x) => Math.round(+x).toString(16).padStart(2, "0")).join("") : ""; };
      const ground = (r) => { const e = G.q(r); return e ? hex(G.cs(e).backgroundColor) + (G.cs(e).backgroundImage !== "none" ? "+img" : "") : null; };
      const cls = new Set(); document.querySelectorAll("body *").forEach((el) => { const c = G.cs(el); const all = [c.backgroundColor, c.color, c.boxShadow, c.backgroundImage, c.fill, c.stroke, c.borderTopColor].join(" ");
        const hits = (all.match(/rgba?\([^)]*\)/g) || []).filter((x) => { const m = x.match(/[\d.]+/g); return (m.length < 4 || +m[3] > 0) && IND.includes(hex(x)); }); if (hits.length && G.painted(el)) cls.add(el.classList[0] ? "." + el.classList[0] : el.tagName.toLowerCase()); });
      return { body: ground("env-body"), front: ground("front"), back: ground("back"), liner: (() => { const e = G.q("liner"); return e ? hex(e instanceof SVGElement ? G.cs(e).fill : G.cs(e).backgroundColor) : null; })(), classes: [...cls].sort() }; }, INDIGO);
    const list = readJSON("indigo.json", null), off = list ? v.classes.filter((c) => !list.includes(c)) : [];
    const white = (x) => x == null || /^#(ffffff|fafafa|f4f4f5)/.test(x), ind = (x) => x == null || INDIGO.some((i) => x.startsWith(i));
    return [R("KEEP-05", st.name, size, ok(white(v.body) && white(v.front) && ind(v.back) && ind(v.liner) && !off.length), { ...v, classes: v.classes.length, off, listed: !!list })];
  } });
sweepRow({ id: "KEEP-06", owner: "KEEP", closes: ["keep 6"], sizes: D1ONLY, scenes: ["give", "mint"], limit: "80 seats: 16, 7 and 57 before; 16, 8 and 56 after; the ring on 24 then 25",
  sweep: async (g, st, size) => {
    const v = await g.ev(() => { const G = window.__gate, s = G.qa("seats"), k = (c) => s.filter((e) => e.classList.contains(c)).length, nx = G.q("seat-next"), nw = G.q("seat-new");
      return { seats: s.length, started: k("is-started"), given: k("is-given") + k("is-failed"), left: k("is-left"), next: nx ? s.indexOf(nx) + 1 : null, isNew: nw ? s.indexOf(nw) + 1 : null }; });
    const lin = await g.ev(() => { const l = window.__gate.q("liner"), sv = l && l.querySelector("svg"); if (!sv || window.__gate.cs(sv).display === "none") return null;
      const f = [...sv.querySelectorAll("rect")].map((r) => r.getAttribute("fill")), cnt = {}; f.forEach((x) => (cnt[x] = (cnt[x] || 0) + 1));
      const odd = f.map((x, i) => [x, i]).filter(([x]) => cnt[x] === 1); return { squares: f.length, lit: odd.length, which: odd.length === 1 ? odd[0][1] + 1 : null }; });
    const out = [];
    /* the shelf where the layout has one; the liner's year wherever an envelope shows it */
    if (v.seats) { const want = st.name === "give" ? PL("KEEP-06.before") : PL("KEEP-06.after");
      out.push(R("KEEP-06", st.name, size, ok(v.seats === PL("KEEP-06.seats") && v.started === want[0] && v.given === want[1] && v.left === want[2] && v.next === want[3]), v, want.join("/"), { role: "seats" })); }
    if (lin) out.push(R("KEEP-06", st.name, size, ok(lin.squares === PL("KEEP-06.seats") && lin.lit === 1 && lin.which === PL("KEEP-06.lit")), lin, "80, one lit: 24", { role: "liner" }));
    return out;
  } });

/* ── VEN: the venue's flow, from ?scene=give with real input ───────── */
async function giveFlow(g, size, names, wedding) {
  const page = await g.load("desk", size, "scene=give");
  if (names != null) await page.fill("#names", names);
  if (wedding != null) await page.fill("#wedding", wedding);
  await page.click(".btn-give");
  await page.evaluate(async () => { await new Promise((r) => requestAnimationFrame(r)); window.__gift.settle(); await new Promise((r) => requestAnimationFrame(r)); });
  return page;
}
def({ id: "VEN-01", section: "VEN", owner: "W5a", closes: ["17", "V1"], sizes: D1ONLY, scenes: ["mint"], limit: "fix-names and take-back are buttons, whole on the hit-map, in the Tab walk; a fix keeps the year, taking back gives the square back",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const page = await giveFlow(g, size, "Orla & Conor");
    /* the hit-map: 30 points across each control, every one answered by the control itself */
    const hit = () => g.ev(() => { const G = window.__gate; return ["fix-names", "take-back"].map((r) => { const e = G.q(r); if (!e) return { role: r, tag: null, hits: 0 }; e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); let n = 0;
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const x = b.left + (b.width * (i + 0.5)) / 6, y = b.top + (b.height * (j + 0.5)) / 5, h = document.elementFromPoint(x, y); if (h && (h === e || e.contains(h))) n++; } return { role: r, tag: e.tagName, hits: n }; }); });
    const h = await hit(); const stops = (await tabWalk(g)).filter((s) => !s.body).map((s) => s.role);
    const left = () => g.ev(() => { const e = document.querySelector(".numeral .sr"); return e ? parseInt(e.textContent, 10) : null; });
    const before = await left();
    await page.evaluate(() => window.__gate.q("fix-names").click()); await page.fill("#names", "Orla & Conor Byrne"); await page.press("#names", "Enter"); await page.evaluate(() => window.__gift.settle());
    const fixed = await g.ev(() => ({ scene: window.__gift.scene, head: (document.querySelector("h1") || {}).textContent || "" })); const afterFix = await left();
    await page.evaluate(() => window.__gate.q("take-back").click()); await page.evaluate(() => document.querySelector('[data-act="take-back-yes"]').click()); await page.evaluate(() => window.__gift.settle());
    const back = await g.ev(() => ({ scene: window.__gift.scene })); const afterBack = await left();
    const num = (x) => x;
    const pass = h.every((x) => x.tag === "BUTTON" && x.hits === 30) && stops.includes("fix-names") && stops.includes("take-back") && fixed.scene === "mint" && /Byrne/.test(fixed.head) && num(afterFix) === num(before) && back.scene === "register" && num(afterBack) === num(before) + 1;
    out.push(R("VEN-01", "mint", size, ok(pass), { hit: h, inWalk: stops.includes("fix-names") && stops.includes("take-back"), year: { before, afterFix, afterBack }, fixed, back })); } return out; } });
def({ id: "VEN-02", section: "VEN", owner: "W5a", closes: ["18", "V3"], sizes: D1ONLY, scenes: ["give"], limit: "a painted dup-note describes #names for a name already in the register",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("desk", size, "scene=give"); const rows = [];
      for (const [n, dup] of [["Clodagh & Marcus", true], ["clodagh and marcus", true], ["Niamh & Ruair\u00ed", true], ["Orla & Conor", false]]) {
        await page.fill("#names", n);
        rows.push(await page.evaluate(() => { const G = window.__gate, i = document.getElementById("names"), ids = (i.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
          const notes = ids.map((id) => document.getElementById(id)).filter((e) => e && G.painted(e)).map((e) => e.textContent.trim()); const d = G.q("dup-note"); return { notes, dup: d ? d.textContent.trim() : null }; }));
        rows[rows.length - 1].want = dup; }
      const pass = rows.every((r) => (r.want ? !!r.dup && r.notes.some((t) => /Clodagh|Niamh/.test(t)) : !r.dup));
      out.push(R("VEN-02", "give", size, ok(pass), rows.map((r) => ({ dup: r.dup, notes: r.notes.length })))); }
    return out; } });
def({ id: "VEN-03", section: "VEN", owner: "W5a", closes: ["19", "V2"], sizes: [SZ.D1], scenes: ["give"], limit: "day first; a wrong date is invalid, said, and holds the form",
  run: async (g) => {
    const page = await g.load("desk", SZ.D1, "scene=give"), seen = [];
    const read = () => page.evaluate(() => { const i = document.getElementById("wedding"), ids = (i.getAttribute("aria-describedby") || "").split(/\s+/), n = ids.map((x) => document.getElementById(x)).find((e) => e);
      const card = document.querySelector('#card [data-f="date"]'); const hint = document.getElementById("how-note");
      return { note: n ? n.textContent.trim() : "", colour: n ? getComputedStyle(n).color : "", plain: hint ? getComputedStyle(hint).color : "", card: card ? card.textContent.trim() : "", invalid: i.getAttribute("aria-invalid") }; });
    const want = [["10/6/28", "10 June 2028"], ["10-06-2028", "10 June 2028"], ["June 10 2028", "10 June 2028"], ["10th of June 2028", "10 June 2028"], ["10 6 2028", "10 June 2028"], ["6/10/28", "6 October 2028"]];
    let pass = true;
    for (const [t, d] of want) { await page.fill("#wedding", t); const v = await read(); seen.push({ typed: t, note: v.note.slice(0, 60), card: v.card }); if (!(v.note.includes(d) && v.card === d)) pass = false; }
    const bad = [];
    for (const t of ["next summer", "10 June 2019"]) { await page.fill("#wedding", t); const v = await read();
      await page.press("#wedding", "Enter"); const after = await page.evaluate(() => ({ scene: window.__gift.scene, focus: document.activeElement && document.activeElement.id }));
      bad.push({ typed: t, note: v.note.slice(0, 60), invalid: v.invalid, differs: v.colour !== v.plain, scene: after.scene, focus: after.focus });
      if (after.scene !== "give") await g.load("desk", SZ.D1, "scene=give"); }
    pass = pass && bad.every((b) => b.invalid === "true" && b.differs && b.scene === "give" && b.focus === "wedding") && bad[0].note !== bad[1].note;
    return [R("VEN-03", "give", SZ.D1, ok(pass), { dates: seen, wrong: bad })];
  } });
def({ id: "VEN-04", section: "VEN", owner: "W4-1", closes: ["20", "V10", "CR-15"], sizes: D1ONLY, scenes: ["give"], limit: "the monogram is never one letter and an ampersand, never S&M",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("desk", size, "scene=give"), grams = [];
      for (const n of ["Aoife", "Siobh\u00e1n-\u00c1ine & Maximilian"]) { await page.fill("#names", n); grams.push(await page.evaluate(() => { const e = window.__gate.q("gram"); return e ? e.textContent.replace(/\s+/g, "") : null; })); }
      out.push(R("VEN-04", "give", size, ok(grams.every((x) => x && !/^\p{L}&$/u.test(x) && x !== "S&M")), { grams })); }
    return out; } });
def({ id: "VEN-05", section: "VEN", owner: "W5a", closes: ["21", "V4"], sizes: D1ONLY, scenes: ["handover"], limit: "done and a way to give another, after the press; done lands on the register or give with focus on the heading",
  run: async (g) => { const out = []; for (const size of D1ONLY) { await g.load("desk", size, ST.handover.q);
    const a = await g.ev(() => { const G = window.__gate, d = G.q("done"), o = G.q("give-another"); return { done: d ? d.tagName : null, another: o ? o.tagName : null, painted: !!(d && G.painted(d) && o && G.painted(o)) }; });
    if (!a.done) { out.push(R("VEN-05", "handover", size, "fail", "no role done")); continue; }
    await pressAt(g, { role: "done" }); await g.ev(() => window.__gift.settle());
    const b = await g.ev(() => { const r = document.querySelector(".reg .rl"); return { scene: window.__gift.scene, focus: document.activeElement && document.activeElement.id === "head", row: r ? r.innerText.replace(/\s+/g, " ").trim() : null }; });
    out.push(R("VEN-05", "handover", size, ok(/^(BUTTON|A)$/.test(a.done) && /^(BUTTON|A)$/.test(a.another) && a.painted && (b.scene === "register" || b.scene === "give") && b.focus && (b.scene !== "register" || /handed over/i.test(b.row || ""))), { ...a, ...b })); } return out; } });
def({ id: "VEN-06", section: "VEN", owner: "W5a", closes: ["22", "CN-05"], sizes: D1ONLY, scenes: ["handover"], limit: "after the press the envelope and its seal are painted, the flap shut, the code in the kit",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, ST.handover.q);
      const v = await g.ev((code) => { const G = window.__gate, f = G.q("flap"), k = G.qa("kit").map((e) => e.innerText).join(" ");
        return { env: !!G.painted(G.q("env-body")), seal: !!G.painted(G.q("seal")), flap: f ? Math.abs(G.rotX(f)) : null, code: k.includes(code) }; }, CODE);
      out.push(R("VEN-06", "handover", size, ok(v.env && v.seal && v.flap != null && v.flap < 1 && v.code), v)); }
    return out; } });
async function yearRead(g) {
  return g.ev(() => { const G = window.__gate, t = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, " ").trim() : null; }, seats = G.qa("seats"), nx = G.q("seat-next");
    return { kicker: t(".kick"), sentence: t(".go .s13") || t(".sticky-go .s13"), numeral: (G.q("numeral") || {}).textContent ? G.q("numeral").textContent.replace(/\s+/g, " ").trim() : null,
      given: t(".year .s13") || t(".ph-year .s13"), next: nx ? seats.indexOf(nx) + 1 : null, cap: t("[data-cap]") }; });
}
def({ id: "VEN-07", section: "VEN", owner: "W5a", closes: ["23", "V5"], sizes: D1ONLY, scenes: ["give"], limit: "the second give reads plan 25 of 80, 55 will be left, 56 left, 24 given, the ring on 25; after it 55 left, 25 named, the ring on 26",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await giveFlow(g, size, "Orla & Conor");
      await page.evaluate(() => window.__gate.q("give-another").click());
      const a = await yearRead(g);
      await page.fill("#names", "Clodagh & Marcus"); await page.click(".btn-give"); await page.evaluate(() => window.__gift.settle());
      const b = await yearRead(g);
      const pass = /Plan 25 of 80/i.test(a.kicker || "") && /55 will be left/.test(a.sentence || "") && /^56/.test(a.numeral || "") && /^24 of 80/.test(a.given || "") && a.next === 25 &&
        /^55/.test(b.numeral || "") && /25/.test(b.cap || "") && b.next === 26;
      out.push(R("VEN-07", "give", size, ok(pass), { second: a, after: b })); }
    return out; } });
def({ id: "VEN-08", section: "VEN", owner: "W5a", closes: ["23", "V16", "keep 6"], sizes: D1ONLY, scenes: ["give", "mint"], limit: "seats, legend, numeral, given line and reg-count agree; reg-count rises by one with a give",
  run: async (g) => { const out = [];
    const figs = () => g.ev(() => { const G = window.__gate, s = G.qa("seats"), k = (c) => s.filter((e) => e.classList.contains(c)).length, num = G.q("numeral"), lg = [...document.querySelectorAll(".lgd .lab")].map((e) => { const nw = e.querySelector("[data-new]"); return (nw || e).textContent.replace(/\s+/g, " ").trim(); }), rc = G.q("reg-count");
      const n = (x) => { const m = String(x || "").match(/\d+/); return m ? +m[0] : null; };
      return { seats: s.length, started: k("is-started"), given: k("is-given") + k("is-failed"), left: k("is-left"), numeral: num ? n(num.querySelector(".sr") ? num.querySelector(".sr").textContent : num.textContent) : null,
        legend: lg.map(n), reg: rc ? n(rc.textContent) : null, givenLine: n((document.querySelector(".year .s13 .fig") || document.querySelector(".ph-year .s13 .fig") || {}).textContent) }; });
    for (const size of D1ONLY) {
      await g.load("desk", size, "scene=give"); const a = await figs();
      const page = await giveFlow(g, size, "Orla & Conor"); const b = await figs();
      await page.evaluate(() => window.__gate.q("give-another").click()); await page.fill("#names", "Clodagh & Marcus"); await page.click(".btn-give"); await page.evaluate(() => window.__gift.settle()); const c = await figs();
      const agree = (f) => !f.seats || (f.seats === PL("KEEP-06.seats") && f.started + f.given + f.left === PL("KEEP-06.seats") && (f.numeral == null || f.numeral === f.left) && (!f.legend.length || (f.legend[0] === f.started && f.legend[1] === f.given && f.legend[2] === f.left)));
      out.push(R("VEN-08", "give", size, ok(agree(a) && agree(b) && agree(c)), { give: a, mint: b, again: c }, "", { role: "figures" }));
      out.push(R("VEN-08", "mint", size, ok(b.reg != null && c.reg === b.reg + 1), { first: b.reg, second: c.reg }, "", { role: "reg-count" }));
    }
    return out; } });
def({ id: "VEN-09", section: "VEN", owner: "W5a", closes: ["24", "V7"], sizes: D1ONLY, scenes: ["handover-show", "handover"], limit: "the show view and a painted call-line hold the address as text",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, ST["handover-show"].q);
      const v = await g.ev(() => window.__gate.visible(window.__gate.q("show-view")).includes("app.signalstudio.ie"));
      out.push(R("VEN-09", "handover-show", size, ok(v), { address: v }));
      await g.load("desk", size, ST.handover.q);
      const c = await g.ev(() => { const e = window.__gate.q("call-line"); return e ? { painted: !!window.__gate.painted(e), has: e.textContent.includes("app.signalstudio.ie") } : null; });
      out.push(R("VEN-09", "handover", size, c ? ok(c.painted && c.has) : "fail", c || "no call-line", "", { role: "call-line" })); }
    return out; } });
def({ id: "VEN-10", section: "VEN", owner: "W5b", closes: ["25", "V8", "CN-09"], sizes: ["print"], scenes: ["print"], limit: "no cut, scissors or corner marks; no crop marks; print-seal painted, square, in outline",
  run: async (g) => { const page = await g.load("print", "794x1123", ST.print.q); await page.emulateMedia({ media: "print" });
    const v = await g.ev(() => { const G = window.__gate, t = G.visible(document.body), ps = G.q("print-seal"), r = ps && G.painted(ps);
      return { words: ["cut", "scissors", "corner marks"].filter((w) => new RegExp("\\b" + w + "\\b", "i").test(t)), crops: [...document.querySelectorAll(".crop")].filter((e) => G.painted(e)).length, seal: r ? { w: r.width, h: r.height } : null }; });
    await page.emulateMedia({ media: null });
    return [R("VEN-10", "print", "print", ok(!v.words.length && !v.crops && v.seal && Math.abs(v.seal.w - v.seal.h) < 1), v)]; } });
def({ id: "VEN-11", section: "VEN", owner: "W1", closes: ["26", "V9"], sizes: DESK, scenes: ["mint", "give"], limit: "seat-new (give: seat-next), seat-next and the numeral wholly in the first screen",
  run: async (g) => { const out = [];
    const read = (first) => g.ev((first) => { const G = window.__gate, r = (role) => { const e = G.q(role); if (!e) return null; const b = e.getBoundingClientRect(); return { top: b.top, bottom: b.bottom }; };
      return { first: r(first), next: r("seat-next"), numeral: r("numeral"), innerHeight }; }, first);
    for (const size of DESK) {
      await g.load("desk", size, ST.mint.q); const m = await read("seat-new");
      const inV = (x) => x && x.top >= 0 && x.bottom <= m.innerHeight;
      out.push(R("VEN-11", "mint", size, m.first || m.next ? ok(inV(m.first) && inV(m.next) && inV(m.numeral)) : "absent", m, "", { rect: m.first ? { left: 0, right: wh(size)[0], ...m.first } : undefined }));
      await g.load("desk", size, ST.give.q); const v = await read("seat-next");
      const vi = (x) => x && x.top >= 0 && x.bottom <= v.innerHeight;
      out.push(R("VEN-11", "give", size, v.next ? ok(vi(v.next) && vi(v.numeral)) : "absent", v));
    }
    return out; } });
def({ id: "VEN-12", section: "VEN", owner: "W5a", closes: ["V11"], sizes: [SZ.D1], scenes: ["handover"], limit: "back from print, the code is painted without a second press",
  run: async (g) => { const page = await g.load("desk", SZ.D1, ST.mint.q);
    await page.evaluate(() => window.__gate.q("press").click()); await page.evaluate(() => window.__gift.settle());
    await page.evaluate(() => document.querySelector('[data-go="print"]').click()); await page.evaluate(() => window.__gift.settle());
    await page.evaluate(() => { const b = document.querySelector('[data-go="handover"]'); if (b) b.click(); }); await page.evaluate(() => window.__gift.settle());
    const v = await g.ev((code) => ({ code: window.__gate.leaves(document.body).some((l) => l.r && l.text.includes(code)), press: !!window.__gate.q("press") }), CODE);
    return [R("VEN-12", "handover", SZ.D1, ok(v.code && !v.press), v)]; } });
def({ id: "VEN-13", section: "VEN", owner: "W5a", closes: ["V13"], sizes: D1ONLY, scenes: ["give", "mint"], limit: "every kind of seat painted has a legend entry; a caption that says ringed has one ringed square",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const sc of ["give", "mint"]) { await g.load("desk", size, ST[sc].q);
      const v = await g.ev(() => { const G = window.__gate, s = G.qa("seats").filter((e) => G.painted(e)), kinds = new Set();
        s.forEach((e) => ["is-started", "is-given", "is-failed", "is-next", "is-left"].forEach((k) => e.classList.contains(k) && kinds.add(k.slice(3))));
        const lg = [...document.querySelectorAll(".lgd .lg")].map((e) => e.innerText.toLowerCase());
        const named = { started: lg.some((t) => /^started/.test(t)), given: lg.some((t) => /not started/.test(t)), left: lg.some((t) => /^left/.test(t)), failed: lg.some((t) => /fail|could not|didn|not delivered/.test(t)), next: lg.some((t) => /next|ring/.test(t)) };
        const ringedCap = /ringed square/i.test(G.visible(document.body)); const ringed = document.querySelectorAll("[data-next-seat], .seat.is-ringed").length;
        return { kinds: [...kinds], unnamed: [...kinds].filter((k) => !named[k]), ringedCap, ringed }; });
      if (!v.kinds.length) continue;
      out.push(R("VEN-13", sc, size, ok(!v.unnamed.length && (!v.ringedCap || v.ringed === 1)), v)); }
    return out; } });
def({ id: "VEN-14", section: "VEN", owner: "W5a", closes: ["V14"], sizes: [SZ.D1], scenes: ["give", "handover"], limit: "the button moves at most VEN-14.movePx under long names; the names sit on one line",
  run: async (g) => { const page = await g.load("desk", SZ.D1, "scene=give"), top = () => page.evaluate(() => document.querySelector(".btn-give").getBoundingClientRect().top);
    await page.fill("#names", "Orla & Conor"); const a = await top(); await page.fill("#names", "Siobh\u00e1n-\u00c1ine & Maximilian"); const b = await top();
    await giveFlow(g, SZ.D1, "Clodagh & Marcus"); await page.evaluate(() => window.__gate.q("press").click()); await page.evaluate(() => window.__gift.settle());
    const lines = await page.evaluate(() => { const h = document.querySelector("h1"), w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode()); ) { const i = n.textContent.indexOf("Clodagh"); if (i >= 0) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, n.textContent.indexOf("Marcus") + 6); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; } } return null; });
    return [R("VEN-14", "give", SZ.D1, ok(Math.abs(b - a) <= PL("VEN-14.movePx")), { from: a, to: b }, "", { role: "button" }), R("VEN-14", "handover", SZ.D1, ok(lines === 1), { lines }, "", { role: "names" })]; } });
def({ id: "VEN-15", section: "VEN", owner: "W5a", closes: ["V12"], sizes: [SZ.D1], scenes: ["mint", "handover", "print"], limit: "no sentence holds Showing them; history at most twice across the three",
  run: async (g) => { let hist = 0, showing = 0;
    for (const sc of ["mint", "handover", "print"]) { await g.load("desk", SZ.D1, ST[sc].q); const t = await g.ev(() => window.__gate.visible(document.body)); hist += (t.match(/\bhistory\b/gi) || []).length; showing += (t.match(/Showing them/g) || []).length; }
    return [R("VEN-15", "mint", SZ.D1, ok(!showing && hist <= PL("VEN-15.historyMax")), { showing, history: hist })]; } });
def({ id: "VEN-16", notBuilt: "W5a for the next-visit state only: written when it lands; the rest is built", section: "VEN", owner: "KEEP", ownerFor: [{ match: { scene: "register-started" }, owner: "W5a" }], closes: ["decision 6", "keep"], sizes: D1ONLY, scenes: ["mint", "handover"], limit: "the new line reads Not started; a Started line has a day and no clock time",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const sc of ["mint", "handover"]) { await g.load("desk", size, ST[sc].q);
      const v = await g.ev(() => { const G = window.__gate, r = G.q("row-new"), lines = G.visible(document.body).split(/\n/).filter((l) => /^Started\b/.test(l.trim())); return { row: r ? G.visible(r).replace(/\s+/g, " ") : null, started: lines }; });
      const pass = (v.row == null || /Not started/.test(v.row)) && v.started.every((l) => !/\b\d{1,2}:\d{2}\b/.test(l) && /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|today|yesterday|\d{1,2} \w{3})/i.test(l));
      out.push(R("VEN-16", sc, size, ok(pass), v)); }
    if (!ST["register-started"]) out.push(R("VEN-16", "register-started", SZ.D1, "absent", "the next-visit state is not built"));
    else { await g.load("desk", SZ.D1, ST["register-started"].q);
      const v = await g.ev(() => { const st = [...document.querySelectorAll(".reg .rl .st")].map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((t) => /^Started\b/.test(t)); return { started: st, top: (document.querySelector(".topbar .lab") || {}).textContent || "" }; });
      out.push(R("VEN-16", "register-started", SZ.D1, ok(v.started.length > 0 && v.started.every((l) => !/\b\d{1,2}:\d{2}\b/.test(l) && /\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun|today|yesterday|\d{1,2} \w{3})/i.test(l))), v)); }
    return out; } });

/* ── moments: the log is the clock (M8), real time is the witness (M7), M6 steps ── */
const TRIG = {
  press: (G) => G.q("press").click(), show: (G) => G.q("show").click(), close: (G) => G.q("close").click(),
  replay: () => window.__gift.replay(), turn: () => window.__gift.turn(), start: (G) => G.q("start").click(),
  /* the opening: open() once W2 lands it; on the baseline the legacy arrival by replay() (4.9). Every opening trigger is this one */
  opening: () => (window.__gift && typeof window.__gift.open === "function" ? window.__gift.open() : window.__gift.replay()),
  print: () => document.querySelector('[data-go="print"]').click(), copy: (G) => G.q("copy-code").click(),
  initial: () => { const n = document.getElementById("names"); n.value = "Aoife & Conor"; n.dispatchEvent(new Event("input", { bubbles: true })); },
};
const MOMENTS = {
  mint: { q: ST.mint.q, wait: true }, press: { q: ST.mint.q, trigger: TRIG.press }, show: { q: ST.handover.q, trigger: TRIG.show },
  close: { q: ST["handover-show"].q, trigger: TRIG.close }, opening: { q: SEALED.q, trigger: TRIG.opening }, turn: { q: ST.redeem.q, trigger: TRIG.turn },
  reverse: { q: ST.redeem.q, trigger: TRIG.turn, again: { at: PL("MOT-09.secondMs"), trigger: TRIG.turn } }, start: { q: ST.redeem.q, trigger: TRIG.start },
  print: { q: ST.handover.q, trigger: TRIG.print }, gone: { q: ST.gone.q, trigger: TRIG.replay }, copy: { q: ST.handover.q, trigger: TRIG.copy, tail: L("budget.copyRevertAtMs") + L("budget.copyRevertFadeMs") },
  email: { q: ST.email.q, wait: true }, initial: { q: ST.give.q, trigger: TRIG.initial },
};
const STEPPED_NINE = ["mint", "opening", "turn", "start", "print", "gone", "email", "press", "show"];
/* one real-time run of a moment from its trigger, with no input: every animate call, every rate change, the addresses */
async function witness(g, size, name, ctx) {
  g.wit = g.wit || {}; const key = (ctx || "desk") + size + name; if (g.wit[key]) return g.wit[key];
  const m = MOMENTS[name], page = await g.load(ctx || "desk", size, m.q, m.wait ? { wait: "commit" } : {});
  const v = await page.evaluate(async ({ trigger, wait, again, tail, past }) => {
    const G = window.__gate; let i0 = G.anims.length; const r0 = G.rates.length, a0 = G.addrs.length;
    if (wait) { await G.first; i0 = 0; } else eval("(" + trigger + ")")(G);
    const t0 = G.anims[i0] ? G.anims[i0].t : performance.now(), tr = performance.now();
    if (again) setTimeout(() => eval("(" + again.trigger + ")")(G), again.at);
    const total = G.total(G.since(i0));
    const lv = total > 0 || tail ? await G.live(() => 0, Math.max(total, tail || 0, again ? again.at + G.lim("wait.leaveMs") : 0) + past) : { rows: [1], late: 0 };
    return { late: lv.late / lv.rows.length, trig: Math.round(tr - t0), addrs: G.addrs.slice(a0).map((h, i) => [h.replace(/^.*\?/, "?"), Math.round(G.addrT[a0 + i] - tr)]),
      anims: G.since(i0).map((a) => ({ t: Math.round((a.t - t0) * 10) / 10, role: G.roleOf(a.el), pseudo: a.pseudo, d: a.d, delay: a.delay, easing: a.easing, fill: a.fill, iterations: a.iterations,
        kf: a.kf, offsets: a.offsets, kfEasings: a.kfEasings, id: a.id, props: a.props, first: a.vals[0], last: a.vals[a.vals.length - 1], rate: a.anim.playbackRate })),
      rates: G.rates.slice(r0).map((r) => ({ ...r, t: Math.round(r.t - t0) })) };
  }, { trigger: m.trigger ? m.trigger.toString() : null, wait: !!m.wait, again: m.again ? { at: m.again.at, trigger: m.again.trigger.toString() } : null, tail: m.tail || 0, past: PL("G0-06.pastMs") });
  v.total = v.anims.reduce((x, a) => Math.max(x, a.delay + a.d), 0);
  if (v.late > PL("M7.lateShare")) v.busy = true;
  g.wit[key] = v; return v;
}
/* the stepped series of a moment (M6), one per size, kept for every row that reads it */
async function series(g, size, name, probe, ctx) {
  /* the key holds the probe: two probes of one moment are two series (END-07.start reads the seals, P.start the paper) */
  g.ser = g.ser || {}; const key = (ctx || "desk") + size + name + "|" + probe.toString(); if (g.ser[key]) return g.ser[key];
  const m = MOMENTS[name], page = await g.load(ctx || "desk", size, m.q, m.wait ? { wait: "commit" } : {});
  const v = await stepMoment(page, { trigger: m.trigger, wait: m.wait, probe, step: L("sampleMs") });
  g.ser[key] = v; return v;
}
const P = {
  mint: (G) => { const b = G.q("env-body"), f = G.q("fly"), s = G.q("seal"), fl = G.q("flap"), sn = G.q("seat-new"); const rb = b && b.getBoundingClientRect(), rf = f && f.getBoundingClientRect(), pf = f && G.painted(f), sr = s && s.getBoundingClientRect(), ns = sn && sn.getBoundingClientRect();
    return { b: rb && [rb.left, rb.top, rb.width, rb.height], f: rf && [rf.left + rf.width / 2, rf.top + rf.height / 2, rf.width], fp: !!pf, flap: fl ? G.rotX(fl) : null, ss: s ? G.scale(s) : null,
      sc: sr && [sr.left + sr.width / 2, sr.top + sr.height / 2], nc: ns && [ns.left + ns.width / 2, ns.top + ns.height / 2] }; },
  turn: (G) => { const t = G.q("turner"); return { a: t ? G.rotY(t) : null }; },
  start: (G) => { const p = G.q("paper"); if (!p) return { p: null }; const m = G.mx(p), r = p.getBoundingClientRect(); return { sx: Math.hypot(m.a, m.b), sy: Math.hypot(m.c, m.d), p: [r.left, r.top, r.width, r.height], pp: !!G.painted(p) }; },
  print: (G) => { const s = G.q("sheet-box"); if (!s) return { p: null }; const r = s.getBoundingClientRect(); return { p: [r.left, r.top, r.width, r.height] }; },
  opening: (G, t, arg) => {
    const ob = G.q("object"), parts = G.parts(ob), out = []; const ctl = [...document.querySelectorAll(arg)].filter((e) => !(ob && ob.contains(e))).map((e) => G.painted(e)).filter(Boolean);
    const lv = G.leaves(document.body).filter((l) => l.r && !(ob && ob.contains(l.el))).map((l) => l.r).concat(ctl);
    let gap = Infinity, pair = null; for (const p of parts) for (const r of lv) { const dx = Math.max(r.left - p.r.right, p.r.left - r.right, 0), dy = Math.max(r.top - p.r.bottom, p.r.top - r.bottom, 0);
      const d = dx || dy ? Math.hypot(dx, dy) : -Math.min(p.r.right - r.left, r.right - p.r.left, p.r.bottom - r.top, r.bottom - p.r.top); if (d < gap) { gap = d; pair = p.role; } }
    const seals = G.qa("seal-any").map((e) => [e, G.painted(e)]).filter((x) => x[1]).map(([e, r]) => ({ w: r.width, h: r.height, clip: G.cs(e).clipPath !== "none", whole: e.classList.contains("is-w") || e.classList.contains("su-seal") }));
    const area = (role) => { const e = G.q(role); const r = e && G.painted(e); return r ? r.width * r.height : 0; };
    const u = G.union(parts); const bb = (role) => { const e = G.q(role); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; };
    const sw = G.q("seal"); const h = G.q("head");
    let wg = Infinity; const ws = G.qa("words").map((e) => G.painted(e)).filter(Boolean); for (const p of parts) for (const r of ws) { const dx = Math.max(r.left - p.r.right, p.r.left - r.right, 0), dy = Math.max(r.top - p.r.bottom, p.r.top - r.bottom, 0); wg = Math.min(wg, dx || dy ? Math.hypot(dx, dy) : -1); }
    /* OPEN-09: each painted part's unclamped box against its clip box; the worst overshoot and the part */
    let cut = null; for (const p of parts) { const cb = G.clipBox(ob); const o = { top: cb.top - p.b.top, left: cb.left - p.b.left, right: p.b.right - cb.right };
      const worst = Math.max(o.top, o.left, o.right); if (!cut || worst > cut.by) cut = { by: worst, role: p.role, side: o.top >= o.left && o.top >= o.right ? "top" : o.left >= o.right ? "left" : "right", box: [p.b.left, p.b.top, p.b.right, p.b.bottom], clip: [cb.left, cb.top, cb.right, cb.bottom] }; }
    return { gap: gap === Infinity ? null : gap, wg: wg === Infinity ? null : wg, pair, seals, la: area("liner"), fa: area("flap"), ba: area("env-body"), u: u && [u.left, u.top, u.right, u.bottom], flap: G.q("flap") ? G.rotX(G.q("flap")) : null,
      body: bb("env-body"), card: bb("card"), seal: bb("seal"), liner: bb("liner"), sealT: sw ? (() => { const r = sw.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 10) / 10).join(","); })() : null, head: h ? G.effOpacity(h) : null, cut, W: innerWidth, H: innerHeight };
  },
};
const peakSpeed = (rows, pick, step) => { let peak = 0, at = null; for (let i = step; i < rows.length; i += step) { const a = pick(rows[i - step][1]), b = pick(rows[i][1]); if (!a || !b) continue; const v = dist(a, b) / ((rows[i][0] - rows[i - step][0]) / 1000); if (v > peak) { peak = v; at = [rows[i - step][0], rows[i][0]]; } } return { peak, at }; };
const largeLimit = (box, dir) => { const len = Math.abs(dir[0]) * box[2] + Math.abs(dir[1]) * box[3]; return Math.min(L("speed.large.lengthsPerS") * len, L("speed.large.capPxPerS")); };
function l1(rows, pick) {
  /* L1 at 10 ms (judged) and the critic's 20 ms (reported) */
  let worst = 0, peak10 = 0, lim = Infinity, at = null;
  for (let i = 1; i < rows.length; i++) { const a = pick(rows[i - 1][1]), b = pick(rows[i][1]); if (!a || !b) continue; const d = dist(a, b); if (!d) continue;
    const v = d / ((rows[i][0] - rows[i - 1][0]) / 1000), l = largeLimit(b, [(b[0] - a[0]) / d, (b[1] - a[1]) / d]); if (v > peak10) { peak10 = v; at = rows[i - 1][0]; } if (v / l > worst) { worst = v / l; lim = l; } }
  const p20 = peakSpeed(rows.filter((r) => r[0] % 20 === 0), pick, 1);
  return { peak10, peak20: p20.peak, at20: p20.at, at, limit: lim === Infinity ? null : lim, worstShare: worst };
}
function story(rows, val) {
  const xs = rows.map((r) => val(r[1])).filter((x) => x != null); if (xs.length < 3) return null;
  const a = xs[0], b = xs[xs.length - 1], ch = b - a; if (Math.abs(ch) < 1e-6) return { constant: true };
  const tAt = (f) => { for (let i = 0; i < rows.length; i++) { const x = val(rows[i][1]); if (x != null && (x - a) / ch >= f) return rows[i][0]; } return null; };
  const sp = []; for (let i = 1; i < rows.length; i++) { const p = val(rows[i - 1][1]), q = val(rows[i][1]); if (p != null && q != null) sp.push((q - p) / ((rows[i][0] - rows[i - 1][0]) / 1000)); }
  const peak = Math.max(...sp.map(Math.abs)); let step = 0, flips = 0;
  for (let i = 1; i < sp.length; i++) { step = Math.max(step, Math.abs(sp[i] - sp[i - 1])); if (Math.sign(sp[i]) !== Math.sign(sp[i - 1]) && Math.abs(sp[i]) > L("story.signFlipFloorShare") * peak && Math.abs(sp[i - 1]) > L("story.signFlipFloorShare") * peak) flips++; }
  return { t10to90: tAt(0.9) - tAt(0.1), stepShare: step / peak, flips, peak };
}
const storyPass = (s, turn) => s && !s.constant && s.t10to90 >= L("story.min10to90Ms") && (turn ? true : s.stepShare <= L("story.maxStepShareOfPeak")) && s.flips === 0;

def({ id: "G0-06", section: "MOT", owner: "KEEP", closes: ["protects M6"], sizes: D1ONLY, scenes: STEPPED_NINE, limit: "every call of a stepped moment within G0-06.withinMs of its first; later only by lateStarts",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const name of STEPPED_NINE) { const w = await witness(g, size, name);
      const late = w.anims.filter((a) => a.t > PL("G0-06.withinMs")).map((a) => a.role + "@" + Math.round(a.t)).filter((x) => !L("lateStarts").some((ls) => ls.after === name));
      out.push(w.busy ? R("G0-06", name, size, "not-run", { why: "machine busy", late: w.late }) : R("G0-06", name, size, w.anims.length ? ok(!late.length) : "error", { calls: w.anims.length, late }));
    } return out; } });
const legacyForm = (a) => a.kf > 2 && !/^path:/.test(a.id) && !(a.kf === 3 && a.first === a.last);
def({ id: "MOT-15", section: "MOT", owner: "KEEP", ownerFor: [{ match: { clause: "legacy", scene: "email" }, owner: "W5b" }, { match: { clause: "legacy" }, owner: "W3" }], closes: ["keep 10", "decision 3"],
  sizes: D1ONLY, scenes: Object.keys(MOMENTS), limit: "the section 9 ladder; one of two curves; no keyframe easing; iterations 1; more than two keyframes only in forms a to c; every rate change in limits.rate",
  run: async (g) => {
    const out = [], src = (g.text.match(/var LADDER = \[([^\]]*)\]/) || [])[1], lad = src ? src.split(",").map(Number) : null;
    out.push(R("MOT-15", "file", "file", ok(lad && JSON.stringify(lad) === JSON.stringify(LOCKV.ladder)), { ladder: lad }, "", { role: "LADDER" }));
    const curves = [(g.text.match(/EASE = "([^"]+)"/) || [])[1], (g.text.match(/TRAVEL = "([^"]+)"/) || [])[1]].filter(Boolean);
    const allowed = hasKey("paths.allowed") ? L("paths.allowed") : [];
    for (const size of D1ONLY) for (const name of Object.keys(MOMENTS)) { const w = await witness(g, size, name);
      const bad = [];
      for (const a of w.anims) { const tag = a.role + (a.pseudo || "") + "@" + Math.round(a.t);
        if (!LOCKV.ladder.includes(a.d)) bad.push(tag + " d " + a.d);
        if (PL("MOT-15.wholeMoment").includes(a.d) && (a.delay !== 0 || a.d !== w.total)) bad.push(tag + " whole-moment " + a.d);
        if (a.kfEasings.some((e) => e !== "linear")) bad.push(tag + " keyframe easing");
        if (a.iterations !== 1) bad.push(tag + " iterations");
        const formA = /^path:/.test(a.id) && allowed.includes(a.id.slice(5)), formB = a.kf === 3 && a.first === a.last, formC = !/^path:/.test(a.id) && L("sampled").includes(a.role);
        if (a.kf > 2 && !(formA || formB || formC)) bad.push(tag + " kf " + a.kf);
        if (!curves.includes(a.easing) && !(a.easing === "linear" && (formA || formC))) bad.push(tag + " easing " + a.easing);
      }
      if (!w.anims.length) { for (const c of ["MOT-15", "MOT-15.kf", "MOT-15.legacy", "MOT-15.rate"]) out.push(R(c, name, size, "error", "nothing to measure: the moment logged no animation")); continue; }
      out.push(R("MOT-15", name, size, ok(!bad.length), { calls: w.anims.length, bad: bad.slice(0, 6) }));
      out.push(R("MOT-15.kf", name, size, ok(!bad.some((b) => / kf /.test(b))), { many: w.anims.filter((a) => a.kf > 2).map((a) => a.role + ":" + a.kf) }));
      const legacy = w.anims.filter(legacyForm).map((a) => a.role);
      out.push(R("MOT-15.legacy", name, size, ok(!legacy.length), { legacy: [...new Set(legacy)] }));
      const offRate = w.rates.filter((r) => !L("rate").some((e) => e.how === r.how && e.roles.includes(r.role)));
      out.push(R("MOT-15.rate", name, size, ok(!offRate.length), { rates: w.rates.length, off: offRate.map((r) => r.how + ":" + r.role) }));
    }
    return out; } });
const BUDGET_LINES = [
  ["initial", "initial", "budget.initialMs"], ["press", "press", "budget.pressMaxMs"], ["copy", "copy", "budget.copyCheckMs"], ["show", "show-open", "budget.showOpenMs"],
  ["close", "show-close", "budget.showCloseMs"], ["print", "print", "budget.printMs"], ["turn", "turn", null], ["start", "start", "budget.startMaxMs"], ["gone", "gone", "budget.goneMs"], ["email", "email", "budget.emailMs"]];
def({ id: "MOT-16", section: "MOT", owner: "KEEP", ownerFor: [{ match: { clause: "press" }, owner: "W5a" }], closes: ["decision 3", "brief section 9"], sizes: D1ONLY, scenes: BUDGET_LINES.map((b) => b[0]),
  limit: "each line of the brief's section 9 table against its budget key",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const [name, line, key] of BUDGET_LINES) { const w = await witness(g, size, name);
      const first = w.anims.filter((a) => a.t <= PL("G0-06.withinMs")), tot = first.reduce((x, a) => Math.max(x, a.delay + a.d), 0), rate = w.rates.length ? Math.abs(w.rates[w.rates.length - 1].value) : 1;
      let pass, value = { total: tot, effective: tot / (rate || 1) }, limit;
      if (line === "turn") { const tr = first.filter((a) => a.role === "turner"); pass = tr.length > 0 && tr.every((a) => a.d >= L("budget.turnMinMs") && a.d <= L("budget.turnMaxMs") && a.easing === TRAVEL_CURVE(g)); value.turner = tr.map((a) => a.d); limit = L("budget.turnMinMs") + " to " + L("budget.turnMaxMs") + " on travel"; }
      else if (line === "press") { const kit = first.filter((a) => a.role === "kit"); pass = tot <= L(key) && kit.every((a) => a.d <= L("budget.kitLandMs")); value.kit = kit.map((a) => a.d); limit = "<= " + L(key); }
      else if (line === "copy") { const rev = w.anims.filter((a) => a.t > PL("G0-06.withinMs")); const at = rev.length ? rev[0].t - w.trig : null;
        pass = tot <= L(key) && rev.length > 0 && Math.abs(at - L("budget.copyRevertAtMs")) <= TOL.real && rev.every((a) => a.d <= L("budget.copyRevertFadeMs")); value.revertAt = at; value.revert = rev.map((a) => a.d); limit = "check <= " + L(key) + ", revert at " + L("budget.copyRevertAtMs") + " over " + L("budget.copyRevertFadeMs"); }
      else if (line === "email") { pass = tot <= L(key) && w.anims.every((a) => a.t <= PL("G0-06.withinMs")); limit = "<= " + L(key) + ", once"; }
      else { pass = tot <= L(key); limit = "<= " + L(key); }
      if (!w.anims.length) out.push(R(line === "press" ? "MOT-16.press" : "MOT-16", name, size, "error", "nothing to measure: no animation logged", limit, line === "press" ? {} : { role: line }));
      else out.push(R(line === "press" ? "MOT-16.press" : "MOT-16", name, size, ok(pass), value, limit, line === "press" ? {} : { role: line }));
    }
    return out; } });
function TRAVEL_CURVE(g) { return (g.text.match(/TRAVEL = "([^"]+)"/) || [])[1]; }
const noAnims = (id, scene, size, w) => (w.anims.length ? null : R(id, scene, size, "error", "nothing to measure: the moment logged no animation"));
const onlyOT = (w) => [...new Set(w.anims.flatMap((a) => a.props.filter((p) => p !== "opacity" && p !== "transform").map((p) => p + "@" + a.role)))];
def({ id: "MOT-17", section: "MOT", owner: "W1", closes: ["R07", "MO-14"], sizes: D1ONLY, scenes: Object.keys(MOMENTS).filter((m) => m !== "mint"), limit: "only opacity and transform animate",
  run: async (g) => { const out = []; for (const size of D1ONLY) for (const name of Object.keys(MOMENTS).filter((m) => m !== "mint")) { const w = await witness(g, size, name), ge = noAnims("MOT-17", name, size, w); if (ge) { out.push(ge); continue; } const off = onlyOT(w); out.push(R("MOT-17", name, size, ok(!off.length), { off })); } return out; } });
def({ id: "MOT-18", section: "MOT", owner: "W3", closes: ["R07", "MO-14"], sizes: D1ONLY, scenes: ["mint"], limit: "only opacity and transform animate",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const w = await witness(g, size, "mint"), ge = noAnims("MOT-18", "mint", size, w); if (ge) { out.push(ge); continue; } const off = onlyOT(w); out.push(R("MOT-18", "mint", size, ok(!off.length), { off })); } return out; } });
def({ id: "MOT-12", section: "MOT", owner: "KEEP", closes: ["keep 7"], sizes: D1ONLY, scenes: ["start"], limit: "start at most budget.startMaxMs; scene=start in the address within budget.navigateMs",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const w = await witness(g, size, "start"); const ge = noAnims("MOT-12", "start", size, w); if (ge) { out.push(ge); continue; } const ad = w.addrs.find((a) => /scene=start/.test(a[0]));
    out.push(R("MOT-12", "start", size, ok(w.total <= L("budget.startMaxMs") && ad && ad[1] <= L("budget.navigateMs")), { total: w.total, addressAt: ad ? ad[1] : null })); } return out; } });
def({ id: "MOT-05", section: "MOT", owner: "W3", closes: ["R04", "decision 3"], sizes: D1ONLY, scenes: ["mint"], limit: "the mint at most budget.venueMaxMs",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const w = await witness(g, size, "mint"); const ge = noAnims("MOT-05", "mint", size, w); if (ge) { out.push(ge); continue; } const lim = L("budget.venueMaxMs");
    out.push(R("MOT-05", "mint", size, ok(w.total <= lim), { total: w.total }, "<= " + lim)); } return out; } });
def({ id: "MOT-01", section: "MOT", owner: "W3", closes: ["15", "MO-02"], sizes: DESK, scenes: ["mint", "print", "start"], limit: "peak10 of each large part at most its L1 limit (speed.large)",
  run: async (g) => { const out = [];
    /* the hand-off's sheet is judged by its centre (W3 section 7: a growing sheet is judged by L4, MOT-10); the box keeps its size for the limit */
    const jobs = [...DESK.map((s) => [s, "mint", P.mint, (v) => v.b, "env-body"]), ...D1ONLY.map((s) => [s, "print", P.print, (v) => v.p, "sheet-box"]), ...D1ONLY.map((s) => [s, "start", P.start, (v) => v.p && [v.p[0] + v.p[2] / 2, v.p[1] + v.p[3] / 2, v.p[2], v.p[3]], "paper"])];
    for (const [size, name, probe, pick, role] of jobs) { const sr = await series(g, size, name, probe); const ge = guard("MOT-01", name, size, sr.rows, pick, { role }); if (ge) { out.push(ge); continue; }
      const v = l1(sr.rows, pick); const zp = zeroPeak("MOT-01", name, size, v.peak10, role, { role }); if (zp) { out.push(zp); continue; }
      out.push(R("MOT-01", name, size, ok(v.worstShare <= 1), v, "<= " + Math.round(v.limit), { role, at: v.at, moment: name })); }
    /* the witness: one real-time sample of the rise at D1, judged as a clause of the D1 mint result: within
       MOT-01.witnessShare of the stepped peak, or the D1 mint result fails. A busy machine makes that result not-run */
    const page = await g.load("desk", SZ.D1, ST.mint.q, { wait: "commit" });
    const lv = await liveMoment(page, { wait: true, ms: PL("MOT-01.witnessMs"), probe: (G) => { const b = G.q("env-body"); const r = b && b.getBoundingClientRect(); return r ? [r.left, r.top] : null; } });
    const wv = peakSpeed(lv.rows.map((r) => [r[0], r[1]]), (x) => x, 1).peak, st = out.find((r) => r.scene === "mint" && r.size === SZ.D1 && r.status !== "error");
    g.witness["MOT-01"] = { real: Math.round(wv), stepped: st && st.value.peak10, late: lv.late / lv.rows.length };
    if (st) {
      const within = Math.abs(wv - st.value.peak10) <= PL("MOT-01.witnessShare") * st.value.peak10;
      st.value.witness = { real: wv, within, late: Math.round((lv.late / lv.rows.length) * 100) / 100 }; st.limit += "; witness within " + PL("MOT-01.witnessShare");
      /* a busy machine never hides a fail: only a pass waits on the witness */
      if (lv.late / lv.rows.length > PL("M7.lateShare")) { if (st.status === "pass") { st.status = "not-run"; st.value.why = "machine busy for the witness"; } }
      else if (!within) st.status = "fail";
    }
    return out; } });
def({ id: "MOT-02", section: "MOT", owner: "W3", closes: ["16", "MO-03"], sizes: [SZ.D1], scenes: ["mint"], limit: "speed.small; flight 10 to 90 per cent at least flight.min10to90Ms; leaves the seat by flight.movedByMs; hands over within flight.handoverPx",
  run: async (g) => { const sr = await series(g, SZ.D1, "mint", P.mint); const ge = guard("MOT-02", "mint", SZ.D1, sr.rows, (v) => v.b); if (ge) return [ge];
    const rows = sr.rows.filter((r) => r[1].fp && r[1].f);
    if (rows.length < 3) return [R("MOT-02", "mint", SZ.D1, "absent", "no flight painted")];
    const gf = guard("MOT-02", "mint", SZ.D1, rows, (v) => v.f.slice(0, 2)); if (gf) return [gf];
    const pick = (v) => v.f; let peak = 0, perFrame = 0;
    for (let i = 1; i < rows.length; i++) { const d = dist(pick(rows[i][1]), pick(rows[i - 1][1])), dt = rows[i][0] - rows[i - 1][0]; peak = Math.max(peak, d / (dt / 1000)); perFrame = Math.max(perFrame, (d / dt) * 16.7 / rows[i][1].f[2]); }
    const p20 = peakSpeed(rows.filter((r) => r[0] % 20 === 0), pick, 1).peak;
    const c0 = rows[0][1].f, cN = rows[rows.length - 1][1].f, tot = dist(c0, cN); const tAt = (fr) => (rows.find((r) => dist(r[1].f, c0) >= fr * tot) || [null])[0];
    const moved = rows.find((r) => dist(r[1].f, c0) > L("flight.movedPx")); const restMs = moved ? moved[0] - rows[0][0] : null;
    const seat = sr.rows[0][1].nc, last = sr.rows[sr.rows.length - 1][1].sc;
    const firstOff = seat ? dist(c0, seat) : null, handOff = last ? dist(cN, last) : null;
    const t1090 = tAt(0.9) - tAt(0.1), min = L("flight.min10to90Ms"); const zp = zeroPeak("MOT-02", "mint", SZ.D1, peak, "fly"); if (zp) return [zp];
    const v = { peak10: peak, peak20: p20, perFrameOfWidth: perFrame, t10to90: t1090, restMs, firstOff, handOff };
    return [R("MOT-02", "mint", SZ.D1, ok(peak <= L("speed.small.capPxPerS") && perFrame <= L("speed.small.perFrameOfWidth") && t1090 >= min && restMs != null && restMs <= L("flight.movedByMs") && firstOff != null && firstOff <= PL("MOT-02.firstPx") && handOff != null && handOff <= L("flight.handoverPx")), v, "", { at: rows[0][0], moment: "mint" })];
  } });
def({ id: "MOT-03", section: "MOT", owner: "W1", closes: ["26", "MO-05"], sizes: DESK, scenes: ["mint"], limit: "the flight exists and paints",
  run: async (g) => { const out = []; for (const size of DESK) { const sr = await series(g, size, "mint", P.mint); const n = sr.rows.filter((r) => r[1].fp).length; out.push(R("MOT-03", "mint", size, ok(n > 0), { paintedSamples: n })); } return out; } });
def({ id: "MOT-04", section: "MOT", owner: "W3", closes: ["idea E"], sizes: D1ONLY, scenes: ["mint"], limit: "the wave: the envelope, the nearest squares, the ring, the numeral, the register line, in order, the last within wave.lastWithinMs",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const sr = await series(g, size, "mint", P.mint), w = await witness(g, size, "mint");
      /* contact as KEEP-01 reads it: the frame the seal is smallest */
      let min = Infinity, contact = null; for (const r of sr.rows) if (r[1].ss != null && r[1].ss < min - 1e-9) { min = r[1].ss; contact = r[0]; }
      const first = (f) => { const l = w.anims.filter(f); return l.length ? Math.min(...l.map((a) => a.delay)) : null; };
      const b = { envelope: first((a) => a.role === ".o-arr" && a.props.includes("transform")), near: first((a) => a.role === "seat-near" && a.props.includes("transform")),
        ring: first((a) => a.role === "seat-next" && a.pseudo === "::after"), numeral: first((a) => a.role === ".dg" || a.role === "roll" || a.role === "span"), line: first((a) => a.role === "row-new") };
      if (b.near == null) { out.push(R("MOT-04", "mint", size, "absent", "no square but the ringed one moves")); continue; }
      const vals = [b.envelope, b.near, b.ring, b.numeral, b.line], inOrder = vals.every((x, i) => x != null && (i === 0 || x >= vals[i - 1]));
      const last = Math.max(...vals.filter((x) => x != null));
      out.push(R("MOT-04", "mint", size, ok(inOrder && contact != null && last - contact <= L("wave.lastWithinMs")), { ...b, contact, last })); }
    return out; } });
def({ id: "MOT-20", section: "MOT", owner: "W3", closes: ["15", "MO-01"], sizes: D1ONLY, scenes: ["mint"], limit: "the mint's flap at most hinge.maxDegPerS",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const sr = await series(g, size, "mint", P.mint); let pk = 0;
    for (let i = 1; i < sr.rows.length; i++) { const a = sr.rows[i - 1][1].flap, b = sr.rows[i][1].flap; if (a != null && b != null) pk = Math.max(pk, Math.abs(b - a) / ((sr.rows[i][0] - sr.rows[i - 1][0]) / 1000)); }
    out.push(R("MOT-20", "mint", size, pk ? ok(pk <= L("hinge.maxDegPerS")) : "error", { peak: pk }, "<= " + L("hinge.maxDegPerS"))); } return out; } });
def({ id: "MOT-07", section: "MOT", owner: "W3", closes: ["28", "MO-04"], sizes: D1ONLY, scenes: ["turn"], limit: "turn.maxDegPerS; neighbouring velocities within turn.maxStepDegPerS",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const sr = await series(g, size, "turn", P.turn); const v = speeds(sr.rows, (b, a) => Math.abs(b.a - a.a));
    if (!v.length || constant(sr.rows.map((r) => r[1].a))) { out.push(R("MOT-07", "turn", size, "error", "the turn never moved")); continue; }
    const peak = Math.max(...v.map((x) => x[1])); let step = 0, at = null; for (let i = 1; i < v.length; i++) { const s = Math.abs(v[i][1] - v[i - 1][1]); if (s > step) { step = s; at = v[i][0]; } }
    out.push(R("MOT-07", "turn", size, ok(peak <= L("turn.maxDegPerS") && step <= L("turn.maxStepDegPerS")), { peak, peakAt: v.find((x) => x[1] === peak)[0], step, stepAt: at })); } return out; } });
def({ id: "MOT-19", section: "MOT", owner: "W3", closes: ["15", "MO-02"], sizes: D1ONLY, scenes: ["mint", "turn", "start", "print"], limit: "story moves: 10 to 90 per cent in at least story.min10to90Ms; step share at most story.maxStepShareOfPeak (the turn: turn.maxStepDegPerS); no sign flip",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const [name, probe, val, role] of [["mint", P.mint, (v) => v.b && v.b[1], "env-body"], ["turn", P.turn, (v) => v.a, "turner"], ["start", P.start, (v) => v.sy, "paper"], ["print", P.print, (v) => v.p && v.p[1], "sheet-box"]]) {
      const sr = await series(g, size, name, probe); const s = story(sr.rows, val);
      if (!s || s.constant) { out.push(R("MOT-19", name, size, "error", "nothing moved", "", { role })); continue; }
      if (name === "turn") { const v = speeds(sr.rows, (b, a) => Math.abs(b.a - a.a)); let st = 0; for (let i = 1; i < v.length; i++) st = Math.max(st, Math.abs(v[i][1] - v[i - 1][1])); s.stepDeg = st; }
      out.push(R("MOT-19", name, size, ok(storyPass(s, name === "turn") && (name !== "turn" || s.stepDeg <= L("turn.maxStepDegPerS"))), s, "", { role })); }
    return out; } });
def({ id: "MOT-10", section: "MOT", owner: "W3", closes: ["7", "MO-08"], sizes: D1ONLY, scenes: ["start"], limit: "the paper keeps its proportion within sheet.aspectTolerance, grows at most sheet.maxGrowthPerFrame; no blank frame",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const sr = await series(g, size, "start", P.start); const ge = guard("MOT-10", "start", size, sr.rows, (v) => (v.p ? [v.sx, v.sy, v.p] : null)); if (ge) { out.push(ge); continue; } const rows = sr.rows.filter((r) => r[1].p);
      let asp = 0, grow = 0; for (let i = 0; i < rows.length; i++) { const v = rows[i][1]; asp = Math.max(asp, Math.abs(v.sx / v.sy - 1)); if (i) { const g0 = rows[i - 1][1].p[2] * rows[i - 1][1].p[3], g1 = v.p[2] * v.p[3]; grow = Math.max(grow, (Math.sqrt(g1 / g0) - 1) * 16.7 / (rows[i][0] - rows[i - 1][0])); } }
      /* the pixels, stepped every MOT-10.everyMs */
      const page = await g.load("desk", size, ST.redeem.q); const [gw, gh] = PL("MOT-10.grid"), blank = [];
      await page.evaluate((t) => { eval("(" + t + ")")(window.__gate); }, TRIG.start.toString()); /* the trigger is the start role, as TRIG.start */
      for (let t = 0; t < sr.end - L("sampleMs"); t += PL("MOT-10.everyMs")) { await page.evaluate((t) => window.__gift.at(t), t);
        const one = await g.px({ x: 0, y: 0, width: wh(size)[0], height: wh(size)[1] }, (d, a) => { const s = new Set(); for (let j = 0; j < a[1]; j++) for (let i = 0; i < a[0]; i++) { const x = Math.floor(((i + 0.5) * d.width) / a[0]), y = Math.floor(((j + 0.5) * d.height) / a[1]), k = (y * d.width + x) * 4; s.add(d.data[k] + "," + d.data[k + 1] + "," + d.data[k + 2]); } return s.size === 1; }, [gw, gh]);
        if (one) blank.push(t); }
      out.push(R("MOT-10", "start", size, ok(asp <= L("sheet.aspectTolerance") && grow <= L("sheet.maxGrowthPerFrame") && !blank.length), { aspect: asp, growthPerFrame: grow, blankMs: blank, scaleEnd: rows.length ? [rows[rows.length - 1][1].sx, rows[rows.length - 1][1].sy] : null })); }
    return out; } });
/* real input, with a live sampler started before it in the page; times are counted from the input event itself */
async function liveAround(page, probe, ms, act) {
  await page.evaluate(({ probe, ms }) => { const G = window.__gate; G.inT = null; G.clT = null; const on = () => { if (G.inT == null) G.inT = performance.now(); };
    ["pointerdown", "keydown"].forEach((t) => addEventListener(t, on, { capture: true, once: true }));
    /* the click that a pointer's release makes: the turn begins there, not at the pointer's press */
    addEventListener("click", () => { if (G.clT == null) G.clT = performance.now(); }, { capture: true, once: true });
    const pr = eval("(" + probe + ")"); G.t00 = performance.now(); window.__live = G.live((t) => pr(G, t), ms); }, { probe: probe.toString(), ms });
  await act();
  return page.evaluate(async () => { const r = await window.__live; const G = window.__gate; return { ...r, inT: G.inT == null ? null : G.inT - G.t00, clT: G.clT == null ? null : G.clT - G.t00 }; });
}
const at = (rows, t, f) => { let best = null; for (const r of rows) if (r[0] <= t) best = r; return best ? f(best[1]) : null; };
def({ id: "MOT-08", section: "MOT", owner: "W3", closes: ["28", "MO-04"], sizes: D1ONLY, scenes: ["redeem"], limit: "at least turn.minDegAt100 at 100 ms; a press answer of turn.pressScale within turn.pressWithinMs, by pointer and by Enter",
  run: async (g) => { const out = [];
    const probe = (G) => { const t = G.q("turner"), l = G.q("lift"); let k = 1; for (let e = l; e && e !== G.q("object"); e = e.parentElement) k *= G.scale(e); return [t ? G.rotY(t) : null, k]; };
    for (const size of D1ONLY) for (const how of ["pointer", "enter"]) {
      const page = await g.load("desk", size, ST.redeem.q); const b = await page.evaluate(() => { const r = window.__gate.q("turn-btn").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const lv = await liveAround(page, probe, PL("MOT-08.windowMs"), async () => { if (how === "pointer") { await page.mouse.move(b[0], b[1]); await page.mouse.down(); await page.waitForTimeout(PL("MOT-08.atMs")[0]); await page.mouse.up(); } else { await page.evaluate(() => window.__gate.q("turn-btn").focus()); await page.keyboard.press("Enter"); } });
      if (lv.inT == null || lv.late / lv.rows.length > PL("M7.lateShare")) { out.push(R("MOT-08", "redeem", size, "not-run", { why: lv.inT == null ? "no input seen" : "machine busy" }, "", { role: how })); continue; }
      const rows = lv.rows.map((r) => [r[0] - lv.inT, r[1]]).filter((r) => r[0] >= 0);
      const ge = guard("MOT-08", "redeem", size, rows, (v) => v[0], { role: how }); if (ge) { out.push(ge); continue; }
      /* the press answer is timed from the input; the angle from the click that starts the turn (for a pointer, its release after the hold) */
      const t0 = lv.clT != null ? lv.clT : lv.inT, turnRows = lv.rows.map((r) => [r[0] - t0, r[1]]).filter((r) => r[0] >= 0);
      const deg100 = at(turnRows, PL("MOT-08.atMs")[1], (v) => v[0]), minScale = Math.min(...rows.filter((r) => r[0] <= L("turn.pressWithinMs")).map((r) => r[1][1]));
      out.push(R("MOT-08", "redeem", size, ok(deg100 >= L("turn.minDegAt100") && minScale <= L("turn.pressScale")), { deg100, deg80: at(turnRows, PL("MOT-08.atMs")[0], (v) => v[0]), minScale, clickAfterInputMs: lv.clT != null ? Math.round(lv.clT - lv.inT) : null }, "", { role: how })); }
    return out; } });
def({ id: "MOT-09", section: "MOT", owner: "W3", closes: ["MO-10"], sizes: D1ONLY, scenes: ["redeem"], limit: "a reversal at most turn.reverseMaxDegPerS, neighbouring frames within turn.reverseMaxStepDegPerS; .rate: only the rates of limits.rate",
  run: async (g) => { const page = await g.load("desk", SZ.D1, ST.redeem.q);
    const v = await page.evaluate(async ({ second, win }) => { const G = window.__gate; window.__gift.turn(); const lead = G.lim("MOT-09.leadMs"); await new Promise((r) => setTimeout(r, second - lead)); const r0 = G.rates.length;
      /* the frames read begin just before the second press, so the step across the reversal itself is measured */
      setTimeout(() => window.__gift.turn(), lead);
      const lv = await G.live(() => { const t = G.q("turner"); return t ? G.rotY(t) : 0; }, win + lead); return { ...lv, rates: G.rates.slice(r0) }; }, { second: PL("MOT-09.secondMs"), win: PL("MOT-09.windowMs") });
    const ge = guard("MOT-09", "redeem", SZ.D1, v.rows, (x) => x);
    const busy = v.late / v.rows.length > PL("M7.lateShare"), sp = speeds(v.rows, (b, a) => b - a);
    const peak = Math.max(...sp.map((x) => Math.abs(x[1]))); let step = 0; for (let i = 1; i < sp.length; i++) step = Math.max(step, Math.abs(sp[i][1] - sp[i - 1][1]));
    const off = v.rates.filter((r) => !L("rate").some((e) => e.how === r.how && e.roles.includes(r.role)));
    return [ge ? ge : busy ? R("MOT-09", "redeem", SZ.D1, "not-run", { why: "machine busy" }) : R("MOT-09", "redeem", SZ.D1, ok(peak <= L("turn.reverseMaxDegPerS") && step <= L("turn.reverseMaxStepDegPerS")), { peak, step, first: sp.slice(0, 3).map((x) => Math.round(x[1])) }),
      /* J22: the second press no longer calls reverse(), so no rate change is logged; any that is must be one limits.rate allows */
      R("MOT-09.rate", "redeem", SZ.D1, ok(!off.length), { rates: v.rates.map((r) => r.how + ":" + r.role), off: off.length })];
  } });
def({ id: "MOT-11", section: "MOT", owner: "W1", closes: ["7", "R09"], sizes: D1ONLY, scenes: ["start"], limit: "200 ms after start: leaving inert and hidden, no duplicate id, one h1, focus not inside leaving",
  run: async (g) => { const page = await g.load("desk", SZ.D1, ST.redeem.q); await clickRole(g, "start"); await page.waitForTimeout(PL("MOT-11.atMs"));
    const v = await page.evaluate(() => { const G = window.__gate, l = G.q("leaving"), ids = [...document.querySelectorAll("[id]")].map((e) => e.id), dup = ids.filter((x, i) => ids.indexOf(x) !== i);
      return { leaving: !!l, inert: l ? l.hasAttribute("inert") : null, hidden: l ? l.getAttribute("aria-hidden") === "true" : null, dup: [...new Set(dup)], h1: G.h1s(), focusInside: !!(l && l.contains(document.activeElement)) }; });
    return [R("MOT-11", "start", SZ.D1, v.leaving ? ok(v.inert && v.hidden && !v.dup.length && v.h1 === 1 && !v.focusInside) : ok(!v.dup.length && v.h1 === 1), v)]; } });
def({ id: "MOT-13", section: "MOT", owner: "W3", closes: ["MO-13"], sizes: D1ONLY, scenes: ["handover"], limit: "the show view's contents at least MOT-13.minOpacity at 80 ms",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const page = await g.load("desk", size, ST.handover.q);
    const v = await page.evaluate(async () => { const G = window.__gate; G.q("show").click(); const lv = await G.live(() => { const e = G.q("show-in"); return e ? G.effOpacity(e) : null; }, G.lim("MOT-13.windowMs")); return lv; });
    const o80 = at(v.rows, PL("MOT-13.atMs"), (x) => x); out.push(R("MOT-13", "handover", size, v.late / v.rows.length > PL("M7.lateShare") ? "not-run" : ok(o80 >= PL("MOT-13.minOpacity")), { at80: o80 })); } return out; } });
def({ id: "MOT-14", section: "MOT", owner: "KEEP", closes: ["keep 7"], sizes: D1ONLY, scenes: ["mint"], limit: "after a real press kit-first is whole on the hit-map and holds focus at once",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const page = await g.load("desk", size, ST.mint.q); await clickRole(g, "press");
    const v = await page.evaluate(() => { const G = window.__gate, k = G.q("kit-first"); return k ? { hit: G.hit(k, true).ok, focus: document.activeElement === k } : null; });
    out.push(v ? R("MOT-14", "mint", size, ok(v.hit === L("hit.cols") * L("hit.rows") && v.focus), v) : R("MOT-14", "mint", size, "absent", "no kit-first")); } return out; } });

/* ── KEEP rows of the motion ───────────────────────────────────────── */
def({ id: "KEEP-01", section: "KEEP", owner: "KEEP", closes: ["keep 1"], sizes: D1ONLY, scenes: ["mint"], limit: "the seal's press, the give, the ring, the roll and the line begin inside contact.windowMs; none of the last four more than contact.leadMs before contact",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const sr = await series(g, size, "mint", P.mint), w = await witness(g, size, "mint");
      let min = Infinity, contact = null; for (const r of sr.rows) if (r[1].ss != null && r[1].ss < min - 1e-9) { min = r[1].ss; contact = r[0]; }
      const first = (f) => { const l = w.anims.filter(f); return l.length ? Math.min(...l.map((a) => a.delay)) : null; };
      const b = { press: first((a) => a.role === "seal" && a.props.includes("transform")), give: first((a) => a.role === ".o-arr" && a.props.includes("transform")),
        ring: first((a) => a.role === "seat-next" && a.pseudo === "::after"), roll: first((a) => a.props.includes("transform") && a.role !== "seal" && w.anims.indexOf(a) >= 0 && a.role === "?roll"), line: first((a) => a.role === "row-new") };
      b.roll = first((a) => a.role === ".dg" || a.role === "roll" || a.role === "span") ?? b.roll;
      const vals = Object.values(b);
      const pass = vals.every((x) => x != null) && Math.max(...vals) - Math.min(...vals) <= L("contact.windowMs") && [b.give, b.ring, b.roll, b.line].every((x) => x >= contact - L("contact.leadMs"));
      out.push(R("KEEP-01", "mint", size, ok(pass), { ...b, contact })); }
    return out; } });
def({ id: "KEEP-04", section: "KEEP", owner: "KEEP", closes: ["keep 4"], sizes: D1ONLY, scenes: ["redeem"], limit: "a real 3D turn onto indigo that reverses",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const sr = await series(g, size, "turn", P.turn); const w = await witness(g, size, "turn"); const d = (w.anims.find((a) => a.role === "turner") || {}).d;
      const mid = at(sr.rows, d / 2, (v) => v.a);
      let page = await g.load("desk", size, ST.redeem.q); await page.evaluate(() => window.__gift.turn()); await page.evaluate(() => window.__gift.settle());
      const after = await page.evaluate(() => { const G = window.__gate, o = G.q("object"), b = G.q("back"); return { face: o.getAttribute("data-face"), ground: getComputedStyle(b).backgroundColor }; });
      page = await g.load("desk", size, ST.redeem.q);
      const rev = await page.evaluate(async (ms) => { const G = window.__gate, t = G.q("turner"); window.__gift.turn(); await new Promise((r) => setTimeout(r, ms)); const a1 = G.rotY(t); window.__gift.turn();
        await new Promise((r) => setTimeout(r, G.lim("KEEP-04.readMs")[0])); const a2 = G.rotY(t); await new Promise((r) => setTimeout(r, G.lim("KEEP-04.readMs")[1])); return { a1, a2, face: G.q("object").getAttribute("data-face"), pressed: G.q("turn-btn").getAttribute("aria-pressed") }; }, PL("MOT-09.secondMs"));
      const pass = mid >= PL("KEEP-04.midDeg")[0] && mid <= PL("KEEP-04.midDeg")[1] && after.face === "back" && hexOf(after.ground) === "#4f46e5" && rev.a2 < rev.a1 && rev.face === "front" && rev.pressed === "false";
      out.push(R("KEEP-04", "redeem", size, ok(pass), { mid, after: { face: after.face, ground: hexOf(after.ground) }, reverse: rev })); }
    return out; } });
def({ id: "KEEP-07", section: "KEEP", owner: "KEEP", closes: ["keep 7"], sizes: D1ONLY, scenes: ["mint"], limit: "nothing makes the venue wait",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const all = L("hit.cols") * L("hit.rows");
      let page = await g.load("desk", size, ST.mint.q, { wait: "commit" });
      const a = await page.evaluate(async (ms) => { const G = window.__gate; await G.first; const t0 = performance.now(); await new Promise((r) => requestAnimationFrame(r)); const at = performance.now() - t0;
        const p = G.hit(G.q("press"), false), ga = G.hit(G.q("give-another"), false); const dis = [...document.querySelectorAll("button, a, input")].filter((e) => e.disabled || e.closest("[inert]")).length; return { press: p.ok, another: ga.ok, at: Math.round(at * 10) / 10, disabled: dis }; }, 0);
      page = await g.load("desk", size, ST.mint.q, { wait: "commit" });
      await page.evaluate(async () => { await window.__gate.first; });
      await page.waitForTimeout(PL("KEEP-07.clickAtMs"));
      const pc = await page.evaluate(() => { const G = window.__gate, r = G.q("press").getBoundingClientRect(); G.a0 = G.addrs.length; G.tp = performance.now(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await page.mouse.click(pc[0], pc[1]); await page.waitForTimeout(PL("KEEP-07.handoverWithinMs") + PL("KEEP-07.hitWithinMs"));
      /* the press reaches handover by the address (replaceState), not by a scene change */
      const reached = await page.evaluate(() => { const G = window.__gate, i = G.addrs.slice(G.a0).findIndex((h) => /scene=handover/.test(h)); return i >= 0 ? Math.round(G.addrT[G.a0 + i] - G.tp) : null; });
      const stills = {};
      for (const how of ["key", "wheel", "tab"]) { page = await g.load("desk", size, ST.mint.q, { wait: "commit" }); await page.evaluate(async () => { await window.__gate.first; });
        await page.waitForTimeout(PL("KEEP-07.inputAtMs")); if (how === "key") await page.keyboard.press("x"); else if (how === "wheel") await page.mouse.wheel(0, 10); else await page.keyboard.press("Tab");
        await page.waitForTimeout(L("budget.interruptMs")); stills[how] = await page.evaluate(() => document.getAnimations().filter((x) => x.playState === "running").length); }
      const pass = a.press === all && a.another === all && a.at <= PL("KEEP-07.hitWithinMs") && reached != null && reached <= PL("KEEP-07.handoverWithinMs") && !a.disabled && stills.key === 0 && stills.wheel === 0 && stills.tab > 0;
      out.push(R("KEEP-07", "mint", size, ok(pass), { ...a, reachedMs: reached, running: stills })); }
    return out; } });

/* ── OPEN: the couple's opening. On the baseline the legacy arrival, driven by replay() (4.9) ── */
const hasOpen = async (g) => g.ev(() => !!(window.__gift && typeof window.__gift.open === "function"));
const PHASE = { sealed: "waiting", opening: "under-way", open: "done" };
async function opening(g, size, ctx) {
  await g.load(ctx || "desk", size, SEALED.q);
  const open = await hasOpen(g); g.legacy.opening = open ? "open" : "replay";
  return series(g, size, "opening", P.opening, ctx);
}
def({ id: "OPEN-01", section: "OPEN", owner: "W2", closes: ["2", "decision 1"], sizes: D1ONLY, scenes: ["redeem"], limit: "sealed for opening.sealedForMs: flap under 1 degree, seal painted, phase waiting; then nothing running",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("desk", size, SEALED.q, { settle: false });
      /* times are from navigation (performance.now's origin), as the critic's 770 is; the watch runs to opening.sealedForMs from load */
      const v = await page.evaluate(async (ms) => { const G = window.__gate, f = G.q("flap"), s = G.q("seal"); let moved = null, gone = null; if (!f || !s) return null;
        while (performance.now() < ms) { const a = Math.abs(G.rotX(f)); if (moved == null && a >= 1) moved = Math.round(performance.now()); if (gone == null && !G.painted(s)) gone = Math.round(performance.now()); await new Promise((r) => requestAnimationFrame(r)); }
        const arrival = G.total(G.anims);
        return { flapMovesAtMs: moved, sealGoneAtMs: gone, phase: window.__gift.openState === undefined ? "absent" : window.__gift.openState, arrivalMs: arrival,
          runningAfter: document.getAnimations().filter((a) => a.playState === "running").length }; }, L("opening.sealedForMs"));
      if (!v) { out.push(R("OPEN-01", "redeem", size, "absent", "no flap or seal")); continue; }
      out.push(R("OPEN-01", "redeem", size, ok(v.flapMovesAtMs == null && v.sealGoneAtMs == null && PHASE[v.phase] === "waiting" && v.runningAfter === 0), v, "sealed to " + L("opening.sealedForMs") + " ms; nothing running after the arrival")); }
    return out; } });
def({ id: "OPEN-02", section: "OPEN", owner: "W2", closes: ["2", "CN-01"], sizes: D1ONLY, scenes: ["redeem"], limit: "open-btn: a named button, whole on the hit-map, a target, Enter and Space open it",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, SEALED.q);
      const v = await g.ev(() => { const G = window.__gate, e = G.q("open-btn"); if (!e) return null;
        const lab = e.getAttribute("aria-label") || (e.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => { const t = id && document.getElementById(id); return t ? t.textContent.trim() : ""; }).join(" ").trim() || [...(e.labels || [])].map((l) => l.textContent.trim()).join(" ").trim() || e.textContent.trim();
        const hit = G.hit(e, true), tg = G.target(e, true); scrollTo(0, 0); return { tag: e.tagName, type: e.getAttribute("type"), name: lab, hit: hit.ok, of: hit.of, target: tg }; });
      if (!v) { out.push(R("OPEN-02", "redeem", size, "absent", "no role open-btn")); continue; }
      const keys = {};
      for (const key of ["Enter", "Space"]) { await g.load("desk", size, SEALED.q);
        keys[key] = await g.ev(async (key) => { const G = window.__gate; G.q("open-btn").focus(); return key; }, key);
        await g.cur.page.keyboard.press(key === "Space" ? " " : "Enter");
        await g.cur.page.waitForTimeout(PL("wait.readMs"));
        keys[key] = await g.ev(() => { const moving = window.__gift.openState; window.__gift.settle(); return { during: moving, after: window.__gift.openState }; }); }
      const all = L("hit.cols") * L("hit.rows"), min = L("hit.minTarget");
      const pass = v.tag === "BUTTON" && !!v.name && v.hit === all && v.target.w >= min && v.target.h >= min && ["Enter", "Space"].every((k) => PHASE[keys[k].after] === "done" && PHASE[keys[k].during] !== "waiting");
      out.push(R("OPEN-02", "redeem", size, ok(pass), { tag: v.tag, name: v.name, hit: v.hit + " of " + all, target: v.target, enter: keys.Enter, space: keys.Space }, "a named button; " + all + " of " + all + "; at least " + min + " by " + min + "; Enter and Space reach done")); }
    return out; } });
def({ id: "OPEN-03", section: "OPEN", owner: "W2", closes: ["2", "C-04"], sizes: D1ONLY, scenes: ["redeem"], limit: "a tap or click on the seal while waiting never turns the card or cuts the envelope away",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("desk", size, SEALED.q, { settle: false });
      /* the baseline has no waiting state: the critic's tap was 450 ms into the arrival */
      await page.waitForTimeout(PL("OPEN-03.tapAtMs"));
      const c = await page.evaluate(() => { const r = window.__gate.painted(window.__gate.q("seal")) || window.__gate.q("seal").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      await page.mouse.click(c[0], c[1]);
      await page.waitForTimeout(PL("OPEN-03.readMs"));
      const a = await page.evaluate(() => ({ face: window.__gate.q("object").getAttribute("data-face"), env: !!window.__gate.painted(window.__gate.q("env-body")) }));
      await page.evaluate(() => window.__gift.settle()); const b = await page.evaluate(() => window.__gate.q("object").getAttribute("data-face"));
      out.push(R("OPEN-03", "redeem", size, ok(a.face === "front" && a.env && b === "front"), { at150: a, settled: b }, "", { role: "click" })); }
    return out; } });
def({ id: "OPEN-04", section: "OPEN", owner: "W2", closes: ["4", "C-03", "MO-06", "CN-08"], sizes: DESK, scenes: ["redeem"], limit: "no part of the object within opening.clearancePx of a text or a control at any t",
  run: async (g) => { const out = [], crit = PL("OPEN-04.critic"); for (const size of DESK) { const s = await opening(g, size); const ge = guard("OPEN-04", "redeem", size, s.rows, openPick); if (ge) { out.push(ge); continue; }
    const bad = s.rows.filter((r) => r[1].gap != null && r[1].gap < L("opening.clearancePx"));
    const topAt = (t, k) => at(s.rows, t, (v) => (v[k] ? v[k][1] : null));
    out.push(R("OPEN-04", "redeem", size, ok(!bad.length), { firstMs: bad.length ? bad[0][0] : null, worst: bad.length ? Math.min(...bad.map((r) => r[1].gap)) : null, part: bad.length ? bad[0][1].pair : null, samples: s.rows.length,
      linerTop: topAt(crit.linerAtMs, "liner"), cardTop: topAt(crit.cardAtMs, "card") }, "", { at: bad.length ? bad[0][0] : null, moment: "opening" })); } return out; } });
def({ id: "OPEN-05", section: "OPEN", owner: "W2", ownerFor: [{ match: { scene: "gone-started" }, owner: "W4-1" }], closes: ["3", "8", "CN-02", "CR-13", "decision 2"], sizes: D1ONLY, scenes: ["redeem", "gone-started", "start", "mint", "handover-show"], limit: "exactly one painted seal, unclipped, within OPEN-05.squareShare of square",
  run: async (g) => { const out = [], sq = (x) => x.w > 0 && Math.abs(x.w - x.h) / Math.max(x.w, x.h) <= PL("OPEN-05.squareShare");
    for (const size of D1ONLY) { const s = await opening(g, size); const ge = guard("OPEN-05", "redeem", size, s.rows, openPick); if (ge) out.push(ge); else { /* frames where nothing of the envelope and no seal is painted (the fade-in's first frame, the opened page) have no seal to judge */
      const bad = s.rows.filter((r) => (r[1].ba > 0 || r[1].seals.length) && !(r[1].seals.length === 1 && !r[1].seals[0].clip && sq(r[1].seals[0])));
      out.push(R("OPEN-05", "redeem", size, ok(!bad.length), { firstMs: bad.length ? bad[0][0] : null, seals: bad.length ? bad[0][1].seals.length : 1, clipped: bad.length ? bad[0][1].seals.filter((x) => x.clip).length : 0 }, "", { at: bad.length ? bad[0][0] : null, moment: "opening" })); }
      for (const st of ["gone-started", "start", "mint", "handover-show"]) { await g.load("desk", size, ST[st].q);
        const v = await g.ev(() => window.__gate.qa("seal-any").map((e) => [e, window.__gate.painted(e)]).filter((x) => x[1]).map(([e, r]) => ({ w: r.width, h: r.height, clip: getComputedStyle(e).clipPath !== "none" })));
        /* the started dead end shows the seal's bed and no seal (W4 4.4, OBJ-30): zero seals holds there; one, if painted, is judged */
        const one = v.length === 1 && !v[0].clip && sq(v[0]);
        out.push(R("OPEN-05", st, size, ok(st === "gone-started" ? v.length === 0 || one : one), { seals: v.length, clipped: v.filter((x) => x.clip).length })); } }
    return out; } });
def({ id: "OPEN-06", section: "OPEN", owner: "W2", closes: ["3", "MO-01"], sizes: D1ONLY, scenes: ["redeem"], limit: ".flap: 20 to 160 degrees in at least opening.flapMinMs; .lift: between opening.liftMinMs and opening.liftMaxMs, one whole seal throughout",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const s = await opening(g, size), rows = s.rows; const ge = guard("OPEN-06.flap", "redeem", size, rows, (v) => v.flap); if (ge) { out.push(ge, { ...ge, id: "OPEN-06.lift" }); continue; } const ang = (r) => Math.abs(r[1].flap || 0);
      const tFirst = (deg) => (rows.find((r) => ang(r) > deg) || [null])[0];
      const flap20to160 = tFirst(160) - tFirst(20), flap5to96 = tFirst(96) - tFirst(5);
      const t0 = rows[0][1].sealT, liftStart = (rows.find((r) => r[1].sealT !== t0) || [null])[0], lift = liftStart == null || tFirst(5) == null ? null : tFirst(5) - liftStart;
      const whole = rows.filter((r) => r[0] >= (liftStart || 0) && r[0] <= (tFirst(5) || 0)).every((r) => r[1].seals.length === 1 && r[1].seals[0].whole && !r[1].seals[0].clip);
      /* the critic's real-time figure, reported for reproduce only */
      const page = await g.load("desk", size, SEALED.q);
      const lv = await page.evaluate(async ({ trig, ms }) => { const G = window.__gate; eval("(" + trig + ")")(G); return G.live(() => { const f = G.q("flap"); return f ? Math.abs(G.rotX(f)) : 0; }, ms); }, { trig: TRIG.opening.toString(), ms: PL("OPEN-06.windowMs") });
      const rt = (deg) => (lv.rows.find((r) => r[1] > deg) || [null])[0]; const real = rt(96) != null && rt(5) != null ? rt(96) - rt(5) : null;
      g.witness["OPEN-06." + size] = { real, firstMove: rt(1), late: lv.late / lv.rows.length };
      out.push(R("OPEN-06.flap", "redeem", size, ok(flap20to160 >= L("opening.flapMinMs")), { flap20to160Ms: flap20to160, flap5to96Ms: flap5to96, flap5to96MsReal: real, firstMoveMsReal: rt(1) }, ">= " + L("opening.flapMinMs")));
      out.push(R("OPEN-06.lift", "redeem", size, ok(lift != null && lift >= L("opening.liftMinMs") && lift <= L("opening.liftMaxMs") && whole), { liftMs: lift, whole }, L("opening.liftMinMs") + " to " + L("opening.liftMaxMs"))); }
    return out; } });
def({ id: "OPEN-07", section: "OPEN", owner: "W2", closes: ["2", "MO-07", "review section 5 item 2"], sizes: D1ONLY, scenes: ["redeem"], limit: "a wheel, a key or a press on bare ground does not change the opening; start navigates within budget.navigateMs",
  run: async (g) => { const out = [], size = SZ.D1, res = {};
    for (const how of ["wheel", "key", "ground", "start"]) { const page = await g.load("desk", size, SEALED.q);
      await page.evaluate((trig) => { window.__gate.a0 = window.__gate.addrs.length; eval("(" + trig + ")")(window.__gate); window.__gate.tr = performance.now(); }, TRIG.opening.toString());
      await page.waitForTimeout(PL("OPEN-07.atMs"));
      if (how === "wheel") await page.mouse.wheel(0, 10); else if (how === "key") await page.keyboard.press("x"); else if (how === "ground") await page.mouse.click(4, 4);
      else { const c = await page.evaluate(() => { const r = window.__gate.q("start").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await page.evaluate(() => { window.__gate.tp = performance.now(); }); await page.mouse.click(c[0], c[1]); }
      await page.waitForTimeout(PL("OPEN-07.readMs"));
      res[how] = await page.evaluate(() => { const G = window.__gate; const i = G.addrs.slice(G.a0).findIndex((h) => /scene=start/.test(h));
        return { running: document.getAnimations().filter((a) => a.playState === "running").length, env: !!G.painted(G.q("env-body")), face: (G.q("object") || { getAttribute: () => null }).getAttribute("data-face"), phase: window.__gift.openState === undefined ? "absent" : window.__gift.openState, startAt: i >= 0 ? Math.round(G.addrT[G.a0 + i] - G.tp) : null }; }); }
    const three = ["wheel", "key", "ground"].every((h) => res[h].running > 0 && res[h].env && res[h].face === "front" && PHASE[res[h].phase] === "under-way");
    out.push(R("OPEN-07", "redeem", size, ok(three), { wheel: res.wheel, key: res.key, ground: res.ground }, "", { role: "input" }));
    out.push(R("OPEN-07", "redeem", size, ok(res.start.startAt != null && res.start.startAt <= L("budget.navigateMs")), { startAt: res.start.startAt }, "<= " + L("budget.navigateMs"), { role: "start" }));
    return out; } });
def({ id: "OPEN-08", section: "OPEN", owner: "W2", closes: ["4", "MO-11", "CN-11"], sizes: D1ONLY, scenes: ["redeem"], limit: "never a painted liner or flap while the body's painted area is zero",
  run: async (g) => { const out = []; for (const size of D1ONLY) { const s = await opening(g, size); const ge = guard("OPEN-08", "redeem", size, s.rows, openPick); if (ge) { out.push(ge); continue; }
    const bad = s.rows.filter((r) => r[1].ba === 0 && (r[1].la > 0 || r[1].fa > 0));
    out.push(R("OPEN-08", "redeem", size, ok(!bad.length), { fromMs: bad.length ? bad[0][0] : null, toMs: bad.length ? bad[bad.length - 1][0] : null }, "", { at: bad.length ? bad[0][0] : null, moment: "opening" })); } return out; } });
def({ id: "OPEN-09", section: "OPEN", owner: "W2", closes: ["C-03"], sizes: [SZ.D1, SZ.D2, SZ.D3], scenes: ["redeem"], limit: "every painted part inside the top, left and right of the window",
  run: async (g) => { const out = [], e = PL("OPEN-09.edgePx"); for (const size of [SZ.D1, SZ.D2, SZ.D3]) { const s = await opening(g, size); const ge = guard("OPEN-09", "redeem", size, s.rows, openPick); if (ge) { out.push(ge); continue; }
    /* the unclamped box of each painted part against the box that clips it; leaving by the foot is allowed */
    const bad = s.rows.filter((r) => r[1].cut && r[1].cut.by > e), cuts = s.rows.filter((r) => r[1].cut); const worst = cuts.length ? cuts.reduce((a, b) => (b[1].cut.by > a[1].cut.by ? b : a)) : null;
    /* the worst overshoot is reported pass or fail, so a pass shows the number it passed on */
    out.push(R("OPEN-09", "redeem", size, ok(!bad.length), { firstMs: bad.length ? bad[0][0] : null, worstMs: worst ? worst[0] : null, by: worst ? worst[1].cut.by : null, part: worst ? worst[1].cut.role : null, side: worst ? worst[1].cut.side : null, box: worst ? worst[1].cut.box : null, clip: worst ? worst[1].cut.clip : null },
      "no part beyond the top, left or right of its clip box by more than " + e, bad.length && worst ? { at: worst[0], moment: "opening", rect: { left: worst[1].cut.box[0], top: worst[1].cut.box[1], right: worst[1].cut.box[2], bottom: worst[1].cut.box[3] } } : {})); } return out; } });
def({ id: "OPEN-10", section: "OPEN", owner: "W2", closes: ["decision 3"], sizes: D1ONLY, scenes: ["redeem"], limit: "the opening at most opening.totalMaxMs from open(); the sealed arrival at most opening.sealedArrivalMaxMs",
  run: async (g) => { const out = []; for (const size of D1ONLY) {
    /* the sealed arrival: M8 max(delay + d) of every animation made from load until the page rests, no input */
    const page = await g.load("desk", size, SEALED.q, { wait: "commit" });
    const arrival = await page.evaluate(async () => { const G = window.__gate; await Promise.race([G.first, new Promise((r) => setTimeout(r, G.lim("wait.reducedFirstMs")))]); await new Promise((r) => setTimeout(r, G.lim("wait.frameMs"))); return { total: G.total(G.anims), calls: G.anims.length, open: !!(window.__gift && typeof window.__gift.open === "function") }; });
    if (!arrival.open) { out.push(R("OPEN-10", "redeem", size, "absent", { why: "no __gift.open", legacyArrivalMs: arrival.total })); continue; }
    const w = await witness(g, size, "opening"); const ge = w.anims.length ? null : R("OPEN-10", "redeem", size, "error", "nothing to measure: open() logged no animation"); if (ge) { out.push(ge); continue; }
    out.push(R("OPEN-10", "redeem", size, ok(w.total <= L("opening.totalMaxMs") && arrival.total <= L("opening.sealedArrivalMaxMs")), { total: w.total, sealedArrival: arrival.total }, "opening <= " + L("opening.totalMaxMs") + "; sealed arrival <= " + L("opening.sealedArrivalMaxMs"))); } return out; } });
/* the settled card, its controls and words: rects to the tenth */
const settledRects = () => { const G = window.__gate, r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
  return { card: r(G.q("card")), start: r(G.q("start")), turn: r(G.q("turn-btn")), hint: r(G.q("hint")), words: G.qa("words").flatMap((w) => G.leaves(w).filter((l) => l.r).map((l) => r(l.el))), phase: window.__gift.openState }; };
def({ id: "OPEN-11", section: "OPEN", owner: "W2", closes: ["protects the settled runs"], sizes: D1ONLY, scenes: ["redeem"], limit: "?opened=1 paints what open() and settle paint, within OPEN-11.rectPx",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, SEALED.q); if (!(await hasOpen(g))) { out.push(R("OPEN-11", "redeem", size, "absent", "no __gift.open or ?opened=1")); continue; }
      const a = await g.ev(() => { window.__gift.open(); window.__gift.settle(); return null; }).then(() => g.ev(settledRects));
      await g.load("desk", size, ST.redeem.q); const b = await g.ev(settledRects), logged = await g.ev(() => window.__gate.anims.length);
      const flat = (x) => [x.card, x.start, x.turn, x.hint, ...x.words]; const fa = flat(a), fb = flat(b);
      let worst = 0, missing = fa.length !== fb.length; fa.forEach((q, i) => { const p = fb[i]; if (!q || !p) { if (q !== p) missing = true; return; } for (let k = 0; k < 4; k++) worst = Math.max(worst, Math.abs(q[k] - p[k])); });
      out.push(R("OPEN-11", "redeem", size, ok(!missing && worst <= PL("OPEN-11.rectPx") && logged === 0 && PHASE[a.phase] === "done" && PHASE[b.phase] === "done"), { worstPx: worst, rects: fa.length + " against " + fb.length, openedLogged: logged, phase: [a.phase, b.phase] }, "within " + PL("OPEN-11.rectPx"))); }
    return out; } });
def({ id: "OPEN-12", section: "OPEN", owner: "W2", closes: ["15", "MO-02"], sizes: D1ONLY, scenes: ["redeem"], limit: "envelope and card under L1, the seal under L2, the flap under hinge.maxDegPerS",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const s = await opening(g, size); const ge = guard("OPEN-12", "redeem", size, s.rows, openPick); if (ge) { out.push(ge); continue; } const body = l1(s.rows, (v) => v.body), card = l1(s.rows, (v) => v.card);
      let seal = 0, sealFrame = 0, flap = 0; for (let i = 1; i < s.rows.length; i++) { const a = s.rows[i - 1][1], b = s.rows[i][1], dt = s.rows[i][0] - s.rows[i - 1][0];
        if (a.seal && b.seal) { const d = dist(a.seal, b.seal); seal = Math.max(seal, d / (dt / 1000)); sealFrame = Math.max(sealFrame, ((d / dt) * 16.7) / b.seal[2]); }
        if (a.flap != null && b.flap != null) flap = Math.max(flap, Math.abs(b.flap - a.flap) / (dt / 1000)); }
      const zp = zeroPeak("OPEN-12", "redeem", size, Math.max(body.peak10, card.peak10, seal, flap), "envelope, card, seal and flap"); if (zp) { out.push(zp); continue; }
      const pass = body.worstShare <= 1 && card.worstShare <= 1 && seal <= L("speed.small.capPxPerS") && sealFrame <= L("speed.small.perFrameOfWidth") && flap <= L("hinge.maxDegPerS");
      out.push(R("OPEN-12", "redeem", size, ok(pass), { body: body.peak10, bodyLimit: body.limit, card: card.peak10, seal, sealPerFrame: sealFrame, flap })); }
    return out; } });
/* the kept seal against its seat, sealSeat(), and the painted seals */
const keptOnSeat = () => { const G = window.__gate, k = G.q("seal-kept"), s = G.q("seal-seat"), r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
  const fn = window.__gift && window.__gift.sealSeat ? window.__gift.sealSeat() : undefined, painted = G.qa("seal-any").filter((e) => G.painted(e));
  return { kept: r(k), seat: r(s), fn: fn ? [fn.x, fn.y, fn.width, fn.height] : fn === null ? null : "none", n: painted.length, isKept: painted.length === 1 && painted[0] === k, phase: window.__gift.openState }; };
const off4 = (a, b) => (a && b && Array.isArray(a) && Array.isArray(b) ? Math.max(...a.map((x, i) => Math.abs(x - b[i]))) : Infinity);
def({ id: "OPEN-13", section: "OPEN", owner: "W2", ownerFor: [{ match: { clause: "seat" }, owner: "W4-0" }], closes: ["8", "idea B", "decision 2"], sizes: D1ONLY, scenes: ["redeem"], limit: "the kept seal rests on seal-seat within OPEN-11.rectPx; sealSeat() returns it; one seal painted",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, SEALED.q);
      const has = await g.ev(() => ({ seat: !!window.__gate.q("seal-seat"), fn: !!(window.__gift && window.__gift.sealSeat), kept: !!window.__gate.q("seal-kept"), open: !!(window.__gift && typeof window.__gift.open === "function") }));
      if (!has.kept || !has.open) { out.push(R("OPEN-13", "redeem", size, "absent", "no seal-kept or open()")); out.push(R("OPEN-13.seat", "redeem", size, has.seat && has.fn ? "error" : "absent", "no seal-kept or open()")); continue; }
      await g.ev(() => { window.__gift.open(); window.__gift.settle(); }); const a = await g.ev(keptOnSeat);
      await g.load("desk", size, ST.redeem.q); const b = await g.ev(keptOnSeat), px = PL("OPEN-11.rectPx");
      const rest = (x) => off4(x.kept, x.seat) <= px && off4(x.fn, x.seat) <= px && x.n === 1 && x.isKept && PHASE[x.phase] === "done";
      out.push(R("OPEN-13", "redeem", size, ok(rest(a) && rest(b)), { opened: { keptOff: off4(a.kept, a.seat), fnOff: off4(a.fn, a.seat), painted: a.n, isKept: a.isKept }, openedAtLoad: { keptOff: off4(b.kept, b.seat), fnOff: off4(b.fn, b.seat), painted: b.n, isKept: b.isKept } }, "within " + px + "; one seal, the kept one"));
      out.push(R("OPEN-13.seat", "redeem", size, ok(!!b.seat && off4(b.fn, b.seat) <= px), { seat: b.seat, sealSeat: b.fn }, "seal-seat resolves; sealSeat() returns its rect")); }
    return out; } });
def({ id: "OPEN-15", section: "OPEN", owner: "W2", closes: ["4", "whole-22"], sizes: D1ONLY, scenes: ["redeem"], limit: "head at opacity 1 by opening.wordsByMs from the press (reduced: opening.wordsByReducedMs) and stays",
  run: async (g) => { const out = [];
    const full = PL("OPEN-01.phaseOpen"), by = (rows) => { const i = rows.findIndex((r) => r[1].head >= full); return i >= 0 && rows.slice(i).every((r) => r[1].head >= full) ? rows[i][0] : null; };
    for (const size of D1ONLY) { const s = await opening(g, size); const ge = guard("OPEN-15", "redeem", size, s.rows, (v) => (v.head == null ? null : [v.head, v.u])); if (ge) { out.push(ge); continue; }
      const t = by(s.rows); out.push(R("OPEN-15", "redeem", size, ok(t != null && t <= L("opening.wordsByMs")), { fullAtMs: t }, "<= " + L("opening.wordsByMs"))); }
    for (const size of D1ONLY) { const s = await opening(g, size, "reduced"); const ge = guard("OPEN-15", "redeem", size, s.rows, (v) => (v.head == null ? null : [v.head, v.u]), { role: "reduced" }, true); if (ge) { out.push(ge); continue; }
      const t = by(s.rows); out.push(R("OPEN-15", "redeem", size, ok(t != null && t <= L("opening.wordsByReducedMs")), { fullAtMs: t }, "<= " + L("opening.wordsByReducedMs"), { role: "reduced" })); }
    return out; } });
def({ id: "OPEN-16", section: "OPEN", owner: "W2", closes: ["2", "idea A", "decision 1"], sizes: D1ONLY, scenes: ["redeem"], limit: "idleOpenMs null, or at least opening.idleMinMs with an idle opening made in one call that a pointer move restarts; the same through the email's link",
  run: async (g) => { const size = SZ.D1, idle = PL("OPEN-16.idleMs"), within = PL("G0-06.withinMs");
    await g.load("desk", size, "scene=redeem&idle=off"); const off = await g.ev(() => (window.__gift && "idleOpenMs" in window.__gift ? window.__gift.idleOpenMs : "absent"));
    if (off === "absent") return [R("OPEN-16", "redeem", size, "absent", "no __gift.idleOpenMs")];
    await g.load("desk", size, "scene=redeem"); const on = await g.ev(() => window.__gift.idleOpenMs);
    /* waits for the idle opening from now, up to a bound; the opening's own animate calls and the phase after it */
    const watch = (bound) => g.ev(async ({ bound, within }) => { const G = window.__gate, i0 = G.anims.length, t0 = performance.now();
      while (window.__gift.openState === "sealed" && performance.now() - t0 < bound) await new Promise((r) => setTimeout(r, 20));
      const startedAt = window.__gift.openState === "sealed" ? null : Math.round(performance.now() - t0);
      if (startedAt == null) return { startedAt };
      await new Promise((r) => setTimeout(r, 2 * within)); const list = G.since(i0), ts = list.map((a) => a.t), spread = ts.length ? Math.round(Math.max(...ts) - Math.min(...ts)) : null;
      window.__gift.settle(); await new Promise((r) => requestAnimationFrame(r)); return { startedAt, calls: list.length, spread, after: window.__gift.openState }; }, { bound, within });
    const opens = (w) => w.startedAt != null && w.calls > 0 && w.spread <= within && PHASE[w.after] === "done";
    const v = { off, on }; let pass;
    if (on === null) {
      const page = await g.load("desk", size, "scene=redeem&idle=" + idle, { settle: false }); await page.waitForTimeout(1000);
      v.at1000 = await g.ev(() => window.__gift.openState); pass = off === null && PHASE[v.at1000] === "waiting";
    } else {
      /* a cold load, no input */
      await g.load("desk", size, "scene=redeem&idle=" + idle); v.cold = await watch(L("opening.sealedForMs"));
      /* a pointer move at 400 ms restarts the wait: at 800 the phase is still waiting */
      const page = await g.load("desk", size, "scene=redeem&idle=" + idle, { settle: false }); await page.waitForTimeout(400); await page.mouse.move(40, 40); await page.mouse.move(60, 60);
      await page.waitForTimeout(400); v.at800 = await g.ev(() => window.__gift.openState);
      /* the email's link: the couple arrive from the message, and the envelope opens by itself the same way */
      await g.load("desk", size, "scene=email&idle=" + idle); await clickRole(g, "email-button"); v.email = await watch(L("opening.sealedForMs"));
      v.emailScene = await g.ev(() => window.__gift.scene);
      pass = off === null && on >= L("opening.idleMinMs") && opens(v.cold) && PHASE[v.at800] === "waiting" && v.emailScene === "redeem" && opens(v.email);
    }
    return [R("OPEN-16", "redeem", size, ok(pass), v, "idle=off null; the timer null, or at least " + L("opening.idleMinMs") + " with an opening made within " + within + " ms that reaches done, restarted by a pointer move, also through the email's link")];
  } });
/* ── OBJ: the object ── */
const CONTRAST_SRC = `(a, b) => { const l = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }; const x = l(a), y = l(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }`;
const OBJ_STATES = ["give", "mint", "handover", "handover-show", "redeem", "redeem-nonames", "flipped", "flipped-nonames"];
def({ id: "OBJ-01", section: "OBJ", owner: "W4-2", closes: ["27", "CR-02", "6"], sizes: D1ONLY, scenes: ["flipped", "flipped-nonames", "handover"], limit: "cover-names the largest text on back, above cover-wm and cover-code",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of ["flipped", "flipped-nonames", "handover"]) { await g.load("desk", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, sz = (r) => { const e = G.q(r); return e ? parseFloat(G.cs(e).fontSize) : null; };
        const all = G.leaves(G.q("back")).map((l) => l.size); return { names: sz("cover-names"), wm: sz("cover-wm"), code: sz("cover-code"), largest: all.length ? Math.max(...all) : null }; });
      out.push(R("OBJ-01", st, size, ok(v.names != null && v.names >= v.largest && v.names > (v.wm || 0) && v.names > (v.code || 0)), v)); }
    return out; } });
def({ id: "OBJ-02", section: "OBJ", owner: "W4-0", ownerFor: [{ match: { role: "mark" }, owner: "W4-1" }], closes: ["8", "CN-02", "CR-01", "decision 2"], sizes: D1ONLY, scenes: STATES.map((s) => s.name), limit: "an ampersand only inside gram, inside a names string, or as the seal's own glyph: every seal carries it, and the cover's mark carries it once (brief 17, N1)",
  /* Corrected to the founder's note N1 (brief section 17, DELEGATED rows 19 and 20): the seal carries the ampersand
     again everywhere, and the cover carries the seal's impression with it. The row still finds every other ampersand;
     a seal without its glyph now fails, and the mark must carry exactly the seal's glyph. */
  run: async (g) => { const out = [], nameWords = [...WORDS.coupleNames, ...WORDS.otherCouples.flatMap((c) => c.split(/\s*&\s*/))];
    for (const size of D1ONLY) for (const st of STATES) { await g.load("desk", size, st.q);
      const v = await g.ev((nw) => { const G = window.__gate, roots = [G.q("object"), ...G.qa("seal-any")].filter(Boolean), gram = G.q("gram"), found = [], seen = new Set();
        const isNames = (t) => { const m = t.trim().match(/^(.+?)\s*&\s*(.+)$/); return !!m && nw.includes(m[1].trim()) && nw.includes(m[2].trim()); };
        const tag = (el) => (el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : el.tagName.toLowerCase());
        const inSeal = (el) => !!el.closest(".seal, .su-seal"), inMark = (el) => G.qa("mark").some((m) => m.contains(el));
        for (const root of roots) [root, ...root.querySelectorAll("*")].forEach((el) => { if (seen.has(el)) return; seen.add(el);
          [...el.childNodes].forEach((n) => { if (n.nodeType === 3 && n.textContent.includes("&") && !(gram && gram.contains(el)) && !isNames(n.textContent)) found.push({ where: tag(el), mark: inMark(el), seal: inSeal(el), glyph: false }); });
          ["::before", "::after"].forEach((p) => { const c = G.cs(el, p).content; if (c && c.includes("&") && !(gram && gram.contains(el))) found.push({ where: tag(el) + p, mark: inMark(el), seal: inSeal(el), glyph: p === "::after" && c === '"&"' }); }); });
        const bare = G.qa("seal-any").filter((s) => ![s, ...s.querySelectorAll("*")].some((e) => G.cs(e, "::after").content === '"&"')).length;
        return { found, bare }; }, nameWords);
      const mark = v.found.filter((x) => x.mark), rest = v.found.filter((x) => !x.mark && !(x.seal && x.glyph)), uniq = (l) => [...new Set(l.map((x) => x.where))];
      out.push(R("OBJ-02", st.name, size, ok(!rest.length && !v.bare), { found: uniq(rest), sealsWithout: v.bare }));
      if (mark.length || await g.ev(() => !!window.__gate.q("mark"))) out.push(R("OBJ-02", st.name, size, ok(mark.length === 1 && mark[0].glyph), { found: uniq(mark) }, "", { role: "mark" })); }
    return out; } });
def({ id: "OBJ-03", section: "OBJ", owner: "W4-2", closes: ["8", "CR-01"], sizes: [SZ.D1], scenes: ["flipped"], limit: "the mark's glyph at least contrast.mark against its tile; a mark with no glyph, its tile against its ground (brief 17, N2)",
  run: async (g) => { const size = SZ.D1; await g.load("close", size, ST.flipped.q);
    const r = await g.ev(() => { const e = window.__gate.q("mark"), p = e && window.__gate.painted(e); return p && { x: p.left, y: p.top, width: p.width, height: p.height }; });
    if (!r) return [R("OBJ-03", "flipped", size, "fail", "no painted mark")];
    const med = (a, b, src) => { const C = eval("(" + src + ")"), v = []; for (let i = 0; i < a.data.length; i += 4) { const p = [a.data[i], a.data[i + 1], a.data[i + 2]], q = [b.data[i], b.data[i + 1], b.data[i + 2]]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > DIFFSUM) v.push(C(p, q)); } v.sort((x, y) => x - y); return { n: v.length, median: v.length ? v[v.length >> 1] : null }; };
    /* the glyph made transparent: what differs is the glyph against its tile */
    const glyph = await g.pair(r, SEL.mark.selectors.map((x) => x + "::after, " + x + "::before").join(", ") + " { color: transparent !important; text-shadow: none !important; }", med, CONTRAST_SRC);
    /* the whole mark hidden, over a clip one tile wider: the tile against the ground */
    const pad = Math.round(r.width / 2), big = { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: r.width + 2 * pad, height: r.height + 2 * pad };
    const tile = await g.pair(big, SEL.mark.selectors.join(", ") + " { visibility: hidden !important; }", med, CONTRAST_SRC);
    /* a mark that carries no glyph has nothing to differ when its glyph is made transparent: its tile is the mark, and the
       tile is held to the limit against the ground. A mark that carries a glyph is read by its glyph, held to the same limit
       against its tile. Corrected to the founder's note N2 (brief section 17, DELEGATED row 20): the white square is gone and
       the cover's mark is a blind impression of the seal, whose tile is pressed into the indigo by design; its ampersand,
       the finding CR-01 named, must still read. */
    const lim = L("contrast.mark"), pass = glyph.n === 0 ? tile.median >= lim : glyph.median >= lim;
    return [R("OBJ-03", "flipped", size, ok(pass), { emblem: glyph.median, tile: tile.median, glyphPx: glyph.n, tilePx: tile.n, reads: glyph.n === 0 ? "tile" : "glyph" }, ">= " + lim)]; } });
def({ id: "OBJ-04", section: "OBJ", owner: "W4-1", closes: ["31", "CR-03"], sizes: [SZ.D1, SZ.D2], scenes: ["redeem", "flipped", "give", "handover"], limit: "the showing face on whole pixels within 0.02, no 3D matrix at rest",
  run: async (g) => { const out = [];
    for (const size of [SZ.D1, SZ.D2]) for (const st of ["redeem", "flipped", "give", "handover"]) { await g.load("desk", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, ob = G.q("object"), face = G.q(ob.getAttribute("data-face") === "back" ? "back" : "front"); const r = face.getBoundingClientRect();
        const off = [r.left, r.top, r.width, r.height].map((x) => Math.abs(x - Math.round(x))); const m3 = [];
        for (let e = face; e && e !== ob.parentElement; e = e.parentElement) { const t = G.cs(e).transform; if (/matrix3d/.test(t)) m3.push((e.className || e.tagName) + " " + t.slice(0, 40)); }
        return { rect: [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 100) / 100), offWhole: Math.max(...off), m3 }; });
      out.push(R("OBJ-04", st, size, ok(v.offWhole <= PL("OBJ-04.wholePx") && !v.m3.length), v)); }
    return out; } });
const M11_CSS = "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }\np { margin-bottom: 2em !important; }";
def({ id: "OBJ-05", section: "OBJ", owner: "W4-1", closes: ["32", "R02"], sizes: D1ONLY, scenes: ["flipped", "handover"], limit: "under M11: back's content fits, no two leaves overlap, every leaf inside the face, card at fit.aspect",
  run: async (g) => { const out = [];
    for (const [st, sizes] of [["flipped", D1ONLY], ["handover", D1ONLY]]) for (const size of sizes) { const page = await g.load("desk", size, ST[st].q);
      const read = () => g.ev(() => { const G = window.__gate, b = G.q("back"), fr = b.getBoundingClientRect(), ls = G.leaves(b).map((l) => l.el.getBoundingClientRect()).filter((r) => r.width && r.height);
        let overlap = 0; for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) { const a = ls[i], c = ls[j]; if (Math.min(a.right, c.right) - Math.max(a.left, c.left) > 0.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 0.5) overlap++; }
        const outside = ls.filter((r) => r.left < fr.left - 0.5 || r.right > fr.right + 0.5 || r.top < fr.top - 0.5 || r.bottom > fr.bottom + 0.5).length; const c = G.q("card").getBoundingClientRect();
        return { scroll: b.scrollHeight, client: b.clientHeight, overlap, outside, aspect: Math.round((c.height / c.width) * 1000) / 1000 }; });
      const before = await read(); await page.addStyleTag({ content: M11_CSS }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); const after = await read();
      const good = (x) => x.scroll <= x.client && !x.overlap && !x.outside && Math.abs(x.aspect - L("fit.aspect")) <= L("fit.aspectTolerance");
      out.push(R("OBJ-05", st, size, ok(good(before) && good(after)), { before, after, cover: after.scroll + " in " + after.client })); }
    return out; } });
def({ id: "OBJ-06", section: "OBJ", owner: "W4-1", closes: ["29", "CR-04"], sizes: D1ONLY, scenes: ["mint", "handover-show"], limit: "the four corners of the sealed envelope agree; seams painted while sealed",
  run: async (g) => { const out = [];
    for (const [st, size] of [["mint", SZ.D1], ["handover-show", SZ.D1]]) { await g.load("desk", size, ST[st].q);
      const b = await g.ev(() => { const G = window.__gate, e = G.qa("env-any").find((x) => G.painted(x)); if (!e) return null; const r = e.getBoundingClientRect(); return { paper: G.cs(e).backgroundColor, r: [r.left, r.top, r.right, r.bottom], seams: G.qa("env-seams").some((x) => !!G.painted(x)) }; });
      if (!b) { out.push(R("OBJ-06", st, size, "fail", "no painted envelope")); continue; }
      const [l, t, rr, bt] = b.r, clip = { x: Math.floor(l) - 4, y: Math.floor(t) - 4, width: Math.ceil(rr - l) + 8, height: Math.ceil(bt - t) + 8 };
      const v = await g.px(clip, (d, a) => { const at = (x, y) => { const i = (Math.round(y) * d.width + Math.round(x)) * 4; return [d.data[i], d.data[i + 1], d.data[i + 2]]; };
        /* paper is the envelope's own ground; anything else one pixel in from the corner is the page showing through */
        const paper = a.match(/[\d.]+/g).map(Number), W = d.width, H = d.height, near = (p) => Math.abs(p[0] - paper[0]) + Math.abs(p[1] - paper[1]) + Math.abs(p[2] - paper[2]) > G.lim("OBJ-06.paperSum");
        const c = { tl: at(5, 5), tr: at(W - 6, 5), bl: at(5, H - 6), br: at(W - 6, H - 6) }; return Object.fromEntries(Object.entries(c).map(([k, p]) => [k, near(p) ? "ground" : "paper"])); }, b.paper);
      const kinds = new Set(Object.values(v)); out.push(R("OBJ-06", st, size, ok(kinds.size === 1 && b.seams), { ...v, seams: b.seams })); }
    return out; } });
def({ id: "OBJ-07", section: "OBJ", owner: "KEEP", closes: ["30", "keep"], sizes: D1ONLY, scenes: ["mint"], limit: "the seal 64 px square at D1, centred on the flap's apex within 1 px",
  run: async (g) => { const out = [], want = { [SZ.D1]: PL("OBJ-07.sealPx")[0] };
    for (const size of D1ONLY) { await g.load("desk", size, ST.mint.q);
      const v = await g.ev(() => { const G = window.__gate, s = G.q("seal").getBoundingClientRect(), f = G.q("flap").getBoundingClientRect(); return { w: s.width, h: s.height, centre: [s.left + s.width / 2, s.top + s.height / 2], apex: [f.left + f.width / 2, f.bottom] }; });
      const off = Math.hypot(v.centre[0] - v.apex[0], v.centre[1] - v.apex[1]);
      out.push(R("OBJ-07", "mint", size, ok(Math.abs(v.w - want[size]) < PL("OBJ-07.squarePx") && Math.abs(v.h - want[size]) < PL("OBJ-07.squarePx") && off <= PL("OBJ-07.apexPx")), { ...v, off }, want[size] + " px")); }
    return out; } });
def({ id: "OBJ-08", section: "OBJ", owner: "W4-1", closes: ["CR-07"], sizes: [SZ.D1], scenes: ["redeem"], limit: "the first initial hangs within 1.5 px; the gaps round the ampersand within 1.5 px",
  run: async (g) => { const size = SZ.D1; await g.load("close", size, ST.redeem.q);
    const els = await g.ev(() => { const G = window.__gate, gram = G.q("gram"), front = G.q("front"), r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
      const inis = [...gram.querySelectorAll(".ini")], amp = gram.querySelector(".amp"), below = G.leaves(front).filter((l) => l.r && !gram.contains(l.el) && l.el.getBoundingClientRect().top > gram.getBoundingClientRect().bottom - 1).map((l) => r(l.el));
      return { gram: r(gram), o: inis[0] && r(inis[0]), c: inis[1] && r(inis[1]), amp: amp && r(amp), below, face: r(front) }; });
    if (!els.o || !els.amp || !els.c) return [R("OBJ-08", "redeem", size, "fail", "no monogram parts")];
    const top = Math.min(els.gram[1], ...els.below.map((b) => b[1])), bot = Math.max(els.gram[3], ...els.below.map((b) => b[3]));
    const clip = { x: Math.floor(els.face[0]), y: Math.floor(top), width: Math.ceil(els.face[2] - els.face[0]), height: Math.ceil(bot - top) };
    const v = await g.px(clip, (d, a) => { const k = d.width / a.clip.width, cnt = new Map(); for (let i = 0; i < d.data.length; i += 16) { const key = d.data[i] + "," + d.data[i + 1] + "," + d.data[i + 2]; cnt.set(key, (cnt.get(key) || 0) + 1); }
      const bg = [...cnt.entries()].sort((x, y) => y[1] - x[1])[0][0].split(",").map(Number);
      const ink = (b) => { let L = Infinity, Rr = -Infinity; const x0 = Math.max(0, Math.floor((b[0] - a.clip.x) * k)), x1 = Math.min(d.width, Math.ceil((b[2] - a.clip.x) * k)), y0 = Math.max(0, Math.floor((b[1] - a.clip.y) * k)), y1 = Math.min(d.height, Math.ceil((b[3] - a.clip.y) * k));
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * d.width + x) * 4; if (Math.abs(d.data[i] - bg[0]) + Math.abs(d.data[i + 1] - bg[1]) + Math.abs(d.data[i + 2] - bg[2]) > G.lim("OBJ-08.inkSum")) { if (x < L) L = x; if (x > Rr) Rr = x; } }
        return [L / k + a.clip.x, (Rr + 1) / k + a.clip.x]; };
      const o = ink(a.o), am = ink(a.amp), c = ink(a.c), bl = a.below.map(ink).map((x) => x[0]).filter(Number.isFinite);
      const v = { hang: o[0] - Math.min(...bl), gapLeft: am[0] - o[1], gapRight: c[0] - am[1] }; return { ...v, deviceHang: v.hang * k, deviceGaps: [v.gapLeft * k, v.gapRight * k] }; }, { ...els, clip });
    return [R("OBJ-08", "redeem", size, ok(Math.abs(v.hang) <= PL("OBJ-08.hangPx") && Math.abs(v.gapLeft - v.gapRight) <= PL("OBJ-08.hangPx")), v)]; } });
def({ id: "OBJ-09", section: "OBJ", owner: "W4-2", closes: ["R05"], sizes: D1ONLY, scenes: ["flipped", "redeem", "mint", "handover"], limit: "every text leaf on a face or the envelope at contrast.text (contrast.largeText when large) over its worst backdrop pixel",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of ["flipped", "redeem", "mint", "handover"]) { await g.load("desk", size, ST[st].q);
      const info = await g.ev(() => { const G = window.__gate, ob = G.q("object"); const u = G.union(G.parts(ob)); if (!u) return null;
        /* the card inside a sealed envelope is behind the envelope's opaque body: its text is never seen, and the pixels
           over it are the body or the seal in front of it, not its own backdrop */
        const ls = G.leaves(ob).filter((l) => l.r && l.op > 0.05 && !(l.el && l.el.closest(".o-card") && l.el.closest(".obj.env-sealed"))).map((l) => ({ t: l.text.slice(0, 24), role: l.role, r: [l.r.left, l.r.top, l.r.right, l.r.bottom], c: l.color, size: l.size, weight: l.weight, rendered: l.rendered }));
        return { clip: { x: Math.max(0, Math.floor(u.left)), y: Math.max(0, Math.floor(u.top)), width: Math.ceil(Math.min(innerWidth, u.right) - Math.max(0, u.left)), height: Math.ceil(Math.min(innerHeight, u.bottom) - Math.max(0, u.top)) }, ls }; });
      if (!info || !info.ls.length || info.clip.width <= 0 || info.clip.height <= 0) continue;
      const res = await g.pair(info.clip, "#card *, #card *::before, #card *::after { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }", (a, b, arg) => {
        const C = eval("(" + arg.src + ")"), k = b.width / arg.clip.width;
        return arg.ls.map((l) => { const col = l.c.match(/[\d.]+/g).map(Number); let worst = Infinity, wp = null;
          const x0 = Math.max(0, Math.floor((l.r[0] - arg.clip.x) * k)), x1 = Math.min(b.width, Math.ceil((l.r[2] - arg.clip.x) * k)), y0 = Math.max(0, Math.floor((l.r[1] - arg.clip.y) * k)), y1 = Math.min(b.height, Math.ceil((l.r[3] - arg.clip.y) * k));
          for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * b.width + x) * 4, p = [b.data[i], b.data[i + 1], b.data[i + 2]]; const al = col.length > 3 ? col[3] : 1, fg = [0, 1, 2].map((j) => col[j] * al + p[j] * (1 - al)); const v = C(fg, p); if (v < worst) { worst = v; wp = p; } }
          return { t: l.t, role: l.role, px: l.rendered, worst: Number.isFinite(worst) ? Math.round(worst * 100) / 100 : null, on: wp && "#" + wp.map((x) => x.toString(16).padStart(2, "0")).join(""), large: l.rendered >= G.lim("OBJ-09.largePx") || (l.rendered >= G.lim("OBJ-09.largeBoldPx") && l.weight >= G.lim("OBJ-09.boldWeight")) }; }); }, { ...info, src: CONTRAST_SRC });
      const bad = res.filter((x) => x.worst != null && x.worst < (x.large ? L("contrast.largeText") : L("contrast.text")));
      /* the review's figure is "the cover's 11 px label": the lowest-contrast failing leaf of the smallest rendered size */
      const small = bad.length ? Math.min(...bad.map((x) => x.px)) : null, label = bad.filter((x) => x.px === small).sort((x, y) => x.worst - y.worst)[0] || null;
      out.push(R("OBJ-09", st, size, ok(!bad.length), { leaves: res.length, worst: bad.sort((x, y) => x.worst - y.worst).slice(0, 4), label })); }
    return out; } });
def({ id: "OBJ-10", section: "OBJ", owner: "W4-1", closes: ["CR-09"], sizes: DESK, scenes: ["flipped"], limit: "the hint's marker centred on its first text line within 1 px",
  run: async (g) => { const out = [];
    for (const size of DESK) { await g.load("desk", size, ST.flipped.q);
      const v = await g.ev(() => { const h = window.__gate.q("hint"); if (!h) return null; const t = [...h.querySelectorAll("[data-h]")].find((s) => getComputedStyle(s).opacity !== "0") || h.querySelector("[data-hint-t]"), mk = t.querySelector(".mk") || h.querySelector(".mk");
        const rg = document.createRange(); rg.selectNodeContents(t.querySelector(".ht") || t); const line = [...rg.getClientRects()].filter((r) => r.width > 0)[0], m = mk.getBoundingClientRect();
        return { marker: m.top + m.height / 2, line: line ? line.top + line.height / 2 : null }; });
      if (!v) { out.push(R("OBJ-10", "flipped", size, "fail", "no hint")); continue; }
      const off = Math.abs(v.marker - v.line); out.push(R("OBJ-10", "flipped", size, ok(off <= PL("OBJ-10.markerPx")), { off, ...v })); }
    return out; } });
def({ id: "OBJ-11", section: "OBJ", owner: "W4-1", closes: ["CR-10"], sizes: [SZ.D1, SZ.D2], scenes: ["mint", "give"], limit: "the caption's left on the painted object's left within 0.5 px",
  run: async (g) => { const out = [];
    for (const size of [SZ.D1, SZ.D2]) for (const st of ["mint", "give"]) { await g.load("desk", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, c = G.q("caption"), ob = G.q("object"); if (!c || !ob) return null; const u = G.union(G.parts(ob)); return { caption: c.getBoundingClientRect().left, object: u ? u.left : null }; });
      if (!v || v.object == null) { out.push(R("OBJ-11", st, size, SEL.caption ? "fail" : "absent", "no caption or no painted object")); continue; }
      const off = Math.abs(v.caption - v.object); out.push(R("OBJ-11", st, size, ok(off <= PL("OBJ-11.captionPx")), { off, ...v })); }
    return out; } });
def({ id: "OBJ-12", section: "OBJ", owner: "W4-2", closes: ["R16"], sizes: D1ONLY, scenes: ["redeem"], limit: "the code nowhere before the first turn; after it once, as text on back, in no attribute",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, ST.redeem.q);
      const before = codeHits([...(await g.ev(() => window.__gate.scan())), ...g.console, ...g.net]);
      out.push(R("OBJ-12", "redeem", size, ok(!before.length), { hits: before.length }, "", { role: "before" }));
      await g.ev(() => { window.__gift.turn(); window.__gift.settle(); });
      const after = await g.ev(({ code, parts }) => { const all = [code, ...parts]; let attr = 0, text = 0, onBack = 0; const b = window.__gate.q("back");
        document.querySelectorAll("*").forEach((el) => { for (const a of el.attributes) if (all.some((p) => a.value.includes(p))) attr++; });
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode()); ) { const p = n.parentElement; if (p && /^(SCRIPT|STYLE)$/.test(p.tagName)) continue; if (n.textContent.includes(code)) { text++; if (b && b.contains(p)) onBack++; } }
        return { attr, text, onBack }; }, { code: CODE, parts: CODE_PARTS });
      out.push(R("OBJ-12", "redeem", size, ok(after.attr === 0 && after.text === 1 && after.onBack === 1), after, "", { role: "after" })); }
    return out; } });
const OBJ13_NAMES = ["Clodagh & Marcus", "Áine & Stephen", "Siobhán-Áine & Maximilian", "Aoife", ""];
const objFit = () => { const G = window.__gate, ob = G.q("object"), out = []; if (!ob) return ["no object"];
  const ramp = window.__gate.ramp || [];
  [ob, ...ob.querySelectorAll("*")].forEach((el) => { const c = G.cs(el); if (!G.painted(el)) return;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (own && el.scrollWidth > el.clientWidth + 1 && /hidden|clip|auto|scroll/.test(c.overflowX)) out.push("overflow " + (el.className || el.tagName));
    if (c.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1) out.push("ellipsis " + (el.className || el.tagName));
    if (own && ramp.length && !ramp.includes(Math.round(parseFloat(c.fontSize) * 100) / 100)) out.push("size " + c.fontSize + " " + (el.className || el.tagName)); });
  [G.q("front"), G.q("back")].filter(Boolean).forEach((f) => { const fr = f.getBoundingClientRect(); G.leaves(f).forEach((l) => { const r = l.el.getBoundingClientRect(); if (r.width && (r.left < fr.left - 0.5 || r.right > fr.right + 0.5)) out.push("outside " + l.text.slice(0, 16)); }); });
  return out; };
def({ id: "OBJ-13", notBuilt: "W1 for the couple's side only: the probe through __gift.names() is written when names() lands; the venue side is built", section: "OBJ", owner: "KEEP", ownerFor: [{ match: { role: "couple" }, owner: "W1" }], closes: ["keep", "T9"], sizes: D1ONLY, scenes: ["give", "redeem", "flipped"], limit: "no overflow, ellipsis or size off the ramp for any of the five names",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const bad = {};
      for (const n of OBJ13_NAMES) { const page = await g.load("desk", size, ST.give.q);
        await page.evaluate(({ n, ramp }) => { window.__gate.ramp = ramp; const i = document.getElementById("names"); i.value = n; i.dispatchEvent(new Event("input", { bubbles: true })); window.__gift.settle(); }, { n, ramp: LOCKV.ramp });
        await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
        const v = await page.evaluate(objFit.toString().replace(/^\(\) => /, "(() => ") + ")()"); if (v.length) bad[n || "(none)"] = v.slice(0, 4); }
      out.push(R("OBJ-13", "give", size, ok(!Object.keys(bad).length), { bad }, "", { role: "venue" }));
      for (const st of ["redeem", "flipped"]) { const cbad = {}; let has = true;
        for (const n of OBJ13_NAMES) { const page = await g.load("desk", size, ST[st].q);
          has = await page.evaluate(() => !!(window.__gift && typeof window.__gift.names === "function")); if (!has) break;
          await page.evaluate(({ n, ramp }) => { window.__gate.ramp = ramp; window.__gift.names(n); window.__gift.settle(); }, { n, ramp: LOCKV.ramp });
          await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
          const v = await page.evaluate(objFit.toString().replace(/^\(\) => /, "(() => ") + ")()"); if (v.length) cbad[n || "(none)"] = v.slice(0, 4); }
        out.push(has ? R("OBJ-13", st, size, ok(!Object.keys(cbad).length), { bad: cbad }, "", { role: "couple" }) : R("OBJ-13", st, size, "absent", "no __gift.names", "", { role: "couple" })); } }
    return out; } });
def({ id: "OBJ-14", section: "OBJ", owner: "KEEP", closes: ["keep", "T3"], sizes: DESK, scenes: OBJ_STATES, limit: "card and envelope height over width at fit.aspect within fit.aspectTolerance, never 1.50 to 1.70",
  run: async (g) => { const out = [];
    for (const size of DESK) for (const st of OBJ_STATES) { await g.load("desk", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, a = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? Math.round((r.height / r.width) * 1000) / 1000 : null; };
        /* unscaled boxes: the layout size, not the turned or scaled rect */
        const u = (e) => (e && e.offsetWidth ? Math.round((e.offsetHeight / e.offsetWidth) * 1000) / 1000 : null);
        return { card: u(G.q("card")), env: u(G.qa("env-any").find((x) => x.closest("#card")) || null) }; });
      const good = (x) => x == null || (Math.abs(x - L("fit.aspect")) <= L("fit.aspectTolerance") && !(x >= PL("OBJ-14.forbidden")[0] && x <= PL("OBJ-14.forbidden")[1]));
      out.push(R("OBJ-14", st, size, ok(v.card != null && good(v.card) && good(v.env)), v)); }
    return out; } });
def({ id: "OBJ-15", section: "OBJ", owner: "W4-2", closes: ["6", "C-05", "CN-04"], sizes: D1ONLY, scenes: ["redeem"], limit: "the hint and the turn control's name and description never say code",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { await g.load("desk", size, ST.redeem.q);
      const v = await g.ev(() => { const G = window.__gate, h = G.q("hint"), t = G.q("turn-btn"); const hint = G.visible(h); const name = t ? G.exposed(t).join(" ") : "";
        return { hint, name, said: /\bcode\b/i.test(hint) || /\bcode\b/i.test(name) }; });
      out.push(R("OBJ-15", "redeem", size, ok(!v.said), { hint: v.hint.slice(0, 60), name: v.name.slice(0, 60) })); }
    return out; } });
def({ id: "OBJ-16", section: "OBJ", owner: "W4-2", closes: ["9", "CN-03"], sizes: D1ONLY, scenes: ["redeem", "flipped"], limit: "one-of-yours painted on one face, names the venue, no digit",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of ["redeem", "flipped"]) { await g.load("desk", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, all = G.qa("one-of-yours"), b = G.q("back"), f = G.q("front");
        return { n: all.length, onBack: all.filter((e) => b && b.contains(e)).length, onFront: all.filter((e) => f && f.contains(e)).length, painted: all.filter((e) => !!G.painted(e)).length, text: all[0] ? all[0].textContent.trim() : "" }; });
      if (!v.n && !SEL["one-of-yours"]) { out.push(R("OBJ-16", st, size, "absent", "no role one-of-yours")); continue; }
      /* on the one face it belongs to: the cover; painted when the cover shows */
      const shows = st === "flipped";
      out.push(R("OBJ-16", st, size, ok(v.n === 1 && v.onBack === 1 && v.onFront === 0 && v.painted === (shows ? 1 : 0) && v.text.includes(VENUE_NAME) && !/\d/.test(v.text)), v)); }
    return out; } });

/* ── END: the journey's ends; EM: the email ── */
/* the invented venue is the first two words of words.json names, as written there */
const VENUE_NAME = WORDS.names.slice(0, 2).join(" ");
const bare = (s) => (s || "").trim().replace(/\.$/, "").toLowerCase();
def({ id: "END-01", section: "END", owner: "W5b", closes: ["7", "C-07", "CN-10"], sizes: D1ONLY, scenes: ["email", "redeem"], limit: "the email's button and start say different words",
  run: async (g) => { const size = SZ.D1; await g.load("desk", size, ST.email.q); const a = await g.ev(() => window.__gate.visible(window.__gate.q("email-button")).trim());
    await g.load("desk", size, ST.redeem.q); const b = await g.ev(() => window.__gate.visible(window.__gate.q("start")).trim());
    return [R("END-01", "email", size, ok(bare(a) !== bare(b)), { button: a, start: b })]; } });
def({ id: "END-02", notBuilt: "W5a (.a) and W5b (.b): the payload probe is written when copy-message and the message scene land", section: "END", owner: "W5a", ownerFor: [{ match: { clause: "b" }, owner: "W5b" }], closes: ["10", "V6", "CN-06", "decision 8"], sizes: D1ONLY, scenes: ["handover", "message"], limit: "copy-message: one sentence, a space, the link",
  run: async (g) => { const out = []; for (const size of D1ONLY) { await g.load("desk", size, ST.handover.q); const has = await g.ev(() => !!document.querySelector('[data-copy="message"]'));
    if (!has) out.push(R("END-02.a", "handover", size, "absent", "no role copy-message"));
    else { await g.ev(() => document.querySelector('[data-copy="message"]').click()); const t = await g.ev(() => { const c = window.__gate.copies; return c.length ? c[c.length - 1].text : null; });
      const at = t ? t.lastIndexOf(" ") : -1, sent = at > 0 ? t.slice(0, at) : "", rest = at > 0 ? t.slice(at + 1) : "";
      out.push(R("END-02.a", "handover", size, ok(!!t && rest === LINK && /:$/.test(sent) && !/[.?!]/.test(sent.slice(0, -1).replace(/app\.signalstudio\.ie/g, "")) && !/\d/.test(sent) && !/\n/.test(t)), { copied: t ? t.slice(0, 140) : null })); }
    out.push(R("END-02.b", "message", size, "absent", "no message scene")); } return out; } });
def({ id: "END-03", notBuilt: "W5b: written when the message scene lands", section: "END", owner: "W5b", closes: ["10", "idea F"], sizes: D1ONLY, scenes: ["message"], limit: "the link preview frame holds no name, no code outside the link, no venue number",
  run: async () => [R("END-03", "message", SZ.D1, "absent", "no message scene")] });
def({ id: "END-04", notBuilt: "W5a (.a) and W5b (.b): written when the register and home scenes land", section: "END", owner: "W5a", ownerFor: [{ match: { clause: "b" }, owner: "W5b" }], closes: ["7", "CN-07", "idea B"], sizes: D1ONLY, scenes: ["register", "home"], limit: "register and home: one main, one h1, a stand-in label, no code",
  run: async (g) => { const out = []; for (const size of D1ONLY) {
    if (!ST.register) out.push(R("END-04.a", "register", size, "absent", "no register scene"));
    else { await g.load("desk", size, ST.register.q); const v = await g.ev((code) => { const G = window.__gate, m = [...document.querySelectorAll("main")].filter((e) => !G.hidden(e)), s = G.q("stand-in");
      return { mains: m.length, h1: G.h1s(), standIn: !!(s && G.painted(s) && s.textContent.trim()), code: document.body.innerHTML.includes(code) }; }, CODE);
      out.push(R("END-04.a", "register", size, ok(v.mains === 1 && v.h1 === 1 && v.standIn && !v.code), v)); }
    out.push(R("END-04.b", "home", size, "absent", "no home scene")); } return out; } });
def({ id: "END-05", section: "END", owner: "W5b", closes: ["C-10", "CN-10"], sizes: D1ONLY, scenes: ["redeem", "email"], limit: "the page's h1 differs from the email's subject and its h1",
  run: async (g) => { const size = SZ.D1; await g.load("desk", size, ST.redeem.q); const page = await g.ev(() => (document.querySelector("h1") || {}).textContent || "");
    await g.load("desk", size, ST.email.q); const e = await g.ev(() => { const b = window.__gate.q("email-body"), h = b && b.querySelector("h1"), s = document.querySelector(".ib-sub"); return { h1: h ? h.textContent : "", subject: s ? s.textContent : "" }; });
    return [R("END-05", "redeem", size, ok(bare(page) !== bare(e.h1) && bare(page) !== bare(e.subject)), { page, emailH1: e.h1, subject: e.subject })]; } });
def({ id: "END-06", section: "END", owner: "W2", closes: ["C-10", "T2"], sizes: D1ONLY, scenes: ["redeem"], limit: "the venue's name once or twice in the first screen",
  run: async (g) => { const size = SZ.D1; await g.load("desk", size, ST.redeem.q);
    const n = await g.ev((v) => window.__gate.leaves(document.body).filter((l) => l.r && l.r.top < innerHeight && l.r.bottom > 0 && !window.__gate.hidden(l.el)).reduce((c, l) => c + (l.text.split(v).length - 1), 0), VENUE_NAME);
    return [R("END-06", "redeem", size, ok(n >= PL("END-06.count")[0] && n <= PL("END-06.count")[1]), { count: n })]; } });
def({ id: "END-07", notBuilt: "W5b for the message and home boundaries: written when those scenes land; redeem to start is built", section: "END", owner: "W5b", ownerFor: [{ match: { clause: "start" }, owner: "W3" }], closes: ["idea B", "whole-19"], sizes: D1ONLY, scenes: ["message", "redeem", "start", "home"], limit: "exactly one whole seal before, during and after each boundary; the square under L2",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { out.push(R("END-07.message", "message", size, "absent", "no message scene")); out.push(R("END-07.home", "home", size, "absent", "no home scene"));
      await g.load("desk", size, ST.redeem.q); const before = await g.ev(() => window.__gate.qa("seal-any").filter((e) => window.__gate.painted(e)).length);
      /* whole: a seal element, never a torn half (the halves are gone, J37); the kept seal is .is-k and the flying one .is-f */
      const s = await series(g, size, "start", (G) => { const ss = G.qa("seal-any").map((e) => [e, G.painted(e)]).filter((x) => x[1]); return { n: ss.length, whole: ss.every(([e]) => (e.classList.contains("seal") || e.classList.contains("su-seal")) && !/\bis-(t|b|half)\b/.test(e.className)), box: ss.length === 1 ? [ss[0][1].left, ss[0][1].top, ss[0][1].width] : null }; });
      let sp = 0, pf = 0; for (let i = 1; i < s.rows.length; i++) { const a = s.rows[i - 1][1].box, b = s.rows[i][1].box, dt = s.rows[i][0] - s.rows[i - 1][0]; if (a && b) { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); sp = Math.max(sp, d / (dt / 1000)); pf = Math.max(pf, ((d / dt) * 16.7) / b[2]); } }
      const notOne = s.rows.filter((r) => r[1].n !== 1 || !r[1].whole); const after = s.rows.length ? s.rows[s.rows.length - 1][1].n : null;
      out.push(R("END-07.start", "redeem", size, ok(before === 1 && after === 1 && !notOne.length && sp <= L("speed.small.capPxPerS") && pf <= L("speed.small.perFrameOfWidth")),
        { before, after, notOneFromMs: notOne.length ? notOne[0][0] : null, notOneSamples: notOne.length, counts: [...new Set(s.rows.map((r) => r[1].n))], speed: sp, perFrame: pf })); }
    return out; } });
/* 600x1100 is the email's own width in a desk mail client; D1 is the email scene on the desk */
const EM_SIZES = [SZ.D1, "600x1100"];
def({ id: "EM-01", section: "END", owner: "W5b", closes: ["11", "C-06"], sizes: EM_SIZES, scenes: ["email"], limit: "the image is, or is inside, a link to the link",
  run: async (g) => { const out = []; for (const size of EM_SIZES) { await g.load("desk", size, ST.email.q); const v = await g.ev((link) => { const im = window.__gate.q("email-image"), a = im && (im.closest("a") || im.querySelector("a")); return { href: a ? a.getAttribute("href") : null, ok: !!a && a.getAttribute("href") === link && !!im.closest("a") }; }, LINK);
    out.push(R("EM-01", "email", size, ok(v.ok), { linked: !!v.href })); } return out; } });
def({ id: "EM-02", section: "END", owner: "W5b", closes: ["11", "R17", "CR-11"], sizes: D1ONLY, scenes: ["email"], limit: "every text leaf in the image at email.minTextPx or more on screen",
  run: async (g) => { await g.load("desk", SZ.D1, ST.email.q); const v = await g.ev(() => window.__gate.leaves(window.__gate.q("email-image")).filter((l) => l.r).map((l) => [l.text.slice(0, 16), l.rendered]));
    const small = Math.min(...v.map((x) => x[1])); return [R("EM-02", "email", SZ.D1, ok(small >= L("email.minTextPx")), { smallest: small, leaves: v.length }, ">= " + L("email.minTextPx"))]; } });
def({ id: "EM-03", section: "END", owner: "W5b", closes: ["11", "C-06"], sizes: D1ONLY, scenes: ["email"], limit: "the email's seal painted at email.sealMinPx or more",
  run: async (g) => { await g.load("desk", SZ.D1, ST.email.q); const w = await g.ev(() => { const r = window.__gate.painted(window.__gate.q("email-seal")); return r ? r.width : 0; });
    return [R("EM-03", "email", SZ.D1, ok(w >= L("email.sealMinPx")), { width: w }, ">= " + L("email.sealMinPx"))]; } });
def({ id: "EM-04", section: "END", owner: "W5b", closes: ["11", "MO-12"], sizes: D1ONLY, scenes: ["email"], limit: "the email's seal travels email.sealMinTravelPx or more, or the image is a still",
  run: async (g) => { const page = await g.load("desk", SZ.D1, ST.email.q, { wait: "commit" });
    const v = await page.evaluate(async () => { const G = window.__gate; await G.first; const i0 = 0; const lv = await G.live(() => { const s = G.q("email-seal"); const r = s && G.painted(s); /* M6's point: the top-left of the painted box */ return r ? [r.left, r.top] : null; }, G.lim("EM-04.windowMs"));
      const pts = lv.rows.map((r) => r[1]).filter(Boolean); /* the travel is the extent of the path: the span of x and of y */ const span = (k) => (pts.length ? Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k])) : 0); const tr = Math.hypot(span(0), span(1));
      const im = G.q("email-image"); return { travel: tr, ys: pts.length ? [Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[1]))] : null, anims: G.anims.filter((a) => im && a.el && im.contains(a.el)).length }; });
    return [R("EM-04", "email", SZ.D1, ok(v.travel >= L("email.sealMinTravelPx") || v.anims === 0), v, ">= " + L("email.sealMinTravelPx"))]; } });
def({ id: "EM-05", section: "END", owner: "W5b", closes: ["C-13"], sizes: D1ONLY, scenes: ["email-text"], limit: "in the text part the link comes before the privacy line; the first 120 characters hold no code and no link",
  run: async (g) => { await g.load("desk", SZ.D1, ST["email-text"].q); const t = await g.ev(() => window.__gate.q("email-text").textContent);
    const li = t.indexOf(LINK), pi = t.indexOf("sees your names"), head = t.slice(0, PL("EM-05.headChars"));
    return [R("EM-05", "email-text", SZ.D1, ok(li >= 0 && (pi < 0 || li < pi) && !head.includes(CODE) && !head.includes(LINK)), { linkAt: li, privacyAt: pi })]; } });
async function ring(g, role) {
  /* M14's ring test on one control: the clip with and without focus */
  const r = await g.ev((role) => { const e = window.__gate.q(role); e.scrollIntoView({ block: "center" }); const b = e.getBoundingClientRect(); return { x: Math.max(0, b.left - 6), y: Math.max(0, b.top - 6), width: b.width + 12, height: b.height + 12, per: 2 * (b.width + b.height) }; }, role);
  const page = g.cur.page; await page.evaluate((role) => document.activeElement && document.activeElement.blur(), role);
  const a = await page.screenshot({ clip: r }); await page.evaluate((role) => window.__gate.q(role).focus({ focusVisible: true }), role); await page.waitForTimeout(PL("wait.frameMs"));
  const b = await page.screenshot({ clip: r });
  return g.cur.spare.evaluate(async ({ a, b, src, lim }) => { const PL = (k) => { if (!(k in lim)) throw new Error("limits-pending.json has no key " + k); return lim[k]; }, G = { lim: PL }, DIFFSUM = PL("M14.diffSum"); const C = eval("(" + src + ")"); const read = async (b64) => { const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const A = await read(a), B = await read(b), v = []; for (let i = 0; i < A.data.length; i += 4) { const p = [A.data[i], A.data[i + 1], A.data[i + 2]], q = [B.data[i], B.data[i + 1], B.data[i + 2]]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > DIFFSUM) v.push(C(p, q)); }
    v.sort((x, y) => x - y); return { changed: v.length, median: v.length ? v[v.length >> 1] : 0 }; }, { a: a.toString("base64"), b: b.toString("base64"), src: CONTRAST_SRC, lim: LIMV }).then((x) => ({ ...x, need: Math.round(PL("M14.ringPerimeter") * r.per) }));
}
def({ id: "EM-06", section: "END", owner: "W5b", closes: ["R14"], sizes: ["600x1100"], scenes: ["email"], limit: "a focus ring shows on the email's button",
  run: async (g) => { await g.load("desk", "600x1100", ST.email.q); const v = await ring(g, "email-button");
    return [R("EM-06", "email", "600x1100", ok(v.changed >= v.need && v.median >= PL("M14.ringContrast")), v)]; } });
def({ id: "EM-07", section: "END", owner: "KEEP", closes: ["keep"], sizes: EM_SIZES, scenes: ["email"], limit: "brief T7: no flex, grid or positioning outside the image; presentation tables; one heading; the bare link; body 16 and up (the footer fine print, .em-fine, is excepted from 16: the founder asked for two small grey lines; it holds its own floor, EM-07.minFinePx); under 60 KB; subject under 60; the image's moment once within budget.emailMs",
  run: async (g) => { const out = [];
    for (const size of EM_SIZES) { await g.load("desk", size, ST.email.q);
      const v = await g.ev(() => { const G = window.__gate, b = G.q("email-body"), im = G.q("email-image"); const outside = [...b.querySelectorAll("*")].filter((e) => e !== im && !im.contains(e));
        const layout = outside.filter((e) => /flex|grid/.test(G.cs(e).display) || G.cs(e).position !== "static").length; const tables = [...b.querySelectorAll("table")].filter((t) => t.getAttribute("role") !== "presentation").length;
        const s = document.querySelector(".ib-sub"); return { layout, tables, headings: b.querySelectorAll("h1, h2, h3, h4, h5, h6").length, href: G.q("email-button").getAttribute("href"), smallest: Math.min(...G.leaves(b).filter((l) => !im.contains(l.el) && !l.el.closest(".em-fine")).map((l) => l.size)), smallestFine: Math.min(...G.leaves(b).filter((l) => !!l.el.closest(".em-fine")).map((l) => l.size)), bytes: new Blob([b.outerHTML]).size, subject: s ? s.textContent.length : null }; });
      const w = await witness(g, size, "email", "desk"); const imgAnims = w.anims.length;
      const pass = !v.layout && !v.tables && v.headings === 1 && v.href === LINK && v.smallest >= PL("EM-07.minBodyPx") && v.smallestFine >= L("EM-07.minFinePx") && v.bytes < PL("EM-07.maxBytes") && v.subject != null && v.subject < PL("EM-07.subjectMax") && w.total <= L("budget.emailMs") && w.anims.every((a) => a.iterations === 1);
      out.push(R("EM-07", "email", size, ok(pass), { ...v, href: v.href === LINK ? "the link" : "other", moment: w.total, anims: imgAnims })); }
    return out; } });

/* ── A11Y: keys, focus, structure ── */
/* M14: Tab from a fresh load until focus comes back round, or M14.maxTabs presses; the ring by pixels at each stop */
async function tabWalk(g, { rings = false } = {}) {
  const page = g.cur.page, stops = [];
  await page.evaluate(() => { document.activeElement && document.activeElement.blur && document.activeElement.blur(); window.scrollTo(0, 0); });
  let first = null;
  for (let i = 0; i < PL("M14.maxTabs"); i++) {
    await page.keyboard.press("Tab");
    const s = await page.evaluate(() => { const G = window.__gate, e = document.activeElement; if (!e || e === document.body) return { body: true };
      if (!e.__gateId) e.__gateId = "s" + Math.random().toString(36).slice(2); const r = e.getBoundingClientRect();
      const name = (e.getAttribute("aria-label") || G.exposed(e).join(" ") || e.value || "").trim().slice(0, 40);
      const lab = e.closest("label"); return { id: e.__gateId, role: G.roleOf(e), tag: e.tagName.toLowerCase(), name, painted: !!G.painted(e) || (!!lab && !!G.painted(lab)), rect: [r.left, r.top, r.width, r.height], ctl: e.matches('a[href], button, input, select, textarea, summary, [role="button"]') }; });
    if (s.body) { stops.push(s); continue; }
    if (first && s.id === first) break; if (!first) first = s.id;
    if (rings) s.ring = await ringAt(g); stops.push(s);
  }
  return stops;
}
/* the ring at the focused element (M14). Where the focus style is an outline, the ring is counted where it is drawn: the
   pixels inside the outline's computed band (the border box grown by outline-offset, then by outline-width) that are the
   outline's computed colour in the focused clip. Its contrast is that colour against the same pixels with focus taken
   away. A pixel diff would undercount a ring that lies on something already its colour (the current-page underline).
   With no outline (a ring drawn another way) the clip with focus is compared with the clip without it, as before. */
async function ringAt(g) {
  const page = g.cur.page;
  const r = await page.evaluate(() => { const e = document.activeElement; e.scrollIntoView({ block: "center", inline: "nearest" }); const b = e.getBoundingClientRect(), c = getComputedStyle(e);
    const ow = c.outlineStyle !== "none" ? parseFloat(c.outlineWidth) || 0 : 0, oo = parseFloat(c.outlineOffset) || 0, pad = Math.max(6, Math.ceil(ow + Math.max(0, oo)) + 2);
    const x = Math.max(0, Math.floor(b.left - pad)), y = Math.max(0, Math.floor(b.top - pad));
    return { x, y, width: Math.min(innerWidth, Math.ceil(b.right + pad)) - x, height: Math.min(innerHeight, Math.ceil(b.bottom + pad)) - y, per: 2 * (b.width + b.height),
      ring: ow > 0 ? { colour: (c.outlineColor.match(/[\d.]+/g) || []).slice(0, 3).map(Number), outer: [b.left - oo - ow, b.top - oo - ow, b.right + oo + ow, b.bottom + oo + ow], inner: [b.left - oo, b.top - oo, b.right + oo, b.bottom + oo] } : null }; });
  if (!(r.width > 0 && r.height > 0)) return { changed: 0, median: 0, need: 1, off: true };
  /* Tab into a filled field selects its text; the selection is not the ring, so it is collapsed first */
  await page.evaluate(() => { const e = document.activeElement; try { if (e && typeof e.setSelectionRange === "function" && e.value) e.setSelectionRange(e.value.length, e.value.length); } catch (x) { /* not a text field */ } });
  const a = await page.screenshot({ clip: r });
  await page.evaluate(() => { const e = document.activeElement; window.__gate.lastFocus = e; e.blur(); }); await page.evaluate(() => new Promise((q) => requestAnimationFrame(() => requestAnimationFrame(q))));
  const b = await page.screenshot({ clip: r });
  await page.evaluate(() => window.__gate.lastFocus.focus({ preventScroll: true }));
  const v = await g.cur.spare.evaluate(async ({ a, b, src, clip, ring, tol, lim }) => { const PL = (k) => { if (!(k in lim)) throw new Error("limits-pending.json has no key " + k); return lim[k]; }, G = { lim: PL }, DIFFSUM = PL("M14.diffSum"); const C = eval("(" + src + ")"); const read = async (b64) => { const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
    const A = await read(a), B = await read(b), v = []; let n = 0;
    if (ring) {
      const inBand = (px, py) => { const X = px + 0.5 + clip.x, Y = py + 0.5 + clip.y; const o = ring.outer, i = ring.inner; return X >= o[0] && X <= o[2] && Y >= o[1] && Y <= o[3] && !(X > i[0] && X < i[2] && Y > i[1] && Y < i[3]); };
      for (let py = 0; py < A.height; py++) for (let px = 0; px < A.width; px++) { if (!inBand(px, py)) continue; const k = (py * A.width + px) * 4, p = [A.data[k], A.data[k + 1], A.data[k + 2]], q = [B.data[k], B.data[k + 1], B.data[k + 2]];
        /* a ring pixel: inside the outline's band and the ring's colour, or (where a transformed face blends the 2 px edge)
           a pixel the focus changed toward the ring's colour */
        const dr = (x) => Math.abs(x[0] - ring.colour[0]) + Math.abs(x[1] - ring.colour[1]) + Math.abs(x[2] - ring.colour[2]), moved = Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > DIFFSUM;
        if (dr(p) <= tol || (moved && dr(p) < dr(q))) { n++; v.push(C(p, q)); } }
    } else for (let i = 0; i < A.data.length; i += 4) { const p = [A.data[i], A.data[i + 1], A.data[i + 2]], q = [B.data[i], B.data[i + 1], B.data[i + 2]]; if (Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) > DIFFSUM) { n++; v.push(C(p, q)); } }
    v.sort((x, y) => x - y); return { changed: n, median: v.length ? Math.round(v[v.length >> 1] * 100) / 100 : 0, how: ring ? "outline band" : "diff" }; },
    { a: a.toString("base64"), b: b.toString("base64"), src: CONTRAST_SRC, clip: { x: r.x, y: r.y }, ring: r.ring, tol: PL("M14.ringColourTol"), lim: LIMV });
  return { ...v, need: Math.round(PL("M14.ringPerimeter") * r.per) };
}
const ringOk = (x) => x && x.changed >= x.need && x.median >= PL("M14.ringContrast");
/* Tab until the element of a role, or a selector, has focus; keys only */
async function tabTo(g, sel) {
  const page = g.cur.page;
  for (let i = 0; i < PL("M14.maxTabs"); i++) { if (await page.evaluate((s) => { const e = s.role ? window.__gate.q(s.role) : document.querySelector(s.css); return !!e && document.activeElement === e; }, sel)) return true; await page.keyboard.press("Tab"); }
  return false;
}
const focusState = (g) => g.ev(() => { const e = document.activeElement; return !e || e === document.body ? "body" : (window.__gate.roleOf(e) || e.tagName.toLowerCase()); });
const A11Y_SCENES = ["give", "mint", "handover", "handover-show", "print", "email", "redeem", "flipped", "start", "gone"];
def({ id: "A11Y-01", notBuilt: "W2 for the redeem open job only: written when open-btn lands; every other job is built", section: "A11Y", owner: "KEEP", closes: ["keep 10", "T8"], sizes: D1ONLY, scenes: ["give", "mint", "handover", "redeem", "gone"], limit: "every painted control a stop, no unpainted stop, each job done by keys, focus never on body",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of ["give", "mint", "handover", "redeem", "gone"]) {
      const page = await g.load("desk", size, ST[st].q); const stops = (await tabWalk(g)).filter((s) => !s.body);
      const ids = new Set(stops.map((s) => s.id));
      const missed = await page.evaluate((ids) => { const G = window.__gate; const radioSeen = new Set();
        return [...document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"]')].filter((e) => !e.disabled && !G.hidden(e) && G.painted(e))
          .filter((e) => { if (e.type === "radio") { const grp = [...document.querySelectorAll('input[type="radio"][name="' + e.name + '"]')]; if (grp.some((x) => ids.includes(x.__gateId))) return false; if (radioSeen.has(e.name)) return false; radioSeen.add(e.name); }
            return !ids.includes(e.__gateId); }).map((e) => G.roleOf(e) || (e.textContent || e.value || e.tagName).trim().slice(0, 24)); }, [...ids]);
      const unpainted = stops.filter((s) => !s.painted).map((s) => s.role || s.name);
      const jobs = {};
      const fresh = async () => { await g.load("desk", size, ST[st].q); };
      const addr = () => g.ev(() => location.search);
      if (st === "give") { await fresh(); await tabTo(g, { css: "#names" }); await page.keyboard.type("Aoife & Conor"); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.readMs")); jobs.give = { done: /scene=mint/.test(await addr()), focus: await focusState(g) }; }
      if (st === "mint") { await fresh(); const t = await tabTo(g, { role: "press" }); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.readMs")); jobs.press = { done: t && /scene=handover/.test(await addr()), focus: await focusState(g) }; }
      if (st === "handover") {
        for (const role of ["copy-code", "copy-link"]) { await fresh(); const t = await tabTo(g, { role }); const n0 = await g.ev(() => window.__gate.copies.length); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.readMs"));
          jobs[role] = { done: t && (await g.ev(() => window.__gate.copies.length)) > n0, focus: await focusState(g) }; }
        await fresh(); let t = await tabTo(g, { role: "show" }); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.openMs")); const open = await g.ev(() => !!window.__gate.painted(window.__gate.q("show-view")));
        jobs.show = { done: t && open, focus: await focusState(g) }; await page.keyboard.press("Escape"); await page.waitForTimeout(PL("wait.closeMs"));
        jobs.escape = { done: !(await g.ev(() => !!window.__gate.painted(window.__gate.q("show-view")))), focus: await focusState(g) };
        await fresh(); t = await tabTo(g, { role: "print-btn" }); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.leaveMs")); jobs.print = { done: t && /scene=print/.test(await addr()), focus: await focusState(g) }; }
      if (st === "redeem") {
        await fresh(); const ob = await g.ev(() => !!window.__gate.q("open-btn")); jobs.open = ob ? { done: false, focus: "probe not built", error: true } : { done: true, focus: "no open-btn on this build", absent: true };
        let t = await tabTo(g, { role: "turn-btn" }); await page.keyboard.press("Space"); await page.waitForTimeout(PL("wait.readMs")); await g.ev(() => window.__gift.settle());
        jobs.turn = { done: t && (await g.ev(() => window.__gate.q("object").getAttribute("data-face"))) === "back", focus: await focusState(g) };
        await fresh(); t = await tabTo(g, { role: "start" }); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.leaveMs")); jobs.start = { done: t && /scene=start/.test(await addr()), focus: await focusState(g) }; }
      if (st === "gone") { await fresh(); const t = await tabTo(g, { css: 'a[href^="mailto:"], a[href*="signalstudio"]' }); jobs.help = { done: t && (await g.ev(() => !!document.activeElement.getAttribute("href"))), focus: await focusState(g) }; }
      const failed = Object.entries(jobs).filter(([, j]) => !j.done || j.focus === "body").map(([k]) => k), unbuilt = Object.entries(jobs).filter(([, j]) => j.error).map(([k]) => k);
      out.push(R("A11Y-01", st, size, unbuilt.length ? "error" : ok(!missed.length && !unpainted.length && !failed.length), { stops: stops.length, missed, unpainted, failed, jobs, ...(unbuilt.length ? { notBuilt: unbuilt } : {}) })); }
    return out; } });
def({ id: "A11Y-02", section: "A11Y", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, scenes: A11Y_SCENES, limit: "the ring shows at every stop",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of A11Y_SCENES) { await g.load("desk", size, ST[st].q); const stops = (await tabWalk(g, { rings: true })).filter((s) => !s.body && s.painted);
      /* each stop is named by its place in the walk and its text, not only by its class */
      const bad = stops.map((s, i) => [s, i + 1]).filter(([s]) => !ringOk(s.ring)).map(([s, i]) => ({ stop: "#" + i + " " + (s.role || s.tag) + " \"" + (s.name || "") + "\"", changed: s.ring.changed, need: s.ring.need, median: s.ring.median, how: s.ring.how }));
      out.push(R("A11Y-02", st, size, ok(!bad.length), { stops: stops.length, bad })); }
    return out; } });
/* the in-page changes, each from a direct load: how it is made, what address it ends on */
/* a real pointer press at the centre of the control, as a person makes it */
const pressAt = async (g, sel) => { const c = await g.ev((sel) => { const e = sel.role ? window.__gate.q(sel.role) : document.querySelector(sel.css); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel); await g.cur.page.mouse.click(c[0], c[1]); };
const CHANGES = [
  ["give", "mint", async (g) => { await g.cur.page.fill("#names", "Aoife & Conor"); await g.cur.page.press("#names", "Enter"); }],
  ["mint", "handover", (g) => pressAt(g, { role: "press" })],
  ["handover", "handover-show", (g) => pressAt(g, { role: "show" })],
  ["handover-show", "handover", (g) => pressAt(g, { role: "close" })],
  ["handover", "print", (g) => pressAt(g, { css: '[data-go="print"]' })],
  ["print", "handover", (g) => pressAt(g, { css: '[data-go="handover"]' })],
  ["email", "redeem", (g) => pressAt(g, { role: "email-button" })],
  ["redeem", "flipped", (g) => pressAt(g, { role: "turn-btn" })],
  ["redeem", "start", (g) => pressAt(g, { role: "start" })],
];
async function change(g, size, [from, to, how]) { await g.load("desk", size, ST[from].q); try { await how(g); } catch (e) { return { error: String(e.message || e).split("\n")[0].slice(0, 120) }; } await g.cur.page.waitForTimeout(PL("wait.frameMs")); await g.cur.page.waitForFunction(() => !document.getAnimations().some((a) => a.playState === "running"), null, { timeout: PL("wait.changeMs") }).catch(() => {}); await g.ev(() => window.__gift && window.__gift.settle && window.__gift.settle());
  return g.ev(() => ({ title: document.title, q: location.search.slice(1), focus: (() => { const e = document.activeElement; return !e || e === document.body ? "body" : e.tagName === "H1" || e.tagName === "H2" ? "heading" : e.matches('a[href], button, input, select, textarea, [role="button"], [tabindex]') ? "control" : e.tagName.toLowerCase(); })() })); }
/* each change is made once per run and read by both A11Y-04 and A11Y-05 */
async function changeOnce(g, size, c) { g.changes = g.changes || {}; const k = size + c[0] + ">" + c[1]; if (!g.changes[k]) g.changes[k] = await change(g, size, c); return g.changes[k]; }
def({ id: "A11Y-04", section: "A11Y", owner: "W1", closes: ["R10"], sizes: [SZ.D1], scenes: CHANGES.map((c) => c[1]), limit: "the title after an in-page change equals a direct load's",
  run: async (g) => { const out = [], size = SZ.D1;
    for (const c of CHANGES) { const a = await changeOnce(g, size, c); if (a.error) { out.push(R("A11Y-04", c[1], size, "error", a.error, "", { role: c[0] + ">" + c[1] })); continue; } await g.load("desk", size, ST[c[1]].q); const direct = await g.ev(() => document.title);
      out.push(R("A11Y-04", c[1], size, ok(a.title === direct), { from: c[0], title: a.title, direct }, "", { role: c[0] + ">" + c[1] })); }
    return out; } });
def({ id: "A11Y-05", section: "A11Y", owner: "W1", closes: ["R10"], sizes: [SZ.D1], scenes: CHANGES.map((c) => c[1]), limit: "after an in-page change focus is on the heading or a control, never body",
  run: async (g) => { const out = [], size = SZ.D1;
    for (const c of CHANGES) { const a = await changeOnce(g, size, c); if (a.error) { out.push(R("A11Y-05", c[1], size, "error", a.error, "", { role: c[0] + ">" + c[1] })); continue; } out.push(R("A11Y-05", c[1], size, ok(a.focus === "heading" || a.focus === "control"), { from: c[0], focus: a.focus }, "", { role: c[0] + ">" + c[1] })); }
    return out; } });
def({ id: "A11Y-07", section: "A11Y", owner: "W1", closes: ["R11", "C-12"], sizes: D1ONLY, scenes: ["flipped"], limit: "Copy code after turn-btn in the walk, or turn-btn the stop before the card; under the code where the words say so",
  run: async (g) => { const size = SZ.D1; await g.load("desk", size, ST.redeem.q); await g.ev(() => { window.__gift.turn(); window.__gift.settle(); }); await g.cur.page.waitForTimeout(PL("wait.readMs"));
    const stops = (await tabWalk(g)).filter((s) => !s.body).map((s) => s.role);
    const v = await g.ev(() => { const G = window.__gate, c = G.q("copy-code"), k = G.q("cover-code"), live = (G.q("live") || {}).textContent || "", t = G.q("turn-btn"); const d = t ? G.exposed(t).join(" ") : "";
      const says = /\b(under|below)\b/i.test(live + " " + d); const cr = c && c.getBoundingClientRect(), kr = k && k.getBoundingClientRect(); return { says, under: cr && kr ? cr.top >= kr.bottom - 0.5 : null, live: live.slice(0, 80) }; });
    const iT = stops.indexOf("turn-btn"), iC = stops.indexOf("copy-code"), order = iT >= 0 && iC > iT;
    return [R("A11Y-07", "flipped", size, ok(order && (!v.says || v.under)), { order: stops, says: v.says, under: v.under, live: v.live })]; } });
const FORCED_STATES = ["flipped", "redeem", "give", "handover", "handover-show"];
def({ id: "A11Y-08", section: "FORCED", owner: "W1", closes: ["R12"], sizes: D1ONLY, scenes: FORCED_STATES, limit: "under forced colours every card, envelope, button and field has an edge of 1 px or more; pressed differs; the QR stays ink on white",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of FORCED_STATES) { await g.load("forced", size, ST[st].q);
      const v = await g.ev(() => { const G = window.__gate, edge = (e) => { const c = G.cs(e); const b = ["Top", "Right", "Bottom", "Left"].some((s) => parseFloat(c["border" + s + "Width"]) >= 1 && c["border" + s + "Style"] !== "none"); const o = parseFloat(c.outlineWidth) >= 1 && c.outlineStyle !== "none"; return b || o; };
        const els = [G.q("card"), ...G.qa("env-any"), ...document.querySelectorAll(".btn, .btn-give, .field")].filter((e) => e && G.painted(e));
        const bare = els.filter((e) => !edge(e)).map((e) => G.roleOf(e) || e.className.split(" ")[0]);
        const t = G.q("turn-btn"); let pressed = null; if (t) { const k = () => { const c = G.cs(t); return [c.borderColor, c.outlineColor, c.backgroundColor, c.borderWidth, c.outlineWidth, c.color].join("|"); }; const a = k(); t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true"); const b = k(); t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true"); pressed = a !== b; }
        const qr = G.q("qr"); const qv = qr && G.painted(qr) ? { adjust: G.cs(qr).forcedColorAdjust, fills: [...new Set([...qr.querySelectorAll("path, rect")].map((p) => G.cs(p).fill))] } : null;
        return { checked: els.length, bare: [...new Set(bare)], pressed, qr: qv }; });
      const pass = !v.bare.length && v.pressed !== false && (!v.qr || v.qr.adjust === "none");
      out.push(R("A11Y-08", st, size, ok(pass), v)); }
    return out; } });
def({ id: "A11Y-10", section: "A11Y", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, scenes: ["redeem"], limit: "turn-btn: a button, constant name, pressed toggles, controls the object, the hidden face inert and hidden, the live text a sentence, focus stays; Enter and Space",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const key of ["Enter", "Space"]) { const page = await g.load("desk", size, ST.redeem.q);
      const read = () => g.ev(() => { const G = window.__gate, t = G.q("turn-btn"), ob = G.q("object"), f = G.q("front"), b = G.q("back"), face = ob.getAttribute("data-face"), hid = face === "back" ? f : b;
        return { tag: t.tagName, name: (t.getAttribute("aria-label") || t.textContent).trim(), pressed: t.getAttribute("aria-pressed"), controls: (document.getElementById(t.getAttribute("aria-controls") || "") || {}) === ob,
          hiddenFace: !!hid && (hid.hasAttribute("inert") || !!hid.closest("[inert]")) && (hid.getAttribute("aria-hidden") === "true" || !!hid.closest('[aria-hidden="true"]')), live: (G.q("live") || {}).textContent || "", focus: document.activeElement === t, face }; });
      const t = await tabTo(g, { role: "turn-btn" }); const a = await read(); await page.keyboard.press(key); await page.waitForTimeout(PL("wait.readMs")); await g.ev(() => window.__gift.settle()); const b = await read();
      const sentence = (s) => /^[A-Z].*[.]$/.test(s.trim());
      const pass = t && a.tag === "BUTTON" && b.tag === "BUTTON" && a.name === b.name && a.pressed === "false" && b.pressed === "true" && a.controls && b.controls && a.hiddenFace && b.hiddenFace && sentence(b.live) && b.focus && b.face === "back";
      out.push(R("A11Y-10", "redeem", size, ok(pass), { before: { ...a, live: a.live.slice(0, 40) }, after: { ...b, live: b.live.slice(0, 60) } }, "", { role: key })); }
    return out; } });
def({ id: "A11Y-11", section: "A11Y", owner: "KEEP", closes: ["keep 9"], sizes: D1ONLY, scenes: ["handover-show"], limit: "the show view a labelled modal dialog; the rest inert and hidden; focus held; Escape closes; focus back on show",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("desk", size, ST.handover.q); await tabTo(g, { role: "show" }); await page.keyboard.press("Enter"); await page.waitForTimeout(PL("wait.dialogMs"));
      const v = await g.ev(() => { const G = window.__gate, d = G.q("show-view"); if (!d) return null; const dlg = d.closest('[role="dialog"]') || (d.getAttribute("role") === "dialog" ? d : d.querySelector('[role="dialog"]')) || d;
        const label = !!(dlg.getAttribute("aria-label") || (dlg.getAttribute("aria-labelledby") && document.getElementById(dlg.getAttribute("aria-labelledby"))));
        const sibs = [...document.body.children].filter((e) => !e.contains(dlg) && !/^(SCRIPT|STYLE)$/.test(e.tagName) && e.id !== "live");
        const app = document.getElementById("app"); const others = app && app.contains(dlg) ? [...app.children].filter((e) => !e.contains(dlg)) : [];
        const rest = [...sibs, ...others].filter((e) => !(e.hasAttribute("inert") && (e.getAttribute("aria-hidden") === "true" || G.hidden(e))) && !e.closest("[inert]")).map((e) => e.className || e.tagName);
        window.__gate.dlg = dlg; return { role: dlg.getAttribute("role"), modal: dlg.getAttribute("aria-modal"), label, rest }; });
      if (!v) { out.push(R("A11Y-11", "handover-show", size, "fail", "no show view")); continue; }
      let held = true; for (let i = 0; i < PL("A11Y-11.tabs"); i++) { await page.keyboard.press("Tab"); if (!(await g.ev(() => window.__gate.dlg.contains(document.activeElement) || document.activeElement === document.body))) { held = false; break; } }
      await page.keyboard.press("Escape"); await page.waitForTimeout(PL("wait.escapeMs"));
      const after = await g.ev(() => ({ closed: !window.__gate.painted(window.__gate.q("show-view")), back: document.activeElement === window.__gate.q("show") }));
      out.push(R("A11Y-11", "handover-show", size, ok(v.role === "dialog" && v.modal === "true" && v.label && !v.rest.length && held && after.closed && after.back), { ...v, held, ...after })); }
    return out; } });
def({ id: "A11Y-12", section: "A11Y", owner: "KEEP", closes: ["keep"], sizes: [SZ.D1], scenes: ["give"], limit: "an empty give: invalid, described by a painted message, said in live, focus in names, still give; typing clears it",
  run: async (g) => { const size = SZ.D1, page = await g.load("desk", size, ST.give.q);
    await page.fill("#names", ""); await page.press("#names", "Enter"); await page.waitForTimeout(PL("wait.fieldMs"));
    const a = await g.ev(() => { const G = window.__gate, n = document.getElementById("names"), d = document.getElementById(n.getAttribute("aria-describedby") || ""); return { invalid: n.getAttribute("aria-invalid"), described: !!d && !!G.painted(d) && !!d.textContent.trim(), said: !!d && ((G.q("live") || {}).textContent || "").includes(d.textContent.trim()), focus: document.activeElement === n, scene: location.search.includes("scene=give") }; });
    await page.keyboard.type("A"); await page.waitForTimeout(PL("wait.frameMs")); const cleared = await g.ev(() => document.getElementById("names").getAttribute("aria-invalid") !== "true");
    return [R("A11Y-12", "give", size, ok(a.invalid === "true" && a.described && a.said && a.focus && a.scene && cleared), { ...a, cleared })]; } });
sweepRow({ id: "A11Y-13", owner: "KEEP", closes: ["R02"], sizes: D1ONLY, limit: "under M11, outside the object: no clipped text, no overlapping leaves",
  sweep: async (g, st, size) => { const page = g.cur.page; const m11 = await page.addStyleTag({ content: M11_CSS }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const v = await page.evaluate((e) => { const G = window.__gate, ob = G.q("object"); const ls = G.leaves(document.body).filter((l) => l.r && !(ob && ob.contains(l.el)) && !G.hidden(l.el));
      const box = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
      /* a leaf under a sticky or fixed ancestor moves over scrolled content by design: it is not a collision of two leaves */
      const pinned = (el) => { for (let a = el; a && a.nodeType === 1; a = a.parentElement) if (/sticky|fixed/.test(G.cs(a).position)) return true; return false; };
      const clippedEls = ls.filter((l) => { const c = G.cs(l.el); return /hidden|clip/.test(c.overflowX + c.overflowY) && (l.el.scrollWidth > l.el.clientWidth + 1 || l.el.scrollHeight > l.el.clientHeight + 1); });
      const rs = ls.filter((l) => !pinned(l.el)).map((l) => ({ el: l.el, t: l.text.slice(0, 20), r: l.el.getBoundingClientRect() })).filter((x) => x.r.width && x.r.height); const over = [], overR = [];
      for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i].r, b = rs[j].r; if (rs[i].el.contains(rs[j].el) || rs[j].el.contains(rs[i].el)) continue; if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > e && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > e) { over.push(rs[i].t + " / " + rs[j].t); overR.push(box(rs[i].el), box(rs[j].el)); } }
      return { clipped: clippedEls.map((l) => l.text.slice(0, 24)), over: over.slice(0, 6), overlaps: over.length, rects: [...clippedEls.map((l) => box(l.el)), ...overR].slice(0, 12) }; }, PL("M2.edgePx"));
    const r = R("A11Y-13", st.name, size, ok(!v.clipped.length && !v.overlaps), { clipped: v.clipped, over: v.over, overlaps: v.overlaps });
    /* the frame is shot now, with the spacing still applied and every offending rect outlined (4.10) */
    if (r.status === "fail") r.frame = await g.shootNow(r, v.rects);
    /* the spacing is taken off again: the next row in the sweep reads the page as it was */
    await m11.evaluate((n) => n.remove()); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    return [r]; } });

/* ── RM: reduced motion ── */
const RM_MOMENTS = ["mint", "press", "show", "close", "opening", "turn", "start", "print", "gone", "copy", "email"];
const settleCurve = (g) => (g.text.match(/EASE = "([^"]+)"/) || [])[1];
/* one moment, played with motion reduced: by the context option, or by ?motion=off */
async function rmMoment(g, size, name, how) {
  const m = MOMENTS[name], q = how === "query" ? m.q + "&motion=off" : m.q, page = await g.load(how === "query" ? "desk" : "reduced", size, q, m.wait ? { wait: "commit" } : {});
  return page.evaluate(async ({ trigger, wait, tail }) => { const G = window.__gate; let i0 = G.anims.length; const t0 = G.trans.length;
    /* with motion reduced a moment may make no animate call at all, so the first call is waited for a bounded time: a load
       moment's calls come before __gift.ready (the email's at 75 ms, ready at about 100), so ready plus wait.settleMs ends it,
       wait.reducedFirstMs at most */
    if (wait) { const ready = Promise.resolve(window.__gift && window.__gift.ready).then(() => new Promise((r) => setTimeout(r, G.lim("wait.settleMs"))));
      await Promise.race([G.first, ready, new Promise((r) => setTimeout(r, G.lim("wait.reducedFirstMs")))]); i0 = 0; } else eval("(" + trigger + ")")(G);
    const anim = document.documentElement.classList.contains("anim"); const total = G.total(G.since(i0));
    await new Promise((r) => setTimeout(r, Math.max(total, tail || 0) + G.lim("wait.settleMs")));
    return { anim, anims: G.since(i0).map((a) => ({ role: G.roleOf(a.el), props: a.props, d: a.d, easing: a.easing })), trans: G.trans.slice(t0).filter((x) => parseFloat(x.d) > 0).map((x) => x.prop) }; },
    { trigger: m.trigger ? m.trigger.toString() : null, wait: !!m.wait, tail: m.tail || 0 });
}
def({ id: "RM-01", section: "RM", owner: "KEEP", closes: ["keep 10"], sizes: D1ONLY, scenes: RM_MOMENTS, limit: "reduced: no anim class; every animation opacity only, RM-01.maxMs at most, on the settle curve; no transition",
  run: async (g) => { const out = [], curve = settleCurve(g);
    for (const size of D1ONLY) for (const how of ["context", "query"]) for (const name of RM_MOMENTS) { const v = await rmMoment(g, size, name, how);
      const bad = v.anims.filter((a) => !(a.props.length === 1 && a.props[0] === "opacity" && a.d <= PL("RM-01.maxMs") && a.easing === curve)).map((a) => a.role + " " + a.props.join("+") + " " + a.d);
      out.push(R("RM-01", name, size, ok(!v.anim && !bad.length && !v.trans.length), { anim: v.anim, anims: v.anims.length, bad: bad.slice(0, 4), transitions: v.trans.slice(0, 4) }, "", { role: how })); }
    return out; } });
def({ id: "RM-02", section: "RM", owner: "W2", closes: ["12", "MO-09", "C-11"], sizes: D1ONLY, scenes: ["redeem"], limit: "reduced: a sealed still before the press; after open() sealed, opened, the card alone, joined only by fades",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) { const page = await g.load("reduced", size, SEALED.q, { wait: "commit" });
      const v = await page.evaluate(async (at) => { const G = window.__gate; await G.first; const t0 = performance.now(), snaps = {};
        const read = () => ({ env: G.qa("env-any").filter((e) => G.painted(e)).length, flap: (() => { const f = G.qa("flap-any").find((e) => G.painted(e)); return f ? Math.abs(G.rotX(f)) : null; })(), seals: G.qa("seal-any").filter((e) => G.painted(e) && (e.classList.contains("is-w") || e.classList.contains("su-seal"))).length });
        for (const t of at) { await new Promise((r) => setTimeout(r, Math.max(0, t - (performance.now() - t0)))); snaps[t] = read(); }
        return { snaps, open: typeof (window.__gift || {}).open === "function", anims: G.anims.map((a) => G.roleOf(a.el) + " " + a.d) }; }, PL("RM-02.atMs"));
      const sealed = (s) => s.env === 1 && s.flap != null && s.flap < 1 && s.seals === 1;
      const before = PL("RM-02.atMs").every((t) => sealed(v.snaps[t]));
      out.push(R("RM-02", "redeem", size, ok(before && v.open), { ...v.snaps, open: v.open ? "present" : "no __gift.open", anims: v.anims.slice(0, 6) })); }
    return out; } });
def({ id: "RM-03", section: "RM", owner: "KEEP", closes: ["keep 10"], sizes: [SZ.D1], scenes: ["mint"], limit: "reduced motion turned on mid-mint: nothing running within budget.interruptMs, anim gone, the next moment opacity only",
  run: async (g) => { const size = SZ.D1, page = await g.load("desk", size, ST.mint.q, { wait: "commit" });
    await page.evaluate(async () => { await window.__gate.first; await new Promise((r) => setTimeout(r, window.__gate.lim("RM-03.atMs"))); });
    await page.emulateMedia({ reducedMotion: "reduce" }); await page.waitForTimeout(L("budget.interruptMs"));
    const a = await page.evaluate(() => ({ running: document.getAnimations().filter((x) => x.playState === "running").length, anim: document.documentElement.classList.contains("anim"), i0: window.__gate.anims.length }));
    /* the next moment on this page is the press */
    await page.evaluate(() => window.__gate.q("press").click()); await page.waitForTimeout(PL("RM-03.pressReadMs"));
    const next = await page.evaluate((i0) => window.__gate.anims.slice(i0).map((x) => x.props.join("+")), a.i0);
    await page.emulateMedia({ reducedMotion: null });
    return [R("RM-03", "mint", size, ok(a.running === 0 && !a.anim && next.every((p) => p === "opacity")), { running: a.running, anim: a.anim, next: [...new Set(next)] })]; } });

/* ── PRINT and QR ── */
const MM = 25.4 / PL("PRINT-02.dpi");
async function printPage(g, q) { const page = await g.load("print", SZ.D1, q || ST.print.q); await page.emulateMedia({ media: "print" }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); return page; }
async function pdfPages(g, page, name) {
  const buf = await page.pdf({ preferCSSPageSize: true, printBackground: true }); fs.writeFileSync(path.join(g.out, name + ".pdf"), buf);
  const s = buf.toString("latin1"), pages = (s.match(/\/Type\s*\/Page(?![s])/g) || []).length;
  const boxes = [...s.matchAll(/\/MediaBox\s*\[\s*([\d.\s-]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number));
  return { pages, boxes };
}
def({ id: "PRINT-01", section: "PRINT", owner: "KEEP", closes: ["keep 10", "25"], sizes: ["print"], scenes: ["print"], limit: "one page, MediaBox A4 within PRINT-01.mediaTol",
  run: async (g) => { const page = await printPage(g); const v = await pdfPages(g, page, "PRINT-01"); await page.emulateMedia({ media: null });
    if (!v.pages) return [R("PRINT-01", "print", "print", "not-run", { why: "no page object found in the pdf" })];
    const [w, h] = PL("PRINT-01.mediaBox"), b = v.boxes[0] || []; const a4 = b.length === 4 && Math.abs(b[2] - b[0] - w) <= PL("PRINT-01.mediaTol") && Math.abs(b[3] - b[1] - h) <= PL("PRINT-01.mediaTol");
    return [R("PRINT-01", "print", "print", ok(v.pages === 1 && a4), { pages: v.pages, mediaBox: b })]; } });
def({ id: "PRINT-02", section: "PRINT", owner: "KEEP", closes: ["keep 10"], sizes: ["print"], scenes: ["print"], limit: "the QR at least print.qrMinMm wide under print media",
  run: async (g) => { const page = await printPage(g); const w = await g.ev(() => { const e = window.__gate.q("qr"); return e ? e.getBoundingClientRect().width : 0; }); await page.emulateMedia({ media: null });
    return [R("PRINT-02", "print", "print", ok(w * MM >= L("print.qrMinMm")), { mm: w * MM, px: w }, ">= " + L("print.qrMinMm") + " mm")]; } });
def({ id: "PRINT-03", section: "PRINT", owner: "W5b", closes: ["R15", "25"], sizes: ["print"], scenes: ["print"], limit: "every painted element on the sheet print.clearMm or more from each edge",
  run: async (g) => { const page = await printPage(g);
    const v = await g.ev(() => { const G = window.__gate, s = G.q("sheet"), sr = s.getBoundingClientRect(); let worst = Infinity, who = null;
      s.querySelectorAll("*").forEach((e) => { if (!G.draws(e)) return; const r = G.painted(e); if (!r) return; const d = Math.min(r.left - sr.left, r.top - sr.top, sr.right - r.right, sr.bottom - r.bottom); if (d < worst) { worst = d; who = G.roleOf(e) || e.className || e.tagName; } });
      return { px: worst, who }; }); await page.emulateMedia({ media: null });
    return [R("PRINT-03", "print", "print", ok(v.px * MM >= L("print.clearMm")), { mm: v.px * MM, px: v.px, who: v.who }, ">= " + L("print.clearMm") + " mm")]; } });
def({ id: "PRINT-04", section: "PRINT", owner: "W5b", closes: ["R15"], sizes: ["print"], scenes: ["print"], limit: "every text leaf under 17 px on the sheet in #111111 at full strength",
  run: async (g) => { const page = await printPage(g);
    const v = await g.ev(() => { const G = window.__gate, s = G.q("sheet"); return G.leaves(s).filter((l) => l.r && l.size < G.lim("PRINT-04.underPx")).map((l) => ({ t: l.text.slice(0, 20), c: l.color, op: l.op })).filter((x) => !(x.c === "rgb(17, 17, 17)" && x.op === 1)); });
    await page.emulateMedia({ media: null }); return [R("PRINT-04", "print", "print", ok(!v.length), { off: v.slice(0, 6) })]; } });
def({ id: "PRINT-05", section: "PRINT", owner: "KEEP", closes: ["keep", "notes"], sizes: ["print"], scenes: ["print"], limit: "the share of the sheet's pixels that are not white at most print.inkMaxShare",
  run: async (g) => { const page = await printPage(g);
    const r = await g.ev(() => { const b = window.__gate.q("sheet").getBoundingClientRect(); return { x: Math.max(0, b.left), y: Math.max(0, b.top), width: b.width, height: b.height }; });
    const full = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight]); await page.setViewportSize({ width: Math.max(1440, Math.ceil(r.x + r.width)), height: Math.ceil(r.y + r.height) + 2 });
    const share = await g.px(r, (d) => { let n = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i] < PL("PRINT-05.inkBelow") || d.data[i + 1] < PL("PRINT-05.inkBelow") || d.data[i + 2] < PL("PRINT-05.inkBelow")) n++; return n / (d.data.length / 4); });
    await page.emulateMedia({ media: null }); return [R("PRINT-05", "print", "print", ok(share <= L("print.inkMaxShare")), { share, page: full }, "<= " + L("print.inkMaxShare"))]; } });
def({ id: "PRINT-06", section: "PRINT", owner: "W5b", closes: ["R15"], sizes: ["print"], scenes: ["redeem", "flipped"], limit: "the couple's pages print on white, every leaf at contrast.text against white, one page",
  run: async (g) => { const out = [];
    for (const st of ["redeem", "flipped"]) { const page = await printPage(g, ST[st].q);
      const v = await page.evaluate((src) => { const G = window.__gate, C = eval("(" + src + ")"); const bg = getComputedStyle(document.body).backgroundColor;
        const low = G.leaves(document.body).filter((l) => l.r && !G.hidden(l.el)).map((l) => ({ t: l.text.slice(0, 16), c: C(l.color.match(/[\d.]+/g).map(Number), [255, 255, 255]) })).filter((x) => x.c < G.lim("PRINT-06.contrast"));
        return { ground: bg, low: low.length, worst: low.sort((a, b) => a.c - b.c).slice(0, 3) }; }, CONTRAST_SRC);
      const p = await pdfPages(g, page, "PRINT-06-" + st); await page.emulateMedia({ media: null });
      out.push(R("PRINT-06", st, "print", ok(/255, 255, 255/.test(v.ground) && !v.low && p.pages === 1), { ...v, pages: p.pages })); }
    return out; } });
def({ id: "PRINT-07", section: "PRINT", owner: "KEEP", closes: ["keep"], sizes: ["print"], scenes: ["print"], limit: "nothing runs under print media",
  run: async (g) => { const page = await printPage(g); const v = await g.ev(() => ({ running: document.getAnimations().filter((a) => a.playState === "running").length }));
    await page.emulateMedia({ media: null }); return [R("PRINT-07", "print", "print", ok(v.running === 0), v)]; } });
/* M16: the module grid from the path, and the structural checks */
const qrMatrix = () => { const s = window.__gate.qa("qr").find((e) => window.__gate.painted(e)) || window.__gate.q("qr"); if (!s) return null; const vb = s.getAttribute("viewBox").split(/\s+/).map(Number), n = vb[2];
  const M = Array.from({ length: n }, () => Array(n).fill(0)); const d = s.querySelector("path").getAttribute("d"); for (const m of d.matchAll(/M(\d+) (\d+)h1v1h-1z/g)) M[+m[2]][+m[1]] = 1;
  const r = s.getBoundingClientRect(); return { n, M, fills: [...s.querySelectorAll("rect, path")].map((e) => e.getAttribute("fill")), w: r.width, rect: [r.left, r.top, r.width, r.height] }; };
function qrStructure(q) {
  const quiet = 4, size = q.n - 2 * quiet, at = (x, y) => q.M[y + quiet][x + quiet];
  let border = 0; for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if ((x < quiet || y < quiet || x >= q.n - quiet || y >= q.n - quiet) && q.M[y][x]) border++;
  const finder = (ox, oy) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const ring = Math.max(Math.abs(x - 3), Math.abs(y - 3)); const want = ring === 3 || ring <= 1 ? 1 : 0; if (at(ox + x, oy + y) !== want) return false; } return true; };
  const finders = [finder(0, 0), finder(size - 7, 0), finder(0, size - 7)].every(Boolean);
  let timing = true; for (let i = 8; i < size - 8; i++) { if (at(i, 6) !== (i % 2 === 0 ? 1 : 0) || at(6, i) !== (i % 2 === 0 ? 1 : 0)) timing = false; }
  /* the format word, read as a reader reads it, against the 32 valid words; level M is 00 */
  let f = 0; const bit = (x, y) => { f = (f << 1) | at(x, y); };
  for (let i = 0; i < 6; i++) bit(i, 8); bit(7, 8); bit(8, 8); bit(8, 7); for (let j = 5; j >= 0; j--) bit(8, j);
  const words = {}; for (let dd = 0; dd < 32; dd++) { let v = dd << 10; for (let i = 14; i >= 10; i--) if (v & (1 << i)) v ^= 0x537 << (i - 10); words[((dd << 10) | v) ^ 0x5412] = dd; }
  const dd = words[f]; const format = dd !== undefined && dd >> 3 === 0;
  return { size, version: (size - 17) / 4, quiet: border === 0, finders, timing, format, mask: dd !== undefined ? dd & 7 : null };
}
async function qrAt(g, where) {
  if (where === "print") { const page = await printPage(g); const q = await g.ev(qrMatrix); await page.emulateMedia({ media: null }); return q; }
  await g.load("desk", where, ST["handover-show"].q); return g.ev(qrMatrix);
}
const QR_WHERE = [SZ.D1, "print"];
def({ id: "QR-01", section: "PRINT", owner: "KEEP", closes: ["keep 10", "T4"], sizes: QR_WHERE, scenes: ["handover-show", "print"], limit: "a valid code, #111111 on #ffffff, nothing over it, at least print.qrMinShowPx wide in the show view",
  run: async (g) => { const out = [];
    for (const where of QR_WHERE) { const q = await qrAt(g, where); const id = where === "print" ? "QR-01.b" : "QR-01.a", scene = where === "print" ? "print" : "handover-show", size = where === "print" ? "print" : where;
      if (!q) { out.push(R(id, scene, size, "fail", "no qr")); continue; }
      const s = qrStructure(q); const fills = q.fills.includes("#111111") && q.fills.includes("#ffffff") && q.fills.every((c) => c === "#111111" || c === "#ffffff");
      const over = where === "print" ? null : await g.ev(() => { const G = window.__gate, e = G.qa("qr").find((x) => G.painted(x)); const h = G.hit(e, false); return h.ok; });
      const wide = where === "print" || q.w >= L("print.qrMinShowPx");
      out.push(R(id, scene, size, ok(s.quiet && s.finders && s.timing && s.format && fills && (over === null || over === L("hit.cols") * L("hit.rows")) && wide), { ...s, fills: [...new Set(q.fills)], hit: over, width: q.w })); }
    return out; } });
const qrEncoder = () => { const tries = [process.env.GIFT_QR_MODULE, null]; for (const t of tries) { try { const req = createRequire(t ? path.resolve(t, "package.json") : path.join(REPO, "package.json")); return req(t ? path.resolve(t) : req.resolve("qrcode")); } catch (e) { /* next */ } } return null; };
def({ id: "QR-02", section: "PRINT", owner: "KEEP", closes: ["keep 10"], sizes: QR_WHERE, scenes: ["handover-show", "print"], limit: "every module equal to an independent encoder's, level M",
  run: async (g) => { const enc = qrEncoder(); if (!enc) return QR_WHERE.map((w) => R("QR-02", w === "print" ? "print" : "handover-show", w === "print" ? "print" : w, "not-run", { why: "no qrcode encoder resolves (GIFT_QR_MODULE unset; none from the repository root)" }));
    const ref = enc.create(LINK, { errorCorrectionLevel: "M" }), n = ref.modules.size, out = [];
    for (const where of QR_WHERE) { const q = await qrAt(g, where); const s = qrStructure(q); let diff = 0;
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if ((q.M[y + 4] || [])[x + 4] !== (ref.modules.get(y, x) ? 1 : 0)) diff++;
      out.push(R("QR-02", where === "print" ? "print" : "handover-show", where === "print" ? "print" : where, ok(diff === 0 && s.size === n), { diff, version: s.version, mask: s.mask, encoderMask: ref.maskPattern }));
      if (diff === 0 && !fs.existsSync(path.join(GATE, "qr-golden.json"))) fs.writeFileSync(path.join(GATE, "qr-golden.json"), JSON.stringify({ link: "the link", size: n, rows: q.M.slice(4, 4 + n).map((r) => r.slice(4, 4 + n).join("")) }) + "\n"); }
    return out; } });
def({ id: "QR-03", section: "PRINT", owner: "KEEP", closes: ["keep 10"], sizes: QR_WHERE, scenes: ["handover-show", "print"], limit: "the matrix equals qr-golden.json",
  run: async (g) => { const gold = readJSON("qr-golden.json", null); if (!gold) return QR_WHERE.map((w) => R("QR-03", w === "print" ? "print" : "handover-show", w === "print" ? "print" : w, "not-run", { why: "no qr-golden.json until QR-02 has passed once" }));
    const out = []; for (const where of QR_WHERE) { const q = await qrAt(g, where); const rows = q.M.slice(4, 4 + gold.size).map((r) => r.slice(4, 4 + gold.size).join(""));
      out.push(R("QR-03", where === "print" ? "print" : "handover-show", where === "print" ? "print" : where, ok(rows.join() === gold.rows.join()), { equal: rows.join() === gold.rows.join() })); } return out; } });

/* ── KEEP: the eleven things the work must not lose ── */
def({ id: "KEEP-02", section: "KEEP", owner: "KEEP", closes: ["keep 2"], sizes: D1ONLY, scenes: ["redeem", "redeem-nonames"], limit: "O&C in #4f46e5 on a drawn plate, the five lines on one left; with names=0 the lone ampersand and no names anywhere",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) {
      await g.load("desk", size, ST.redeem.q);
      const v = await g.ev(() => { const G = window.__gate, f = G.q("front"), gram = G.q("gram"), amp = gram && gram.querySelector(".amp"), plate = f && f.querySelector(".plate");
        const lefts = G.leaves(f).filter((l) => l.r && !gram.contains(l.el) && G.cs(l.el).textAlign !== "right").map((l) => l.el.getBoundingClientRect().left);
        return { gram: gram ? gram.textContent.replace(/\s+/g, "") : null, amp: amp ? G.cs(amp).color : null, plate: !!plate && (G.cs(plate).boxShadow !== "none" || G.draws(plate)), lefts: lefts.map((x) => Math.round(x * 10) / 10) }; });
      /* the five lines are the leaves that share the leftmost edge with the most others */
      const groups = {}; v.lefts.forEach((x) => { const k = Math.round(x); groups[k] = (groups[k] || []).concat(x); }); const five = Object.values(groups).sort((a, b) => b.length - a.length)[0] || [];
      const spread = five.length ? Math.max(...five) - Math.min(...five) : null;
      out.push(R("KEEP-02", "redeem", size, ok(v.gram === "O&C" && v.amp === "rgb(79, 70, 229)" && v.plate && five.length >= PL("KEEP-02.lines") && spread <= PL("KEEP-02.lefts")), { gram: v.gram, amp: v.amp, plate: v.plate, lines: five.length, spread }));
      await g.load("desk", size, ST["redeem-nonames"].q);
      const n = await g.ev(() => { const G = window.__gate, f = G.q("front"), gram = G.q("gram"); return { reads: /For the two of you/.test(G.visible(f)), gram: gram ? gram.textContent.replace(/\s+/g, "") : null, names: G.scan().filter((s) => /\b(Orla|Conor)\b/.test(s)).length }; });
      out.push(R("KEEP-02", "redeem-nonames", size, ok(n.reads && n.gram === "&" && n.names === 0), n)); }
    return out; } });
def({ id: "KEEP-03", section: "KEEP", owner: "KEEP", closes: ["keep 3"], sizes: D1ONLY, scenes: ["redeem"], limit: "the edge #4338ca, 4, 3 or 2 px below the front by the object's size class; the pixels agree",
  run: async (g) => { const out = [], bySize = PL("KEEP-03.edgePx");
    for (const size of D1ONLY) { await g.load("desk", size, ST.redeem.q);
      /* "by size" is the object's size class; how far it shows is read from layout, which the resting 3D matrix does not bend */
      const v = await g.ev(() => { const G = window.__gate, e = G.q("edge"), f = G.q("front"), ob = G.q("object"); const fr = f.getBoundingClientRect();
        return { cls: ob.classList.contains("is-s") ? "s" : ob.classList.contains("is-m") ? "m" : "l", painted: !!G.painted(e), colour: G.cs(e).backgroundColor, shows: e.offsetTop + e.offsetHeight - (f.offsetTop + f.offsetHeight), screen: Math.round((e.getBoundingClientRect().bottom - fr.bottom) * 10) / 10, x: fr.left + fr.width / 2, y: fr.bottom }; });
      const want = { [size]: bySize[v.cls] };
      const col = await g.px({ x: Math.floor(v.x), y: Math.floor(v.y - 1), width: 1, height: want[size] + 3 }, (d) => { const o = []; for (let i = 0; i < d.data.length; i += 4) o.push([d.data[i], d.data[i + 1], d.data[i + 2]]); return o; });
      const edgePx = col.filter((p) => Math.abs(p[0] - 0x43) + Math.abs(p[1] - 0x38) + Math.abs(p[2] - 0xca) <= PL("KEEP-03.colourSum")).length;
      out.push(R("KEEP-03", "redeem", size, ok(v.painted && v.colour === "rgb(67, 56, 202)" && Math.abs(v.shows - want[size]) < PL("OBJ-07.squarePx") && Math.abs(edgePx - want[size]) <= PL("KEEP-03.edgeTolPx")), { size: v.cls, painted: v.painted, colour: v.colour, shows: v.shows, screen: v.screen, edgePx }, want[size] + " px")); }
    return out; } });
def({ id: "KEEP-08", section: "KEEP", owner: "KEEP", closes: ["keep 8"], derived: true, sizes: [], scenes: [], limit: "COPY-09, as there",
  derive: (results) => { const rs = results.filter((r) => r.id.split(".")[0] === "COPY-09"); if (!rs.length) return [R("KEEP-08", "*", "*", "not-run", { why: "COPY-09 not in this run" })];
    const bad = rs.filter((r) => r.status !== "pass"); return [R("KEEP-08", "*", "*", bad.length ? "fail" : "pass", { of: rs.length, notPass: bad.map((r) => r.scene + " " + r.size) })]; } });
const KEEP10 = (id) => ["S-01", "S-02", "S-03", "S-04", "S-05", "S-06", "G0-03", "G0-08", "G0-09", "G0-10", "CUST-01", "CUST-02", "CUST-03", "CUST-04", "RM-01", "A11Y-10", "PRINT-01", "QR-01", "QR-02", "QR-03"].includes(id.split(".")[0]) || (id.split(".")[0] === "MOT-15" && id !== "MOT-15.legacy");
def({ id: "KEEP-10", section: "KEEP", owner: "KEEP", closes: ["keep 10"], derived: true, sizes: [], scenes: [], limit: "MOT-15 but .legacy, S-01 to S-06, G0-03, G0-08 to G0-10, CUST-01 to CUST-04, RM-01, A11Y-10, PRINT-01, QR-01 to QR-03: all hold",
  derive: (results) => { const rs = results.filter((r) => KEEP10(r.id)); if (!rs.length) return [R("KEEP-10", "*", "*", "not-run", { why: "none of its rows in this run" })];
    const bad = rs.filter((r) => r.status === "fail" || r.status === "error" || r.status === "absent"), unrun = [...new Set(rs.filter((r) => r.status === "not-run").map((r) => r.id))];
    const ids = [...new Set(rs.map((r) => r.id.split(".")[0]))];
    /* a row that did not run is not a pass: with no failure but an unrun row the whole is not-run */
    return [R("KEEP-10", "*", "*", bad.length ? "fail" : unrun.length ? "not-run" : "pass", { rows: ids.length, results: rs.length, failing: [...new Set(bad.map((r) => r.id))], ...(unrun.length ? { why: "not run: " + unrun.join(", ") } : {}) })]; } });
def({ id: "KEEP-09", section: "KEEP", owner: "KEEP", closes: ["keep 9"], sizes: D1ONLY, scenes: ["handover-show"], limit: "the show view: A11Y-11 and CUST-05 hold; a sealed envelope beside the code; the heading",
  run: async (g) => { const out = [], byId = Object.fromEntries(CAT.map((a) => [a.id, a]));
    /* A11Y-11's results from this run when it ran, otherwise run it here */
    const done = g.results.filter((r) => r.id === "A11Y-11"), a11 = done.length ? done : await byId["A11Y-11"].run(g);
    for (const size of D1ONLY) { await g.load("desk", size, ST["handover-show"].q);
      const c5 = await byId["CUST-05"].sweep(g, ST["handover-show"], size);
      const v = await g.ev(() => { const G = window.__gate, v = G.q("show-view"), env = v && G.qa("env-any").find((e) => v.contains(e) && G.painted(e)), seal = v && G.qa("seal-any").find((e) => v.contains(e) && G.painted(e)), flap = v && G.qa("flap-any").find((e) => v.contains(e) && G.painted(e));
        const code = v && [...v.querySelectorAll("*")].find((e) => G.painted(e) && [...e.childNodes].some((n) => n.nodeType === 3 && /\w{5}-\w{5}-\w{5}/.test(n.textContent))); const h = document.getElementById("show-h");
        return { env: !!env, seal: !!seal, shut: flap ? Math.abs(G.rotX(flap)) < 1 : false, code: !!code, heading: !!h && !!G.painted(h) && !!h.textContent.trim() }; });
      const mine = a11.filter((r) => r.size === size), holds = mine.every((r) => r.status === "pass") && c5.every((r) => r.status === "pass");
      out.push(R("KEEP-09", "handover-show", size, ok(holds && v.env && v.seal && v.shut && v.code && v.heading), { a11y11: mine.map((r) => r.status), cust05: c5.map((r) => r.status), ...v })); }
    return out; } });
/* M17: boxes of roles, against gate/baseline-rects.json (KEEP-11) */
const rects = (roles) => { const G = window.__gate, o = {}; for (const r of roles) { const e = G.q(r); if (e) { const b = e.getBoundingClientRect(); o[r] = [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 100) / 100); } }
  o.words = G.qa("words").map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 100) / 100); }); return o; };
def({ id: "KEEP-11", section: "KEEP", owner: "KEEP", closes: ["keep 11"], sizes: [SZ.D1, SZ.D2], scenes: ["redeem"], limit: "the desk page: ground #111111; card, head, words and start within KEEP-11.rectPx of the baseline; words left of the object; no scroll; the opening clear of the words",
  run: async (g) => { const base = readJSON("baseline-rects.json", null), out = [];
    for (const size of [SZ.D1, SZ.D2]) {
      if (!base) { out.push(R("KEEP-11", "redeem", size, "not-run", { why: "no gate/baseline-rects.json" })); continue; }
      await g.load("desk", size, ST.redeem.q); await g.ev(() => window.scrollTo(0, 0));
      const now = await g.ev(rects, ["card", "head", "start", "object"]), was = base["redeem@" + size];
      const v = await g.ev(() => { const G = window.__gate, ob = G.q("object").getBoundingClientRect(); return { ground: G.cs(document.body).backgroundColor, scroll: document.documentElement.scrollHeight > innerHeight, left: G.qa("words").every((e) => e.getBoundingClientRect().right <= ob.left) }; });
      const off = []; for (const k of ["card", "head", "start"]) if (!was[k] || now[k].some((x, i) => Math.abs(x - was[k][i]) > PL("KEEP-11.rectPx"))) off.push(k);
      if (now.words.length !== was.words.length || now.words.some((w, i) => w.some((x, j) => Math.abs(x - was.words[i][j]) > PL("KEEP-11.rectPx")))) off.push("words");
      const s = await opening(g, size);
      const near = s.rows.filter((r) => r[1].wg != null && r[1].wg < L("opening.clearancePx"));
      out.push(R("KEEP-11", "redeem", size, ok(v.ground === "rgb(17, 17, 17)" && !off.length && v.left && !v.scroll && !near.length), { ...v, moved: off, nearMs: near.length ? near[0][0] : null })); }
    return out; } });

/* ── ids fixed before the first pass (7.1): listed, never run ── */
const reserve = (ids, owner, why) => ids.forEach((id) => def({ id, section: id.split("-")[0], owner, reserved: true, limit: why }));
const range = (p, a, b, skip = []) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => !skip.includes(n)).map((n) => p + "-" + String(n).padStart(2, "0"));
reserve(range("OPEN", 17, 28), "W2", "W2's new rows, as W2's section 7.1 maps them (OPEN-19 is W3-38, W2's tail row tightened)");
reserve(["RM-04"], "W2", "W2's new reduced-motion row");
reserve(["OBJ-31"], "W4-0", "W4's new row, as W4 section 7.1 numbers it");
reserve(["OBJ-25", "OBJ-26", "OBJ-28", "OBJ-29", "OBJ-30", "OBJ-32", "OBJ-33", "OBJ-37", "OBJ-38", "OBJ-39"], "W4-1", "W4's new row, as W4 section 7.1 numbers it");
reserve([...range("OBJ", 17, 24), "OBJ-27", "OBJ-34", "OBJ-35", "OBJ-36"], "W4-2", "W4's new row, as W4 section 7.1 numbers it");
reserve(["OBJ-40"], "W4-2", "W1-X01, written at W1's pass");
reserve(["A11Y-14", "A11Y-15", "HIT-03", "HIT-04", "VEN-17", ...range("VEN", 19, 21), "CUST-06"], "W1", "W1's new rows, as W1's section 7.1 maps them");
reserve(["VEN-18"], "W1", "W1-S03's centres");
reserve([...range("MOT", 21, 34, [24, 30]), ...range("RM", 5, 7)], "W3", "W3's new rows, as the fold table maps them; MOT-24 and MOT-30 are not issued");
reserve(["VEN-22"], "W5a", "W5-17");
reserve(["END-08", "END-09", "END-10"], "W5b", "W5-19, W5-22, W5-23");

/* ── MOT-06: only opacity and transform are ever transitioned; CUST-03: the copy payloads ── */
def({ id: "MOT-06", section: "MOT", owner: "W1", closes: ["R07", "MO-14"], sizes: D1ONLY, scenes: STATES.map((s) => s.name), limit: "only opacity and transform transitioned, by computed style and by the transitionrun log, hover and focus included",
  run: async (g) => { const out = [];
    for (const size of D1ONLY) for (const st of STATES) { const page = await g.load("desk", size, st.q);
      const declared = await g.ev(() => { const off = new Set(); document.querySelectorAll("*").forEach((e) => { const c = getComputedStyle(e), ps = c.transitionProperty.split(/\s*,\s*/), ds = c.transitionDuration.split(/\s*,\s*/).map(parseFloat);
        ps.forEach((p, i) => { if ((ds[i % ds.length] || 0) > 0 && p !== "opacity" && p !== "transform" && p !== "none") off.add(p); }); }); window.__gate.t0 = window.__gate.trans.length; return [...off]; });
      /* hover and focus each painted control, then read what ran */
      const n = await g.ev((ctl) => [...document.querySelectorAll(ctl)].filter((e) => window.__gate.painted(e)).length, CTRL);
      for (let i = 0; i < Math.min(n, 24); i++) { const c = await g.ev(({ ctl, i }) => { const e = [...document.querySelectorAll(ctl)].filter((x) => window.__gate.painted(x))[i]; if (!e) return null; const r = e.getBoundingClientRect(); e.focus({ preventScroll: true }); return r.width && r.top >= 0 && r.bottom <= innerHeight ? [r.left + r.width / 2, r.top + r.height / 2] : null; }, { ctl: CTRL, i });
        if (c) await page.mouse.move(c[0], c[1]); }
      /* transitionrun fires when a transition is created, delay or not: two frames are enough */
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const ran = await g.ev(() => [...new Set(window.__gate.trans.slice(window.__gate.t0).map((x) => x.prop).filter((p) => p !== "opacity" && p !== "transform"))]);
      out.push(R("MOT-06", st.name, size, ok(!declared.length && !ran.length), { declared, ran })); }
    return out; } });
def({ id: "CUST-03", section: "VEN", owner: "KEEP", closes: ["keep 10"], sizes: [SZ.D1], scenes: ["handover", "handover-show", "flipped"], limit: "each copy control copies exactly the code or exactly the link, and live says which",
  run: async (g) => { const out = [], size = SZ.D1;
    for (const [st, roles] of [["handover", ["copy-code", "copy-link"]], ["handover-show", ["copy-code", "copy-link"]], ["flipped", ["copy-code"]]]) for (const role of roles) {
      await g.load("desk", size, ST[st].q);
      const v = await g.ev((role) => { const G = window.__gate, e = G.qa(role).find((x) => G.painted(x)) || G.q(role); if (!e) return null; const n0 = G.copies.length; e.click(); const c = G.copies.slice(n0); return { texts: [...new Set(c.map((x) => x.text))], n: c.length }; }, role);
      await g.cur.page.waitForTimeout(PL("wait.fieldMs")); const live = await g.ev(() => (window.__gate.q("live") || {}).textContent || "");
      if (!v) { out.push(R("CUST-03", st, size, "fail", "no " + role, "", { role })); continue; }
      const want = role === "copy-code" ? CODE : LINK, word = role === "copy-code" ? /\bcode\b/i : /\blink\b/i;
      out.push(R("CUST-03", st, size, ok(v.n > 0 && v.texts.length === 1 && v.texts[0] === want && word.test(live)), { exact: v.texts.length === 1 && v.texts[0] === want, copies: v.n, live: live.slice(0, 60) }, "", { role })); }
    return out; } });
/* from: the other specs' rows folded into each id, as W0 section 7.1 maps them (4.11). --list prints it */
const FROM = {
  "HIT-01": ["W1-T01"], "HIT-02": ["W1-T03"], "VEN-11": ["W1-S01"], "MOT-03": ["W1-S03", "W3-09"], "VEN-18": ["W1-S03"],
  "A11Y-06": ["W1-M01"], "MOT-11": ["W1-M03", "W3-35"], "A11Y-03": ["W1-M04"], "A11Y-04": ["W1-M04"], "A11Y-05": ["W1-M04"], "A11Y-07": ["W1-M05"],
  "A11Y-08": ["W1-M06"], "MOT-06": ["W1-M07", "W3-14"], "MOT-17": ["W1-M07", "W3-14"], "MOT-18": ["W3-14"],
  "OPEN-13": ["W2-08"], "OPEN-05": ["W2-08"], "OPEN-04": ["W2-11"], "OPEN-15": ["W2-11"], "OPEN-16": ["W2-18"], "END-06": ["W2-28"],
  "OPEN-19": ["W2-17", "W3-38"],
  "MOT-01": ["W3-01", "W3-03", "W3-15"], "MOT-02": ["W3-04", "W3-05", "W3-07"], "MOT-04": ["W3-11"], "MOT-05": ["W3-12"], "MOT-20": ["W3-13"], "MOT-19": ["W3-16"],
  "MOT-34": ["W3-10"], "MOT-15": ["W3-17"], "MOT-08": ["W3-20", "W3-25"], "MOT-07": ["W3-21"], "MOT-25": ["W3-22"], "MOT-09": ["W3-24"],
  "MOT-12": ["W3-30"], "MOT-10": ["W3-31", "W3-32"], "MOT-13": ["W3-41"],
  "MOT-21": ["W3-02"], "MOT-22": ["W3-06"], "MOT-23": ["W3-08"], "MOT-26": ["W3-23"], "MOT-27": ["W3-26"], "MOT-28": ["W3-33"], "MOT-29": ["W3-34"], "MOT-31": ["W3-36"], "MOT-32": ["W3-37"], "MOT-33": ["W3-39"],
  "RM-01": ["W3-50"], "RM-05": ["W3-51"], "RM-06": ["W3-52"], "RM-07": ["W3-53"],
  "MOT-14": ["W5-36"], "EM-04": ["W5-26"], "MOT-16": ["W5-38"], "VEN-22": ["W5-17"], "END-08": ["W5-19"], "END-09": ["W5-22"], "END-10": ["W5-23"],
  "END-02": ["W5-01", "W5-18"], "END-04": ["W5-17", "W5-21"], "QR-01": ["W5-07", "W5-24"], "OBJ-40": ["W1-X01"],
};
for (const [id, f] of Object.entries(FROM)) { const a = CAT.find((x) => x.id === id); if (!a) throw new Error("FROM names an id the catalogue lacks: " + id); a.from = f; }

/* ── SND: sound (brief N11; DELEGATED rows 31 to 33) ──────────────────────
   Each object cue is measured against the motion as drawn: a probe reads the moving part's computed style on every
   frame, and a cue is on time when it plays within SND_MS of the first frame that shows its moment (the start of a
   move, or the press at contact). The levels and files are the ones gift/sfx/cues.json sets. */
const SND_MS = 30, SND_MOTION = ["seal", "fly", "land", "lift", "open", "rise", "rest", "turn", "start"];
const SND_SELS = { fly: "[data-fly] .fly-x", flyl: "[data-fly] .fly-l", words: "[data-made]", w: "#card .seal.is-w", oss: "#card .os-s", hinge: "#card .of-hinge", card: "#card .o-card", k: "#card .seal.is-k", turn: "#card .turn", paper: "[data-paper]" };
async function sndSample(g) {
  await g.ev((sels) => {
    window.__sndS = []; if (window.__sndOn) return; window.__sndOn = 1;
    const tick = (ts) => { const row = { ts }; for (const k in sels) { const e = document.querySelector(sels[k]); if (!e) { row[k] = null; continue; }
      const cs = getComputedStyle(e), m = cs.transform === "none" ? new DOMMatrix() : new DOMMatrix(cs.transform); row[k] = { tr: cs.transform, op: +cs.opacity, a: m.a, f: m.f }; }
      window.__sndS.push(row); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }, SND_SELS);
}
/* the first frame that shows each cue's moment, from the samples, near the cue's own time t */
function sndRendered(S, name, t) {
  const first = (k, a, b, fn = (v) => v.tr) => { for (let i = 1; i < S.length; i++) { const p = S[i - 1][k], q = S[i][k]; if (S[i].ts < a || S[i].ts > b || !p || !q) continue; if (fn(p) !== fn(q)) return S[i].ts; } return null; };
  const where = (k, a, b, pr) => { for (const r of S) if (r.ts >= a && r.ts <= b && r[k] && pr(r[k])) return r.ts; return null; };
  const least = (k, a, b) => { let m = null; for (const r of S) if (r.ts >= a && r.ts <= b && r[k] && (!m || r[k].a < m.v - 1e-6)) m = { v: r[k].a, ts: r.ts }; return m && m.ts; };
  const rise = (k, a, b) => { let mx = -Infinity; for (const r of S) { if (r.ts < a || r.ts > b || !r[k]) continue; if (r[k].f > mx + 0.01) mx = r[k].f; else if (r[k].f < mx - 0.02) return r.ts; } return null; };
  const mn = (x, y) => (x == null ? y : y == null ? x : Math.min(x, y));
  switch (name) {
    case "confirm": return first("words", t - 120, t + 120, (v) => v.op + v.tr);
    case "fly": return mn(first("fly", t - 120, t + 150), first("flyl", t - 120, t + 150));
    case "land": return where("w", t - 120, t + 120, (v) => v.op > 0);
    case "seal": return least("w", t - 60, t + 80);
    case "lift": return where("oss", t - 120, t + 150, (v) => v.f < -0.02);
    case "open": return first("hinge", t - 100, t + 150);
    case "rise": return rise("card", t - 300, t + 150);
    case "rest": return least("k", t - 60, t + 80);
    case "turn": return first("turn", t - 120, t + 150);
    case "start": return first("paper", t - 120, t + 150);
  }
  return null;
}
async function sndRead(g, from) { return g.ev((n) => ({ log: (window.__sfxLog || []).slice(n), S: window.__sndS || [] }), from); }
function sndTimed(id, scene, size, want, got) {
  const out = [];
  for (const name of want) {
    const c = got.log.find((x) => x.name === name);
    if (!c) { out.push(R(id, scene, size, "fail", { cue: name, missing: true }, "named at its moment", { role: name })); continue; }
    const at = sndRendered(got.S, name, c.t);
    if (at == null) { out.push(R(id, scene, size, "error", "nothing to measure: the moment of " + name + " was not found in the frames", "", { role: name })); continue; }
    const off = Math.round(c.t - at);
    out.push(R(id, scene, size, ok(Math.abs(off) <= SND_MS), { cue: name, offsetMs: off, played: c.played }, "within " + SND_MS + " ms of the frame that shows it", { role: name }));
  }
  return out;
}
def({ id: "SND-01", section: "S", owner: "KEEP", closes: ["N11"], sizes: ["file"], limit: "eleven object cues, each its cues.json file and level; one Audio made, only after a press; no autoplay, no audio element",
  run: async ({ text }) => {
    const cues = JSON.parse(fs.readFileSync(path.join(GIFT, "sfx", "cues.json"), "utf8")).cues;
    const m = text.match(/var SFX = \{([^]*?)\};/), table = {};
    if (m) for (const x of m[1].matchAll(/(\w+):\s*\["([\w.]+)",\s*([\d.]+)\]/g)) table[x[1]] = [x[2], +x[3]];
    const want = [...SND_MOTION, "copy", "confirm"], off = want.filter((n) => !table[n] || !cues[n] || table[n][0] !== cues[n].file || table[n][1] !== cues[n].gain);
    const extra = Object.keys(table).filter((n) => !want.includes(n));
    const audio = (text.match(/new Audio\(/g) || []).length, auto = /<audio\b|\.autoplay\b|\sautoplay[\s>=]/i.test(text), off2 = /sound"\) === "off"/.test(text);
    return [R("SND-01", "file", "file", ok(m && !off.length && !extra.length && audio === 1 && !auto && off2), { cues: Object.keys(table).length, off, extra, newAudio: audio, autoplay: auto, soundOff: off2 })];
  } });
def({ id: "SND-02", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 32", "DELEGATED 33"], sizes: D1ONLY, scenes: ["mint"], limit: "the mint names confirm, fly, land and seal, each within SND_MS of its frame; with no press nothing plays and no sound is fetched",
  run: async (g) => { const out = []; for (const size of D1ONLY) {
    await g.load("desk", size, ST.mint.q); await sndSample(g);
    const n = await g.ev(() => window.__sfxLog.length);
    await g.ev(() => window.__gift.replay()); await g.cur.page.waitForTimeout(1700);
    const got = await sndRead(g, n);
    out.push(R("SND-02", "mint", size, ok(got.log.map((x) => x.name).join(" ") === "confirm fly land seal"), { names: got.log.map((x) => x.name) }, "in this order", { role: "order" }));
    out.push(...sndTimed("SND-02", "mint", size, ["confirm", "fly", "land", "seal"], got));
    const played = got.log.filter((x) => x.played).length, fetched = g.net.filter((u) => /\/sfx\//.test(u)).length;
    out.push(R("SND-02", "mint", size, ok(!played && !fetched), { played, fetched }, "silent before a press", { role: "no-press" }));
  } return out; } });
def({ id: "SND-03", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 32", "DELEGATED 33"], sizes: D1ONLY, scenes: ["redeem"], limit: "pressed: lift, open, rise, rest and turn play, each within SND_MS of its frame; ?sound=off plays nothing and fetches nothing",
  run: async (g) => { const out = []; for (const size of D1ONLY) {
    await g.load("desk", size, "scene=redeem&idle=off"); await sndSample(g);
    await pressAt(g, { css: "#open-seal" }); await g.cur.page.waitForTimeout(2900);
    await pressAt(g, { css: "[data-turn]" }); await g.cur.page.waitForTimeout(1200);
    const got = await sndRead(g, 0);
    out.push(...sndTimed("SND-03", "redeem", size, ["lift", "open", "rise", "rest", "turn"], got));
    const notPlayed = got.log.filter((x) => !x.played).map((x) => x.name);
    out.push(R("SND-03", "redeem", size, ok(got.log.length >= 5 && !notPlayed.length), { names: got.log.map((x) => x.name), notPlayed }, "the file plays its own cues after a press", { role: "played" }));
    await g.load("desk", size, "scene=redeem&idle=off&sound=off");
    await pressAt(g, { css: "#open-seal" }); await g.cur.page.waitForTimeout(2600);
    const off = await sndRead(g, 0), fetched = g.net.filter((u) => /\/sfx\//.test(u)).length;
    out.push(R("SND-03", "redeem", size, ok(off.log.length >= 4 && !off.log.some((x) => x.played) && !fetched), { named: off.log.length, played: off.log.filter((x) => x.played).length, fetched }, "?sound=off: named, never played", { role: "sound-off" }));
  } return out; } });
def({ id: "SND-04", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 32"], sizes: D1ONLY, scenes: ["redeem", "mint"], limit: "reduced motion: no motion cue; copy and confirm stay",
  run: async (g) => { const out = []; for (const size of D1ONLY) {
    await g.load("reduced", size, "scene=redeem&idle=off");
    await pressAt(g, { css: "#open-seal" }); await g.cur.page.waitForTimeout(1900);
    await pressAt(g, { css: "[data-turn]" }); await g.cur.page.waitForTimeout(500);
    await pressAt(g, { css: ".face-back [data-copy]" }); await g.cur.page.waitForTimeout(300);
    const a = await sndRead(g, 0);
    await g.load("reduced", size, ST.mint.q);
    const n = await g.ev(() => window.__sfxLog.length); await g.ev(() => window.__gift.replay()); await g.cur.page.waitForTimeout(700);
    const b = await sndRead(g, n), names = a.log.map((x) => x.name).concat(b.log.map((x) => x.name));
    out.push(R("SND-04", "redeem", size, ok(names.join(" ") === "copy confirm"), { names }, "copy, then confirm; nothing else", { role: "reduced" }));
  } return out; } });
/* how each file is played (SFXSHAPE in gift-h.html, read by build-live.mjs too) and how long each is heard for */
const sndShape = (text) => { const m = text.match(/var SFXSHAPE = (\{.*?\});/); try { return m ? JSON.parse(m[1]) : null; } catch { return null; } };
const sndHeard = (cues, shape, n) => { const c = cues[n], sh = (shape && shape[n]) || {}, whole = c.seconds - (sh.skip || 0); return Math.round(1000 * (sh.end ? Math.min(sh.end, whole) : whole)); };
def({ id: "SND-05", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 34"], sizes: ["file"], limit: "both players shape the files the same way: rest starts inside its attack (30 to 60 ms in), start fades to silence before its file ends; the mp3s are unchanged",
  run: async ({ text }) => {
    const cues = JSON.parse(fs.readFileSync(path.join(GIFT, "sfx", "cues.json"), "utf8")).cues, sh = sndShape(text);
    const live = fs.readFileSync(path.join(GIFT, "build-live.mjs"), "utf8");
    const rest = sh && sh.rest && sh.rest.skip, st = sh && sh.start;
    const names = sh ? Object.keys(sh).filter((n) => !cues[n]) : ["(no SFXSHAPE)"];
    const gift = /a\.currentTime = skip/.test(text) && /a\.pause\(\)/.test(text);
    const page = /live\.match\(\/var SFXSHAPE/.test(live) && /s\.start\(t0, sh\.skip \|\| 0\)/.test(live) && /linearRampToValueAtTime\(0, t0 \+ sh\.end\)/.test(live) && /s\.stop\(t0 \+ sh\.end/.test(live);
    return [
      R("SND-05", "file", "file", ok(rest >= 0.03 && rest <= 0.06), { restSkipMs: rest == null ? null : Math.round(rest * 1000) }, "rest's tick on the contact frame", { role: "rest-skip" }),
      R("SND-05", "file", "file", ok(st && st.hold > 0 && st.end > st.hold && st.end < cues.start.seconds), { holdMs: st && Math.round(st.hold * 1000), endMs: st && Math.round(st.end * 1000), fileMs: Math.round(cues.start.seconds * 1000) }, "start fades out before its file ends", { role: "start-fade" }),
      R("SND-05", "file", "file", ok(sh && !names.length && gift && page), { unknown: names, giftPlayer: gift, pagePlayer: page }, "one shape, read by both players", { role: "both-players" }),
    ];
  } });
def({ id: "SND-06", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 32", "DELEGATED 34"], sizes: D1ONLY, scenes: ["mint", "redeem", "start"], limit: "no object cue is heard for longer than the motion still to run when it sounds",
  run: async (g) => { const out = []; const cues = JSON.parse(fs.readFileSync(path.join(GIFT, "sfx", "cues.json"), "utf8")).cues, sh = sndShape(g.text || fs.readFileSync(path.join(GIFT, "gift-h.html"), "utf8"));
    for (const size of D1ONLY) {
      await g.load("desk", size, ST.mint.q);
      const n = await g.ev(() => window.__sfxLog.length); await g.ev(() => window.__gift.replay()); await g.cur.page.waitForTimeout(1700);
      const a = (await sndRead(g, n)).log;
      await g.load("desk", size, "scene=redeem&idle=off");
      await pressAt(g, { css: "#open-seal" }); await g.cur.page.waitForTimeout(2900);
      await pressAt(g, { css: "[data-turn]" }); await g.cur.page.waitForTimeout(1200);
      await pressAt(g, { role: "start" }); await g.cur.page.waitForTimeout(1600);
      const b = (await sndRead(g, 0)).log, log = a.concat(b).filter((x) => x.motion != null);
      for (const name of SND_MOTION.concat("confirm")) {
        const c = log.filter((x) => x.name === name);
        if (!c.length) { if (name !== "confirm") out.push(R("SND-06", "redeem", size, "fail", { cue: name, missing: true }, "named with its motion", { role: name })); continue; }
        const heard = sndHeard(cues, sh, name), left = Math.min(...c.map((x) => x.motion));
        out.push(R("SND-06", name === "confirm" || name === "fly" || name === "land" || name === "seal" ? "mint" : name === "start" ? "start" : "redeem", size, ok(heard <= left), { cue: name, heardMs: heard, motionLeftMs: left }, "heard no longer than its motion runs on", { role: name }));
      }
    } return out; } });
def({ id: "SND-07", section: "SND", owner: "KEEP", closes: ["N11", "DELEGATED 32", "DELEGATED 34"], sizes: ["file"], limit: "the playthrough's hand is silent under reduced motion (no press tick, and the text is pasted, so no keys); a real press is never narrated",
  run: async () => {
    const live = fs.readFileSync(path.join(GIFT, "build-live.mjs"), "utf8");
    const calls = [...live.matchAll(/hand\("(press|key)"\)/g)].length, gated = /if \(!reduced\(\)\) hand\("press"\)/.test(live), paste = /if \(reduced\(\)\) \{ setVal\(el, text, "insertFromPaste"/.test(live);
    return [R("SND-07", "file", "file", ok(calls === 2 && gated && paste), { handCalls: calls, pressGated: gated, keysPasted: paste }, "reduced motion: copy and confirm only, in the playthrough too", { role: "reduced-hand" })];
  } });
/* CATALOGUE-END */

/* ── the run ────────────────────────────────────────────────────────── */
const SECTION_ORDER = ["S", "sweep", "VEN", "OPEN", "MOT", "OBJ", "END", "A11Y", "RM", "FORCED", "PRINT", "SND", "KEEP"];
function selected() {
  if (!ARGV.only || ARGV.only === true) return CAT;
  const toks = String(ARGV.only).split(",").map((s) => s.trim()).filter(Boolean);
  for (const t of toks) {
    if (t === "MO" || /^MO-\d+/.test(t)) usage("did you mean MOT (" + t + ")");
    if (!CAT.some((a) => a.id === t || a.id.startsWith(t + "-"))) usage("--only: no assertion or section " + t);
  }
  return CAT.filter((a) => toks.some((t) => a.id === t || a.id.startsWith(t + "-")));
}
function listCatalogue() {
  /* nine fixed columns, "-" where a column is empty: id | owner | sizes | scenes | limit | closes | from | retired | state */
  console.log("id | owner | sizes | scenes | limit | closes | from | retired | state");
  const rows = CAT.map((a) => [a.id, a.owner + (a.ownerFor.length ? " (+" + a.ownerFor.map((o) => o.owner + " for " + JSON.stringify(o.match)).join("; ") + ")" : ""),
    (a.sizes || []).join(" "), (a.scenes || []).join(" "), a.limit, a.closes.join(", "), a.from.join(", "), a.retired ? "retired: " + a.retired.why + " -> " + a.retired.successor : "",
    a.reserved ? "reserved" : a.notBuilt ? "not built: " + a.notBuilt : "built"]);
  for (const r of rows) console.log(r.map((x) => (x === "" || x == null ? "-" : x)).join(" | "));
  console.log(CAT.filter((a) => !a.reserved).length + " assertions; " + CAT.filter((a) => a.reserved).length + " reserved ids (not run)");
}
function sha(file) { return crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex"); }
function committed(relGate) { try { return JSON.parse(git(["show", "HEAD:" + path.relative(REPO, path.join(GATE, relGate)).split(path.sep).join("/")])); } catch (e) { return null; } }
function hide(v) { const s = JSON.stringify(v); return s == null ? v : JSON.parse(s.split(LINK).join("<link>").split(CODE).join("<code>")); }
function keyOf(r) { return [r.id, r.scene, r.size, r.role || ""].join("|"); }
const TOL = { geometry: 1, real: 34, speed: 0.05, contrast: 0.05 };

/* ── section 7's fixed frame set (--frames): written for the reviewer's eye, never judged ───────────── */
async function fixedFrames(g) {
  const built = [], notBuilt = [];
  const snap = async (name) => { const f = "fixed-" + name.replace(/[^\w.-]+/g, "_") + ".png"; try { await g.cur.page.screenshot({ path: path.join(g.out, f) }); built.push(f); } catch (e) { notBuilt.push(name + ": " + String(e.message || e).split("\n")[0]); } };
  const at = async (size, st, name, before) => { try { await g.load("desk", size, ST[st].q); if (before) await before(g.cur.page); await snap(name); } catch (e) { notBuilt.push(name + ": " + String(e.message || e).split("\n")[0]); } };
  const stepped = async (size, st, trig, ms, name) => { try { await g.load("desk", size, ST[st].q); await g.ev(({ src, t }) => { eval("(" + src + ")")(window.__gate); window.__gift.at(t); }, { src: trig.toString(), t: ms }); await snap(name + "-" + ms + "ms"); } catch (e) { notBuilt.push(name + " " + ms + ": " + String(e.message || e).split("\n")[0]); } };
  /* 1 */ for (const s of DESK) await at(s, "redeem", "01-redeem-sealed-" + s);
  /* 2 */ const n = PL("frames.openingStills"), total = L("opening.totalMaxMs");
  for (let i = 0; i < n; i++) await stepped(SZ.D1, "redeem", TRIG.opening, Math.round((total * i) / (n - 1)), "02-opening-" + SZ.D1);
  /* 3 */ for (const s of DESK) await at(s, "redeem", "03-redeem-opened-" + s, async () => g.ev(() => { window.__gift.open ? window.__gift.open() : window.__gift.replay(); window.__gift.settle(); }));
  /* 4 */ await at(SZ.D1, "flipped", "04-flipped-" + SZ.D1);
  /* 5 */ await at(SZ.D1, "flipped", "05-cover-text-spacing-" + SZ.D1, async (page) => { await page.addStyleTag({ content: M11_CSS }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
  /* 6 */ for (const st of ["gone", "gone-started"]) await at(SZ.D1, st, "06-" + st + "-" + SZ.D1);
  /* 7 */ await at(SZ.D1, "mint", "07-mint-settled-" + SZ.D1);
  /* 8 */ for (const ms of PL("frames.turnMs")) await stepped(SZ.D1, "redeem", TRIG.turn, ms, "08-turn-" + SZ.D1);
  /* 10 */ await at(SZ.D1, "handover", "10-handover-" + SZ.D1);
  await at(SZ.D1, "handover-show", "10-show-" + SZ.D1);
  notBuilt.push("10: message, its preview and home (the scenes do not exist until W5b)");
  /* 12 */ await at("600x1100", "email", "12-email-600x1100");
  /* 13 */ await at(SZ.D1, "flipped", "13-flipped-forced-colours-" + SZ.D1, async (page) => { await page.emulateMedia({ forcedColors: "active" }); });
  try { await g.cur.page.emulateMedia({ forcedColors: "none" }); } catch (e) { /* closed */ }
  return { built, notBuilt };
}
async function main() {
  if (ARGV.list) { listCatalogue(); return 0; }
  const sel = selected().filter((a) => !a.reserved);
  let fileAbs = path.join(GIFT, FILE);
  let rev = "", dirty = false;
  try { rev = git(["rev-parse", "--short=8", "HEAD"]).trim(); dirty = git(["status", "--porcelain", "--", "."]).trim().length > 0; } catch (e) { /* not a checkout */ }
  if (ARGV.rev && ARGV.rev !== true) {
    rev = String(ARGV.rev);
    const repoPath = path.relative(REPO, fileAbs).split(path.sep).join("/");
    let text; try { text = execFileSync("git", ["show", rev + ":" + repoPath], { cwd: GIFT, maxBuffer: 64 * 1024 * 1024 }); } catch (e) { usage("--rev: cannot read " + repoPath + " at " + rev); }
    revFile = path.join(GIFT, ".gate-rev-" + rev.replace(/[^\w]/g, "") + ".html");
    fs.writeFileSync(revFile, text); fileAbs = revFile; dirty = false;
  }
  if (!fs.existsSync(fileAbs)) usage("no file " + FILE);
  const label = ARGV.label && ARGV.label !== true ? ARGV.label : STAGE + "-" + rev;
  const outDir = path.join(RUNS, "gate", label); fs.mkdirSync(outDir, { recursive: true });
  const text = fs.readFileSync(fileAbs, "utf8");
  const results = [], timing = {}, msById = {};
  const t0 = Date.now();
  /* the shared guard proves itself first: a constant series, no rows, a zero peak and an unresolved role must read error */
  const self = selfTest();
  if (!self.pass) results.push(R("GATE-SELFTEST", "gate", "gate", "error", self));
  /* static first, no browser */
  for (const a of sel.filter((a) => a.section === "S")) { try { results.push(...(await a.run({ text }))); } catch (e) { results.push(R(a.id, "file", "file", "error", e.message)); } }
  timing.S = Date.now() - t0;
  const needBrowser = sel.some((a) => a.section !== "S" && a.section !== "KEEP") || sel.some((a) => a.section === "KEEP" && !a.derived);
  let g = null;
  if (needBrowser) {
    await takeLock();
    await memoryFloor();
    browser = await chromium.launch();
    g = new Gate(browser, pathToFileURL(fileAbs).href, outDir);
    g.text = text; g.results = results; g.sel = sel;
    for (const sec of SECTION_ORDER.slice(1)) {
      const list = sel.filter((a) => a.section === sec && !a.derived);
      if (!list.length) continue;
      const ts = Date.now();
      if (sec === "sweep") await floorSweep(g, list, results);
      else for (const a of list) {
        const ta = Date.now();
        try { const rs = await a.run(g); for (const r of rs) { results.push(r); if ((r.status === "fail" || r.status === "absent") ) await g.failFrame(r); } }
        catch (e) { results.push(R(a.id, "*", "*", "error", String(e.message || e).slice(0, 300))); }
        msById[a.id] = Date.now() - ta;
      }
      timing[sec] = Date.now() - ts;
      await g.close();
    }
    if (ARGV.frames) { const ts = Date.now(); g.fixed = await fixedFrames(g); await g.close(); timing.frames = Date.now() - ts; }
  }
  /* rows made of other rows */
  for (const a of sel.filter((a) => a.derived)) results.push(...a.derive(results, sel));
  timing.total = Date.now() - t0;
  if (browser) { await browser.close(); browser = null; }
  /* owners, stages, retirement, the ratchet */
  const byId = Object.fromEntries(CAT.map((a) => [a.id, a]));
  const base = (id) => byId[id] || byId[id.split(".")[0]];
  for (const r of results) {
    const a = base(r.id); r.owner = a ? ownerOf(a, r) : "KEEP"; r.closes = a ? a.closes : [];
    if (a && a.retired) r.retired = true;
    if ((r.status === "fail" || r.status === "absent") && !isDue(r.owner)) { r.was = r.status; r.status = "later"; }
  }
  results.sort((x, y) => (x.id + "|" + x.scene + "|" + x.size + "|" + (x.role || "")).localeCompare(y.id + "|" + y.scene + "|" + y.size + "|" + (y.role || "")));
  const prior = committed("report.json");
  let regressed = [];
  if (prior) {
    const now = new Map(results.map((r) => [keyOf(r), r]));
    const allow = readJSON("allow.json", []), allowed = (k) => allow.some((x) => x && x.notRun && keyOf({ id: x.id, scene: x.scene, size: x.size, role: x.role }) === k);
    const ran = new Set(results.map((r) => r.id.split(".")[0]));
    for (const p of prior.results || []) if (p.status === "pass") {
      const k = keyOf(p), n = now.get(k), a = byId[p.id] || byId[p.id.split(".")[0]];
      /* a row this run did not select (a subset run) is not judged here; a selected row that lost its result is */
      if (!ran.has(p.id.split(".")[0]) && !(a && sel.includes(a))) continue;
      if (a && a.retired) { const succ = a.retired.successor, ok2 = succ && results.some((r) => r.id.split(".")[0] === succ) && results.filter((r) => r.id.split(".")[0] === succ).every((r) => r.status === "pass");
        if (!ok2) regressed.push(k + " (retired; successor " + (succ || "none") + " not passing)"); continue; }
      if (!n) { regressed.push(k + " (missing)"); results.push({ ...R(p.id, p.scene, p.size, "error", "regressed: passed in the committed report, no result now"), role: p.role, regressed: true, owner: p.owner }); continue; }
      if (n.status === "pass") continue;
      if (n.status === "not-run" && allowed(k)) continue;
      n.regressed = true; regressed.push(k + " (" + n.status + ")"); }
  }
  const counts = { pass: 0, fail: 0, absent: 0, error: 0, notRun: 0, later: 0, regressed: regressed.length };
  for (const r of results) { const k = r.status === "not-run" ? "notRun" : r.status; if (k in counts) counts[k]++; }
  const committedLimits = committed("limits.json");
  const limitsChanged = [];
  if (committedLimits) { const flat = (o, p = "") => Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" && !Array.isArray(v) ? flat(v, p + k + ".") : [[p + k, JSON.stringify(v)]])); const was = new Map(flat(committedLimits)); for (const [k, v] of flat(LIM)) if (was.get(k) !== v) limitsChanged.push({ key: k, was: was.get(k) || null, now: JSON.parse(v) }); }
  const copyNew = g && g.copyNow ? copyDiff(g.copyNow) : { new: [], gone: [] };
  const report = hide({
    gate: 1, file: FILE, sha256: sha(fileAbs), rev, dirty, stage: STAGE, counts,
    results: results.map((r) => { const o = { ...r }; delete o.rect; delete o.rects; delete o.inPlace; return o; }),
    selfTest: self, notBuilt: CAT.filter((a) => a.notBuilt).map((a) => ({ id: a.id, owner: a.owner, why: a.notBuilt })),
    pendingLimits: Object.keys(PEND).length,
    proposals: g && g.proposalsFound ? g.proposalsFound : readJSON("proposals.json", []).map((p) => ({ ...p, found: false })),
    copy: copyNew, exceptions: readJSON("allow.json", []), limitsChanged, retired: CAT.filter((a) => a.retired).map((a) => ({ id: a.id, ...a.retired })),
    fixedFrames: g && g.fixed ? g.fixed : ARGV.frames ? null : "not asked (--frames)", legacy: g ? g.legacy : {}, witness: g ? g.witness : {}, timing, timingById: msById, ranAt: new Date().toISOString(),
  });
  const full = !ARGV.only && !ARGV.rev && !ARGV.file;
  fs.writeFileSync(full ? path.join(GATE, "report.json") : path.join(outDir, "report.json"), JSON.stringify(report, null, 1) + "\n");
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(report, null, 1) + "\n");
  /* the table */
  if (ARGV.json) console.log(JSON.stringify(report, null, 1));
  else {
    for (const r of report.results) {
      if (r.status === "pass" && !r.regressed) continue;
      const st = r.regressed ? "REGR" : r.status === "fail" ? "FAIL" : r.status === "absent" ? "ABSENT" : r.status === "error" ? "ERROR" : r.status;
      const v = typeof r.value === "object" ? JSON.stringify(r.value) : String(r.value);
      console.log([st, r.id + (r.role ? "[" + r.role + "]" : ""), r.scene, r.size, (v.length > 110 ? v.slice(0, 107) + "..." : v) + (r.limit ? "  (" + r.limit + ")" : ""), "closes " + (r.closes || []).join(", "), r.owner].join("   "));
    }
    const nr = report.results.filter((r) => r.status === "not-run").map((r) => r.id + ": " + (r.value && r.value.why ? r.value.why : r.value));
    console.log(`${new Set(report.results.map((r) => r.id.split(".")[0])).size} assertions · ${report.results.length} results · pass ${counts.pass} · fail ${counts.fail} · absent ${counts.absent} · error ${counts.error} · later ${counts.later} · not run ${counts.notRun}${nr.length ? " (" + [...new Set(nr)].join("; ") + ")" : ""} · regressed ${counts.regressed} · ${(timing.total / 1000).toFixed(0)} s`);
    console.log("timing " + Object.entries(timing).map(([k, v]) => k + " " + (v / 1000).toFixed(1) + "s").join(" · ") + (timing.total > 120000 ? "  WARNING: over 120 s" : ""));
    console.log("runs folder: " + outDir);
  }
  const bad = results.some((r) => !r.retired && (r.status === "error" || r.regressed || ((r.status === "fail" || r.status === "absent") && isDue(r.owner))));
  return bad ? 1 : 0;
}
function copyDiff(now) {
  const base = readJSON("baseline-copy.json", null); if (!base) return { new: [], gone: [] };
  const all = new Set(Object.values(base).flat()), seen = new Set(Object.values(now).flat());
  return { new: Object.entries(now).flatMap(([s, l]) => l.filter((x) => !all.has(x)).map((x) => ({ state: s, sentence: x }))), gone: [...all].filter((x) => !seen.has(x)) };
}
async function floorSweep(g, list, results) {
  for (const size of DESK) {
    const here = list.filter((a) => a.sizes.includes(size));
    if (!here.length) continue;
    for (const st of STATES) {
      const mine = here.filter((a) => !a.scenes.length || a.scenes.includes(st.name));
      if (!mine.length) continue;
      await g.load("desk", size, st.q);
      for (const a of mine) {
        try { const rs = await a.sweep(g, st, size); for (const r of rs) { results.push(r); if ((r.status === "fail" || r.status === "absent") && !r.frame) { r.inPlace = true; await g.failFrame(r); } } }
        catch (e) { results.push(R(a.id, st.name, size, "error", String(e.message || e).slice(0, 300))); }
      }
    }
  }
}
process.on("SIGINT", () => { cleanup(); process.exit(130); });
let code = 1;
try { code = await main(); }
catch (e) { console.error("gate error: " + (e && e.stack ? e.stack : e)); code = 1; }
finally { if (browser) try { await browser.close(); } catch (e) { /* closed */ } cleanup(); }
process.exit(code);
