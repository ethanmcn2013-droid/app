/* ===== movement =====
   The plan has already changed when anything here runs, so nothing waits for it and nothing is lost when it is cut short.
     morph(el, html)   makes el match html and keeps every element that is still there (the same data-k or id), so a field keeps its text and its cursor
     carry(draw)       runs draw(), then moves whatever changed place, by the names below
     move(el, ...)     one animation that is kept track of.    later(ms, f)  a step that waits for one.    tween(ms, step)  one that is drawn frame by frame
     land()            finishes everything at once. Any press, key or turn of the wheel does that first
   With reduced motion nothing runs and the page is simply right. ?slow=12 makes everything twelve times slower.

   What the page can say. No class and no screen is known in here:
     data-fly="name"    glides from where that name was to where it is now. A new one comes up where it is, one that is gone is gone at once.
                        It fades in where it now is when it would pass over words that stand still, be cut off by a part that scrolls, or be one of a crowd
     data-lead          what is in here flies all the same
     data-zoom          it also changes size on the way. data-zoom="words" goes by the size of its letters
     data-quiet         it glides, but a new one is simply there. For the rows of a list
     data-open          a drawer. A new one is uncovered as fast as what is under it makes room. One that goes is covered again in the same way: no place ever stands open and empty. data-open="side": what makes room for it stands to the right of it
     data-turn="card"   one of several that stand in the same place. What says the same as before isn't touched, and what is new starts at more than half its light: that place never goes dark
     data-fade          when it goes, it fades out. What goes together with the part around it says nothing of its own
     data-goes="where"  a line of a list, and which part of the list it is in. When it is in another part now it stands there from the first frame, and it is gone from where it was. What slides over the place of something takes it away at once: no words ever lie over other words.
                        Move.leaves(copy, e) may write on the copy of one that goes. When it gives something, that is read first: it stays for READ ms, and so does everything in the part that scrolls it. Then all of that changes in one frame. A function is run when the copy is on the page.
                        Move.beat(e) says of a word or a number that changes whether it belongs to that, and waits as well
     data-under         a line they type in. What comes in above it lies on top of it, whole from the first frame, and this one comes out from under that
     data-late          words that wait until what is flying has nearly landed
     data-piece         all that is in here moves as one piece: on the press, in one time, however far and over whatever. What of it is out of sight comes along, and what is new in it stands in its place from the first frame. What else is in the part that scrolls it moves only when that scrolls by itself, because there is less in it now: then it goes along, in the same time
     data-swap="name"   words or a number that says something else now. A large figure turns over, and a small one is simply another one (turned)
     data-alike         a line that adds up: its figures all turn over, or none of them does
     data-scroll        a part that scrolls
     data-own           the page sets this element's style itself, so morph leaves the style alone.    data-keep  morph leaves alone what is inside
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
const Move = { calm: matchMedia("(prefers-reduced-motion: reduce)"), slow: Math.max(1, +Q.get("slow") || 1), run: new Set(), after: new Set(), landing: false, owed: null };
/* landing: while everything is being landed nothing new sets off. A beat that is landed would start a roll after the press */
const still = () => Move.landing || Move.calm.matches;
const setAnim = () => document.documentElement.classList.toggle("anim", !Move.calm.matches);
setAnim(); Move.calm.addEventListener("change", () => { setAnim(); land(); });
document.documentElement.style.setProperty("--slow", Move.slow);
/* frames, then how long. part: the "::after" of it is what moves. ease: "land" for what arrives or changes, "travel" for what goes from one place to another and stays, "own" when the frames say it themselves */
const move = (el, frames, ms = 220, { ease = "land", delay = 0, done, fill = "backwards", part } = {}) => {
  if (!el || still()) { done?.(); return null; }
  const a = el.animate(frames, { duration: ms * Move.slow, delay: delay * Move.slow, easing: ease === "travel" ? TRAVEL : ease === "own" ? "linear" : EASE, fill, ...(part && { pseudoElement: part }) });
  Move.run.add(a);
  const end = () => { if (Move.run.delete(a)) done?.(); };
  a.onfinish = end; a.oncancel = end; return a;
};
const later = (ms, f) => {
  if (still()) return f();
  const t = { f, id: setTimeout(() => { Move.after.delete(t); f(); }, ms * Move.slow) };
  Move.after.add(t);
};
/* A beat that is landed has something to draw. That waits until everything has ended, or the picture would be told where to go next while it is still being told where it ends.
   then: a draw follows right after this, and it draws that as well */
const land = (then) => {
  if (Move.landing) return; Move.landing = true;
  try {
    for (const t of [...Move.after]) { clearTimeout(t.id); Move.after.delete(t); t.f(); }
    for (const a of [...Move.run]) { if (then === true && a.roll) continue; try { a.finish(); } catch { a.cancel(); } }
    const f = Move.owed; Move.owed = null; if (f && then !== true) f();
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
/* Move.slip(e): it is a second press on the same place, and does nothing (kit.js). Then it cuts nothing short either */
/* an answer pressed while another one is still arriving. Enter counts for what the main button says */
const joins = (e) => { if (e.type === "wheel") return false; const t = e.target?.closest?.("[data-along]"); if (e.type !== "keydown") return !!t; return e.key === "Enter" ? !!(t || $('[data-k="main"][data-along]')) : e.key === "Tab" || e.key === "Shift" || e.key === " " && !!t; };
const typing = (e) => e.type === "keydown" && e.key?.length === 1 && !e.ctrlKey && !e.metaKey && !!e.target?.matches?.("input, textarea");
/* A key that is held down counts once. After Enter the next thing has the keyboard already, so every repeat would press that too, and Escape would shut one thing after another.
   Only what is made to be pressed again and again goes on, as long as it is still the same thing: Undo held down is never Undo and then Redo. And in a note Enter makes lines */
let keyFor = ""; addEventListener("keydown", (e) => { const t = e.target, a = t.closest?.("[data-again]"), does = (a?.dataset.do || "").split(":")[0]; if (!e.repeat) { keyFor = does; return; } const on = !!a && does === keyFor, lines = t.nodeName === "TEXTAREA" && (e.shiftKey || !t.dataset.enter); if (e.key === "Escape" || !on && (e.key === "Enter" && !lines || e.key === " " && t.nodeName === "BUTTON")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
for (const e of ["pointerdown", "keydown", "wheel"]) addEventListener(e, (x) => { if (!typing(x) && !joins(x) && !Move.slip?.(x)) land(); }, { capture: true, passive: true });

/* a number stops turning and is simply there. Cancelled by hand: otherwise the next turn reads its colour from this one, and nobody sees the number */
const settle = (e) => { for (const a of e.getAnimations()) a.cancel(); $("[data-roll]", e)?.remove(); };

/* ---------- keep what is still there ---------- */
const keyOf = (n) => n.nodeType === 1 ? n.getAttribute("data-k") || n.id || null : null;
const FIELD = /^(INPUT|TEXTAREA|SELECT)$/;
const sync = (m, n) => {
  if (m.nodeType !== 1) { if (m.data !== n.data) m.data = n.data; return; }
  if (m.hasAttribute("data-k") && !FIELD.test(m.nodeName) && m.isEqualNode(n)) { const a = m.querySelectorAll("input, textarea, select"); if (a.length) { const b = n.querySelectorAll("input, textarea, select"); a.forEach((x, i) => sync(x, b[i])); } return; } // it says the same as before: only what was typed can differ
  if ("roll" in (m.lastElementChild?.dataset || {})) { if (m.firstChild.data === n.textContent) return; settle(m); } // a number that is still turning goes on turning, unless it has to become another one
  for (const { name } of [...m.attributes]) if (!n.hasAttribute(name) && !name.startsWith("data-my-") && !(name === "style" && m.hasAttribute("data-own"))) m.removeAttribute(name);
  for (const { name, value } of n.attributes) if (m.getAttribute(name) !== value && !(name === "class" && n.hasAttribute("data-scroll") && m.className.replace(/\s*\b(goes-on|gone-up|as-good-as-whole)\b/g, "") === value)) { const o = name === "style" && m.hasAttribute("data-own") ? m.style.opacity : ""; m.setAttribute(name, value); if (o) m.style.opacity = o; } // where it stands is ours, whether it shows yet is the page's
  if (m.type === "checkbox") { m.checked = n.hasAttribute("checked"); return; }
  if (m.nodeName === "SELECT") morphKids(m, n);
  if (FIELD.test(m.nodeName)) {
    /* never while they are typing in it, nor one that is read letter by letter and says nothing of its own: fill() empties that. But one they are in and have typed nothing in goes along with the plan.
       It didn't, and then Ctrl+Z in it said "Undone", and leaving it put the change back */
    const v = n.value, on = document.activeElement === m, all = on && m.selectionStart === 0 && m.selectionEnd === m.value.length; if (m.nodeName === "TEXTAREA" && m.defaultValue !== v) m.defaultValue = v;
    if (m.value !== v && (!on || m.value === stood) && !(m.dataset.type && !n.hasAttribute("value") && m.nodeName === "INPUT")) { m.value = v; if (on) { untyped(m); if (all) m.select(); } } return;
  }
  if (!m.hasAttribute("data-keep")) morphKids(m, n);
};
const morphKids = (from, to) => {
  /* what is going goes first. Nothing that stays is then moved, and something moved in the page would lose the keyboard */
  const old = new Map(), next = [...to.childNodes], want = new Set(next.map(keyOf));
  for (const c of [...from.childNodes]) {
    const k = keyOf(c); if (!k) continue; if (want.has(k)) { old.set(k, c); continue; }
    /* one of the usual costs becomes theirs with its first price, and Undo turns it back. On the screen that is one row, so it stays one element. It didn't, and then a price for the venue followed by a press on "Venue" saved the price and lost the press */
    const f = c.dataset.fly, twin = f?.startsWith("u-") && next.find((n) => n.nodeType === 1 && n.dataset.fly === f); if (twin) old.set(keyOf(twin), c); else from.removeChild(c);
  }
  let at = from.firstChild;
  for (const n of next) {
    const k = keyOf(n); let m = k ? old.get(k) : null;
    if (!k) { m = at; while (m && (m.nodeName !== n.nodeName || keyOf(m))) m = m.nextSibling; }
    /* what has no name and stands before it is going, or is made again: that goes, and this one stays where it is. It was moved to before those, and a button that is moved while it is pressed never hears that it was */
    if (k && m && m !== at) { let x = at; while (x && x !== m && !keyOf(x)) x = x.nextSibling; if (x === m) while (at !== m) { const gone = at; at = at.nextSibling; from.removeChild(gone); } }
    if (m && m.nodeName === n.nodeName) { if (m === at) at = at.nextSibling; else from.insertBefore(m, at); sync(m, n); }
    else from.insertBefore(n, at);
  }
  while (at) { const next = at.nextSibling; from.removeChild(at); at = next; }
};
const morph = (el, html) => { const t = document.createElement("template"); t.innerHTML = html; morphKids(el, t.content); return el; };

/* ---------- carry things across a change ---------- */
const inView = (r) => r.width > 0 && r.bottom > -60 && r.top < innerHeight + 60; // a row that is only just out of sight slides in with the others
const letters = (e) => parseFloat(getComputedStyle(e).fontSize);
/* everything a press sets moving sets off on the press, and takes one time. Only what crosses the page takes a little longer */
const travelMs = (d) => Math.round(Math.min(320, Math.max(WAY, 160 + .4 * d))); // from 200px on a little longer, and never more than 320
/* what can be read or seen for itself: a line of words, a button, a field, a sign. What says the same in the same place after the press as before it is not touched (rule 3) */
const FULL = '[data-k="main"], .btn-pri', isBit = (e) => e.matches("button, input, textarea, select, svg, canvas") || [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()), bitsOf = (e, out = []) => { if (isBit(e)) out.push(e); else for (const c of e.children) bitsOf(c, out); return out; };
const bitKey = (e) => { const r = e.getBoundingClientRect(); return `${e.nodeName} ${Math.round(r.left)} ${Math.round(r.top)} ${Math.round(r.width)} ${e.value ?? (e.textContent || e.innerHTML.length)}`; };
const wordsOf = (e) => bitsOf(e).map((x) => x.value ?? x.textContent).filter(Boolean);
const bitsNow = (root) => new Set($$("[data-turn], [data-fade], [data-open], [data-pay]", root).flatMap((p) => bitsOf(p)).map(bitKey));
/* what is new in e, in as few parts as possible. A filled button never fades, and what is travelling (flown) is left alone: it would blink */
const newIn = (e, had, flown) => { if (flown(e)) return []; if (isBit(e)) return e.matches(FULL) || had.has(bitKey(e)) ? [] : [e]; const l = [...e.children].map((c) => [c, newIn(c, had, flown)]); return l.length && l.every(([c, n]) => n.length === 1 && n[0] === c) ? [e] : l.flatMap(([, n]) => n); };
/* a copy of what has gone, on top of the page. It has left the styles around it behind, so it takes its own look along. It is only a picture: nothing in it has a name any more, only what it was, for the checks.
   q: what could be seen of the part it stood in, so it never lies over the edge of that */
const LOOK = ["display", "alignItems", "justifyContent", "columnGap", "fontFamily", "fontSize", "fontWeight", "lineHeight", "color", "letterSpacing", "textAlign", "textWrap", "fontVariantNumeric", "whiteSpace", "padding", "borderRadius", "backgroundColor", "boxShadow"];
const lookOf = (e) => {
  const c = getComputedStyle(e), o = Object.fromEntries(LOOK.map((k) => [k, c[k]])); if (c.display !== "grid") return o;
  /* its columns, as wide as they are now. A line that stands on the columns of its list takes those along, less its own edges */
  const list = c.gridTemplateColumns.startsWith("subgrid") ? getComputedStyle(e.parentElement) : null, w = (list || c).gridTemplateColumns.split(" ").map(parseFloat); if (list) { w[0] -= parseFloat(c.paddingLeft); w[w.length - 1] -= parseFloat(c.paddingRight); o.columnGap = list.columnGap; }
  o.gridTemplateColumns = w.map((x) => x + "px").join(" "); return o;
};
const copyOf = (e) => { const c = e.cloneNode(true), from = $$("canvas", e); $$("canvas", c).forEach((x, i) => { if (from[i].width) x.getContext("2d").drawImage(from[i], 0, 0); }); return c; }; // the copy of a drawing is empty until it is drawn again
/* the classes of what it stood in, and of what stood before it: half of the rules begin further out, and without them a heading in the copy grew. As in Guests */
const shellOf = (e) => { const l = [e.previousElementSibling?.className || ""]; for (let p = e.parentElement; p && p.id !== "root"; p = p.parentElement) l.push(p.className); return l; };
const ghosts = () => $("#ghosts") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "ghosts", ariaHidden: "true" }));
const onPage = (b) => (isPhone() ? b.shell : null); // on a phone half of the rules begin at the page it stood on: without those the button in it stood outside the screen
/* on a phone two buttons share a line, and the one that is left has all of it. It is there at once then, and doesn't come in from the side */
const inPlace = (a, b) => isPhone() && Math.abs(a.width - b.width) > 1 && (a.left <= b.left + 1 && a.right >= b.right - 1 || b.left <= a.left + 1 && b.right >= a.right - 1);
const clip = (top, bottom) => `inset(${top}px -16px ${bottom}px -16px)`, beyond = (r, q) => (q ? [Math.max(0, q.top - r.top), Math.max(0, r.bottom - q.bottom)] : [0, 0]);
/* what can be seen of a part that scrolls. The heading that stays in sight lies over the rest of it */
/* on a phone the bill to pay next stands over that heading, and it is in sight until the heading has come to the top */
const seenPart = (s) => { const q = s.getBoundingClientRect(), h = [...s.children].find((x) => x.matches("header, .heads"))?.getBoundingClientRect(); return h && (!isPhone() || h.top < q.top + 2) ? { left: q.left, right: q.right, top: Math.max(q.top, h.bottom), bottom: q.bottom } : q; };
const NAMES = ["id", "data-k", "data-fly", "data-swap", "data-n", "data-do", "data-pay", "data-cost"];
const ghost = (g, r, look, frames, ms, delay = 0, q, ease, shell) => {
  for (const x of [g, ...g.querySelectorAll("[id], [data-k], [data-fly], [data-swap], [data-do]")]) { if (x.dataset.fly) x.dataset.was = x.dataset.fly; for (const n of NAMES) x.removeAttribute(n); }
  const o = beyond(r, q); Object.assign(g.style, look, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", margin: 0, boxSizing: "border-box", listStyle: "none" }, o[0] || o[1] ? { clipPath: clip(...o) } : {});
  let all = g; if (shell) for (const c of shell.slice(1)) { const w = document.createElement("div"); w.className = c; w.dataset.shell = ""; w.append(all); if (all === g && shell[0]) w.prepend(Object.assign(document.createElement("div"), { className: shell[0], hidden: true })); all = w; }
  ghosts().append(all); move(g, typeof frames === "function" ? frames(g) : frames, ms, { fill: "both", delay, ease, done: () => all.remove() }); return g;
};
const OUT = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-8px)" }];

/* A number turns over place by place, like a counter: a digit that is the same stays still, one that is not rolls up when there is more and down when there is less.
   When it gets longer or shorter, what stood somewhere else goes from where it stood, the sign as well: €1,100 must never read 1,€100 on its way to €350 */
const FIGURE = /^(?:[€£]|[A-Z]{1,2}\$|[A-Z]{3}\u00a0)?\d[\d,.]*$/, MARK = /[€£$A-Z\u00a0]/; // the sign in front stays what it is, all of it
/* how many times larger it is drawn than it is. offsetWidth is a whole number and the width isn't, so less than a pixel says nothing */
const zoomOf = (e, r) => (!e.offsetWidth || Math.abs(r.width - e.offsetWidth) < 1 ? 1 : r.width / e.offsetWidth);
const placesOf = (e) => {
  const n = e.firstChild; if (e.childNodes.length !== 1 || n.nodeType !== 3 || !FIGURE.test(n.data)) return null;
  const r = document.createRange(), b = e.getBoundingClientRect(), k = zoomOf(e, b);
  return [...n.data].map((ch, i) => { r.setStart(n, i); r.setEnd(n, i + 1); const q = r.getBoundingClientRect(); return { ch, x: (q.left - b.left) / k, y: (q.top - b.top) / k, w: q.width / k, h: q.height / k }; });
};
const turnOver = (e, was) => {
  const a = was.places, z = a && placesOf(e); if (!z || !z.length) return false;
  const c0 = getComputedStyle(e), css = { fontSize: c0.fontSize, color: c0.color, position: c0.position }, px = parseFloat(css.fontSize), k = px / was.size, em = (x) => x / px + "em" /* so that they stay beside each other when the letters change their size meanwhile */, value = (l) => +l.map((c) => c.ch).join("").replace(/[^\d.]/g, ""), up = value(z) > value(a) ? 1 : -1;
  const byPlace = (l) => new Map(l.map((c, i) => [MARK.test(c.ch) ? i - 99 : i - l.length, c])), A = byPlace(a), Z = byPlace(z), box = document.createElement("span"), go = [];
  const now = e.getBoundingClientRect(), high = em(z[0].h), off = z[0].y + z[0].h / 2 - now.height / zoomOf(e, now) / 2; // how far the letters stand from the middle of it
  box.dataset.roll = ""; box.ariaHidden = "true"; box.style.cssText = `position:absolute;left:0;top:calc(50% + ${off}px - ${high} / 2);width:100%;height:${high};line-height:${high};color:${css.color}`; // the letters stand in the middle of it, exactly where they stand when it has ended
  const long = a.length !== z.length, dx = long ? (was.r.left - now.left) / zoomOf(e, now) : 0; return () => {
  const put = (x, w, ch, long, light, from, to) => { const c = document.createElement("i"), s = document.createElement("span"); c.style.cssText = `position:absolute;top:0;bottom:0;overflow:hidden;font-style:normal;text-align:center;left:${em(x)};width:${em(w)}`; s.textContent = ch; s.style.cssText = "position:absolute;inset:0"; if (light) c.style.maskImage = "linear-gradient(transparent, #000 16%, #000 84%, transparent)"; c.append(s); box.append(c); if (light) go.push([s, [{ transform: `translateY(${from}%)` }, { transform: `translateY(${to}%)` }], 200], [s, light, long, "own"]); };
  for (const place of [...new Set([...Z.keys(), ...A.keys()])].sort((x, y) => y - x)) {
    const o = A.get(place), n = Z.get(place), ow = o ? o.w * k : 0, ox = o ? o.x * k + dx : 0, here = o && n && (!long || Math.abs(ox - n.x) < 3), w = here ? Math.max(n.w, ow) : 0;
    if (here && o.ch === n.ch) { put(n.x, w, n.ch); continue; }
    if (n) put(n.x, w || n.w, n.ch, 70, [{ opacity: 0 }, { opacity: 1 }], up * 45, 0); if (o) put(here ? n.x : ox, w || ow, o.ch, 110, [{ opacity: 1 }, { opacity: 0 }], 0, -up * 45);
  }
  const where = e.style.position; if (css.position === "static") e.style.position = "relative"; e.append(box); const roll = (a) => { if (a) a.roll = true; }; go.forEach(([x, f, ms, ease]) => roll(move(x, f, ms, { ease, fill: "both" })));
  roll(move(e, [{ color: "transparent" }, { color: "transparent" }], 210, { done: () => { box.remove(); e.style.position = where; } })); };
};
/* two things on one page may have the same name for their words. The first is matched with the first, the second with the second */
const swaps = (root) => { const n = {}; return $$("[data-swap]", root).map((e) => { const k = e.dataset.swap; n[k] = (n[k] || 0) + 1; return [k + "#" + n[k], e]; }); };

/* the words that stand still while the movers move, and whether the words of a mover touch one of them on their way home.
   b: where its words are at home, r: where all of it is. It comes from (x, y) away, and starts z times as large, from its top left corner */
const boxOf = (n) => { const g = document.createRange(); g.selectNodeContents(n); return g.getBoundingClientRect(); };
const stay = (movers) => {
  const out = [], w = document.createTreeWalker($("#root"), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) { const n = w.currentNode; let p = n.data.trim() ? n.parentElement : null; if (!p || p.closest(".heads") /* a line that scrolls away goes in under the heads, and is never read through them */) continue; while (p && !movers.has(p)) p = p.parentElement; if (p) continue; const r = boxOf(n); if (inView(r)) out.push(r); }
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
const IN = [{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }];
/* the words beside the picture, as they stand now, so that they can go when they are gone */
const stands = (root) => $$('[data-stand]:not([data-stand="bare"])', root).map((e) => { const c = getComputedStyle(e); return { e, r: e.getBoundingClientRect(), a: +c.opacity, look: lookOf(e), copy: e.cloneNode(true) }; }); // the copy is of the words as they were, not as they are after the press
/* the main button is there on the press. Nothing that is leaving may lie on top of it, so that is gone at once */
const onMain = () => { const m = $('[data-k="main"]')?.getBoundingClientRect(); return (r) => !!m && r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top; };
const letGo = (was) => { const on = onMain();
  for (const { e, r, a, look, copy } of was) if (!on(r) && (!e.isConnected || e.style.opacity === "0") && a > .05 && inView(r)) ghost(copy, r, look, [{ opacity: a }, { opacity: 0 }], 80); };
const faintNow = (root) => $$("[data-ink]", root).filter((e) => e.dataset.ink).map((e) => [e, +getComputedStyle(e).opacity]);
const inked = (faint) => { for (const [e, from] of faint) if (e.isConnected && !e.dataset.ink) move(e, [{ opacity: from }, { opacity: 1 }], +e.dataset.inkMs || 220); };
/* a word or a number that says something else now. What is out of sight is left out: nobody sees it change */
const saidNow = (root) => new Map(swaps(root).map(([k, e]) => [k, e, e.getBoundingClientRect()]).filter(([, , r]) => inView(r)).map(([k, e, r]) => [k, { words: e.textContent, n: e.dataset.n, r, places: placesOf(e), size: letters(e), look: lookOf(e), copy: e.cloneNode(true) }]));
/* Only a large figure turns over (rule 14), and only while it is the same figure and has as many places as before. Otherwise the old one is gone and the new one comes up, from more than half its light. A small one is simply another one, in the frame of the press.
   A figure that stands in two places changes in both in the same way: as long as a small one says the same, the large one doesn't turn. In a line that adds up (data-alike) all of them turn, or none, whatever stands small beside the ring.
     when(e)   it belongs to a line that is read first. It says what it said for as long as that stands, and then the other thing in one frame: then(f)      flat: nothing turns */
const LARGE = 24, turned = (root, said, { when, then, flat = false } = {}) => {
  const all = [], go = []; // first everything is measured, then everything sets off. In turns, the page would be laid out again for every number
  for (const [k, e] of swaps(root)) { const b = said.get(k), now = e.textContent, r = e.getBoundingClientRect(); if (b && b.words !== now && inView(r)) all.push({ e, b, r, now, figure: FIGURE.test(now), large: Math.min(b.size, letters(e)) >= LARGE }); }
  const may = ({ e, b, now, figure, large }) => large && figure && !!b.places && now.length === b.words.length && e.dataset.n === b.n && (!!e.closest("[data-alike]") || !all.some((y) => !y.large && y.now === now && y.b.words === b.words));
  for (const x of all) {
    const { e, b, r } = x, line = e.closest("[data-alike]");
    if (when?.(e)) {
      const q = e.closest("[data-scroll]")?.getBoundingClientRect(), near = Math.hypot(r.left - b.r.left, r.top - b.r.top) <= 60 && !(q && (b.r.top < q.top || b.r.bottom > q.bottom)) /* half out of sight in a part that scrolls: a copy would lie over its edge */;
      go.push(() => { const a = move(e, [{ opacity: 0 }, { opacity: 0 }], 600, { ease: "own" }), g = near ? ghost(b.copy, b.r, b.look, [{ opacity: 1 }, { opacity: 1 }], 600, 0, null, "own") : null; then(() => { a?.cancel(); g?.getAnimations().forEach((x) => x.cancel()); }); }); continue;
    }
    const f = !flat && all.filter((y) => y === x || line?.contains(y.e)).every(may) && turnOver(e, b); go.push(f || (() => { if (x.large || !x.figure) move(e, [{ opacity: SOFT }, { opacity: 1 }], NEW); }));
  }
  go.forEach((f) => f());
};
const beside = (draw, { root = document } = {}) => {
  if (still()) { draw(); return; }
  $$("[data-roll]", root).forEach((x) => settle(x.parentElement));
  const said = saidNow(root), had = new Set($$("[data-fly]", root)), gone = [...had].filter((e) => "fade" in e.dataset).map((e) => ({ e, r: e.getBoundingClientRect(), look: lookOf(e) })), names = stands(root), faint = faintNow(root);
  draw();
  let n = 0; for (const e of $$("[data-fly]", root)) { if (had.has(e) || "quiet" in e.dataset || !inView(e.getBoundingClientRect())) continue; const up = e.parentElement.closest("[data-fly]"); if (up && !had.has(up)) continue; move(e, IN, 220, { delay: Math.min(120, 40 * n++) }); }
  const on = onMain(); for (const { e, r, look } of gone) if (!e.isConnected && inView(r) && !on(r)) ghost(copyOf(e), r, look, OUT, 140);
  letGo(names); inked(faint); turned(root, said);
};

/* Undo and Redo take no trips (rule 6): everything stands in its place in the first frame, and what is gone is gone. Only what was nowhere before comes up there */
const flatly = (draw, root) => {
  const had = new Set($$("[data-fly]", root).map((e) => e.dataset.fly)), bits = bitsNow(root), said = saidNow(root); draw();
  for (const e of $$("[data-fly]", root)) { const up = e.parentElement.closest("[data-fly]"); if (had.has(e.dataset.fly) || up && !had.has(up.dataset.fly) || !inView(e.getBoundingClientRect())) continue; for (const x of newIn(e, bits, (y) => y !== e && had.has(y.dataset.fly))) move(x, [{ opacity: SOFT }, { opacity: 1 }], NEW); }
  turned(root, said, { flat: true });
};
const carry = (draw, { root = document, flat = false } = {}) => {
  if (still()) { draw(); return; }
  land(true); if (flat) return flatly(draw, root);
  const pieceOf = (e) => e.closest("[data-piece]"), partOf = (e) => e.parentElement.closest("[data-scroll]"), withIt = (e) => pieceOf(e) || partOf(e)?.querySelector("[data-piece]"), was = new Map(), there = new Set($$("[data-late]", root)), names = stands(root), faint = faintNow(root), bits = bitsNow(root), seen = new Map($$("[data-scroll]", root).map((s) => [s, seenPart(s)]));
  for (const e of $$("[data-fly]", root)) {
    const r = e.getBoundingClientRect(), k = e.dataset.fly, whole = pieceOf(e); if (!inView(r) && !whole || was.has(k)) continue; const s = partOf(e), q = seen.get(s), goes = e.dataset.goes;
    was.set(k, { e, r, s, q, on: !q || r.bottom > q.top + 8 && r.top < q.bottom - 8, goes, size: letters(e), look: "fade" in e.dataset || goes !== undefined ? lookOf(e) : null, shell: e.dataset.open === "" || isPhone() && goes !== undefined ? shellOf(e) : null, lead: !!e.closest("[data-lead], [data-piece]"), words: "quiet" in e.dataset || whole ? null : new Set(wordsOf(e)) });
  }
  const said = saidNow(root), flown = (e) => was.has(e.dataset.fly), turn1 = []; // what is read and what comes in its place: the one goes and the other is there in one and the same frame, never both of them and never neither
  const waits = (x, then) => { const a = move(x, [{ opacity: 0 }, { opacity: 0 }], 600, { ease: "own" }); turn1.push(() => { a?.cancel(); then?.(); }); };
  const read = (x) => { const q = x.getBoundingClientRect(); return [...going, ...left].some((b) => reads.has(b.s) && b.r.left < q.left + 1 && b.r.right > q.right - 1 && b.r.top < q.top + 1 && b.r.bottom > q.bottom - 1); };
  const comeUp = (e, low = SOFT, delay = 0) => {
    const l = newIn(e, bits, (y) => y !== e && flown(y)); for (const x of l) if (delay) waits(x, () => move(x, [{ opacity: low }, { opacity: 1 }], NEW)); else move(x, [{ opacity: low }, { opacity: 1 }], NEW);
    /* the one that is read has some of the same words, and its box, in the same place. Words let something through, so the two of them were lighter than one. And the tick of what is paid stood in the box of what isn't */
    if (delay) for (const x of bitsOf(e)) if (!x.matches(FULL) && x.closest("[data-fly]") === e && !l.some((m) => m.contains(x)) && read(x)) waits(x);
  };
  draw(); letGo(names); inked(faint);
  /* everything is measured before anything is touched: in turns, the page would be laid out again and again for one press */
  const parts = $$("[data-scroll]", root).map((s) => [s, s.getBoundingClientRect()]), at = new Map($$("[data-fly]", root).map((e) => [e, e.getBoundingClientRect()])), placed = (e) => at.get(e) || e.getBoundingClientRect(), on = onMain();
  /* a part that scrolls cuts off what flies in from outside it, so that comes up where it now is. What was in it already goes along with the lines around it, also when its foot was just out of sight */
  const cut = ({ e, r, x, y, s }) => !(s && s === partOf(e)) && parts.some(([s, q]) => s.contains(e) && (r.left + x < q.left - 1 || r.right + x > q.right + 1 || r.top + y < q.top - 1 || r.bottom + y > q.bottom + 1));
  const now = new Set(), trips = [], fresh = [], within = [], opens = [], comes = [], going = [], other = new Set(), reads = new Set();
  /* a line that leaves. When it is to be read first, everything in the part that scrolls it waits for that */
  const leave = (b) => { const copy = copyOf(b.e), then = Move.leaves?.(copy, b.e); if (then) reads.add(b.s); going.push({ ...b, copy, then }); };
  for (const [e, r] of at) {
    const k = e.dataset.fly; if (now.has(k)) continue; now.add(k);
    const b = was.get(k), up = e.parentElement.closest("[data-fly]"), ub = up && was.get(up.dataset.fly), went = !!b && b.goes !== undefined && b.goes !== e.dataset.goes && !b.e.isConnected; if (went && b.on) leave(b);
    const whole = pieceOf(e); if (!inView(r) && !(whole && b && inView(b.r)) /* out of a piece nothing vanishes: it goes out of sight with the rest */) continue; if (went) { fresh.push({ e, r }); continue; }
    if (!b) {
      if (up && !ub) { if ("goes" in e.dataset || "open" in e.dataset) within.push({ e, r }); continue; } /* it comes with the part it is in */ if ("goes" in e.dataset) fresh.push({ e, r }); else if ("quiet" in e.dataset) continue; else if ("open" in e.dataset) opens.push({ e, r }); else if ("turn" in e.dataset) comeUp(e); else comes.push({ e, r });
      continue;
    }
    /* inside something that is itself travelling: only its own share of the way */
    const with1 = ub && !other.has(up), ur = with1 && placed(up), x = e.dataset.zoom === undefined && inPlace(b.r, r) ? 0 : b.r.left - r.left - (with1 ? ub.r.left - ur.left : 0), y = b.r.top - r.top - (with1 ? ub.r.top - ur.top : 0), d = Math.hypot(x, y); if (d > 8 && b.words && b.words.size && !wordsOf(e).some((w) => b.words.has(w))) { other.add(e); comes.push({ e, r, soft: true }); continue; }
    const zoom = e.dataset.zoom, size = zoom === undefined ? 1 : zoom === "words" ? b.size / letters(e) : b.r.height / (r.height || 1), z = Math.abs(size - 1) > .01 ? size : 1;
    if (d >= 1 || z !== 1) trips.push({ e, r, x, y, z, d, s: b.s, whole: withIt(e), lead: b.lead || !!e.closest("[data-lead], [data-piece]") });
  }
  /* a new line in a part that is new as well. When the line under it stood where it stands now, that one makes room for it, as in any list: it lay on it for as long as that took */
  for (const f of within) if (trips.some((t) => t.e === f.e.nextElementSibling && t.y < -1)) ("goes" in f.e.dataset ? fresh : opens).push(f);
  /* gone altogether, while the part it stood in is still there */
  for (const [k, b] of was) if (b.goes !== undefined && b.on && !now.has(k) && !b.e.isConnected && b.s?.isConnected) leave(b);
  const lateOf = (e) => (reads.has(partOf(e)) ? READ : 0);
  /* words never pass over words that stand still, and a crowd never crosses the screen */
  const far = trips.filter((t) => (t.d > 60 || t.z !== 1) && !t.lead && !t.whole), along = (e) => { const p = e.previousElementSibling; return !!p && (trips.some((t) => t.e === p) || fresh.some((f) => f.e === p) && along(p)); } /* a new line under one that travels rides with it (ride): it doesn't stand still either */, fixed = far.length ? stay(new Set([...trips, ...fresh.filter((f) => along(f.e))].map((t) => t.e))) : [];
  for (const t of far) { const b = boxOf(t.e), own = t.s && t.s === partOf(t.e) && parts.find(([s]) => s === t.s)?.[1]; /* what stays in a part that scrolls is cut off at its edges, so it can't lie on anything outside */ t.up = cut(t) || fixed.some((q) => (!own || q.top < own.bottom && q.bottom > own.top && q.left < own.right && q.right > own.left) && meets(b, t, q)); }
  const crowd = trips.filter((t) => t.d > 260 && !t.up).length > 2, fades = (t) => !t.whole && (t.up || t.d > 640 || crowd && !t.lead && t.d > 260), slides = trips.filter((t) => !fades(t));
  /* one piece, one time: 240, and longer only when its longest way would be faster than anything may go */
  const longest = new Map(), msOf = (t) => travelMs(t.whole ? longest.get(t.whole) : t.d); for (const t of trips) if (t.whole) longest.set(t.whole, Math.max(longest.get(t.whole) || 0, t.d));

  /* ----- what goes -----
     Where something stands now, or where something slides over it, the old one is gone in the first frame, and so is a filled button, which never fades: two texts are never read through each other. Only what leaves an empty place fades there.
     Where something is read first, all of it stands until then, and goes in one frame */
  const left = [...was].filter(([k, b]) => !now.has(k) && b.goes === undefined && b.look && b.on && !b.e.isConnected && !b.e.parentElement).map(([, b]) => b), meet = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1, onto = (r, l) => l.some((b) => meet(r, b.r));
  const stand1 = going.length || left.length ? bitsOf(root === document ? $("#root") : root).map((e) => [e, e.getBoundingClientRect()]).filter(([, q]) => q.width && inView(q)) : [], stood = stand1.map(([, q]) => q), over = (r) => slides.some((t) => meet({ left: t.r.left + Math.min(0, t.x), right: t.r.right + Math.max(0, t.x), top: t.r.top + Math.min(0, t.y), bottom: t.r.bottom + Math.max(0, t.y) }, r));
  /* a drawer that shuts: its picture is cut off at the top of what rides up under it, as far as that has come. What stands in its place already, such as the buttons that open it, cuts it off from above, so two texts never meet */
  const shuts = (b) => {
    if (b.e.dataset.open !== "") return false; const t = slides.filter((t) => t.y > 1 && t.r.top + t.y >= b.r.bottom - 12 /* its margin may reach into the drawer's foot */ && t.r.left < b.r.right && t.r.right > b.r.left && bitsOf(t.e).length).sort((x, y) => x.r.top - y.r.top)[0]; if (!t) return false;
    const o = beyond(b.r, b.q), from = t.r.top + t.y, to = t.r.top, edge = b.r.top + o[0], top = Math.max(edge, ...stand1.filter(([e, q]) => meet(q, b.r) && !slides.some((s) => s.e.contains(e))).map(([, q]) => q.bottom + 2)), at = (y, x) => clip(x - b.r.top, Math.max(o[1], b.r.bottom - Math.max(y, x)));
    /* it keeps its light: only the edges cut it off, and what the upper one would go through is gone altogether */
    if (from - top > 2) ghost(b.copy || copyOf(b.e), b.r, b.look, (g) => { const x = top > edge ? Math.max(top, ...bitsOf(g).map((y) => (y.closest(".seg, .box, .btn") || y).getBoundingClientRect()).filter((q) => q.width && q.top < top && q.bottom > top).map((q) => q.bottom + 1)) : top; return [{ clipPath: at(from, x) }, { clipPath: at(to, x) }]; }, msOf(t), 0, null, "travel", b.shell); return true;
  };
  for (const b of [...going, ...left]) {
    if (reads.has(b.s)) { const g = ghost(b.copy || copyOf(b.e), b.r, b.look, [{ opacity: 1 }, { opacity: 1 }], 600, 0, b.q, "own", onPage(b)); turn1.push(() => g.getAnimations().forEach((a) => a.cancel())); if (typeof b.then === "function") b.then(); }
    else if (shuts(b)); else if (!b.e.matches(FULL) && !$(FULL, b.e) && !over(b.r) && !on(b.r) && !stood.some((q) => meet(q, b.r))) ghost(b.copy || copyOf(b.e), b.r, b.look, [{ opacity: 1 }, { opacity: 0 }], GONE, 0, b.q, undefined, onPage(b));
  }

  /* ----- what comes, and what makes room -----
     One with a long way to go passes in front of what it meets */
  const travel = (t) => {
    const { e, x, z, d } = t, y = t.y - carried(e), own = e.style.position; if (d > 60) { if (getComputedStyle(e).position === "static") e.style.position = "relative"; e.style.zIndex = 1; } if (z !== 1) e.style.transformOrigin = "0 0";
    move(e, [{ transform: `translate(${x}px, ${y}px)${z !== 1 ? ` scale(${z})` : ""}` }, { transform: "none" }], msOf(t), { delay: lateOf(e), ease: "travel", done: () => { e.style.position = own; e.style.zIndex = e.style.transformOrigin = ""; } });
  };
  /* what is new rides along with the line above it, so it never lies on that one */
  const rides = new Map(), ride = (e) => { if (!rides.has(e)) { const p = e.previousElementSibling, t = p && slides.find((t) => t.e === p); rides.set(e, t ? t.y - carried(e) : p && [...fresh, ...opens].some((o) => o.e === p) ? ride(p) : 0); } return rides.get(e); };
  /* a part that is new rides as well, and takes along all that stands in it, also what was there before. That has only its own share of the way left to go, or it goes twice, and lies on the line above it */
  const rolls = (e) => { const w = pieceOf(e); return e.dataset.open !== "side" && !(w && trips.some((t) => t.e === w)); }, carried = (e) => { for (let x = e.parentElement?.closest("[data-fly]"); x && !was.has(x.dataset.fly); x = x.parentElement?.closest("[data-fly]")) if (fresh.some((o) => o.e === x) || opens.some((o) => o.e === x) && rolls(x)) return ride(x) + carried(x); return 0; };
  /* and it is uncovered as fast as what is under it makes room: the edge is the top of that, on its way from where it was to where it is now. t: that one */
  /* what comes after it and was there before: when that stands still, or goes a shorter way up than the line above, the place between the two opens slowly, and only so much of the new line shows */
  const under = (e) => { for (let x = e; x && !x.matches("[data-scroll]"); x = x.parentElement) for (let n = x.nextElementSibling; n; n = n.nextElementSibling) if (![...fresh, ...opens].some((o) => o.e === n || o.e.contains(n)) && bitsOf(n).length) return n; return null; };
  const roomBy = (r) => slides.filter((t) => t.y < -1 && t.r.top >= r.bottom - 1 && t.r.left < r.right && t.r.right > r.left && bitsOf(t.e).length /* an empty part has no edge */).sort((a, b) => a.r.top - b.r.top)[0], uncover = (e, r, t, unfolds) => {
    const y = ride(e), all = y + carried(e), late = lateOf(e), n1 = e.nextElementSibling, on1 = n1 && "under" in n1.dataset && was.has(n1.dataset.fly) ? r.bottom + all - placed(n1).top - (slides.find((s) => s.e === n1)?.y || 0) : 0;
    if (on1 > 1) { const ms = travelMs(on1), to = { delay: late, ease: "travel" }; if (y) move(e, [{ translate: `0 ${y}px` }, { translate: "0 0" }], ms, to); move(n1, [{ clipPath: `inset(${on1}px -16px -16px)` }, { clipPath: "inset(0px -16px -16px)" }], ms, to); return true; }
    const pad = t?.e.matches(".two") ? parseFloat(getComputedStyle(t.e).paddingTop) || 0 : 0, a = t ? t.r.top + pad + t.y - all : r.top, z = t ? t.r.top + pad : r.bottom, to = { delay: late, ease: "travel" };
    if (y) move(e, [{ translate: `0 ${y}px` }, { translate: "0 0" }], travelMs(Math.abs(y)), to); const n = !t && all > 1 && under(e), q = n && placed(n), far = n && all - (slides.find((s) => s.e === n || n.contains(s.e))?.y || 0) + r.bottom - q.top; if (far > 1) { move(e, [{ clipPath: clip(0, far) }, { clipPath: clip(0, r.bottom - q.top) }], travelMs(Math.abs(y)), to); return true; } if (t || unfolds) move(e, [{ clipPath: clip(0, r.bottom - a) }, { clipPath: clip(0, r.bottom - z) }], t ? msOf(t) : travelMs(z - a), to);
  };
  for (const { e, r, soft } of comes) comeUp(e, soft || onto(r, left) ? SOFT : 0, lateOf(e));
  for (const t of trips) if (fades(t)) comeUp(t.e, SOFT, lateOf(t.e)); else travel(t);
  for (const { e, r } of fresh) { const t = roomBy(r), shows = uncover(e, r, t); comeUp(e, shows || t || onto(r, going) || onto(r, left) ? SOFT : 0, lateOf(e)); }
  if (trips.some((t) => t.d > 60 && !t.up)) for (const e of $$("[data-late]", root)) if (!there.has(e) && inView(e.getBoundingClientRect())) move(e, [{ opacity: 0 }, { opacity: 1 }], NEW, { delay: 60 });
  for (const { e, r } of opens) {
    const side = e.dataset.open === "side" && slides.filter((t) => t.x < -1 && t.r.left >= r.right - 1 && t.r.top < r.bottom && t.r.bottom > r.top).sort((a, b) => a.r.left - b.r.left)[0], edge = (x) => `inset(-16px ${r.right - x}px -16px -16px)`;
    if (side) move(e, [{ clipPath: edge(side.r.left + side.x) }, { clipPath: edge(side.r.left) }], msOf(side), { ease: "travel" });
    else if (rolls(e)) uncover(e, r, roomBy(r), !onto(r, left) && !onto(r, going) && !left.some((b) => "open" in b.e.dataset && b.s === partOf(e))); // where something else stood, or has just shut, there is room already, and in a piece that is on its way it goes along
    comeUp(e, SOFT, lateOf(e));
  }
  turned(root, said, { when: reads.size ? Move.beat : null, then: (f) => turn1.push(f) }); if (turn1.length) later(READ, () => turn1.splice(0).forEach((f) => f()));
};

/* The graphics card builds a small program the first time it has to draw something new, such as a figure that fades while it moves. That takes it a twentieth of a second each time, and everything waits: the first payment somebody ever made was the one that waited.
   So one of each kind is drawn as soon as the page stands and nothing moves, in a corner, far too faint to see, and gone a third of a second later. Taken over from Guests, where it was found */
const warm = () => {
  if (still()) return;
  const w = document.createElement("div"), box = (px, look, inside = "") => `<i style="position:absolute;left:0;top:0;width:${px}px;height:${px}px;${look}">${inside}</i>`, dot = "background:#888;", own = "will-change:transform;", fade = "background:linear-gradient(#888,transparent);";
  const fades = box(8, fade) + box(8, fade + "opacity:.5") + box(16, "overflow:hidden;border-radius:4px", box(12, dot) + box(8, "left:4px;border-radius:2px;background:#8888")), line = '<svg width="8" height="8" fill="none" stroke="#888"><path d="m1 4 2 2 4-4"/></svg>', two = box(8, dot) + box(4, "left:12px;" + dot), more = two + box(8, own + dot);
  w.ariaHidden = "true"; w.style.cssText = "position:fixed;left:0;top:0;pointer-events:none;opacity:.004;will-change:opacity";
  w.innerHTML = box(24, own, fades) + box(24, own, fades + line) + box(8, dot) + box(64, "", two).repeat(3) + box(24, "", more).repeat(2);
  const a = { transform: "translate(.3px,.3px)" }, z = { transform: "translate(.6px,.6px)" }, moves = [a, z], fadesOnly = [{ opacity: .3 }, { opacity: .9 }], both = [{ ...a, opacity: .3 }, { ...z, opacity: .9 }];
  document.body.append(w); Promise.allSettled([moves, moves, both, fadesOnly, both, fadesOnly].map((f, i) => w.children[i + 2].animate(f, { duration: 360, easing: EASE }).finished)).then(() => w.remove());
};
