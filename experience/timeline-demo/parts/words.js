/* ===== small things everybody uses ===== */
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const el = (cls, html = "", tag = "div") => Object.assign(document.createElement(tag), { className: cls, innerHTML: html });
const DAY = 864e5, day = (s) => Date.parse(s + "T00:00:00Z"), gap = (a, b) => Math.round((day(b) - day(a)) / DAY);
const MONTHS = "January February March April May June July August September October November December".split(" "), WEEK = "Sunday Monday Tuesday Wednesday Thursday Friday Saturday".split(" ");
const parts = (s) => { const d = new Date(day(s)); return { d: d.getUTCDate(), m: MONTHS[d.getUTCMonth()], y: d.getUTCFullYear(), w: WEEK[d.getUTCDay()] }; };
const NB = "\u00a0", full = (s) => { const p = parts(s); return [p.d, p.m, p.y].join(NB); }, long = (s) => parts(s).w + " " + full(s);
const short = (s) => { const p = parts(s); return p.d + NB + p.m.slice(0, 3); }, withDay = (s) => { const p = parts(s); return p.w.slice(0, 3) + " " + short(s); }, year = (s) => parts(s).y;

const DAYS = { planning: "2026-07-16", before: "2027-09-17", day: "2027-09-18", after: "2027-09-19", year: "2028-09-18" };
const S = {
  guest: Q.get("as") === "guest", day: DAYS[Q.get("day")] ? Q.get("day") : "planning", photos: Q.get("photos") || "all", dates: Q.get("dates") || "8", theme: Q.get("theme") || "",
  stage: STAGES[Q.get("stage")] ? Q.get("stage") : "all", plan: null, later: "", get today() { const t = STAGES[this.stage]?.today || DAYS[this.day]; return this.later > t ? this.later : t; },
};
const planNow = () => (S.stage === "all" ? planOf(S) : stageOf(S.stage)); S.plan = planNow();
const seen = () => S.plan.filter((d) => !S.guest || !d.priv), theDay = () => S.plan.find((d) => d.final);
const many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
const away = (d) => { const n = gap(S.today, d.date), a = Math.abs(n); return n === 0 ? "Today" : n === 1 ? "Tomorrow" : n === -1 ? "Yesterday" : n > 0 ? `In ${n} days` : a < 60 ? `${a} days ago` : a < 350 || (a < 700 && a > 385) ? `${many(Math.round(a / 30.44), "month")} ago` : `${many(Math.round(a / 365.25), "year")} ago`; };

const MARK = (px) => `<svg class="mark" width="${px}" height="${px}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="12" r="4.6" fill="currentColor"/></svg>`;
const IC = {
  left: `<path d="M14.5 5.5 8 12l6.5 6.5"/>`, right: `<path d="M9.5 5.5 16 12l-6.5 6.5"/>`, close: `<path d="M6 6l12 12M18 6 6 18"/>`,
  play: `<path d="M8 5.6v12.8L18.4 12z" fill="currentColor"/>`, pause: `<path d="M9 6v12M15 6v12" stroke-width="2.6"/>`, again: `<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4.5v3.6h3.6"/>`,
  lock: `<rect x="5.5" y="10.5" width="13" height="9" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>`, eye: `<path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.6"/>`,
  share: `<path d="M12 14.5V4M8 7.5 12 3.8l4 3.7M6 11.5v7.7h12v-7.7"/>`, cal: `<rect x="4.5" y="5.5" width="15" height="14" rx="2.5"/><path d="M4.5 10h15M8.5 3.5v4M15.5 3.5v4"/>`, plus: `<path d="M12 5.5v13M5.5 12h13"/>`,
};
const icon = (n, px = 20) => `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[n]}</svg>`;

/* ---------- a finger, or a mouse button held down ----------
   get(): the reel it is for. ends(side): somebody pulls on past the first or the last photo. pull(y, over): up or down. tap: neither */
/* two fingers make it larger for as long as they are there. Let go, and it goes back */
const pinch = (box) => {
  const P = new Map(); let d0 = 0, m0 = null, now = null;
  const put = (k, x, y) => { box.style.transform = k > 1.001 ? `translate3d(${x}px,${y}px,0) scale(${k})` : ""; }, two = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
  box.style.transformOrigin = "0 0"; box.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse") return; P.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (P.size === 2) { const t = two(); d0 = Math.max(20, t.d); m0 = t; box.pinched = true; } }, true);
  box.addEventListener("pointermove", (e) => { const p = P.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY; if (P.size < 2 || !m0) return; const t = two(), k = clamp(t.d / d0, 1, 4); now = { k, x: t.x - m0.x * k, y: t.y - m0.y * k }; put(k, now.x, now.y); }, true);
  const off = (e) => { P.delete(e.pointerId); if (m0 && P.size < 2) { m0 = null; const n = now; now = null; if (n) tween(260, (v) => put(mix(n.k, 1, v), n.x * (1 - v), n.y * (1 - v))); } if (!P.size) setTimeout(() => { if (!P.size) box.pinched = false; }); };
  box.addEventListener("pointerup", off); box.addEventListener("pointercancel", off);
};
const swipe = (box, get, { tap, ends, pull, mouse = false } = {}) => {
  let s = null; box.style.touchAction = pull ? "none" : "pan-y";
  box.addEventListener("dragstart", (e) => e.preventDefault());
  box.addEventListener("pointerdown", (e) => { if ((e.pointerType === "mouse" && !mouse) || !e.isPrimary || e.button) return; if (e.target.closest?.(".space")) return; const r = get(); if (!r) return; s = { r, id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, lt: e.timeStamp, v: 0, dir: "", from: Math.round(r.at.to), k: Math.round(r.at.to) }; });
  box.addEventListener("pointermove", (e) => {
    if (s && box.pinched) { s.r.aim(s.from, { cam: 0 }); if (s.dir === "y" && pull) pull(0, false); s = null; } if (!s || e.pointerId !== s.id) return; const dx = e.clientX - s.x, dy = e.clientY - s.y, { r } = s;
    if (!s.dir) {
      if (Math.hypot(dx, dy) < 7) return; s.dir = Math.abs(dx) > Math.abs(dy) ? "x" : "y"; if (s.dir === "y" && !pull) { s = null; return; }
      r.touched = true; try { box.setPointerCapture(s.id); } catch { /* it has gone already */ }
    }
    if (s.dir === "y") return pull(dy, false);
    const dt = e.timeStamp - s.lt; if (dt > 0) s.v = s.v * 0.5 + ((e.clientX - s.lx) / dt) * 0.5; s.lx = e.clientX; s.lt = e.timeStamp;
    const u = -dx / (r.W * 0.58); if (still()) { s.k = clamp(s.from + Math.round(u), 0, r.n - 1); return; }
    if (r.kind === "pan" || r.kind === "drift" || r.kind === "glide") { const at = clamp(s.from - dx / r.W, 0, r.n - 1); s.k = Math.round(at); return r.aim(at, { w: 34 }); }
    s.k = Math.abs(u) < 0.3 ? s.from : clamp(s.from + Math.sign(u) * Math.max(1, Math.round(Math.abs(u) - 0.15)), 0, r.n - 1); r.aim(s.k, { cam: clamp(u * 1.5, -1.5, 1.5) || 0.001, w: 15 });
  });
  const over = (e, gone) => {
    if (!s || e.pointerId !== s.id) return; const { r, dir, x, y, from, v } = s; let { k } = s; s = null; const dx = e.clientX - x, dy = e.clientY - y;
    if (!dir) { if (!gone) tap?.(e); return; } if (dir === "y") return pull(dy, true, gone);
    const flick = !gone && Math.abs(v) > 0.4 ? -Math.sign(v) : 0, side = flick || (Math.abs(dx) > r.W * 0.2 ? -Math.sign(dx) : 0);
    if (ends && side && (side > 0 ? from === r.n - 1 : from === 0)) { r.aim(from, { cam: 0 }); return ends(side); }
    if (k === from && flick) k = clamp(from + flick, 0, r.n - 1); r.aim(k, { cam: 0, w: 14 });
  };
  box.addEventListener("pointerup", (e) => over(e)); box.addEventListener("pointercancel", (e) => over(e, true));
};
