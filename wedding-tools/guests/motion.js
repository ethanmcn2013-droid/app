/* ===== movement =====
   The plan has already changed when anything here runs, so nothing waits for it and nothing is lost when it is cut short.
     morph(el, html)   makes el match html and keeps every element that is still there (the same data-k or id), so a field keeps its text and its cursor
     carry(draw)       runs draw(), then moves whatever changed place, by the names below
     move(el, ...)     one animation that is kept track of.    later(ms, f)  a step that waits for one.    tween(ms, step)  one that is drawn frame by frame
     land()            finishes everything at once. Any press, key or turn of the wheel does that first
   With reduced motion nothing runs and the page is simply right. ?slow=12 makes everything twelve times slower.

   What the page can say. No class and no screen is known in here:
     data-fly="name"    glides from where that name was to where it is now. A new one comes up in its place, one that is gone is gone at once.
                        It fades in where it now is when it would pass over words that stand still, be cut off by a part that scrolls, or be one of a crowd
     data-lead          what is in here flies all the same
     data-rides         goes along with the part it stands in, and moves by itself only as far as its own place in that has changed. It never comes up by itself
     data-zoom          it also changes size on the way. data-zoom="words" goes by the size of its letters
     data-quiet         a row of a list, or its heading. Whoever keeps their place among the others slides, however far it is, and never goes dark. All rows set off together. A new one is simply there
     data-open          a drawer. A new one is uncovered as fast as what is under it makes room, and one that goes is covered again in the same way. When another one opens where it was, they fade instead
     data-grows         when it is taller than before it is uncovered as fast as what is under it makes room. data-grows="box": a field, and its edge goes along both ways
     data-solid         a ground, such as the white paper of a code: it is there from the first frame, and only what is on it comes up
     data-turn="card"   one of several that stand in the same place. What both say in the same place isn't touched, and the rest is there from the first frame
     data-still         what stays as it is while the part around it is changed as a whole: carry(draw, { whole: "left" }), for a part that becomes another one altogether. The new one stands where the old one stood, in the same frame
     data-fade          when it goes and nothing stands in its place, it fades out. What goes together with the part around it says nothing of its own
     data-goes="where"  for a row: which part of the list it is in. When it stands in another "where" now, it goes there itself, over the others and on a solid ground, if both places can be seen. Otherwise it is gone from the one and there in the other in the same frame. No words ever lie over other words.
                        Move.leaves(copy, e) may write on the copy of it that is left behind. When it gives true, that is read first: it stays for READ ms, and the others close up after that
     data-ground        in a row: what stays when the row has other names in it. Only what is on it fades
     data-late          words that wait until what is flying has nearly landed
     data-swap="name"   words or a number that turns over when it changes. The old words are gone when the new ones can be read
     data-scroll        a part that scrolls
     data-own           the page sets this element's style itself, so morph leaves the style alone.    data-keep  morph leaves alone what is inside.    data-my-...  what the page has found out about an element itself, so morph leaves that alone too
     data-stand         words that stand beside something in the picture. A new one waits until the picture is there (after), and one that goes is gone in 80 ("bare": there is nothing in it to see, so it is simply gone)
     data-ink="off"     a name that is faint until its beat ("wait": somebody who hasn't said). When a later draw leaves it empty, it is inked. data-ink-ms on it: how long that takes
     data-along         a press on this lands nothing. What is still moving goes on, and this joins it

   Three things for what hangs on the picture. None of them lands anything, so a light that is spreading goes on spreading:
     beside(draw)       runs draw() on a beat. A number turns, words turn over, a new part comes in, a name is inked
     after(els, ms, { gap, rise, long })   words that wait for the picture
     wayOf(what show gave back)            { there, end } in ms, also from a picture that only gives one number */
const Q = new URLSearchParams(location.search);
/* one clock for the three tools (MOTION.md). EASE: what lands or changes in its place. TRAVEL: what goes from one place to another. It is a fifth of the way in the first 25 ms: the curve before it stood still for 120 */
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)", TRAVEL = "cubic-bezier(0.32, 0.72, 0, 1)", NEW = 120, SOFT = .6, GONE = 70, WAY = 240, READ = 300;
const Move = { calm: matchMedia("(prefers-reduced-motion: reduce)"), slow: Math.max(1, +Q.get("slow") || 1), run: new Set(), after: new Set(), landing: false, owed: null, even: false, hold: 0 };
/* landing: while everything is being landed nothing new sets off. A beat that is landed would start a roll after the press */
const still = () => Move.landing || Move.calm.matches;
const setAnim = () => document.documentElement.classList.toggle("anim", !Move.calm.matches);
setAnim(); Move.calm.addEventListener("change", () => { setAnim(); land(); });
document.documentElement.style.setProperty("--slow", Move.slow);
/* frames, then how long. ease: "land" for what arrives or changes, "travel" for what goes from one place to another and stays, "own" when the frames say it themselves.
   lives: the next press does not cut it short.  add: it comes on top of what is moving already */
const move = (el, frames, ms = 220, { ease = "land", delay = 0, done, fill = "backwards", part, lives = false, add = false } = {}) => {
  if (!el || still()) { done?.(); return null; }
  const a = el.animate(frames, { duration: ms * Move.slow, delay: delay * Move.slow, easing: ease === "travel" ? TRAVEL : ease === "own" ? "linear" : EASE, fill, ...(add && { composite: "add" }), ...(part && { pseudoElement: part }) });
  a.lives = lives; a.of = el; Move.run.add(a);
  const end = () => { if (Move.run.delete(a)) done?.(); };
  a.onfinish = end; a.oncancel = end; return a;
};
const stop = (a) => { a.onfinish = a.oncancel = null; Move.run.delete(a); a.cancel(); };
const later = (ms, f) => {
  if (still()) return f();
  const t = { f, id: setTimeout(() => { Move.after.delete(t); f(); }, ms * Move.slow) };
  Move.after.add(t); return t;
};
const never = (t) => { if (t) { clearTimeout(t.id); Move.after.delete(t); } }; // takes back what later was going to do
/* A beat that is landed has something to draw. That waits until everything has ended, or the picture would be told where to go next while it is still being told where it ends.
   then: a draw follows right after this, and it draws that as well, so the beat is only told so. What lives goes on through it */
const land = (then) => {
  if (Move.landing) return; Move.landing = true;
  try {
    for (const t of [...Move.after]) { clearTimeout(t.id); Move.after.delete(t); t.f(); }
    for (const a of [...Move.run]) { if (then === true && (a.lives || a.roll)) continue; try { a.finish(); } catch { a.cancel(); } } // a number that turns goes on through the next draw
    const f = Move.owed; Move.owed = null; f?.(then === true);
  } finally { Move.landing = false; }
};
/* The same two curves for what is drawn frame by frame, a canvas or a path: tween(ms, step). step(v, t) gets 0 to 1 along the curve, and is always
   called with 1 at the end. It is cut short, slowed down and left out exactly as move() is */
const bend = (x1, y1, x2, y2) => { const at = (a, b, t) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t; return (x) => { if (x <= 0) return 0; if (x >= 1) return 1; let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { const d = at(x1, x2, t) - x; if (Math.abs(d) < 1e-5) break; if (d > 0) hi = t; else lo = t; t = (lo + hi) / 2; } return at(y1, y2, t); }; };
const CURVE = { land: bend(0.23, 1, 0.32, 1), travel: bend(0.32, 0.72, 0, 1) };
const tween = (ms, step, { ease = "land", delay = 0, done } = {}) => {
  if (still()) { step(1, 1); done?.(); return null; }
  const from = performance.now() + delay * Move.slow, long = ms * Move.slow; let id = 0, over = false;
  const end = () => { over = true; cancelAnimationFrame(id); Move.run.delete(a); };
  const a = { finish() { if (over) return; end(); step(1, 1); done?.(); }, cancel() { if (!over) end(); } };
  const frame = () => { const t = (performance.now() - from) / long; if (t >= 1) return a.finish(); if (t >= 0) step(CURVE[ease](t), t); id = requestAnimationFrame(frame); };
  Move.run.add(a); id = requestAnimationFrame(frame); return a;
};
/* an answer pressed while another one is still arriving. Enter counts for what the main button says */
const joins = (e) => { if (e.type === "wheel") return false; const t = e.target?.closest?.("[data-along]"); if (e.type !== "keydown") return !!t; return e.key === "Enter" ? !!(t || $('[data-k="main"][data-along]')) : e.key === "Tab" || e.key === "Shift" || e.key === " " && !!t; };
const typing = (e) => e.type === "keydown" && e.key?.length === 1 && !e.ctrlKey && !e.metaKey && !!e.target?.matches?.("input, textarea");
/* A press on something that can be pressed lands nothing. It would pull the page away under the pointer between the press and the release, and somebody who works down the list quickly would lose every second answer. What was under the pointer when it went down is what was meant: kit.js sees to that */
const meant = (e) => (e.type === "pointerdown" ? !!e.target?.closest?.("[data-do], label") : e.type === "keydown" && (e.key === "Enter" || e.key === " ") && !!e.target?.closest?.("[data-do]"));
/* A key that is held down counts once. After Enter the next thing has the keyboard already, and every repeat would press that as well: whoever leaned on it in Find opened Rachel, said for her that she is coming, and
   then that she eats everything. Where Enter makes a new line it may go on */
addEventListener("keydown", (e) => { if (e.repeat && (e.key === "Escape" || e.key === "Enter" && !(e.target.nodeName === "TEXTAREA" && (e.shiftKey || !e.target.dataset.enter)))) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, (x) => { if (!typing(x) && !joins(x) && !meant(x)) land(); }, { capture: true, passive: true });

/* a number stops turning and is simply there. Cancelled by hand: otherwise the next turn reads its colour from this one, and nobody sees the number */
const settle = (e) => { for (const a of e.getAnimations()) a.cancel(); $("[data-roll]", e)?.remove(); };

/* ---------- keep what is still there ---------- */
const keyOf = (n) => n.nodeType === 1 ? n.getAttribute("data-k") || n.id || null : null;
const sync = (m, n) => {
  if (m.nodeType !== 1) { if (m.data !== n.data) m.data = n.data; return; }
  if (m.hasAttribute("data-quiet") && m.isEqualNode(n) && !m.querySelector("input, textarea, select")) return; // a row of a long list, and nothing in it is different. What is typed into a field can't be seen in this way
  if ("roll" in (m.lastElementChild?.dataset || {})) { if (m.firstChild.data === n.textContent) return; settle(m); } // a number that is still turning goes on turning, unless it has to become another one
  const asItWas = /^(INPUT|TEXTAREA)$/.test(m.nodeName) && m.value === m.defaultValue; // nothing in it that isn't saved
  for (const { name } of [...m.attributes]) if (!n.hasAttribute(name) && !name.startsWith("data-my-") && !(name === "style" && m.hasAttribute("data-own"))) m.removeAttribute(name);
  for (const { name, value } of n.attributes) if (m.getAttribute(name) !== value) { const o = name === "style" && m.hasAttribute("data-own") ? m.style.opacity : ""; m.setAttribute(name, value); if (o) m.style.opacity = o; } // where it stands is ours, whether it shows yet is the page's
  if (m.type === "checkbox") { m.checked = n.hasAttribute("checked"); return; }
  if (m.nodeName === "SELECT") morphKids(m, n);
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(m.nodeName)) { const v = n.value; if ((document.activeElement !== m || asItWas) && m.value !== v) m.value = v; return; } // never what they are typing. But a field with nothing new in it follows the plan, also under the keyboard: otherwise it kept the words that Ctrl+Z had just taken back, and saved them again when they left it
  if (!m.hasAttribute("data-keep")) morphKids(m, n);
};
const morphKids = (from, to) => {
  /* what is going goes first. Nothing that stays is then moved, and something moved in the page would lose the keyboard */
  const old = new Map(), want = new Set([...to.childNodes].map(keyOf));
  for (const c of [...from.childNodes]) { const k = keyOf(c); if (k && !want.has(k)) from.removeChild(c); else if (k) old.set(k, c); }
  let at = from.firstChild;
  for (const n of [...to.childNodes]) {
    const k = keyOf(n); let m = k ? old.get(k) : null;
    if (!k) { m = at; while (m && (m.nodeName !== n.nodeName || keyOf(m))) m = m.nextSibling; }
    if (m && m.nodeName === n.nodeName) {
      if (m === at) at = at.nextSibling;
      else if (m.contains(document.activeElement)) { const end = m.nextSibling; while (at !== m) { const next = at.nextSibling; from.insertBefore(at, end); at = next; } at = m.nextSibling; } // where somebody is typing stays, and the rest goes round it
      else from.insertBefore(m, at);
      sync(m, n);
    }
    else from.insertBefore(n, at);
  }
  while (at) { const next = at.nextSibling; from.removeChild(at); at = next; }
};
const morph = (el, html) => { const t = document.createElement("template"); t.innerHTML = html; morphKids(el, t.content); return el; };

/* ---------- carry things across a change ---------- */
const inView = (r) => r.width > 0 && r.bottom > -40 && r.top < innerHeight + 40;
const letters = (e) => parseFloat(getComputedStyle(e).fontSize);
/* where something is at home, also while it is still on its way there. offBy: how far it still has to go. Only what is moving is asked: that is a question that takes time, and a list can be long */
const offBy = (e) => { for (const a of Move.run) if (a.of === e) return new DOMMatrixReadOnly(getComputedStyle(e).transform).m42; return 0; };
const offIn = (e, top) => { let y = 0; for (; e && e !== top; e = e.parentElement) y += offBy(e); return y; }; // the same with everything it stands in, up to top
const homeOf = (e) => { const r = e.getBoundingClientRect(), y = offBy(e); return { top: r.top - y, bottom: r.bottom - y, height: r.height }; };
/* everything a press sets moving sets off on the press, and takes one time. Only what crosses the page takes a little longer */
const travelMs = (d) => Math.round(Math.min(320, Math.max(WAY, 160 + .4 * d))); // from 200px on a little longer, and never more than 320
/* what can be read or seen for itself: a line of words, a button, a field, a sign. What says the same in the same place after the press as before it is not touched (rule 3) */
const FULL = '[data-k="main"], .btn.pri, .gb.main', isBit = (e) => e.matches("button, input, textarea, select, svg, canvas") || [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), bitsOf = (e, out = []) => { if (isBit(e)) out.push(e); else for (const c of e.children) bitsOf(c, out); return out; };
const bitKey = (e) => { const r = e.getBoundingClientRect(); return `${e.nodeName} ${Math.round(r.left)} ${Math.round(r.top)} ${Math.round(r.width)} ${e.value ?? (e.textContent || e.innerHTML.length)}`; };
const wordsOf = (e) => bitsOf(e).map((x) => x.value ?? x.textContent).filter(Boolean);
const bitsNow = (root) => new Set($$("[data-turn], [data-fade], [data-open], [data-fly]:not([data-quiet])", root).filter((p) => !p.parentElement.closest("[data-turn], [data-fade], [data-open], [data-fly]")).flatMap((p) => bitsOf(p)).map(bitKey));
/* what is new in e, in as few parts as possible. A filled button never fades, a ground neither (data-solid), and what is travelling (flown) is left alone: it would blink */
const newIn = (e, had, flown) => { if (flown(e)) return []; if (isBit(e)) return e.matches(FULL) || had.has(bitKey(e)) ? [] : [e]; const l = [...e.children].map((c) => [c, newIn(c, had, flown)]); return !("solid" in e.dataset) && l.length && l.every(([c, n]) => n.length === 1 && n[0] === c) ? [e] : l.flatMap(([, n]) => n); };
/* a copy of what has gone, on top of the page. It has left the styles around it behind, so it takes its own look along. It is only a picture: nothing in it has a name any more.
   q: what could be seen of the part it stood in, so it doesn't cover what sticks to the edge of that
   shell: the classes of what it stood in, and of what stood before it. What folds away keeps its size and its light, and half of those rules begin further out: a heading in the copy was smaller, and the line above a row was gone */
const LOOK = ["fontFamily", "fontSize", "fontWeight", "fontStyle", "lineHeight", "textWrap", "textDecoration", "textUnderlineOffset", "color", "justifyContent", "letterSpacing", "textAlign", "fontVariantNumeric", "whiteSpace", "padding", "borderRadius", "backgroundColor", "boxShadow"];
const lookOf = (e) => { const c = getComputedStyle(e); return Object.fromEntries(LOOK.map((k) => [k, c[k]])); };
/* the movements of the styles would all begin again in a copy: the colour of an answer that was given long ago came back for a moment. So a copy is as far as what it is a copy of */
const timesOf = (e) => (e.matches?.(".r.done, .lst") && e.getAnimations ? e.getAnimations({ subtree: true }).filter((a) => a.animationName).map((a) => [a.animationName, a.currentTime]) : null);
const asFar = (c, times = c.times) => { if (times?.length) c.getAnimations({ subtree: true }).filter((a) => a.animationName).forEach((a, i) => { if (times[i]?.[0] === a.animationName) a.currentTime = times[i][1]; else a.finish(); }); };
const copyOf = (e) => { const c = e.cloneNode(true), from = $$("canvas", e); $$("canvas", c).forEach((x, i) => { if (from[i].width) x.getContext("2d").drawImage(from[i], 0, 0); }); c.times = timesOf(e); return c; }; // the copy of a drawing is empty until it is drawn again
const shellOf = (e) => { const l = [e.previousElementSibling?.className || ""]; for (let p = e.parentElement; p && p.id !== "root"; p = p.parentElement) l.push(p.className); return l; };
const ghosts = () => $("#ghosts") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "ghosts", ariaHidden: "true" }));
const clip = (top, bottom) => `inset(${top}px -16px ${bottom}px -16px)`, beyond = (r, q) => (q ? [Math.max(0, q.top - r.top), Math.max(0, r.bottom - q.bottom)] : [0, 0]);
const ghost = (g, r, look, frames, ms, delay = 0, q, { lives = false, ease, shell } = {}) => {
  for (const x of [g, ...g.querySelectorAll("[id], [data-fly]")]) { x.removeAttribute("id"); x.removeAttribute("data-fly"); }
  const o = beyond(r, q); Object.assign(g.style, look, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0, boxSizing: "border-box", listStyle: "none", animation: "none" }, o[0] || o[1] ? { clipPath: clip(...o) } : {});
  let all = g; if (shell) for (const c of shell.slice(1)) { const w = document.createElement("div"); w.className = c; w.dataset.shell = ""; w.append(all); if (all === g && shell[0]) w.prepend(Object.assign(document.createElement("div"), { className: shell[0], hidden: true })); all = w; }
  ghosts().append(all); asFar(g); move(g, frames, ms, { fill: "both", delay, lives, ease, done: () => all.remove() });
};
const OUT = [{ opacity: 1 }, { opacity: 0 }];

/* A number turns over place by place, like a counter: a digit that is the same stays still, one that is not rolls up when there is more and down when there is less.
   When it gets longer or shorter, what stood somewhere else goes from where it stood, the sign as well: €1,100 must never read 1,€100 on its way to €350 */
const FIGURE = /^[€£]?\d[\d,.]*$/, MARK = /[€£]/; // the sign in front stays what it is
/* how many times larger it is drawn than it is. offsetWidth is a whole number and a width is not, so less than a pixel apart says nothing: counted as a zoom, it put every digit a pixel too high */
const zoomOf = (e, r) => (!e.offsetWidth || Math.abs(r.width - e.offsetWidth) < 1 ? 1 : r.width / e.offsetWidth);
const placesOf = (e) => {
  const n = e.firstChild; if (e.childNodes.length !== 1 || n.nodeType !== 3 || !FIGURE.test(n.data)) return null;
  const r = document.createRange(), b = e.getBoundingClientRect(), k = zoomOf(e, b);
  return [...n.data].map((ch, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getBoundingClientRect(); return { ch, x: (q.left - b.left) / k, y: (q.top - b.top) / k, w: q.width / k, h: q.height / k }; });
};
const turnOver = (e, was) => {
  const a = was.places, z = a && placesOf(e); if (!z || !z.length) return false;
  const c0 = getComputedStyle(e), css = { fontSize: c0.fontSize, color: c0.color, position: c0.position }, px = parseFloat(css.fontSize), k = px / was.size, em = (x) => x / px + "em" /* so that they stay beside each other when the letters change their size meanwhile */, value = (l) => +l.map((c) => c.ch).join("").replace(/[^\d.]/g, ""), up = value(z) > value(a) ? 1 : -1;
  const byPlace = (l) => new Map(l.map((c, i) => [MARK.test(c.ch) ? -99 : i - l.length, c])), A = byPlace(a), Z = byPlace(z), box = document.createElement("span"), go = [];
  const now = e.getBoundingClientRect(), tall = Math.min(z[0].h, parseFloat(c0.lineHeight) || z[0].h) /* never more than its own line, or the digits run into the words under them */, high = em(tall), off = z[0].y + z[0].h / 2 - now.height / zoomOf(e, now) / 2; // how far the letters stand from the middle of it
  box.dataset.roll = ""; box.ariaHidden = "true"; box.style.cssText = `position:absolute;left:0;top:calc(50% + ${off}px - ${high} / 2);width:100%;height:${high};line-height:${high};color:${css.color}`; // the letters stand in the middle of it, exactly where they stand when it has ended
  const long = a.length !== z.length, dx = long ? (was.r.left - now.left) / zoomOf(e, now) : 0; return (late = 0) => {
  const put = (x, w, ch, long, light, from, to) => { const c = document.createElement("i"), s = document.createElement("span"); c.style.cssText = `position:absolute;top:0;bottom:0;overflow:hidden;font-style:normal;text-align:center;left:${em(x)};width:${em(w)}`; s.textContent = ch; s.style.cssText = "position:absolute;inset:0"; if (light) c.style.maskImage = "linear-gradient(transparent, #000 16%, #000 84%, transparent)"; c.append(s); box.append(c); if (light) go.push([s, [{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }], 200], [s, light, long, "own"]); };
  for (const place of [...new Set([...Z.keys(), ...A.keys()])].sort((x, y) => y - x)) {
    const o = A.get(place), n = Z.get(place), ow = o ? o.w * k : 0, ox = o ? o.x * k + dx : 0, here = o && n && (!long || Math.abs(ox - n.x) < 3), w = here ? Math.max(n.w, ow) : 0;
    if (here && o.ch === n.ch) { put(n.x, w, n.ch); continue; }
    if (n) put(n.x, w || n.w, n.ch, 70, [{ opacity: 0 }, { opacity: 1 }], up * 45, 0); if (o) put(here ? n.x : ox, w || ow, o.ch, 110, [{ opacity: 1 }, { opacity: 0 }], 0, -up * 45);
  }
  const where = e.style.position; if (css.position === "static") e.style.position = "relative"; e.append(box); const roll = (a) => { if (a) a.roll = true; }; go.forEach(([x, f, ms, ease]) => roll(move(x, f, ms, { ease, delay: late, fill: "both" })));
  roll(move(e, [{ color: "transparent" }, { color: "transparent" }], 210, { delay: late, done: () => { box.remove(); e.style.position = where; } })); };
};
/* two things on one page may have the same name for their words. The first is matched with the first, the second with the second */
const swaps = (root) => { const n = {}; return $$("[data-swap]", root).map((e) => { const k = e.dataset.swap; n[k] = (n[k] || 0) + 1; return [k + "#" + n[k], e]; }); };

/* the words that stand still while the movers move, and whether the words of a mover touch one of them on their way home.
   b: where its words are at home, r: where all of it is. It comes from (x, y) away, and starts z times as large, from its top left corner */
const boxOf = (n) => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); };
const stay = (movers) => {
  const out = [], w = document.createTreeWalker($("#root"), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; let p = n.data.trim() ? n.parentElement : null; if (!p) continue; while (p && !movers.has(p)) p = p.parentElement; if (p) continue; const r = boxOf(n); if (inView(r)) out.push(r); }
  return out;
};
const meets = (b, { r, x, y, z }, q) => {
  let from = .04, to = 1; // how much of the way is left: 1 where it sets off, 0 at home
  const off = (d, edge) => d + edge * (z - 1); // how far an edge is from home where it sets off
  /* four edges, and each has to be on the right side of q: gap + further * left > 0 */
  for (const [gap, further] of [[q.right - b.left, -off(x, b.left - r.left)], [b.right - q.left, off(x, b.right - r.left)], [q.bottom - b.top, -off(y, b.top - r.top)], [b.bottom - q.top, off(y, b.bottom - r.top)]]) {
    if (Math.abs(further) < 1) { if (gap <= 0) return false; } else if (further > 0) from = Math.max(from, -gap / further); else to = Math.min(to, -gap / further);
  }
  return from < to;
};

/* words that belong beside the picture. They are there, unseen, and come in when what they belong to has come home */
const wayOf = (r) => typeof r === "number" ? { there: r * .75, end: r } : r && Number.isFinite(r.end) ? { there: r.there ?? r.end * .75, end: r.end } : { there: 0, end: 0 };
/* rise uses translate and not transform: a name has a transform of its own that keeps it in the middle of what it belongs to, and it would lose that on the way */
const after = (els, ms, { gap = 0, rise = 0, long = 220 } = {}) => {
  if (still() || !(ms > 0)) return;
  els.forEach((e, i) => { e.style.opacity = 0; later(ms + gap * i, () => { e.style.opacity = ""; if (e.isConnected) move(e, [{ opacity: 0, ...(rise ? { translate: `0 ${rise}px` } : {}) }, { opacity: 1, ...(rise ? { translate: "0 0" } : {}) }], long); }); });
};
const IN = [{ opacity: 0 }, { opacity: 1 }];
/* the words beside the picture, as they stand now, so that they can go when they are gone */
const stands = (root) => $$('[data-stand]:not([data-stand="bare"])', root).map((e) => { const c = getComputedStyle(e); return { e, r: e.getBoundingClientRect(), a: +c.opacity, look: lookOf(e), copy: e.cloneNode(true) }; }); // the copy is of the words as they were, not as they are after the press
/* the main button is there on the press. Nothing that is leaving may lie on top of it, so that is gone at once */
const onMain = () => { const m = $('[data-k="main"]')?.getBoundingClientRect(); return (r) => !!m && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top; };
const letGo = (was) => { const on = onMain();
  for (const { e, r, a, look, copy } of was) if (!on(r) && (!e.isConnected || e.style.opacity === "0") && a > .05 && inView(r)) ghost(copy, r, look, [{ opacity: a }, { opacity: 0 }], GONE); };
const faintNow = (root) => $$("[data-ink]", root).filter((e) => e.dataset.ink).map((e) => [e, +getComputedStyle(e).opacity]);
const inked = (faint) => { for (const [e, from] of faint) if (e.isConnected && !e.dataset.ink) move(e, [{ opacity: from }, { opacity: 1 }], +e.dataset.inkMs || NEW); };
/* a word or a number that says something else now. A number turns, words go and the new ones come */
const saidNow = (root) => new Map(swaps(root).map(([k, e]) => [k, e, e.getBoundingClientRect()]).filter(([, , r]) => inView(r)).map(([k, e, r]) => [k, { words: e.textContent, r, places: placesOf(e), size: letters(e) }])); // what is out of sight is left out: nobody sees it turn
const turned = (root, said) => {
  const go = [], new1 = swaps(root).map(([k, e]) => ({ e, b: said.get(k), r: e.getBoundingClientRect() })).filter(({ e, b, r }) => b && b.words !== e.textContent && inView(r)), all = new Set(new1.map((x) => x.e)); // first everything is measured, then everything sets off
  for (const { e, b } of new1) {
    if (all.has(e.parentElement.closest("[data-swap]")) || !e.textContent.trim()) continue; // a number inside words that change as a whole goes with them
    const fig = b.places && FIGURE.test(e.textContent.trim()); if (fig && letters(e) < 24) continue; // a small figure changes where it stands, in the frame of the press. A large one turns over as long as it keeps its places
    const f = fig && b.words.length === e.textContent.length && turnOver(e, b); go.push(f || (() => move(e, [{ opacity: b.words.trim() ? SOFT : 0 }, { opacity: 1 }], NEW)));
  }
  go.forEach((f) => f());
};
const beside = (draw, { root = document } = {}) => {
  if (still()) { draw(); return; }
  $$("[data-roll]", root).forEach((x) => settle(x.parentElement));
  const said = saidNow(root), had = new Set($$("[data-fly]", root)), gone = [...had].filter((e) => "fade" in e.dataset).map((e) => ({ e, r: e.getBoundingClientRect(), look: lookOf(e) })), names = stands(root), faint = faintNow(root);
  draw();
  for (const e of $$("[data-fly]", root)) { if (had.has(e) || "quiet" in e.dataset || "rides" in e.dataset || !inView(e.getBoundingClientRect())) continue; const up = e.parentElement.closest("[data-fly]"); if (up && !had.has(up)) continue; move(e, IN, NEW); }
  const on = onMain(); for (const { e, r, look } of gone) if (!e.isConnected && inView(r) && !on(r)) ghost(copyOf(e), r, look, OUT, GONE);
  letGo(names); inked(faint); turned(root, said);
};

/* the most of them that still stand in the order they stood in, by where each of them stood */
const inStride = (tops) => {
  const ends = [], before = []; tops.forEach((t, i) => { let lo = 0, hi = ends.length; while (lo < hi) { const m = lo + hi >> 1; if (tops[ends[m]] < t) lo = m + 1; else hi = m; } before[i] = lo ? ends[lo - 1] : -1; ends[lo] = i; });
  const keep = new Set(); for (let i = ends.length ? ends[ends.length - 1] : -1; i >= 0; i = before[i]) keep.add(i); return keep;
};
/* what changes in a line that stays where it is, but has other names in it now: the words, and not the ground they stand on */
const wordsIn = (e) => { const g = $("[data-ground]", e); return g ? [...g.children, ...[...e.children].filter((c) => c !== g)] : [e]; };

const carry = (draw, { root = document, whole = "" } = {}) => {
  if (still()) { draw(); return; }
  /* The rows as they are seen at this moment, also in the middle of a slide. A slide that is on its way goes on, and the next one is added to it. One that had not set off yet becomes part of the next, so that nothing sets off under words that are still being read */
  const busy = Move.run.size > 0, seenAt = new Map($$("[data-fly][data-quiet]", root).map((e) => [e, e.getBoundingClientRect()]));
  for (const a of [...Move.run]) if (a.slide && (a.currentTime ?? 0) < a.slide.wait) stop(a);
  const topOf = (e, r) => r.top - offBy(e);
  land(true);
  const W = whole && $(`[data-k="${whole}"]`, root), inW = (e) => !!W && W.contains(e), bits = bitsNow(root);
  const was = new Map(), there = new Set($$("[data-late]", root)), names = stands(root), faint = faintNow(root);
  /* what can be seen of a part that scrolls, when something sticks to its edges */
  const frame = Move.frameOf || ((s) => s.getBoundingClientRect()), framed = () => { const l = $$("[data-scroll]", root).map((s) => [s, frame(s)]), of = (e) => { const p = l.find(([s]) => s.contains(e)); return p && ("stuck" in e.dataset ? p[0].getBoundingClientRect() : p[1]); }; return Object.assign((e, r) => { const q = inView(r) && of(e); return q !== false && (!q || r.bottom > q.top + 8 && r.top < q.bottom - 8); }, { of }); };
  /* at: the line somebody has in a part of a list, also when it had other names in it. hid: where the rows stood that could not be seen */
  const at = new Map(), hid = new Map(), lineOf1 = (e) => `${e.dataset.h}|${e.dataset.goes}`; { const seen = framed();
    for (const e of $$("[data-fly]", root)) {
      const row = seenAt.get(e), r = row || e.getBoundingClientRect(), k = e.dataset.fly, line = "goes" in e.dataset; if (was.has(k) || hid.has(k) || inW(e)) continue; const on = seen(e, r), top = row ? topOf(e, r) : 0;
      if (row && !on) { hid.set(k, { top, goes: e.dataset.goes }); continue; } if (!row && !inView(r) && !("open" in e.dataset)) continue;
      const b = { e, r, on, top, a: row && busy ? +getComputedStyle(e).opacity : 1, q: seen.of(e), goes: e.dataset.goes, p: e.dataset.p, size: letters(e), look: "fade" in e.dataset || line ? lookOf(e) : null, shell: "fade" in e.dataset ? shellOf(e) : null, lead: !!e.closest("[data-lead]"), up: e.parentElement.closest("[data-fly]"), words: row || line ? null : new Set(wordsOf(e)) }; was.set(k, b); if (line && e.dataset.h) at.set(lineOf1(e), b);
    } }
  const said = saidNow(root), flown = (e) => was.has(e.dataset.fly), comeUp = (e, low = SOFT, delay = 0, o) => { for (const x of newIn(e, bits, (y) => y !== e && flown(y))) move(x, [{ opacity: low }, { opacity: 1 }], NEW, { delay, ...o }); };
  Move.stands = null; draw(); letGo(names); inked(faint); const jumped = Move.stands; Move.stands = null; // the list that now stands somewhere else, at once, so that a family can be seen
  /* A part that is on its way makes the part it stands in too long for a moment, and its scrollbar flashed. It has none until everything stands */
  const roomy1 = $$("[data-scroll]", root).filter((s) => s.scrollHeight <= s.clientHeight + 1); for (const s of roomy1) s.toggleAttribute("data-my-fits", true); if (roomy1.length) later(700, () => { for (const s of roomy1) s.toggleAttribute("data-my-fits", false); });

  /* a part that scrolls cuts off what flies in from outside it, so that comes up where it now is */
  const parts = $$("[data-scroll]", root), cut = ({ e, r, x, y }) => parts.some((s) => { if (!s.contains(e)) return false; const q = s.getBoundingClientRect(); return r.left + x < q.left - 1 || r.right + x > q.right + 1 || r.top + y < q.top - 1 || r.bottom + y > q.bottom + 1; });
  const now = new Set(), trips = [], slides = [], fresh = [], others = [], opens = [], comes = [], goes = [], other = new Set(), kept = new Set(), shown = framed(), beds = [], grows = []; let hold = 0;
  const leave = (b) => { if (b.a < .05) return; const c = copyOf(b.e), read = !!Move.leaves?.(c, b.e); goes.push({ b, c, read, r: b.r }); if (read) hold = READ; };
  if (W) for (const e of W.children) if (!("still" in e.dataset)) move(e, [{ opacity: SOFT }, { opacity: 1 }], NEW); // two lists are never read through each other: the old one is gone in the same frame

  /* ---- the rows of a list ----
     Whoever keeps their place among the others slides, however far that is, and never goes dark, also from under an edge. All of them set off together and take equally long, so that no row ever runs over another.
     Whoever stands somewhere else now is gone from where they stood, and comes up where they are. A heading always keeps its place */
  const lists = new Map(); for (const e of $$("[data-fly][data-quiet]", root)) { const k = e.dataset.fly; if (now.has(k) || inW(e)) continue; now.add(k); const s = e.closest("[data-scroll]") || root; if (s !== jumped) lists.set(s, [...(lists.get(s) || []), e]); }
  if (jumped) for (const c of jumped.children) for (const e of "stuck" in c.dataset ? c.children : [c]) move(e, [{ opacity: SOFT }, { opacity: 1 }], NEW); // a heading keeps its ground: what lies under it never shows through
  for (const [s, l] of lists) {
    const most = s.clientHeight || innerHeight, all = l.map((e) => { const r0 = e.getBoundingClientRect(), off0 = offBy(e), r = off0 ? new DOMRect(r0.x, r0.y - off0, r0.width, r0.height) : r0, k = e.dataset.fly, /* r: its place at home. A slide that is on its way goes on by itself, and only what is new is added */ b = was.get(k) || "goes" in e.dataset && e.dataset.h && at.get(lineOf1(e)) || null, h = b || hid.get(k); if (b) kept.add(b); return { e, r, b, on: shown(e, r), y: h && h.goes === e.dataset.goes ? h.top - r.top : null }; });
    const flow = all.filter((x) => x.y !== null && !("stuck" in x.e.dataset)), keep = inStride(flow.map((x) => x.r.top + x.y)); flow.forEach((x, i) => { if (!keep.has(i)) x.y = null; });
    let over = 0; // how far the row above has to go
    for (const { e, r, b, on, y } of all) {
      const line = "goes" in e.dataset; if (y === null) { if (b && line) leave(b); if (on && line) fresh.push({ e, r, s }); else if (on && !b && Math.abs(over) >= 1) slides.push({ e, r, s, y: over }); continue; } // a new line in a plain list goes along with the one it stands under, or that would run over it
      over = Math.sign(y) * Math.min(Math.abs(y), most);
      if (b && line && b.p !== e.dataset.p) { leave(b); others.push(e); } if ((b || on) && Math.abs(y) >= 1) slides.push({ e, r, s, y: Math.sign(y) * Math.min(Math.abs(y), most) });
    }
  }
  if (!jumped) for (const b of was.values()) if (b.goes !== undefined && !kept.has(b) && !b.e.isConnected) leave(b);
  /* the line that goes to its new place, from where it was read. Never a crowd of them */
  { const pairs = goes.map(({ b }) => [b, b.on && b.e.dataset.h && fresh.find((x) => x.e.dataset.h === b.e.dataset.h)]).filter(([, x]) => x); if (pairs.length < 4) for (const [b, x] of pairs) x.from ||= b; }

  /* ---- everything else ---- */
  /* one with a long way to go passes in front of what it meets */
  const travel = ({ e, x, y, z, d }) => {
    const own = e.style.position; if (d > 60) { if (getComputedStyle(e).position === "static") e.style.position = "relative"; e.style.zIndex = 1; } if (z !== 1) e.style.transformOrigin = "0 0";
    move(e, [{ transform: `translate(${x}px, ${y}px)${z !== 1 ? ` scale(${z})` : ""}` }, { transform: "none" }], travelMs(d), { ease: "travel", done: () => { e.style.position = own; e.style.zIndex = e.style.transformOrigin = ""; } });
  };
  for (const e of $$("[data-fly]:not([data-quiet])", root)) {
    const k = e.dataset.fly, r = e.getBoundingClientRect(); if (now.has(k) || inW(e)) continue; now.add(k); if (jumped?.contains(e)) continue; const b = was.get(k);
    if (!shown(e, r) && !(b?.on && "rides" in e.dataset)) { if (b && b.on && b.e === e && "open" in e.dataset) trips.push({ e, r, x: b.r.left - r.left, y: b.r.top - r.top, z: 1, d: Math.abs(b.r.top - r.top), lead: true }); continue; } // one that is only pushed over the edge slides over it
    const up = e.parentElement.closest("[data-fly]"), ub = up && was.get(up.dataset.fly);
    if (!b) { if (up && !ub || "rides" in e.dataset) continue; if ("open" in e.dataset) opens.push({ e, r }); else if ("turn" in e.dataset) comeUp(e); else comes.push({ e, r }); continue; }
    if ("grows" in e.dataset && Math.abs(r.height - b.r.height) > 1) grows.push({ e, high: r.height, by: r.height - b.r.height });
    /* inside something that is itself travelling: only its own share of the way */
    const with1 = ub && !other.has(up), ur = with1 && up.getBoundingClientRect(), x = b.r.left - r.left - (with1 ? ub.r.left - ur.left : 0), y = b.r.top - r.top - (with1 ? ub.r.top - ur.top : 0), d = Math.hypot(x, y); if (b.lead) beds.push({ up, r, was: b.r, y }); if (d > 8 && b.words?.size && !wordsOf(e).some((w) => b.words.has(w))) { comes.push({ e, r, soft: true }); if (!("lead" in e.dataset)) { other.add(e); continue; } } // it says nothing of what it said before: then it is no longer the same. A part of a card goes along all the same, in one piece, or it would lie on what is still making room
    const zoom = e.dataset.zoom, size = zoom === undefined ? 1 : zoom === "words" ? b.size / letters(e) : b.r.height / (r.height || 1), z = Math.abs(size - 1) > .01 ? size : 1;
    if (d >= 1 || z !== 1) trips.push({ e, r, x, y, z, d, lead: b.lead || !!e.closest("[data-lead]") });
  }
  /* words never pass over words that stand still, and a crowd never crosses the screen */
  const far = trips.filter((t) => (t.d > 60 || t.z !== 1) && !t.lead), fixed = far.length ? stay(new Set([...trips, ...slides, ...fresh].map((t) => t.e))) : [];
  for (const t of far) { const b = boxOf(t.e); t.up = cut(t) || fixed.some((q) => meets(b, t, q)); }
  const crowd = trips.filter((t) => t.d > 260 && !t.up).length > 2, fades = (t) => t.up || t.d > 640 || crowd && !t.lead && t.d > 260;
  const left = [...was].filter(([k, b]) => !now.has(k) && b.look && b.on && "fade" in b.e.dataset && !b.e.isConnected && !b.e.parentElement).map(([, b]) => b), onto = (a, l) => l.some((b) => a.r.top < b.r.bottom - 1 && a.r.bottom > b.r.top + 1);
  for (const t of trips) if (fades(t)) comeUp(t.e); else travel(t);
  /* the edge of a drawer is the top of what stands under it, on its way from where it was to where it is now: t.r.top + t.y, and then t.r.top. The line it belongs to can be on its way as well, and the drawer goes along with it: offIn, and by for one that shuts */
  const under = (r, y) => trips.filter((t) => t.lead && t.y * y > 1 && t.r.top + (y > 0 ? t.y : 0) >= r.bottom - 1).sort((a, b) => a.r.top - b.r.top)[0];
  /* what has faded out. A drawer closes, unless another one opens in the same place and no line comes between them */
  /* What opens or shuts right under something that goes up or down goes along with it: the heading loses a line, and the name that is taken off under it goes up with the rest while it closes */
  const rideOf = (r, up, at) => beds.filter((x) => x.up === up && x[at].bottom <= r.top + 1).sort((x, y) => y[at].bottom - x[at].bottom)[0]?.y || 0;
  for (const { e, high, by } of grows) if (e.dataset.grows === "box") move(e, [{ height: `${high - by}px`, marginBottom: `${by}px` }, { height: `${high}px`, marginBottom: "0px" }], travelMs(Math.abs(by)), { ease: "travel" }); else if (by > 0) move(e, [{ clipPath: clip(0, by) }, { clipPath: clip(0, 0) }], travelMs(by), { ease: "travel" });
  for (const b of left) b.by = (b.up?.isConnected ? -offIn(b.up) : 0) - rideOf(b.r, b.up, "was"); const shuts = left.filter((b) => "open" in b.e.dataset && (!onto(b, opens) || Math.abs(b.by) > 1 || under(b.r, 1)));

  /* the rows set off when the one that was answered has been read. Its heading goes with it, when it was the last one under it */
  const late = goes.some((x) => x.read), way = Math.max(0, ...slides.map((s) => Math.abs(s.y))), long = travelMs(way), hidden = (e) => { if (hold) move(e, [{ opacity: 0 }, { opacity: 0 }], hold, { ease: "own", lives: true }); };
  if (late) for (const { b, c } of goes) ghost(c, b.r, b.look, [{ opacity: b.a }, { opacity: b.a }], READ, 0, b.q, { lives: true }); // when nothing has to be read they are gone at once, and the others close up on the press
  /* there from .6 in the very frame in which the old one has been read and is gone: never both, never neither */
  const rise = (e) => { const all = hold + NEW, at = hold / all; move(e, hold ? [{ opacity: 0, offset: 0 }, { opacity: 0, offset: at }, { opacity: SOFT, offset: at, easing: EASE }, { opacity: 1, offset: 1 }] : [{ opacity: SOFT }, { opacity: 1 }], all, { ease: hold ? "own" : "land", lives: true }); };
  for (const { e, y } of slides) { const a = move(e, [{ transform: `translateY(${y}px)` }, { transform: "translateY(0px)" }], long, { delay: hold, add: true, lives: true, ease: "travel" }); if (a) a.slide = { wait: hold * Move.slow }; }
  for (const e of others) for (const c of wordsIn(e)) rise(c);
  /* A new line stands at its end place from the first frame, and is uncovered as fast as what is under it, or over it, makes room. One that comes from another place goes there itself: over the others, on the ground of the panel, with its light on */
  for (const { e, r, s, from } of fresh) {
    if (from) { const top = { zIndex: 3, backgroundColor: "var(--panel)" }; hidden(e); move(e, [{ ...top, transform: `translateY(${from.r.top - r.top}px)` }, { ...top, transform: "translateY(0px)" }], WAY, { delay: hold, lives: true, ease: "travel" }); continue; }
    const mine = slides.filter((x) => x.s === s), low = mine.filter((x) => x.y < -1 && x.r.top >= r.bottom - 1).sort((a, b) => a.r.top - b.r.top)[0], high = mine.filter((x) => x.y > 1 && x.r.bottom <= r.top + 1).sort((a, b) => b.r.bottom - a.r.bottom)[0], open = (y) => ({ clipPath: clip(high ? high.r.bottom + high.y * y - r.top : -40, low ? r.bottom - low.r.top - low.y * y : -40) });
    if (low || high) move(e, [open(1), open(0)], long, { delay: hold, lives: true, ease: "travel" }); if ("stuck" in e.dataset) hidden(e); for (const c of "stuck" in e.dataset ? e.children : [e]) rise(c);
  }
  for (const c of comes) comeUp(c.e, c.soft || onto(c, left) ? SOFT : 0);

  if (trips.some((t) => t.d > 60 && !t.up)) for (const e of $$("[data-late]", root)) if (!there.has(e) && inView(e.getBoundingClientRect())) move(e, [{ opacity: 0 }, { opacity: 1 }], NEW, { delay: 60 });
  for (const { e, r } of opens) {
    const ride = rideOf(r, e.parentElement.closest("[data-fly]"), "r"); if (Math.abs(ride) > 1) move(e, [{ transform: `translateY(${ride}px)` }, { transform: "none" }], travelMs(Math.abs(ride)), { ease: "travel" });
    const t = under(r, -1), low = onto({ r }, left) ? SOFT : 0, by = offIn(e); if (!t && low && Math.abs(by) < 1) { comeUp(e); continue; } // where something else stood there is room already
    const a = t ? t.r.top + offIn(t.e) - by : r.top, z = t ? t.r.top : r.bottom; move(e, [{ clipPath: clip(0, r.bottom - a) }, { clipPath: clip(0, r.bottom - z) }], travelMs(z - a), { ease: "travel" }); comeUp(e, low);
  }
  /* what is gone. Where something stands now, the old one is gone at once: two texts are never read through each other. What slides into the place of a drawer that shuts is still on its way */
  const on = onMain(), rides = new Set([...trips.filter((t) => t.d > 8 && !fades(t)), ...slides].map((t) => t.e)), opened = new Set(opens.map((o) => o.e)), along = (e, b) => { for (let p = e; p; p = p.parentElement) if (rides.has(p) || b.by > 1 && opened.has(p)) return true; return false; }; // a drawer that shuts under a line that goes down: what opens above it is still behind that line
  const stood = left.length ? bitsOf(root === document ? $("#root") : root).map((e) => ({ q: e.getBoundingClientRect(), e })).filter(({ q }) => q.width && inView(q)) : [], taken = (r, b) => stood.some(({ q, e }) => q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1 && !(b && along(e, b)));
  for (const b of left) {
    const { e, r, look, q, by } = b, shut = shuts.includes(b), see = q ? { left: r.left, right: r.right, top: Math.max(r.top, q.top), bottom: Math.min(r.bottom, q.bottom) } : r; if (on(r) && !("open" in e.dataset) || taken(see, shut && b)) continue; // see: a part of it may have been under the ring, and that is no reason for the rest to be gone
    if (!shut) { ghost(copyOf(e), r, look, OUT, GONE, 0, q, { shell: b.shell }); continue; }
    const t = under(r, 1), a = t ? t.r.top + t.y : r.bottom, z = t ? a - offIn(t.e) - by : r.top, o = beyond(r, q), n = beyond({ top: r.top + by, bottom: r.bottom + by }, q);
    const c = copyOf(e); ghost(c, r, look, [{ clipPath: clip(o[0], Math.max(o[1], r.bottom - a)) }, { clipPath: clip(n[0], Math.max(n[1], r.bottom - z)) }], travelMs(t ? Math.abs(t.y) : a - z), 0, null, { ease: "travel", shell: b.shell }); // it keeps its light: only the edge cuts it off
    if (Math.abs(by) > 1) move(c, [{ transform: "none" }, { transform: `translateY(${by}px)` }], travelMs(Math.abs(by)), { ease: "travel", fill: "both" }); // it goes as fast as its line, and is cut as fast as what comes from below
  }

  turned(root, said); Move.hold = hold; // how long something is read first. Whoever lights something up goes by it
};

/* The graphics card builds a small program the first time it has to draw something new: a soft fade, or something that fades while it moves. A fade takes it a sixth of a second, and everything waits.
   So one of each is drawn as soon as the page stands, in a corner, far too faint to see, and gone when six frames in a row have come in time. Without it the first "Coming" somebody ever presses is the one that waits.
   That is a frame of 140 ms, and it used to fall in the middle of the ring drawing itself. So the ring waits for it: Move.even is when it is over.
   In it, in this order: fades that stand still, alone and beside a drawn line; one colour that moves; something that moves, that moves and fades, and that only fades; and the last two again with a part in it that moves by itself */
const warm = () => {
  const w = document.createElement("div"), box = (px, look, inside = "") => `<i style="position:absolute;left:0;top:0;width:${px}px;height:${px}px;${look}">${inside}</i>`, dot = "background:#888;", own = "will-change:transform;", fade = "background:linear-gradient(#888,transparent);";
  const fades = box(8, fade) + box(8, fade + "opacity:.5") + box(16, "overflow:hidden;border-radius:4px", box(12, dot) + box(8, "left:4px;border-radius:2px;background:#8888")), line = '<svg width="8" height="8" fill="none" stroke="#888"><path d="m1 4 2 2 4-4"/></svg>', two = box(8, dot) + box(4, "left:12px;" + dot), more = two + box(8, own + dot);
  w.ariaHidden = "true"; w.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;opacity:.004;will-change:opacity";
  w.innerHTML = box(24, own, fades) + box(24, own, fades + line) + box(8, dot) + box(64, "", two).repeat(3) + box(24, "", more).repeat(2);
  const a = { transform: "translate(.3px,.3px)" }, z = { transform: "translate(.6px,.6px)" }, moves = [a, z], fadesOnly = [{ opacity: .3 }, { opacity: .9 }], both = [{ ...a, opacity: .3 }, { ...z, opacity: .9 }];
  document.body.append(w); [moves, moves, both, fadesOnly, both, fadesOnly].forEach((f, i) => w.children[i + 2].animate(f, { duration: 300, iterations: Infinity, direction: "alternate" }));
  const t0 = performance.now(); let last = t0, good = 0; const see = () => { const now = performance.now(); good = now - last < 25 ? good + 1 : 0; last = now; if (good < 6 && now - t0 < 900) requestAnimationFrame(see); else { w.remove(); Move.even = true; } }; requestAnimationFrame(see);
};
