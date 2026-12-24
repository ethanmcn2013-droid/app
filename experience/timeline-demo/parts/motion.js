/* ===== movement =====
   One clock for everything. Whatever moves is a spring or a tween on this clock, so it can be turned round at any point,
   and a test can step through it picture by picture.
     ?slow=8   eight times slower      ?step=1   nothing moves until __t.step(ms) is called */
const Q = new URLSearchParams(location.search);
const Move = { calm: matchMedia("(prefers-reduced-motion: reduce)"), slow: Math.max(1, +Q.get("slow") || 1), step: Q.has("step"), now: 0, subs: new Set(), id: 0, last: 0 };
const still = () => Move.calm.matches;
const setAnim = () => document.documentElement.classList.toggle("anim", !still());
setAnim(); Move.calm.addEventListener("change", setAnim);

/* fn(dt in seconds) is called for every picture until it says false */
const tick = (dt) => { Move.now += dt * 1000; for (const f of [...Move.subs]) if (f(dt) === false) Move.subs.delete(f); };
const frame = (t) => {
  const gone = Math.min(0.05, Math.max(0.001, (t - Move.last) / 1000)); Move.last = t;
  tick(gone / Move.slow);
  Move.id = Move.subs.size ? requestAnimationFrame(frame) : 0;
};
const run = (f) => { Move.subs.add(f); if (!Move.id && !Move.step) { Move.last = performance.now() - 8; Move.id = requestAnimationFrame(frame); } return f; };
const stop = (f) => Move.subs.delete(f);

/* A spring that never swings past where it is going. w: how quick. It keeps its speed when the goal changes */
class Spring {
  constructor(x = 0, w = 14) { this.x = x; this.to = x; this.v = 0; this.w = w; }
  step(dt, w = this.w) { const y = this.x - this.to, e = Math.exp(-w * dt), k = this.v + w * y; this.x = this.to + (y + k * dt) * e; this.v = (this.v - w * k * dt) * e; return this.x; }
  get done() { return Math.abs(this.x - this.to) < this.near && Math.abs(this.v) < this.near * 12; }
  near = 0.0008;
  set(x) { this.x = this.to = x; this.v = 0; return this; }
}

/* the two curves of the house */
const bend = (x1, y1, x2, y2) => { const at = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t; return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { const d = at(x1, x2, t) - x; if (Math.abs(d) < 1e-5) break; if (d > 0) hi = t; else lo = t; t = (lo + hi) / 2; } return at(y1, y2, t); }; };
const LAND = bend(0.23, 1, 0.32, 1), TRAVEL = bend(0.77, 0, 0.175, 1), SOFT = (t) => t * t * (3 - 2 * t);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;

/* step(v) gets 0 to 1 along the curve, and is always called with 1 at the end */
const tween = (ms, step, { ease = LAND, delay = 0, done } = {}) => {
  if (still()) { step(1); done?.(); return { finish() {}, cancel() {} }; }
  let t = -delay, over = false;
  const f = (dt) => { if (over) return false; t += dt * 1000; if (t < 0) return; if (t >= ms) { over = true; step(1); done?.(); return false; } step(ease(t / ms)); };
  step(ease(0)); run(f); // the first state at once: a movement that waits must not show its end first
  return { finish() { if (over) return; over = true; stop(f); step(1); done?.(); }, cancel() { over = true; stop(f); } };
};
/* the opening is landed at once by any press, key or turn of the wheel */
const Land = new Set();
for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, () => { for (const f of [...Land]) f(); Land.clear(); }, { capture: true, passive: true });
const later = (ms, f) => { let t = 0, off = false; run((dt) => { if (off) return false; t += dt * 1000; if (t >= ms) { f(); return false; } }); return () => { off = true; }; };
