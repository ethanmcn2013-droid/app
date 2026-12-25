/* ===== a phone: what Guests and Money have in common there =====
   One thing at a time. The list is home. A family or a cost is a page of its own that comes in over it from the right and goes back the same way, and the list under it stays where it stood.
     lies(S)      each tool says which pages lie on its list now, the first at the bottom: ["one", "more"]. Nothing: the list
     besides()    how many things lie on those that aren't pages, such as a calendar, or the line of Find.   stepBack()  one step back, whatever is on top. Both are the tool's own
   Seating is as wide when it changes to its phone (isPhone, in kit.js) */
ICO.menu = '<path d="M3 5h10M3 8h10M3 11h10"/>';
NARROW.menu = `<button type="button" class="ph-menu" data-k="ph-menu" data-do="phMenu" aria-label="Menu">${ico("menu")}</button>`;
/* the line over a page: where the way back leads to, at the top left, where a thumb looks for it */
const backRow = (to, small = "") => `<div class="ph-bar" data-k="ph-bar"><button type="button" class="ph-back" data-k="ph-back" data-do="phBack">${ico("back")}<span>${esc(to)}</span></button>${small}</div>`; // small: the ring, for a page on which something can be answered

/* ---------- a page comes in, or goes back ----------
   240 ms, cut off by the edges of the screen, and there from the first frame. What is under it is drawn already: the list has its new figures when the page leaves it. Nothing on the page moves by itself meanwhile, or two movements would say two things.
   What goes is a copy, so the next press finds the page that comes. Another family in the same place, as after I've sent it, comes in like a page further on.
     NARROW.home(was)   the list is home again. The tool puts its light on what is different from was, the plan as it stood when the first page came over it: under the page nobody saw it change.   NARROW.far  true meanwhile
     NARROW.hidden()    the list lies under a page now */
let laidOn = [], laidAt = "", hadThen = null, thumbOn = null, swiped = false; /* a swipe from the edge of the glass: the browser has shown the way back by itself, and it isn't shown twice */ const stoodAt = [], cameBy = [], topPage = () => $("#root .look") || $("#root .ph-page"), within = (e) => $("[data-scroll]", e);
const pageCopy = (e, z) => {
  const c = copyOf(e), box = document.createElement("div"), was = $$("[data-scroll], textarea, input", e).map((x) => [x.scrollTop, x.value]); let all = c;
  for (const cls of shellOf(e).slice(1)) { const w = document.createElement("div"); w.className = cls; w.dataset.shell = ""; w.append(all); all = w; }
  for (const x of [c, ...c.querySelectorAll("[id], [data-fly]")]) { x.removeAttribute("id"); x.removeAttribute("data-fly"); }
  box.className = "ph-copy"; box.style.zIndex = z; box.inert = true; box.ariaHidden = "true"; box.append(all); document.body.append(box);
  $$("[data-scroll], textarea, input", c).forEach((x, i) => { if (was[i][1] !== undefined) x.value = was[i][1]; x.scrollTop = was[i][0]; }); return { c, gone: () => box.remove() };
};
const pageAt = (l) => (l.length ? `${l.at(-1)} ${UI.open || ""}` : "");
NARROW.hidden = () => isPhone() && laidOn.length > 0;
NARROW.page = (paint) => {
  const was = laidOn, now = isPhone() ? lies(Store.S) : [], at = pageAt(now), far = now.length - was.length || +(at !== laidAt); laidOn = now; laidAt = at; if (!was.length && now.length) hadThen = Store.S; if (!far || !isPhone()) return false;
  land(); const e = topPage(), old = e && !still() && !swiped ? pageCopy(e, e.matches(".look") ? 36 : far > 0 ? 15 : 25) : null;
  if (far > 0) { const y = e && within(e); if (y) { stoodAt[was.length] = y.scrollTop; y.scrollTop = 0; } cameBy[was.length] = thumbOn; }
  if (!now.length) { NARROW.far = true; NARROW.home?.(hadThen); } Move.landing = true; try { paint(); } finally { Move.landing = NARROW.far = false; } // the ring and the figures under it are there at once
  const p = topPage(), y = p && within(p), IN = [{ transform: "translateX(100%)" }, { transform: "none" }]; if (y && far < 0) y.scrollTop = stoodAt[now.length] || 0;
  if (far > 0) move(p, IN, WAY, { ease: "travel", done: old?.gone }); else if (old) move(old.c, [...IN].reverse(), WAY, { ease: "travel", fill: "both", done: old.gone });
  /* the keyboard, and whoever has the page read to them, are on the way back first, and after that on what they had pressed */
  const to = far > 0 ? p && $(".ph-back, .gbar .btn", p) : cameBy[now.length]; queueMicrotask(() => { const a = document.activeElement; if (!a || a === document.body || a.closest("[inert]")) to?.isConnected && to.focus({ preventScroll: true, focusVisible: false }); }); return true;
};
addEventListener("click", (e) => { thumbOn = e.target.closest?.("button, a") || null; }, true);

/* ---------- what comes up from the foot ----------
   A calendar, or a list to choose from. At a computer it hangs from what was pressed. Here it comes up from the foot, as in Seating, with its name over it and three ways out: beside it, the cross, and pushing it down. What was taken in it is marked while it goes down (NARROW.down, for ghost) */
NARROW.cover = `<div class="ph-cover" data-k="ph-cover" data-do="phBack"></div>`;
NARROW.top = (title) => (!isPhone() ? "" : `<header class="ph-sh" data-k="ph-sh"><h2>${esc(title)}</h2><button type="button" class="x" data-k="ph-x" data-do="phBack" aria-label="Close">${ico("cross")}</button></header>`);
const DOWN = [{ transform: "none" }, { transform: "translateY(100%)" }], sheetNow = () => (isPhone() ? $("#root :is(.cal, .pop)") : null); let sheetUp = null, pushed = null;
AFTER.push(() => {
  const e = sheetNow(), was = sheetUp; sheetUp = e; if (!e === !was) return; if (e) { move(e, [...DOWN].reverse(), 320, { ease: "travel" }); return void move($("#root .ph-cover"), [{ opacity: 0 }, { opacity: 1 }], NEW); }
  pushed = null; if (still()) return; const c = Object.assign(document.createElement("div"), { className: "ph-cover" }); ghosts().prepend(c); move(c, [{ opacity: 1 }, { opacity: 0 }], WAY, { fill: "both", done: () => c.remove() });
});
addEventListener("pointerdown", (e) => { const s = sheetNow(); if (s && e.isPrimary && e.target.closest?.(".ph-sh") && !e.target.closest("button")) pushed = { s, y: e.clientY, by: 0 }; }, true);
addEventListener("pointermove", (e) => { if (!pushed) return; pushed.by = Math.max(0, e.clientY - pushed.y); pushed.s.style.translate = `0 ${pushed.by}px`; }, { passive: true });
for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { const p = pushed; pushed = null; if (!p) return; if (p.by > 60) return stepBack(); p.s.style.translate = ""; if (p.by > 1) move(p.s, [{ transform: `translateY(${p.by}px)` }, { transform: "none" }], WAY, { ease: "travel" }); });

/* ---------- Back ----------
   Every page is one step in the browser's history, so the phone's own Back closes the one on top before it leaves this part. The steps are made and taken back in one place for all three, core/ways.js, and nowhere else.
     bare1   what lay open when they came here from another part, through a name there. It has no step: Back leads to where they came from */
const ways = CORE.core.ways, deep = () => (isPhone() ? lies(Store.S).length + besides() : 0); let bare1 = 0;
const asBare = () => { bare1 = Math.max(0, deep() - ways.steps()); }, minded = () => { const d = deep(); bare1 = Math.min(bare1, d); let n = d - bare1 - ways.steps(); if (n < 0) ways.back(-n); while (n-- > 0) ways.opened(); };
for (const n of ["pointerdown", "keydown"]) addEventListener(n, asBare, true);
for (const n of ["click", "keyup", "pointerup"]) addEventListener(n, () => setTimeout(minded));
addEventListener("pageshow", () => { if (UI.over) { UI.over = null; laidOn = isPhone() ? lies(Store.S) : []; laidAt = pageAt(laidOn); } asBare(); setTimeout(() => { if (ways.steps() > deep()) minded(); }); }); // they are here again, and nothing lies here any more
addEventListener("popstate", (e) => { swiped = !!e.hasUAVisualTransition; try { for (let n = deep() - bare1 - ways.steps(); n > 0; n--) stepBack(); } finally { swiped = false; } asBare(); }); // asBare: the app's Settings may have lain over all of this, at an address of their own. A touch there found no step for the page that is open here, and now it has its own again
Object.assign(ACT, { phBack: () => stepBack(), phMenu: () => { minded(); ways.menu?.(); } /* minded: what was closed a moment ago gives its step back first */, phFind: () => noFinding() });

/* ---------- Find ----------
   Its sign stands in the line on top. While they are in it, or something stands in it, it is the whole line, with the way out at its end */
NARROW.unfind = `<button type="button" class="fx" data-k="fx" data-do="phFind" aria-label="Close Find">${ico("cross")}</button>`;
const inFind = () => isPhone() && !!$("#root .titlerow")?.hasAttribute("data-my-find"), finding = (on) => { const e = $("#root .titlerow"); if (e && inFind() !== on) e.toggleAttribute("data-my-find", on); };
const noFinding = () => { const f = field("find"), had = !!UI.find; UI.find = ""; if (f) { f.value = ""; f.blur(); } finding(false); if (had) { draw({ plain: true }); const l = within($("#root .left")); if (l) l.scrollTop = 0; } };
/* With Tab they only pass by: it opens for a press, for a letter and for Enter */ let byTab1 = false; addEventListener("keydown", (e) => { byTab1 = e.key === "Tab"; if (isPhone() && !inFind() && e.target.dataset?.k === "find" && (e.key === "Enter" || e.key === " " || e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey)) { finding(true); if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopImmediatePropagation(); } } }, true); addEventListener("pointerdown", () => { byTab1 = false; }, true);
addEventListener("focusin", (e) => { if (isPhone() && e.target.dataset?.k === "find" && !byTab1) finding(true); });
addEventListener("focusout", (e) => { if (isPhone() && e.target.dataset?.k === "find") setTimeout(() => { if (!UI.find.trim() && document.activeElement?.dataset.k !== "find") finding(false); }, 200); }); // their thumb may be on the way out: it has to find it there
AFTER.push(() => { if (isPhone() && UI.find.trim()) finding(true); else if (inFind() && document.activeElement?.dataset.k !== "find") finding(false); });

/* ---------- the keyboard on the screen ----------
   It covers the lower half, and the browser says so only here. The page is then as high as what is left (--keys), so the list, a page and the line at the foot all end above it, and the field they are in comes into sight with the button that belongs to it */
const eyes = window.visualViewport, html1 = document.documentElement, overKeys = () => {
  const kb = isPhone() && eyes ? Math.max(0, Math.round(innerHeight - eyes.height * eyes.scale)) : 0, up = kb > 80, e = document.activeElement; if (!up && !html1.hasAttribute("data-my-kb")) return; html1.style.setProperty("--keys", up ? `${kb}px` : "0px"); html1.toggleAttribute("data-my-kb", up);
  if (up && e?.matches?.("input, textarea")) { scrollTo(0, 0); requestAnimationFrame(() => withKeys(e)); }
};
/* the field, and with it what stands under it up to its own button, as far as there is room for both */
const withKeys = (e) => { const l = e.closest("[data-scroll]"), b = e.closest("[data-with], .form1, .fw, .fa, .fm, .ln, .wh, .row, .bill, form") || e; if (!l) return; const q = l.getBoundingClientRect(), r = b.getBoundingClientRect(), f = e.getBoundingClientRect(), down = Math.min(r.bottom + 12 - q.bottom, f.top - 12 - q.top); if (down > 0) l.scrollTop += down; else if (f.top - 12 < q.top) l.scrollTop += f.top - 12 - q.top; };
eyes?.addEventListener("resize", overKeys); eyes?.addEventListener("scroll", () => { if (html1.hasAttribute("data-my-kb") && eyes.offsetTop > 0 && eyes.scale < 1.01) scrollTo(0, 0); }); addEventListener("resize", overKeys); addEventListener("focusin", () => { if (html1.hasAttribute("data-my-kb")) overKeys(); }); addEventListener("focusout", () => setTimeout(overKeys, 100));

/* ---------- the ring of the keyboard ----------
   Somebody who has typed something on a phone isn't going about with the keyboard: what they come back to has no ring round it, though a browser would draw one. Only Tab says that they are */
addEventListener("pointerdown", () => html1.toggleAttribute("data-my-thumb", true), true); addEventListener("keydown", (e) => { if (e.key === "Tab") html1.toggleAttribute("data-my-thumb", false); }, true);

/* ---------- after every drawing ----------
   --bar: how high the line at the foot is that says what has just happened. The list and a page end above it, so it never lies over either. --undo: how wide Undo is. --steps: with Redo, when that stands beside it. What is under a page can't be reached with keys, or read aloud, until the page has gone */
AFTER.push(() => {
  const on = isPhone(); for (const e of $$("#root .titlerow > .ph-menu, #root .titlerow .who, #root .titlerow .tr")) e.inert = on && laidOn.length > 0; if (!on) return;
  const [undo, redo] = ["undo", "redo"].map((k) => $(`#root .undo1[data-k^="${k}"]`)?.offsetWidth || 0); html1.style.setProperty("--undo", `${undo}px`); html1.style.setProperty("--steps", `${undo + redo}px`); html1.style.setProperty("--bar", `${$("#root .said")?.offsetHeight || 0}px`);
});

/* ---------- the line at the foot, and what was pressed there ----------
   It comes up over the foot of the list. What was pressed down there goes up by as much as it takes, so its tick is seen, and no button lies under that line (clears, once the plan is drawn).
   On its side the phone has two halves, and the line takes the one where nobody has just pressed (data-my-half): so Undo never lies on what is pressed next */
const clears = (e) => {
  const l = e?.closest?.("[data-scroll]"); if (!l || !isPhone() || html1.dataset.myHalf) return; const foot = l.getBoundingClientRect().bottom - (parseFloat(getComputedStyle(html1).getPropertyValue("--bar")) ? 0 : 56), by = Math.ceil(e.getBoundingClientRect().bottom + 4 - foot); if (by < 1) return; const y = l.scrollTop; l.scrollTop = y + by; const d = l.scrollTop - y; if (d < 1 || still()) return;
  const t = $(".ph-tabs", l), stuck = t && t.getBoundingClientRect().top <= l.getBoundingClientRect().top + 1; for (const x of l.children) if (!(x === t && stuck)) move(x, [{ transform: `translateY(${d}px)` }, { transform: "none" }], 240, { ease: "travel", lives: true });
};
let pressX = 0, saidWas = ""; addEventListener("pointerdown", (e) => { if (!e.target.closest?.(".said, .undo1")) pressX = e.clientX; }, true);
AFTER.push(() => {
  const s = $("#root .said"), t = s?.textContent.trim() || "", two = isPhone() && innerWidth >= 700 && innerHeight <= 600 && !laidOn.length && !!$("#root .ph-top"), was = saidWas; saidWas = t; if (!two || !t) { delete html1.dataset.myHalf; return; } if (!html1.dataset.myHalf || t !== was && !/^Undone/.test(t)) html1.dataset.myHalf = pressX < 352 ? "right" : "left";
  if (html1.dataset.myHalf === "left") { const o = $("#root .ph-top"), b = $(".ph-pay", o), d = b ? b.getBoundingClientRect().bottom + 8 - o.getBoundingClientRect().bottom : 0; if (d > 0) o.scrollBy({ top: d, behavior: still() ? "auto" : "smooth" }); }
});

/* ---------- the tabs: one row, the same in each tool ----------
   They stand under the ring, and stay at the top edge of the list once it is scrolled that far. The one that is chosen is dark, and the purple line goes over to it: its front edge is quicker than its back, so it stretches on its way.
   phone.css has the measures. Seating's Seat, Room and Print can be made with the same function.
     phTabs(l, now, label)   l: [{ k, l: its words, s: the same in fewer, n: how many stand there, tm: its mark in the ring }].  now: the one that is chosen.   A press on one is ACT.tab(k)
     n is true at once for whoever has it read to them. What is seen turns when somebody lands in the ring, if the tool says so itself (countNow in guests/marks.js), and otherwise here
   With little room the letters are a step smaller, and only then the words are fewer. The marks stay, because they say which part of the ring it is. When even that has no room the row rolls sideways (data-my-rolls): the one that is chosen is always whole, and where there is more it fades out over a word, and never over a number (edges1) */
const phTabs = (l, now, label) => `<div class="ph-tabs" data-k="ph-tabs" data-stuck><div class="ph-tl" data-k="ph-tl" role="tablist" aria-label="${esc(label)}">${l.map((t) => `<button type="button" class="tab" role="tab" data-k="tab-${t.k}" data-part="${t.k}" data-n="${t.n ?? ""}" data-again aria-selected="${t.k === now}" tabindex="${t.k === now ? 0 : -1}" aria-label="${esc(t.l)}${t.n == null ? "" : `, ${t.n}`}"${act("tab", t.k)}>${t.tm ? `<i class="tm ${t.tm}" data-k="tm"></i>` : ""}<span class="tw long1" data-t="${esc(t.l)}">${esc(t.l)}</span><span class="tw short1" data-t="${esc(t.s || t.l)}">${esc(t.s || t.l)}</span>${t.n == null ? "" : `<b class="tn" data-k="tn" data-keep>${t.n}</b>`}</button>`).join("")}<i class="ph-line" data-k="ph-line" data-own aria-hidden="true"></i></div></div>`;
const ROLLS = 10, edges1 = (e) => { /* what is cut at an edge of the row: its word fades, and its number is whole or not there at all */
  const a = e.scrollLeft, z = a + e.clientWidth; let l0 = 0, l1 = 0, r0 = e.clientWidth, r1 = r0; for (const t of $$(".tab", e)) { const x = t.offsetLeft, y = x + t.offsetWidth, n = x + ($(".tn", t)?.offsetLeft ?? t.offsetWidth); if (x < a - 1 && y > a) [l0, l1] = a < n - 3 ? [0, n - 3 - a] : [y - a, y - a + 6]; if (y > z + 1 && x < z) { r1 = Math.min(z, n - 3) - a; r0 = Math.max(x - a, r1 - 64); } }
  e.style.setProperty("--fade1", `linear-gradient(90deg, transparent ${l0}px, #000 ${l1}px, #000 ${r0}px, transparent ${r1}px)`); };
let lineWas = null; const fitted = new Map(), tabsFit = () => {
  const e = $("#root .ph-tl"); if (!e) return void (lineWas = null); const key = `${innerWidth} ${document.fonts.status} ${e.textContent.replace(/\d/g, "0")}`, set = (n) => { if (e.dataset.myFit !== String(n)) e.dataset.myFit = n; };
  if (fitted.has(key)) set(fitted.get(key) % ROLLS); else { let n = 0; for (; n < 5; n++) { set(n); const z = [...e.querySelectorAll(".tab")].at(-1); if (!z || z.offsetLeft + z.offsetWidth <= e.clientWidth) break; } n = n < 5 ? n : 3 + ROLLS; set(n % ROLLS); fitted.set(key, n); }
  const rolls1 = (fitted.get(key) || 0) >= ROLLS; if (e.hasAttribute("data-my-rolls") !== rolls1) e.toggleAttribute("data-my-rolls", rolls1); if (rolls1) { const t = $('.tab[aria-selected="true"]', e), first = !e.myRolls; e.myRolls = true; if (first) e.addEventListener("scroll", () => edges1(e), { passive: true }); if (t) { const l = t.offsetLeft, r = l + t.offsetWidth, a = e.scrollLeft, z = l < a + 40 ? Math.max(0, l - 72) : r > a + e.clientWidth - 40 ? r - e.clientWidth + 72 : a; if (e.dataset.myAt !== t.dataset.k) { e.dataset.myAt = t.dataset.k; if (Math.abs(z - a) > 1) e.scrollTo({ left: z, behavior: first || still() ? "auto" : "smooth" }); } } edges1(e); } else e.myRolls && e.style.removeProperty("--fade1");
  const m = $(".ph-line", e), t = $('.tab[aria-selected="true"]', e); m.style.opacity = t ? "" : 0; if (!t) return; const a = lineWas, b = { l: t.offsetLeft, w: t.offsetWidth }, put = (x) => `translateX(${x.l}px) scaleX(${x.w / 100})`; lineWas = b; m.style.transform = put(b);
  if (!a || a.l === b.l || still()) return; const on = b.l > a.l, all = { l: Math.min(a.l, b.l), w: Math.max(a.l + a.w, b.l + b.w) - Math.min(a.l, b.l) }, most = { l: on ? a.l + all.w * .14 : all.l, w: all.w * .86 };
  move(m, [{ transform: put(a), easing: "cubic-bezier(.4,0,.7,1)" }, { transform: put(most), offset: .36, easing: "cubic-bezier(.2,.8,.2,1)" }, { transform: put(b) }], 380, { ease: "own", lives: true });
};
const figs = (t) => +String(t).replace(/\D/g, "") || 0;
/* a figure that changes: each digit that is another one rolls over, up when it is more. wait: until somebody has got there */
const rolls = (e, t, wait = 0) => {
  t = String(t); const was = e.dataset.myTo; if (was === t) return; e.dataset.myTo = t; if (was === undefined || still()) { e.textContent = t; return; }
  const up = figs(t) >= figs(was) ? 1 : -1, h = (y) => `translateY(${y * 100}%)`; e.innerHTML = [...t].map((c, i) => { const o = was.at(i - t.length) || ""; return o === c ? `<i>${c}</i>` : `<i class="ph-d"><u>${c}</u>${o ? `<s>${o}</s>` : ""}</i>`; }).join("");
  const l = $$(".ph-d", e); l.forEach((d, i) => { const [a, b] = d.children, o = { ease: "travel", delay: wait + (l.length - 1 - i) * 45, lives: true }; move(a, [{ transform: h(up) }, { transform: "none" }], 420, o); if (b) move(b, [{ transform: "none" }, { transform: h(-up) }], 420, { ...o, fill: "both" }); });
  clearTimeout(e.rolled); e.rolled = setTimeout(() => { if (e.dataset.myTo === t) e.textContent = t; }, (wait + 520) * Move.slow);
};
/* What stands over the tabs is a line higher or lower now: they go there with the list under them, instead of being there at once */
let over1 = null; AFTER.push(() => { const t = isPhone() && $("#root .ph-tabs"), o = t && $("#root .ph-top"), l = o && homeList(), was = over1; over1 = null; if (!l || innerWidth > innerHeight) return; const h = o.offsetHeight; over1 = { l, h, w: innerWidth }; const d = was?.l === l && was.w === innerWidth ? was.h - h : 0; if (Math.abs(d) < 2 || Math.abs(d) > 200 || still() || t.getBoundingClientRect().top <= l.getBoundingClientRect().top + Math.max(1, d)) return; move(t, [{ transform: `translateY(${d}px)` }, { transform: "none" }], travelMs(d), { ease: "travel", lives: true }); });
AFTER.push(() => { if (!isPhone()) return; tabsFit(); if (typeof countOf === "undefined") for (const b of $$("#root .ph-tl .tab[data-n]")) { const e = $(".tn", b); if (e) rolls(e, b.dataset.n, flying ? 380 : 0); } });
document.fonts.addEventListener("loadingdone", () => { lineWas = null; tabsFit(); }); addEventListener("resize", () => { lineWas = null; tabsFit(); });
/* the arrows go from one to the next, as in every row of tabs, and so do Home and End */
addEventListener("keydown", (e) => {
  const t = e.target.closest?.(".ph-tl .tab"), by = { ArrowRight: 1, ArrowLeft: -1 }[e.key], end = { Home: 0, End: -1 }[e.key]; if (!t || by === undefined && end === undefined) return; e.preventDefault(); e.stopImmediatePropagation();
  const l = $$(".ph-tl .tab"), to = by ? l[(l.indexOf(t) + by + l.length) % l.length] : l.at(end); ACT.tab(to.dataset.part); $(`.ph-tl .tab[data-part="${to.dataset.part}"]`)?.focus({ preventScroll: true });
}, true);

/* ---------- the small ring ----------
   Once the large ring has gone under the edge, the same ring stands small in the line on top, with its figure, where the days to go stood. It stands at the end of the line over a page as well. So a press is always answered by a ring they can see.
   A press on it leads back up to the large one.
     smallRing({ parts, n, w, says }, k)   parts: [[colour, share]] from twelve o'clock on.   n: the figure, w: its word
     ringSeen()    the large one, when enough of it can be seen to answer there
     flyUp(el, n, v, y)  what was pressed sends n strokes to the small ring, or with "no" n points. The tool calls it before it changes the plan, and the ring and its figure wait until the first one is there.  y: where from, when what was pressed is still on its way
     was           what the figure was, when it is another one that is told now: how many can't come, and not how many come. Its words take turns, and then it counts from there.   s: the word in short, for a narrow phone
     NARROW.landed(v)   the first one is there */
const smallRing = ({ parts, n, w, says, was = "", s = "" }, k = "ph-ring") => { let at = 0; const all = parts.reduce((a, [, x]) => a + Math.max(0, x), 0) || 1, shown = parts.filter(([, x]) => x > 0).length, gap = shown > 1 ? 3 : 0;
  return `<button type="button" class="ph-ring" data-k="${k}" data-do="phTop" aria-label="${esc(says)}"><span class="ph-o" data-k="o"><svg viewBox="0 0 36 36" data-k="s" aria-hidden="true">${parts.map(([c, x], i) => { const len = Math.max(0, x) / all * 100, a = at; at += len; return `<circle data-k="c${i}" cx="18" cy="18" r="15" pathLength="100" style="stroke:var(${c});stroke-dasharray:${Math.max(0, len - gap).toFixed(2)} 200;stroke-dashoffset:${(-a - gap / 2).toFixed(2)};opacity:${len > .05 ? 1 : 0}"/>`; }).join("")}<path class="ph-tk" pathLength="1" d="m12.2 18.5 4 4 7.8-8.6"/></svg></span><span class="ph-of" data-k="of" aria-hidden="true"><b class="num" data-k="n" data-keep data-n="${esc(String(n))}" data-w="${esc(w)}" data-was="${esc(String(was))}"></b><span data-k="w">${s ? `<span class="wide1">${esc(w)}</span><span class="narrow1">${esc(s)}</span>` : esc(w)}</span></span></button>`; };
const homeList = () => within($("#root .left") || document.body), bigRing = () => $("#root .ph-top :is(.mring, .cring)");
const ringSeen = () => { const b = !laidOn.length && bigRing()?.getBoundingClientRect(), l = b && homeList()?.getBoundingClientRect(); return !!b && !!l && b.top + b.height * .42 > l.top; };
let flying = 0; const smallNow = () => { const t = $("#root .titlerow"), b = bigRing(); if (t) { const on = isPhone() && !!b && !ringSeen() && !laidOn.length; if (t.hasAttribute("data-my-small") !== on) t.toggleAttribute("data-my-small", on); const e = $(".ph-ring", t); if (e && e.inert === on) e.inert = !on; } };
const smallAt = () => $("#root .ph-page .ph-ring") || $("#root .titlerow[data-my-small] .ph-ring"), FLYUP = 460;
const flyUp = (el, n = 1, v = "yes", y = null) => {
  const e = smallAt(), o = e && $(".ph-o", e); if (!o || still() || !el) return false; const a = ($(".tk1", el) || el).getBoundingClientRect(), b = o.getBoundingClientRect(), x0 = a.width > 40 ? a.left + 26 : a.left + a.width / 2, y0 = y ?? a.top + a.height / 2, no = v === "no", x1 = b.left + b.width / 2, y1 = b.top + b.height / 2, most = Math.min(n, 6);
  html1.style.setProperty("--ph-wait", `${90 + FLYUP - 40}ms`); clearTimeout(flying); flying = setTimeout(() => { flying = 0; html1.style.removeProperty("--ph-wait"); }, (90 + FLYUP + 80) * Move.slow);
  queueMicrotask(() => { for (let i = 0; i < most; i++) { // once the plan is changed and drawn: a draw may end whatever is moving
    const w = document.createElement("i"), s = document.createElement("i"); w.className = no ? "ph-fly no" : "ph-fly"; w.append(s); ghosts().append(w); const side = 34 + 14 * (i % 3), delay = 90 + i * 70; let gone = false;
    move(w, [{ transform: `translate(${x0}px, ${y0}px)`, easing: "cubic-bezier(.45,.05,.4,1)" }, { transform: `translate(${x1}px, ${y1}px)` }], FLYUP, { ease: "own", delay, fill: "both", lives: true, done: () => { if (gone) return; gone = true; w.remove(); if (i === 0) landed(e, v); } });
    move(s, [{ transform: "translateX(0) scale(.5, .5)", opacity: 0 }, { transform: `translateX(${side * .7}px) scale(1, 1.25)`, opacity: 1, offset: .22 }, { transform: `translateX(${side}px) scale(.9, 1.5)`, opacity: 1, offset: .55 }, { transform: "translateX(0) scale(.7, .7)", opacity: 1 }], FLYUP, { ease: "own", delay, fill: "both", lives: true });
  } });
  return true;
};
/* The first one is there. Somebody who comes: the ring grows for a moment, and the tick is drawn in it. Somebody who can't: it draws in, and a ring goes out from it, as from a drop in water. Both have gone again before they look for them */
const landed = (e, v = "yes") => {
  NARROW.landed?.(v); e = e?.isConnected ? e : smallAt(); const o = e && $(".ph-o", e), t = e && $(".ph-tk", e); if (!o || !t) return;
  if (v === "no") { const r = o.getBoundingClientRect(), w = document.createElement("i"); w.className = "ph-drop"; w.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px`; ghosts().append(w); move(w, [{ transform: "scale(.7)", opacity: 1 }, { transform: "scale(1.9)", opacity: 0 }], 640, { ease: "land", lives: true, done: () => w.remove() }); return void move(o, [{ transform: "scale(1)" }, { transform: "scale(.82)", offset: .3 }, { transform: "scale(1.05)", offset: .68 }, { transform: "scale(1)" }], 480, { lives: true }); }
  move(o, [{ transform: "scale(1)" }, { transform: "scale(1.2)", offset: .3 }, { transform: "scale(.95)", offset: .64 }, { transform: "scale(1)" }], 460, { lives: true });
  move(t, [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: .2 }, { strokeDashoffset: 0, opacity: 1, offset: .8 }, { strokeDashoffset: 0, opacity: 0 }], 1100, { ease: "own", lives: true });
};
addEventListener("scroll", (e) => { if (isPhone() && e.target.dataset && "scroll" in e.target.dataset) { smallNow(); lessRoom(e.target); } }, { capture: true, passive: true });
/* the room that was kept at the end of a list (--ph-rows) goes as they scroll up from it, and never while it can be seen */
const lessRoom = (l) => { const had = parseFloat(html1.style.getPropertyValue("--ph-rows")), e = had && $("#root .ph-rows"); if (!e || !l.contains(e)) return; const need = l.clientHeight - (parseFloat(getComputedStyle(l).paddingBottom) || 0) - (e.getBoundingClientRect().top - l.getBoundingClientRect().top); if (l.scrollTop <= 0) html1.style.removeProperty("--ph-rows"); else if (need < had - 1) html1.style.setProperty("--ph-rows", `${Math.max(0, Math.ceil(need))}px`); }; addEventListener("resize", () => smallNow());
AFTER.push(() => { if (!isPhone()) return; smallNow(); for (const e of $$("#root .ph-ring b[data-n]")) { const { n, w, was } = e.dataset; if (e.dataset.myW !== undefined && e.dataset.myW !== w) { e.dataset.myTo = was || n; e.textContent = was || n; move(e.parentElement, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 260, { lives: true }); } e.dataset.myW = w; rolls(e, n, flying ? 90 + FLYUP - 60 : 0); } });
Object.assign(ACT, { phTop: () => { if (laidOn.length) return; const l = homeList(); l?.scrollTo({ top: 0, behavior: Move.calm.matches ? "auto" : "smooth" }); } });

/* ---------- from one tab to the other ----------
   The tabs stay where they are, and the list under them comes in from the side it was on. When they stood at the edge they stand there still, however short the other list is (--ph-rows: as much room as that takes) */
const tabTo = (from, to, paint, rows = ".ph-rows") => {
  const l = homeList(), top = $("#root .ph-top"), y = top?.offsetHeight || 0, tabs = $("#root .ph-tabs"), stuck = !!l && !!tabs && tabs.getBoundingClientRect().top <= l.getBoundingClientRect().top + 1 && l.scrollTop > 1; if (stuck) html1.style.setProperty("--ph-rows", `${l.clientHeight - tabs.offsetHeight}px`); else html1.style.removeProperty("--ph-rows");
  paint(); if (stuck) l.scrollTop = y + (parseFloat(getComputedStyle(l).paddingTop) || 0); const e = $(`#root ${rows}`), by = from === to ? 0 : to > from ? 18 : -18; if (e && by) move(e, [{ opacity: 0, transform: `translateX(${by}px)` }, { opacity: 1, transform: "none" }], 220, { lives: true });
};
