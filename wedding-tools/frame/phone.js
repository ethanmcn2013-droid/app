/* ===== a phone: what Guests and Money have in common there =====
   One thing at a time. The list is home. A family or a cost is a page of its own that comes in over it from the right and goes back the same way, and the list under it stays where it stood.
     lies(S)      each tool says which pages lie on its list now, the first at the bottom: ["one", "more"]. Nothing: the list
     besides()    how many things lie on those that aren't pages, such as a calendar, or the line of Find.   stepBack()  one step back, whatever is on top. Both are the tool's own
   Seating is as wide when it changes to its phone (isPhone, in kit.js) */
ICO.menu = '<path d="M3 5h10M3 8h10M3 11h10"/>';
NARROW.menu = `<button type="button" class="ph-menu" data-k="ph-menu" data-do="phMenu" aria-label="Menu">${ico("menu")}</button>`;
/* the line over a page: where the way back leads to, at the top left, where a thumb looks for it */
const backRow = (to) => `<div class="ph-bar" data-k="ph-bar"><button type="button" class="ph-back" data-k="ph-back" data-do="phBack">${ico("back")}<span>${esc(to)}</span></button></div>`;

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
addEventListener("focusin", (e) => { if (isPhone() && e.target.dataset?.k === "find") finding(true); });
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
