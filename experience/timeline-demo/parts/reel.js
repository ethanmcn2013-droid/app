/* ===== one moment, its photos, one movement =====
   A reel holds the photos of a moment side by side in time. `at` says where it is: 0 is the first photo, 1 the second, 1.4 on the way from the second to the third.
   The hand sets where it is going, a spring takes it there, so it can be turned round at any point. It always comes to rest on a whole photo.

   The ways to go from one to the next:
     room    the three were taken from the same spot, seconds apart. The room stays where it is, the next photo follows the hand across it, and only the people move
     glide   the edge between two photos goes exactly with the hand, and both pictures drift along more slowly, as if a camera moved sideways
     pan     side by side, like one long picture behind a window
     depth   the front one moves aside, the next is already behind it
     drift   pan, by itself, once through, while you rest on it */
const WAYS = ["room", "pan", "depth", "drift", "glide"], ALONG = 0.3; // ALONG: how far the pictures drift while the edge goes all the way
const Way = { now: WAYS.includes(Q.get("way")) ? Q.get("way") : "glide" };

/* The soft edge the next photo comes in with. Drawn once and kept as a picture: a gradient freezes the graphics card the first time */
const SOFT_EDGE = 0.55;
const EDGE = (() => {
  const full = 2 + SOFT_EDGE, c = Object.assign(document.createElement("canvas"), { width: 1020, height: 4 }), g = c.getContext("2d"), d = g.createImageData(1020, 4);
  for (let x = 0; x < 1020; x++) { const u = x / 1020 * full, a = u <= 1 ? 1 : u >= 1 + SOFT_EDGE ? 0 : 1 - SOFT((u - 1) / SOFT_EDGE); for (let y = 0; y < 4; y++) d.data[(y * 1020 + x) * 4 + 3] = Math.round(a * 255); }
  g.putImageData(d, 0, 0); return `url(${c.toDataURL()})`;
})();

const file = (p, big) => p.src || `photos/${p.file}-${big ? 1536 : 960}.webp`;
const Decoded = new Map(); // one promise for each file, so a photo is ready before it is needed
const ready = (src) => { if (!Decoded.has(src)) { const i = new Image(); i.src = src; Decoded.set(src, i.decode().then(() => i, () => null)); } return Decoded.get(src); };

/* photos of one moment next to each other: the one you are at is whole, the others show their middle. at can lie between two. Gives [x, width] for each */
const PANE = 2; /* between photos of one date. Between dates it is 8 */
const SIDE = (at, n, W, narrow, sp = 1) => { const go = (narrow + PANE) * sp, part = Math.max(0, go - PANE), gp = Math.min(PANE, go); let x = 0; return Array.from({ length: n }, (_, k) => { const w = part + (W - part) * clamp(1 - Math.abs(at - k)), r = [x, w]; x += w + gp; return r; }); };
const SHARE = (room, n, H) => { const W = Math.min(H * 1.5, (room - (n - 1) * PANE) / (1 + (n - 1) * 0.62)); return [W, n > 1 ? Math.min(W, (room - W - (n - 1) * PANE) / (n - 1)) : 0]; };
class Reel {
  /* el is the window. big: the large files. rest: the photo it rests on */
  constructor(el, photos, { big = false, rest, way, far = null } = {}) {
    this.el = el; this.photos = photos; this.n = photos.length; this.rest = rest ?? Math.max(0, Math.min(1, this.n - 1)); this.way = way;
    this.at = new Spring(this.rest, 15); this.cam = new Spring(0, 9); this.hold = new Spring(0, 7); this.warmed = false; this.moving = false; this.w = this.W = this.h = 0; this.focus = 0.5; this.spread = 0; this.hole = -1; this.rise = null;
    el.innerHTML = `<div class="room">${photos.map((p) => `<div class="layer"><div class="edge"><img alt="" draggable="false" decoding="sync" src="${file(p, big)}"></div></div>`).join("")}</div>`;
    /* far: another view of the same moment, seen from further off. It lies on top until somebody steps in */
    if (far) { el.insertAdjacentHTML("beforeend", `<div class="layer far"><div class="edge"><img alt="" draggable="false" decoding="sync" src="${file(far, big)}"></div></div>`); this.far = el.lastElementChild; this.farAt = new Spring(1, 13); this.farFocus = far.focus; }
    this.room = el.firstElementChild; this.layers = [...this.room.children]; this.edges = this.layers.map((l) => l.firstElementChild); this.imgs = this.edges.map((l) => l.firstElementChild);
    this.go = (dt) => this.step(dt);
  }
  /* w: how wide the window is now. W: how wide the whole photo is in it. focus: what stays in sight while the window is narrower */
  size(w, W, h) { if (w === this.w && W === this.W && h === this.h) return; this.w = w; if (W !== this.W || h !== this.h) { this.W = W; this.h = h; this.fit(); } this.draw(); }
  fit() {
    const { W, h } = this, M = W * (2 + SOFT_EDGE);
    for (const l of this.layers) l.style.cssText = `width:${W}px;height:${h}px`;
    for (const i of this.imgs) { i.style.width = W + "px"; i.style.height = h + "px"; }
    for (const e of this.edges) { e.style.width = M + "px"; e.style.height = h + "px"; }
    if (this.far) { const e = this.far.firstElementChild, i = e.firstElementChild; this.far.style.cssText = `width:${W}px;height:${h}px;z-index:9`; e.style.cssText = `width:${W}px;height:${h}px;overflow:hidden`; /* another distance: a clean edge, or one would shine through the other */ i.style.cssText = `width:${W}px;height:${h}px`; }
    this.masked = null;
  }
  /* everything this moment will need is drawn once, wholly masked out, so the first change costs no more than the hundredth */
  warm() { if (this.warmed || this.n < 2) return; this.warmed = this.warming = true; this.draw(); let n = 0; run(() => { if (++n > 4) { this.warming = false; this.draw(); return false; } }); }
  get kind() { return this.way || Way.now; }
  aim(to, { cam, w } = {}) { this.at.to = clamp(to, 0, this.n - 1); if (cam != null) { this.cam.to = cam; this.hold.to = cam ? 1 : 0; } this.at.w = w || 15; if (still()) { this.at.set(Math.round(this.at.to)); this.cam.set(0); this.hold.set(0); this.draw(); return; } this.wake(); }
  /* step in: the far view gives way to the three. away: back to it */
  near(on) { if (!this.far) return; this.farAt.to = on ? 0 : 1; if (still()) { this.farAt.set(this.farAt.to); this.draw(); } else this.wake(); }
  jump(to) { this.at.set(clamp(to, 0, this.n - 1)); this.cam.set(0); this.hold.set(0); this.draw(); }
  wake() { if (!this.moving) { this.moving = true; run(this.go); } }
  step(dt) { this.at.step(dt); this.cam.step(dt); this.hold.step(dt); this.farAt?.step(dt); if (this.at.done) this.at.set(this.at.to); const over = this.at.done && this.cam.done && this.hold.done && (!this.farAt || this.farAt.done); if (over) this.farAt?.set(this.farAt.to); if (over) { this.at.set(this.at.to); this.cam.set(this.cam.to); this.hold.set(this.hold.to); } this.draw(); if (over) { this.moving = false; return false; } }
  draw() {
    const { W, w, n } = this; if (!W) return;
    const kind = this.kind, at = this.at.x, i = clamp(Math.floor(at), 0, n - 1), t = at - i, sp = this.spread, off = -(W - Math.min(w, W)) * this.focus * (1 - sp);
    if (this.masked !== (kind === "room")) { this.masked = kind === "room"; for (const e of this.edges) { e.style.webkitMaskImage = e.style.maskImage = this.masked ? EDGE : "none"; } }
    /* the camera leans a little with the hand. The photo is held a little larger while it does, so its edge never shows */
    const leans = kind === "room" || kind === "glide", lean = this.cam.x, zoom = leans ? 1 + 0.036 * this.hold.x : 1;
    this.room.style.transform = `translate3d(${off - (leans ? lean * W * 0.0155 : 0)}px,0,0) scale(${zoom})`;
    this.room.style.transformOrigin = `${W / 2}px ${this.h / 2}px`;
    if (sp > 0.001 || this.laid) { /* side by side, or on the way there: each has its own place, and the one that stays lies on top */
      this.laid = sp > 0.001; const lay = this.lay = SIDE(at, n, W, this.narrow ?? W, sp), top = Math.round(at), f = this.focus; this.room.style.transform = `translate3d(${off}px,0,0)`;
      for (let k = 0; k < n; k++) { const L = this.layers[k], [x, wk] = lay[k], cutoff = W - wk; L.style.visibility = k === this.hole || wk < 1 ? "hidden" : ""; L.style.opacity = this.rise?.[k] ?? 1; L.style.zIndex = k === top ? n : k; L.style.boxShadow = L.style.borderRadius = ""; L.style.transform = `translate3d(${x - cutoff * f}px,0,0)`; L.style.clipPath = `inset(0 ${cutoff * (1 - f)}px 0 ${cutoff * f}px round 8px)`; this.edges[k].style.transform = this.imgs[k].style.transform = "none"; }
      if (this.laid) { if (this.far) this.far.style.visibility = "hidden"; return this.onat?.(at); } for (const L of this.layers) L.style.borderRadius = L.style.clipPath = "";
    }
    for (let k = 0; k < n; k++) {
      const L = this.layers[k], E = this.edges[k], I = this.imgs[k]; let show = false, x = 0, s = 1, m = 0, dim = 1, inner = 0;
      if (kind === "room") { show = k === i || (k === i + 1 && t > 0.0005) || this.warming; if (k !== i) m = k === i + 1 ? 1 - t : 1; }
      else if (kind === "glide") {
        /* the next one lies on top and comes in from the right. Its picture moves less than its edge, and the one under it gives way at the same pace */
        show = k === i || (k === i + 1 && t > 0.0005) || this.warming; if (k === i) x = -t * ALONG * w; else { x = (k > i ? (k === i + 1 ? 1 - t : 1) : 0) * w; inner = -x * (1 - ALONG); }
      }
      else if (kind === "depth") {
        /* the front one lies on top. It moves aside to the left, and what is behind it comes forward */
        show = k === i || (k === i + 1 && t > 0.0005);
        if (k === i) x = -t * (w + 2) * 1.0; else { s = mix(0.9, 1, t); x = mix(0.1, 0, t) * w; dim = mix(0.55, 1, t); }
      } else { x = (k - at) * (w + 6); show = Math.abs(x) < w + 6; }
      L.style.visibility = show ? "" : "hidden"; /* never "visible": that would show through a window that is hidden while its photo is out */ if (!show) continue;
      L.style.zIndex = kind === "depth" ? n - k : k; L.style.opacity = dim;
      L.style.transform = x || s !== 1 ? `translate3d(${x}px,0,0) scale(${s})` : "none";
      const slide = -(1 + SOFT_EDGE) * W * m; // the edge travels, the picture in it stays
      E.style.transform = m ? `translate3d(${slide}px,0,0)` : "none"; I.style.transform = m || inner ? `translate3d(${inner || -slide}px,0,0)` : "none"; L.style.boxShadow = inner && k === i + 1 && t > 0.0005 ? `${-6 * clamp(Math.min(t, 1 - t) * 8)}px 0 0 var(--bg)` /* a gap, or two half faces would make one */ : "";
    }
    if (this.far) {
      const q = this.farAt.x, slide = -W * (1 - q), e = this.far.firstElementChild; this.far.style.visibility = q > 0.001 ? "" : "hidden";
      this.far.style.transform = `translate3d(${-(W - w) * this.farFocus}px,0,0)`; e.style.transform = q < 1 ? `translate3d(${slide}px,0,0)` : "none"; e.firstElementChild.style.transform = q < 1 ? `translate3d(${-slide}px,0,0)` : "none";
    }
    this.onat?.(at);
  }
}

/* the large files, once they are there. The small one stays until then, so there is never an empty frame */
Reel.prototype.sharpen = async function () { /* one after the other, the one in sight first, so no picture has to wait for all three */
  const now = Math.round(this.at.to); for (const k of this.photos.map((_, k) => k).sort((a, b) => Math.abs(a - now) - Math.abs(b - now))) { const p = this.photos[k], src = file(p, true); await ready(src); const i = new Image(); i.src = src; i.alt = this.imgs[k].alt; i.draggable = false; await i.decode().catch(() => 0); i.style.cssText = this.imgs[k].style.cssText; this.imgs[k].replaceWith(i); this.imgs[k] = i; await new Promise((r) => later(70, r)); }
};

/* ---------- the hand ----------
   Where the pointer is in the photo says which one is meant: a third for each.
   room and depth: past the edge of a third the next photo comes at once and quickly, however slow the hand is, so two faces never lie on top of each other. The camera follows the hand all the time.
   pan: the picture itself follows the hand between two thirds, and when the hand stops it goes on to the nearest whole one.
   The pointer takes over only once it has moved, so the photo that was there stays while a window opens round it, and a key is never undone by a hand that lies still */
/* a hand that is only on its way to somewhere else opens nothing: it goes fast, or up or down. It counts once it slows, or rests for a moment */
const Pace = { x: 0, y: 0, t: 0, vx: 0, vy: 0, get down() { return Math.abs(this.vy) > 0.12 && Math.abs(this.vy) > Math.abs(this.vx) * 0.35; }, get fast() { return Math.hypot(this.vx, this.vy) > 0.6; } };
addEventListener("pointermove", (e) => { const P = Pace, t = Move.step ? Move.now : e.timeStamp, dt = Math.max(1, t - P.t), k = dt > 80 ? 1 : 0.5; P.fresh = dt > 80; /* the first move after a rest says nothing yet about where it is going */ P.vx = mix(P.vx, (e.clientX - P.x) / dt, k); P.vy = mix(P.vy, (e.clientY - P.y) / dt, k); P.x = e.clientX; P.y = e.clientY; P.t = t; }, { capture: true, passive: true });
const THIRD = (f, n, now) => { if (n < 2) return 0; let k = clamp(Math.floor(f * n), 0, n - 1); if (k !== now && Math.abs(f * n - (k > now ? k : k + 1)) < 0.07 && Math.abs(k - now) === 1) k = now; return k; };
const PLACE = (f, n, half = 0.11) => { let s = 0; for (let k = 1; k < n; k++) s += SOFT(clamp((f - k / n + half) / (2 * half))); return s; };
class Hand {
  constructor(reel) { this.reel = reel; this.x0 = null; this.on = false; this.idle = null; this.k = null; }
  /* f: 0 to 1 across the photo. px: the same in pixels */
  move(f, px) {
    const r = this.reel; f = clamp(f);
    if (this.x0 == null) { this.x0 = px; this.k0 = THIRD(f, r.n, -9); this.t0 = Move.now; }
    if (!this.on) {
      if (this.held ? THIRD(f, r.n, this.k0) === this.k0 : Math.abs(px - this.x0) < 16) return;
      this.on = true; this.held = false; this.k = Math.round(r.at.to);
    }
    if (this.line && !this.free && r.n > 1 && !(r.spread > 0) && !still()) { /* the photo that opened stays until the hand reaches its place, or turns back. So the picture never runs against the hand */
      const now = Math.round(r.at.to), to = (now + 0.5) / r.n - f; this.turn = this.turn == null ? px : to > 0 ? Math.max(this.turn, px) : Math.min(this.turn, px);
      if (Math.abs(PLACE(f, r.n, 0.15) - now) < 0.12 || (px - this.turn) * to < -Math.abs(to) * 12) { this.free = true; r.near(true); } else return; }
    this.k = THIRD(f, r.n, this.k); if (this.k !== r.rest) this.chose = true; const cam = (f - 0.5) * 2;
    if (still()) return r.aim(this.k);
    if (r.kind === "pan" || r.kind === "drift" || r.kind === "glide") { r.aim(PLACE(f, r.n, r.kind === "glide" ? 0.15 : 0.11), { w: 22 }); this.idle?.(); this.idle = later(120, () => r.aim(this.k, { w: 13 })); }
    else r.aim(this.k, { cam, w: 15 });
  }
  /* somebody pressed a key or a button: the hand has to go to another photo first */
  hold() { this.chose = true; this.idle?.(); this.idle = null; this.x0 = null; this.on = this.free = false; this.turn = null; this.held = true; }
  leave(rest = true) { this.chose = false; this.idle?.(); this.idle = null; this.x0 = null; this.on = this.free = this.held = false; this.turn = null; if (rest) this.reel.aim(this.reel.rest, { cam: 0, w: 10 }); }
}
/* once through by itself: back to the first, then slowly to the last, then to rest on the one it began with. Any move of the hand takes over */
const drift = (r, then) => {
  let off = false; const stops = []; const at = (ms, f) => stops.push(later(ms, () => off || f()));
  if (r.n < 2 || still()) return () => {};
  at(350, () => r.aim(0, { w: 7 })); let t = 1700; for (let k = 1; k < r.n; k++, t += 1700) at(t, () => r.aim(k, { w: 5 })); at(t + 300, () => { r.aim(r.rest, { w: 6 }); then?.(); });
  return () => { off = true; stops.forEach((s) => s()); };
};
