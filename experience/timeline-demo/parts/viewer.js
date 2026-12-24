/* ===== one moment, as large as the screen =====
   The photo that was pressed grows from where it lies, and goes back there. It is never cropped here. The line comes along underneath, with the moment you are in spread out on it.
   Play all is the same thing with the clock going on by itself: about a minute, from the first photo to the last */
const HOLD = { first: 2900, other: 2300, last: 4200 };
const View = {
  el: null, on: false, closing: false, playing: false, ended: false,
  frame() {
    const w = innerWidth, h = innerHeight, phone = w < 760, side = phone ? 0 : Math.max(76, w * 0.05), top = phone ? 72 : Math.max(20, h * 0.03), foot = phone ? 180 : 148, W = Math.min(w - side * 2, (h - top - foot) * 1.5), H = W / 1.5;
    return { W, H, x: (w - W) / 2, y: phone ? Math.max(top, (h - foot - H + top) / 2) : top + Math.max(0, (h - top - foot - H) / 2), phone };
  },
  show(from, i, { play = false } = {}) {
    if (this.on) return; this.on = true; this.closing = this.ended = false; this.playing = play; this.from = from; this.i = i; this.back = document.activeElement; this.byHand = !this.back?.matches?.(":focus-visible"); this.L = from.list; this.pullY = 0; const r = from.reels[i];
    const box = this.el = el("view", `<div class="dark"></div><div class="cars"></div><div class="under"><div class="says" aria-live="polite"></div><p class="note"></p><button class="round play"></button><div class="vline"><i class="track"></i><i class="gone"></i>${this.L.map((d, k) => (d.photos.length ? `<button class="to" data-to="${k}" data-t="${esc(d.title)}" aria-label="${esc(d.title)}">${d.photos.map(() => "<i></i>").join("")}</button>` : "")).join("")}<span class="ring">${MARK(20)}</span></div></div><button class="round close" aria-label="Close">${icon("close")}</button><button class="round prev" aria-label="Previous photo">${icon("left")}</button><button class="round next" aria-label="Next photo">${icon("right")}</button>`);
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.tabIndex = -1; root.style.paddingRight = `calc(${getComputedStyle(root).paddingRight} + ${innerWidth - document.documentElement.clientWidth}px)`; document.body.append(box); document.documentElement.classList.add("held"); // the page keeps its width without its scroll bar root.setAttribute("aria-hidden", "true");
    this.F = this.frame(); this.cars = new Map(); this.pos = new Spring(i, 9.5); this.pos.near = 0.0004; this.grow = new Spring(0, 12); this.go = (dt) => this.step(dt); this.t = 0;
    this.gx = this.L.map(() => new Spring(0, 12)); this.gw = this.L.map(() => new Spring(0, 12)); for (const s of [...this.gx, ...this.gw]) s.near = 0.05; this.to = $$(".to", box).map((e) => ({ e, i: +e.dataset.to, d: [...e.children] })); this.ring = $(".ring", box);
    const c = this.car(i); c.reel.jump(Math.round(r.at.to)); if (!play) { c.reel.cam.set(r.cam.x); c.reel.hold.set(r.hold.x); c.reel.cam.to = c.reel.hold.to = 0; c.reel.wake(); } c.hand.hold(); /* the photo that was pressed is the one that opens */ this.lay(); this.says(true); this.button(); box.focus({ preventScroll: true });
    this.A = from.rect(i); from.hide(i, true); this.grow.to = 1; if (still()) this.grow.set(1); this.draw(); this.wake();
    box.addEventListener("click", (e) => this.click(e)); box.addEventListener("pointermove", (e) => this.move(e)); let quiet = 0, sum = 0; box.addEventListener("wheel", (e) => { e.preventDefault(); const t = e.timeStamp, d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY; if (t < quiet) return void (quiet = Math.max(quiet, Math.min(t + 90, quiet + 40))); sum += d; if (Math.abs(sum) < 40) return; this.one(Math.sign(sum)); sum = 0; quiet = t + 420; }, { passive: false }); // one turn of the wheel, one photo
    pinch($(".cars", box)); swipe($(".cars", box), () => (this.closing ? null : this.reel), { mouse: true, tap: (e) => this.press(e), ends: (s) => this.turn(s), pull: (dy, end) => this.pull(dy, end) });
  },
  get reel() { return this.cars.get(this.i).reel; }, get at() { return Math.round(this.reel.at.to); },
  step1(i, s) { let k = i + s; while (this.L[k] && !this.L[k].photos.length) k += s; return this.L[k] ? k : -1; }, // the next moment that has a photo
  car(i) {
    const had = this.cars.get(i); if (had) return had; const e = el("car", `<span class="pic"></span>`), d = this.L[i], reel = new Reel(e.firstElementChild, d.photos); $(".cars", this.el).append(e); const c = { el: e, reel, hand: new Hand(reel) }; this.cars.set(i, c);
    e.style.width = this.F.W + "px"; e.style.height = this.F.H + "px"; reel.size(this.F.W, this.F.W, this.F.H); reel.onat = () => { if (this.on && !this.drawing) this.wake(); }; reel.imgs.forEach((im, k) => { im.alt = d.photos[k].alt; }); later(still() ? 0 : 420, () => { reel.sharpen(); reel.warm(); }); return c;
  },
  lay() {
    const { W, H, x, y, phone } = this.F, u = $(".under", this.el); for (const c of this.cars.values()) { c.el.style.width = W + "px"; c.el.style.height = H + "px"; c.reel.size(W, W, H); }
    this.U = phone ? innerWidth - 40 : W; u.style.left = (phone ? 20 : x) + "px"; u.style.width = this.U + "px"; u.classList.toggle("slim", !phone && W < 1000); u.style.top = y + H + (phone ? 20 : 16) + "px"; this.spread(true);
  },
  /* the line: the moment you are in takes a third of it, the others share the rest */
  spread(now) { const L = this.L, n = L.filter((d) => d.photos.length).length, open = n < 2 ? this.U : Math.max(this.U * 0.38, 110), w = (this.U - open) / Math.max(1, n - 1); this.most = open; this.least = w; let x = 0; L.forEach((d, i) => { if (!d.photos.length) return; const g = i === this.i ? open : w; if (now || still()) { this.gx[i].set(x); this.gw[i].set(g); } else { this.gx[i].to = x; this.gw[i].to = g; } x += g; }); },
  dotX(i, at) { return this.gx[i].x + this.gw[i].x * this.dotAt(i, at); },
  dotAt(i, at) { return mix(0.5, (at + 0.5) / dotsOf(this.L[i]), this.most > this.least ? SOFT(clamp((this.gw[i].x - this.least) / (this.most - this.least))) : 1); },
  says(first) {
    const d = this.L[this.i], n = left(), box = $(".says", this.el), note = $(".note", this.el), late = !first && !still(); if (late) for (const e of [box, note]) { const c = e.cloneNode(true); c.removeAttribute("aria-live"); c.classList.add("was"); c.style.cssText = `position:absolute;left:${e.offsetLeft}px;top:${e.offsetTop}px;width:${e.offsetWidth}px;margin:0;pointer-events:none`; e.after(c); tween(130, (v) => { c.style.opacity = 1 - v; if (v >= 1) c.remove(); }, { delay: 50 }); }
    box.innerHTML = this.ended ? `<b>${esc(PLAN.names)}</b><span>${n === Infinity ? "More to come" : n > 0 ? `${many(n, "day")} until the wedding day` : n === 0 ? "Getting married today" : `Married ${full(theDay().date)}`}</span>` : `<b>${esc(d.title)}${d.priv && !S.guest ? icon("lock", 20) : ""}</b><span><i class="nth"></i>${this.F.phone || this.F.W < 1000 ? `${withDay(d.date)} ${year(d.date)}` : long(d.date)} · ${away(d)}</span>`; nth($(".nth", box), this.reel);
    note.innerHTML = this.ended ? "" : S.guest ? esc([d.time, d.place].filter(Boolean).join(" · ") || d.note || "") : `<span>${d.mine ? `<small>${icon("lock", 13)}Your private note</small>${esc(d.mine)}` : ""}</span><button class="sees" role="switch" aria-checked="${!d.priv}" aria-label="Guests can see this"><i></i>${d.priv ? "Just for you two" : "Guests can see this date"}</button><button class="edit">Change</button>`;
    this.el.setAttribute("aria-label", d.title); if (late) for (const e of [box, note]) tween(200, (v) => { e.style.opacity = v; }, { delay: 190 });
    for (const s of [1, -1]) { const o = this.L[this.step1(this.i, s)]; o?.photos.forEach((p) => { ready(file(p)); ready(file(p, true)); }); }
  },
  button() { const b = $(".play", this.el), k = this.ended ? "again" : this.playing ? "pause" : "play"; b.innerHTML = icon(k); b.setAttribute("aria-label", { again: "Play again", pause: "Pause", play: "Play" }[k]); this.el.classList.toggle("plays", this.playing); },
  wake() { if (!this.busy) { this.busy = true; run(this.go); } },
  step(dt) {
    if (!this.el) return (this.busy = false); if (this.playing && this.grow.x > 0.9) this.play(dt); let calm = true;
    for (const s of [this.grow, this.pos, ...this.gx, ...this.gw]) { s.step(dt); if (s.done) s.set(s.to); else calm = false; } this.draw();
    if (calm && this.closing) { this.gone(); this.busy = false; return false; }
    if (calm) for (const [k, c] of [...this.cars]) if (k !== this.i) { c.el.remove(); stop(c.reel.go); this.cars.delete(k); }
    if (calm && !this.playing && !this.reel.moving) { this.busy = false; return false; }
  },
  draw() {
    this.drawing = true; const { W, H, x, y, phone } = this.F, g = this.grow.x, A = this.A, p = this.pullY, near = W + (phone ? 16 : 40), far = Math.max(near, (innerWidth + W) / 2 + 20);
    $(".dark", this.el).style.opacity = clamp(g * 1.05) * (1 - Math.min(0.6, Math.abs(p) / innerHeight * 1.4)); this.el.style.setProperty("--ui", clamp((g - 0.84) / 0.13) * (1 - clamp(Math.abs(p) / 120)));
    for (const [k, c] of this.cars) {
      const u = (k - this.pos.x) / Math.max(1, Math.abs(this.hop || 1)), off = u * near + u ** 5 * (far - near) /* close together on the way, and wholly out of sight at the end */, s = mix(A.h / H, 1, g) * (1 - Math.min(0.12, Math.abs(p) / innerHeight * 0.3)), cx = mix(A.x + A.w / 2, x + W / 2, g), cy = mix(A.y + A.h / 2, y + H / 2, g) + p, r = 8 / s;
      const cut = Math.max(0, 1 - A.w / A.full) * (1 - g) * W, dx = cut * (A.focus - 0.5) * s; // a window that was not wholly open yet: the same part of the photo stays in it
      c.el.style.transform = `translate3d(${cx - W * s / 2 + off - dx}px,${cy - H * s / 2}px,0) scale(${s})`; c.el.style.clipPath = cut > 0.5 ? `inset(0 ${cut * (1 - A.focus)}px 0 ${cut * A.focus}px round ${r}px)` : ""; c.el.style.borderRadius = (phone && !A.r ? 0 : r) + "px"; c.el.style.visibility = Math.abs(off) < far * 0.999 ? "visible" : "hidden";
    }
    nth($(".nth", this.el), this.reel); const here = this.dotX(this.i, this.reel.at.x), k = this.at, last = k === this.reel.n - 1, ni = this.step1(this.i, 1), next = last ? (ni < 0 ? this.U : this.dotX(ni, 0)) : this.dotX(this.i, k + 1);
    for (const { e, i, d } of this.to) { e.style.transform = `translate3d(${this.gx[i].x}px,0,0)`; e.style.width = this.gw[i].x + "px"; d.forEach((o, j) => { o.style.left = this.dotAt(i, j) * 100 + "%"; o.classList.toggle("mine", i === this.i); o.classList.toggle("past", i < this.i || (i === this.i && j <= k)); }); }
    this.ring.style.transform = `translate3d(${here}px,0,0)`; $(".gone", this.el).style.transform = `scaleX(${clamp((this.ended ? this.U : this.playing ? Math.max(here, mix(here, next, clamp(this.t / this.need()))) : here) / this.U)})`;
    $(".prev", this.el).disabled = k === 0 && this.step1(this.i, -1) < 0; $(".next", this.el).disabled = last && ni < 0; this.drawing = false;
  },
  /* ---------- by itself ---------- */
  need() { return this.at === 0 ? HOLD.first : this.at === this.reel.n - 1 && this.step1(this.i, 1) < 0 ? HOLD.last : HOLD.other; },
  play(dt) {
    const r = this.reel, k = this.at; if (!r.imgs.every((i) => i.complete)) return; this.t += dt * 1000;
    /* the camera goes slowly across the whole moment, so its three photos are one shot */
    if (r.n > 1) { r.cam.w = 3; r.aim(k, { cam: mix(-1, 1, clamp((k + clamp(this.t / this.need())) / r.n)), w: 11 }); }
    if (this.t < this.need()) return; this.t = 0; if (k < r.n - 1) r.aim(k + 1, { w: 11 }); else if (this.step1(this.i, 1) >= 0) this.turn(1); else { this.playing = false; this.ended = true; r.aim(k, { cam: 0 }); this.says(); this.button(); }
  },
  toggle() { if (this.ended) { this.ended = false; this.playing = true; this.t = 0; this.jump(this.step1(-1, 1)); } else { this.playing = !this.playing; if (this.playing) this.t = 0; else { this.cars.get(this.i).hand.hold(); this.reel.aim(this.at, { cam: 0 }); } } this.button(); this.wake(); },
  /* ---------- by hand ---------- */
  /* the hand only leans the camera. The next photo comes with a press, a pull, a key or the wheel: on the way to an arrow nothing may change */
  move(e) { if (this.playing) { this.el.classList.add("moved"); clearTimeout(this.mt); this.mt = setTimeout(() => this.el?.classList.remove("moved"), 1200); } if (e.pointerType === "touch" || this.closing || this.playing || this.ended || this.grow.x < 0.7 || e.buttons) return; const { W, x, y, H } = this.F, c = this.cars.get(this.i); if (e.clientY > y + H + 8) return; const f = (e.clientX - x) / W, r = c.reel; if (still() || !r.at.done) return; r.cam.w = 6; r.aim(this.at, { cam: f > 0 && f < 1 && e.clientY > y ? (f - 0.5) * 1.6 : 0 }); },
  one(s) { if (this.closing) return; const r = this.reel, k = this.at + s; this.cars.get(this.i).hand.hold(); this.t = 0; if (k < 0 || k >= r.n) return this.turn(s); this.unend(); r.aim(k, { cam: 0, w: 13 }); this.wake(); },
  unend() { if (this.ended) { this.ended = false; this.says(); this.button(); } },
  /* from the last photo of one moment to the first of the next: another day, so the whole picture moves on */
  turn(s) { const i = this.step1(this.i, s); if (i >= 0) this.jump(i, s > 0 ? 0 : -1); },
  jump(i, at = 0) {
    if (i < 0 || this.closing || (i === this.i && at === 0 && this.at === 0)) return; if (i === this.i) return void this.reel.aim(at, { cam: 0 }); this.hop = this.pos.done ? i - this.i : 1; const c = this.car(i); c.reel.jump(at < 0 ? c.reel.n - 1 : at); if (this.playing) { c.reel.cam.set(-1); c.reel.hold.set(1); c.reel.cam.to = -1; c.reel.hold.to = 1; c.reel.draw(); }
    this.i = i; this.pos.to = i; if (still()) this.pos.set(i); c.hand.hold(); this.t = 0; this.ended = false; this.says(); this.button(); this.spread(); this.wake();
  },
  press(e) { const { x, y, W, H, phone } = this.F, in1 = e.clientX > x && e.clientX < x + W && e.clientY > y && e.clientY < y + H; if (!in1) this.close(); else if (this.playing) this.toggle(); else this.one(phone && e.clientX < innerWidth * 0.3 ? -1 : 1); },
  click(e) {
    const b = e.target.closest("button"); if (!b || this.closing) return; if (b.matches(".close")) this.close(); else if (b.matches(".prev")) this.one(-1); else if (b.matches(".next")) this.one(1); else if (b.matches(".play")) this.toggle();
    else if (b.matches(".edit")) { const d = this.L[this.i]; this.after = () => Sheet.open({ d }); this.close(); }
    else if (b.matches(".sees")) { const d = this.L[this.i]; d.priv = !d.priv; this.says(true); $(".sees", this.el).focus(); }
    else if (b.dataset.to) { const i = +b.dataset.to, r = b.getBoundingClientRect(), n = this.L[i].photos.length, k = e.detail ? clamp(Math.floor((e.clientX - r.left) / r.width * n), 0, n - 1) : 0; this.cars.get(this.i).hand.hold(); if (i === this.i) { this.t = 0; this.unend(); this.reel.aim(k, { cam: 0, w: 13 }); this.wake(); } else this.jump(i); }
  },
  pull(dy, end) { if (this.closing) return; if (!end) { this.pullY = dy; return this.draw(); } if (Math.abs(dy) > 90) return this.close(); const a = dy; tween(260, (v) => { this.pullY = a * (1 - v); this.el && this.draw(); }); },
  key(e) {
    const f = { ArrowRight: () => this.one(1), ArrowLeft: () => this.one(-1), " ": () => this.toggle(), Escape: () => this.close(), Home: () => this.jump(this.step1(-1, 1)), End: () => this.jump(this.step1(this.L.length, -1)), Tab: () => { const b = $$("button:not(:disabled)", this.el), i = b.indexOf(document.activeElement); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length]?.focus(); } }[e.key];
    if (!f || ((e.key === " " || e.key === "Enter") && e.target.closest("button"))) return; e.preventDefault(); if (e.repeat && !/Arrow|Tab/.test(e.key)) return; f();
  },
  close() {
    if (this.closing) return; this.closing = true; this.playing = false; const f = this.from, i = this.i, at = this.at; f.hide(f.hidden ?? f.open, false); f.wins.forEach((w) => { w.style.visibility = ""; });
    /* the line behind has gone along, so the photo lands on the moment it belongs to */
    f.settle(i, at); this.A = f.rect(i); f.hide(i, true); this.pos.set(i); this.reel.aim(at, { cam: 0 }); const p = this.pullY; if (p) tween(240, (v) => { this.pullY = p * (1 - v); }); this.grow.w = 15; this.grow.to = 0; if (still()) this.grow.set(0); this.wake();
  },
  gone() {
    const f = this.from, i = this.i; f.hide(i, false); for (const c of this.cars.values()) stop(c.reel.go); this.el.remove(); this.el = null; document.documentElement.classList.remove("held"); root.style.paddingRight = ""; root.removeAttribute("aria-hidden"); this.on = this.closing = false; const b = this.back;
    { const t = b && b.isConnected && b !== document.body && !f.wins.includes(b) ? b : f.wins[i]; if (this.byHand) t?.classList.add("nofoc"); t?.focus({ preventScroll: true }); } if (S.dirty !== shareKey()) redraw({ keep: f.list[i].id }); f.back?.(); const a = this.after; this.after = null; a?.();
  },
};
