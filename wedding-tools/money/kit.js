/* ===== the window and the loop =====
   What every screen gets for nothing: the app's window, drawing, presses, typing, keys, undo, the line that says what happened, copying.
     VIEW(S)                        gives everything inside the window as text. It is drawn again after every change and every press
     ACT.<name> = (a, b, el) => {}  what data-do="<name>:a|b" does.   act("open", h.id) writes that attribute
     TYPE.<name> = (value, el)      every letter in a field with data-type="<name>".  data-enter="<name>:a" what Enter in it does (Shift+Enter makes a new line in a textarea),
                                    data-esc="<name>:a" what Escape in it does,  data-leave="<name>:a" when they leave it after changing it
     KEYS.push((e, key) => true)    a key nobody is typing with. true: it was yours
     do1(op, ...)                   one change to the plan (CHANGE in changes.js), draws it, and says it beside Undo
     draw()                         draws again. What has a data-k stays the same element, so a field keeps its cursor. What has a data-fly="name" glides to its new place,
                                    a number with data-swap="name" turns over (see motion.js)
     say(text)                      the sentence beside Undo.  say(text, false) for words that Undo takes nothing back of
     fill("add", "")                words in a field, also while they are typing in it.  focusOn("add") puts the cursor there
     SCENES.push(["name", () => {}])  a state to take a picture of. It starts from the beginning each time
   A part that scrolls has data-scroll. */
const ICO = {
  home: '<path d="M3 7.5 8 3.5l5 4V13H9.5v-3h-3v3H3z"/>', analytics: '<path d="M4 13V9M8 13V4M12 13V7"/>', files: '<path d="M4.5 2.5h5l2.5 2.5v8.5h-7.5z"/><path d="M9.5 2.5V5H12"/>', projects: '<path d="M2.5 4.5h4l1.2 1.3h5.8v7h-11z"/>', tasks: '<rect x="3" y="3" width="10" height="10" rx="2"/><path d="m5.8 8 1.6 1.6 3-3.2"/>', timeline: '<path d="M3 4.5h6M5 8h8M3 11.5h5"/>', guests: '<circle cx="6" cy="6" r="2.2"/><path d="M2.5 13c.4-2.2 1.8-3.3 3.5-3.3s3.1 1.1 3.5 3.3"/><circle cx="11" cy="6.5" r="1.7"/><path d="M10.6 9.8c1.6 0 2.6 1 2.9 3"/>', money: '<rect x="2.5" y="4" width="11" height="8.5" rx="1.6"/><path d="M2.5 6.8h11"/><circle cx="10.6" cy="9.6" r=".6"/>', seating: '<circle cx="8" cy="8" r="2.6"/><circle cx="8" cy="2.6" r=".9"/><circle cx="8" cy="13.4" r=".9"/><circle cx="2.6" cy="8" r=".9"/><circle cx="13.4" cy="8" r=".9"/>',
  swap: '<path d="M3 5.5h9M9.5 3 12 5.5 9.5 8M13 10.5H4M6.5 8 4 10.5 6.5 13"/>', search: '<circle cx="7" cy="7" r="4"/><path d="m10 10 3 3"/>', grid: '<rect x="3" y="3" width="4" height="4" rx="1"/><rect x="9" y="3" width="4" height="4" rx="1"/><rect x="3" y="9" width="4" height="4" rx="1"/><rect x="9" y="9" width="4" height="4" rx="1"/>', plus: '<path d="M8 3.5v9M3.5 8h9"/>', minus: '<path d="M3.5 8h9"/>', undo: '<path d="M6 3.5 3 6.5l3 3"/><path d="M3 6.5h6.2a3.3 3.3 0 0 1 0 6.6H7"/>', redo: '<path d="m10 3.5 3 3-3 3"/><path d="M13 6.5H6.8a3.3 3.3 0 0 0 0 6.6H9"/>', back: '<path d="M9.5 3.5 5 8l4.5 4.5"/>', right: '<path d="M6.5 3.5 11 8l-4.5 4.5"/>', left: '<path d="M9.5 3.5 5 8l4.5 4.5"/>', down: '<path d="m3.5 6 4.5 4.5L12.5 6"/>', up: '<path d="m3.5 10 4.5-4.5 4.5 4.5"/>',
  save: '<path d="M8 3v7M5 7.4 8 10.4l3-3M3.4 13h9.2"/>', tick: '<path d="m3.5 8.4 3 3 6-6.6"/>', cross: '<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>', copy: '<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5"/><path d="M10.5 5.5V4.4A1.4 1.4 0 0 0 9.1 3H4.4A1.4 1.4 0 0 0 3 4.4v4.7a1.4 1.4 0 0 0 1.4 1.4h1.1"/>', more: '<circle cx="3.6" cy="8" r=".7"/><circle cx="8" cy="8" r=".7"/><circle cx="12.4" cy="8" r=".7"/>', pen: '<path d="m3 13 .7-2.8 7-7a1.2 1.2 0 0 1 1.7 0l.4.4a1.2 1.2 0 0 1 0 1.7l-7 7z"/>', bin: '<path d="M3.5 4.5h9M6.5 4.5V3h3v1.5M4.7 4.5l.6 8.5h5.4l.6-8.5"/>', link: '<path d="M6.8 9.2a2.4 2.4 0 0 0 3.4 0l2-2a2.4 2.4 0 0 0-3.4-3.4l-.8.8M9.2 6.8a2.4 2.4 0 0 0-3.4 0l-2 2a2.4 2.4 0 0 0 3.4 3.4l.8-.8"/>', eye: '<path d="M1.8 8S4 3.8 8 3.8 14.2 8 14.2 8 12 12.2 8 12.2 1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.8"/>', print: '<path d="M4.5 6V2.8h7V6M4.5 11.5H3A1 1 0 0 1 2 10.500V7a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v3.500a1 1 0 0 1-1 1h-1.500"/><path d="M4.500 9.500h7v3.700h-7z"/>', user: '<circle cx="8" cy="5.600" r="2.500"/><path d="M3.500 13.200c.500-2.600 2.300-3.900 4.500-3.900s4 1.300 4.500 3.900"/>', note: '<path d="M3 3.500h10v7l-2.500 2.500H3z"/><path d="M5.500 6.500h5M5.500 9h3"/>', moon: '<path d="M12.800 9.600A5.200 5.200 0 0 1 6.400 3.200a5.200 5.200 0 1 0 6.400 6.400z"/>',
};
const ico = (k) => `<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;

const UI = { note: null, menu: false }, ACT = {}, TYPE = {}, KEYS = [], SCENES = [];
const act = (name, ...a) => ` data-do="${esc(name + (a.length ? ":" + a.join("|") : ""))}"`;
/* btn("Copy message", "copy:h3", { icon: "copy", cls: "pri", off: false, key: "Enter", label: "what is read aloud" }) */
const btn = (label, does, o = {}) => `<button type="button" class="btn ${o.cls || ""}" data-k="${esc(o.k || does)}" data-do="${esc(does)}"${o.off ? " disabled" : ""}${o.label ? ` aria-label="${esc(o.label)}"` : ""}>${o.icon ? ico(o.icon) : ""}<span>${o.html || esc(label)}</span>${o.key ? `<kbd aria-hidden="true">${o.key}</kbd>` : ""}</button>`;
const count = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
/* "today", "yesterday", "on Tuesday", "on 8 June" */
const whenOn = (S, iso) => { const n = daysTo(iso, S.today); return n < 1 ? "today" : n < 2 ? "yesterday" : n < 7 ? "on " + weekday(iso) : "on " + dayText(iso, yearOf(S)); };

/* ---------- the window: the same one Guests and Seating have ---------- */
const nav = (k, l) => { const n = ["guests", "money", "seating"].indexOf(k) + 1; return `<button type="button" class="nv" data-k="nav-${k}"${n ? ` aria-keyshortcuts="Alt+${n}"` : ' tabindex="-1"'}${k === "money" ? ' aria-current="page"' : ""} data-do="nav:${l}" title="${l}">${ico(k)}<span class="wd">${l}</span></button>`; };
const logo = `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="none" stroke="var(--indigo-mark)" stroke-width="2.2"/><circle cx="11" cy="11" r="3.6" fill="var(--indigo-mark)"/></svg>`;
const MENU = CORE.weddings; // the same in all three. The other samples in weddings.js open with ?w= in the address
const menuEl = () => !UI.menu ? "" : `<div class="menu" data-k="menu" role="dialog" aria-label="Demo weddings"><p>This is a demo, and the people in it are invented. The wedding you pick starts from the beginning.</p>${MENU.map(([k, l]) => `<button type="button" data-k="load-${k}" data-do="load:${k}"${Store.name === k ? ' aria-current="true"' : ""}>${esc(l)}</button>`).join("")}</div>`;
/* Money, and in plain words where and when: The Orchard, 79 days to go. What has just happened stands beside Undo, and Undo ends where the list ends. side: what stands over the column on the right */
const titleRow = (S, side = "", D = innerWidth <= 900 ? { ...S, place: "" } : S /* a phone has room for the days alone */) => `<div class="titlerow" data-k="titlerow">${isPhone() ? NARROW.menu : ""}<div class="tl" data-k="tl"><div class="who" data-k="who"><h1>Money</h1><span class="meta">${Couple.headEl(D, toGo(S), esc) || Couple.undated(Couple.placeEl(D.place, esc))}</span></div>${saidEl()}${undoEl()}</div><div class="tr" data-k="tr-side">${side}</div></div>`;
/* A sentence breaks after a comma, a colon or a full stop, and never inside a phrase or an amount: "€1,280 / now" reads as two things. Only what is longer than a whole line breaks where it has to */
const inBits = (t) => t.split(/(?<=[,:]|[a-z0-9]\.) (?=\S)/).map((s) => `<span class="bit">${esc(s)}</span>`).join(" ");
/* Undo never stands there alone: beside it are the words of what it takes back, white when it has just happened, and quieter later and when the page is opened again.
   After Undo they are crossed out, and for as long Redo stands there as well. Undo keeps its name and its place, so that a second press goes one further back. When those words go, older ones don't come up in their place: they looked like something that had just happened */
let newT = 0; /* white for eight seconds after it was done, also when that was in another tool, or here before they went to one: the core knows when (newFor) */
const saidEl = () => { const n = UI.note, l = byUndo(), t = l.map((x) => x.text).join(" "), more = n || !t ? 0 : NEXT.newFor(); clearTimeout(newT); if (more) newT = setTimeout(() => draw({ plain: true }), more + 20); return `<div class="said${t.length > 62 ? " long" : ""}" data-k="said" role="status" aria-live="polite">${t ? `<p data-k="n-${noteN}" data-fly="said-${noteN}" data-fade><span${n || more ? "" : ' class="old"'}>${n?.gone ? `Undone. <s>${inBits(t)}</s>` : l.map((x) => (x.gone ? `Undone. <s>${inBits(x.gone)}</s>` : x.to ? `<button type="button" class="lnk" data-k="to-${esc(x.to.id)}"${act("to", x.to.part, x.to.id)}>${esc(x.text)}</button>` : inBits(x.text))).join(" ")}</span></p>` : ""}</div>`; };
/* What this tool knows of the other two, once all three are in one page (frame/joint-money.js). Alone it knows nothing of them
     line()       what stands beside Undo, in pieces (core/line.js): what was done, and what followed from it.   heard(why)   what to say when something came from elsewhere.   to(part, id)   goes to that one thing in another tool */
let NEXT = { line: () => [], heard: () => null, to: () => {}, find: () => [], newFor: () => 0, missed: () => [] }; // missed(): the costs that are different by what was done elsewhere since they were last here
const byUndo = () => { const n = UI.note; if (n && !n.undo) return n.l || [{ text: n.text }]; const [did, ...rest] = NEXT.line(), t = n ? n.text : !Store.canRedo && Store.said; return t ? [{ text: t, to: did?.to }, ...rest] : []; };
const stepBtn = (k, what) => { const at = k === "undo" ? Store.undoIn : Store.redoIn, l = `${k === "undo" ? "Undo" : "Redo"}${at ? ` in ${at}` : ""}`, t = esc(`${l}: ${plain(what)}`); return `<button type="button" class="undo1" data-k="${k}" data-do="${k}" data-again aria-label="${t}" title="${t}">${ico(k)}<b>${l}</b></button>`; };
/* Undo keeps its place, also while it has nothing to take back: that place is empty then, and Redo stands left of it (rule 15). So a second press there never brings back what was just undone */
const undoEl = () => { const n = UI.note, redo = n?.gone && Store.canRedo, can = (!n || n.undo || n.gone) && Store.canUndo; return `${redo ? stepBtn("redo", redo) : ""}${can ? stepBtn("undo", can) : redo || Store.canUndo ? `<span class="undo1" data-k="undo0" style="visibility: hidden" aria-hidden="true">${ico("undo")}<b>Undo</b></span>` : ""}`; };
/* A phone, or a tablet held upright: as wide as Seating says. How the page is laid out there stands in phone.js and phone.css.  page(paint): a page comes in over the list, or goes back. True when that has drawn it */
const isPhone = () => innerWidth <= 900, inPages = () => isPhone() && !(innerWidth > 700 && innerHeight > 600), /* a phone: what is opened is a page over the list. On a tablet held upright it stands beside the list, as at a computer, and everything else is as on a phone */ NARROW = { menu: "", unfind: "", cover: "", down: [], far: false, top: () => "", page: () => false, hidden: () => false };
const windowEl = (S) => {
  const line = `<i aria-hidden="true">/</i>`;
  return `<div class="app" data-k="app"><aside class="sb" data-k="sb" aria-label="The app"><div class="brand">${logo}<span class="wd">Signal Studio</span></div><nav aria-label="Signal Studio">${nav("home", "Home")}${nav("analytics", "Analytics")}${nav("files", "Files")}</nav><div class="sec"><span class="wd">Workspace</span></div><nav aria-label="Workspace">${nav("projects", "Projects")}${nav("tasks", "Tasks")}${nav("timeline", "Timeline")}</nav><div class="sec"><span class="wd">Wedding hub</span></div><nav aria-label="Wedding hub">${nav("guests", "Guests")}${nav("money", "Money")}${nav("seating", "Seating")}</nav><div class="sb-foot" data-k="foot">${menuEl()}<button type="button" class="nv" data-k="menu-b" data-do="menu" aria-expanded="${UI.menu}" title="Demo weddings">${ico("swap")}<span class="wd">Demo weddings</span></button></div></aside>
<div class="panel" data-k="panel"><header class="tb"><div class="crumb"><span>Signal Studio</span>${line}<span>Wedding hub</span>${line}<span class="cur">Money</span></div><div class="tb-r"><button type="button" class="find-all" tabindex="-1" data-k="tb-search" data-do="nav:Search">${ico("search")}Search or jump to</button><button type="button" class="apps" tabindex="-1" data-k="tb-apps" data-do="nav:The apps menu" aria-label="Apps">${ico("grid")}</button><button type="button" class="newtask" tabindex="-1" data-k="tb-new" data-do="nav:New task">${ico("plus")}New task</button><button type="button" class="me" tabindex="-1" data-k="tb-me" data-do="nav:The account" aria-label="${esc(Couple.names(S) || "Your account")}"><svg class="av" viewBox="0 0 30 30" aria-hidden="true"><circle cx="15" cy="15" r="15"/>${Couple.face(S)}</svg></button></div></header>
<main class="content" id="body" data-k="content" tabindex="-1">${VIEW(S)}</main></div></div>`;
};

/* ---------- drawing ---------- */
let drawn = false;
let drawing = false; // a field that goes while the page is drawn loses the cursor, and that is not them leaving it
const paint = () => { const on = document.activeElement, from = on.selectionStart, to = on.selectionEnd; drawing = true; try { morph($("#root"), windowEl(Store.S)); if (on !== document.activeElement && on.isConnected && on !== document.body) { on.focus({ preventScroll: true }); if (from != null) on.setSelectionRange(from, to); } /* it stands in another place now, and they are still in it */ } finally { drawing = false; } AFTER.forEach((f) => f(Store.S)); };
const AFTER = []; // f(S) after every drawing
/* plain: nothing glides, for typing and for things that only show or hide.   flat: everything stands in its new place at once, and only what is new comes up (rule 6) */
const draw = (o = {}) => { BEFORE.forEach((f) => f()); if (drawn && NARROW.page(paint)) return; if (!drawn || o.plain || still()) paint(); else carry(paint, { flat: o.flat }); drawn = true; };
let noteT = 0, noteN = 0;
const BEFORE = []; /* what a screen has to put right before it is drawn */
/* undo: it is what Undo takes back. gone: it has just been taken back. After eight seconds it is not news any more */
/* A press on a button also saves what they had just typed in a field. That was said for a tenth of a second, and then came the sentence of the press itself: paying €450 seemed to cost €275 more. So both are said, the first sentence of each, and both lines are lit (alsoLit) */
let onTheWay = null, alsoLit = null; const first1 = (t) => t.match(/^.*?\.(?=\s|$)/)?.[0] || t; for (const k of ["pointerdown", "keydown"]) addEventListener(k, () => { onTheWay = null; }, true);
const say = (text, undo = true, gone = false, l = null) => { // l: the same in pieces, when a piece of it is a link
  if (text && leaving) { onTheWay = { text: first1(text), k: leaving, at: performance.now() }; alsoLit = leaving; } else if (text && undo && !gone && !l && onTheWay && performance.now() - onTheWay.at < 1500) { const name = onTheWay.text.match(/^[^:]+: /)?.[0], now = first1(text); text = `${onTheWay.text} ${name && now.startsWith(name) ? now.slice(name.length) : now}`; alsoLit = onTheWay.k; onTheWay = null; }
  clearTimeout(noteT); noteN++; UI.note = text ? { text, undo, gone, n: noteN, l } : null; if (!text) return;
  const off = () => { if (document.activeElement?.dataset.k === "redo") { noteT = setTimeout(off, 2000); return; } /* not while the keyboard stands on it */ const n = UI.note; if (!n) return; UI.note = null; if (!n.undo) noteN++; draw(n.undo ? { plain: true } : {}); }; noteT = setTimeout(off, 8000);
};
const do1 = (op, ...a) => { const t = Store.change(op, ...a); if (t) say(t); draw(); return t; };
const copyText = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const a = document.createElement("textarea"), had = document.activeElement; a.value = t; a.style.cssText = "position:fixed;left:-99px;top:0;opacity:0"; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} a.remove(); had?.focus?.({ preventScroll: true }); return ok;
};

/* ---------- presses, letters and keys ---------- */
const press = (does, el) => { const i = does.indexOf(":"), k = i < 0 ? does : does.slice(0, i), a = i < 0 ? [] : does.slice(i + 1).split("|"); if (!ACT[k]) return console.error("nothing is called " + k); ACT[k](...a, ...(a.length < 2 ? Array(2 - a.length) : []), el); };
Object.assign(ACT, {
  guests: () => NEXT.guests?.(), to: (part, id, el) => NEXT.to(part, id, el?.closest(".els") ? () => { UI.find = ""; UI.hit = 0; fill("find"); draw({ plain: true }); } : null),
  /* Move.back(was): the screen puts a light on what came back */ undo: () => { const was = Store.S; if (Store.undo()) say(Store.undone.match(/^.*?\.(?=\s|$)/)?.[0] || Store.undone, false, true); draw({ flat: true }); Move.back?.(was); if (!Store.canUndo && document.activeElement === document.body) (field("redo") || $("#body")).focus({ preventScroll: true }); }, redo: () => { const was = Store.S, t = Store.redo(); if (t) say(t); draw({ flat: true }); Move.back?.(was); },
  menu: () => { UI.menu = !UI.menu; draw({ plain: true }); }, nav: (l) => { if (l !== "Money") { say(`${l} is not part of this demo.`, false); draw(); } },
  load: (w) => afresh(w),
});
/* After a press, or a letter, something else can stand under a pointer that hasn't moved. It doesn't light up: nobody pointed at it. Only when the pointer has really moved does the page answer to it again.
   What they pressed keeps its light all that time (data-my-held), as long as it is still the same thing. It went dark under the pointer, as if it had let go */
let spot = [0, 0], hushAt = null; const AWAKE = [], hold = (e) => { for (const x of $$("[data-my-held]")) x.removeAttribute("data-my-held"); if (e) e.dataset.myHeld = e.dataset.do || ""; }, hush = () => { hushAt = spot; if (!document.documentElement.hasAttribute("data-hush")) for (const x of $$(":is(.list, .pane):hover")) x.dataset.myBar = ""; /* the bar of the list they are in stays with it */ document.documentElement.toggleAttribute("data-hush", true); };
AFTER.push(() => { const e = $("[data-my-held]"); if (e && (e.dataset.do || "") !== e.dataset.myHeld) hold(); });
addEventListener("pointermove", (e) => { spot = [e.clientX, e.clientY]; if (hushAt && Math.hypot(spot[0] - hushAt[0], spot[1] - hushAt[1]) > 4) { hushAt = null; document.documentElement.removeAttribute("data-hush"); for (const x of $$("[data-my-bar]")) x.removeAttribute("data-my-bar"); hold(); AWAKE.forEach((f) => f(e)); } }, { capture: true, passive: true });
/* held: what was under the pointer when it went down. In a list that is moving something else can be there when it goes up again, and then the browser says that nothing was pressed */
let held = null, finger = false; addEventListener("pointerdown", (e) => { finger = e.pointerType === "touch"; held = { e: e.target, x: e.clientX, y: e.clientY, b: meant(e.target)?.dataset.do, ends: e.pointerType === "touch" ? "mouseup" : "pointerup" }; }, true); // with a finger the browser says click a moment after pointerup, and right after mouseup
/* and when what they had typed gave it another place in the page while it was down, the browser says nothing at all. It counts all the same: what they pressed is what happens.
   SURE: what is done even when its button went away with what they had typed. A price typed, and then "Add a quote", which is only there as long as there is no price */
const SURE = new Set();
/* ELSE: where they are when the field they press is only words by then. The first part of its name, and the field that takes its place */
const ELSE = {};
/* tabs: are they using the keyboard? This is the one answer, and everything asks it. Yes until they press something with the mouse, as in Guests, and again from the next Tab, or the next step up or down. With a mouse in hand nobody looks for where the keyboard is, and a ring that jumps to another button looks like something to press.
   HOME: where the keyboard goes then, when what it pressed is gone. f(what was pressed, did the plan change, the element) gives the next one. It never ends up on nothing */
let tabs = true; addEventListener("keydown", (e) => { if (/^(Tab|ArrowUp|ArrowDown)$/.test(e.key)) tabs = true; }, true); addEventListener("pointerdown", () => { tabs = false; }, true);
const HOME = [], byKey = (does, el) => { const rev = Store.S.rev; press(does, el); if (tabs && document.activeElement === document.body) (HOME.map((f) => f(does, Store.S.rev !== rev, el)).find((e) => e && !e.disabled) || $("#body")).focus({ preventScroll: true }); };
for (const n of ["pointerup", "mouseup"]) addEventListener(n, (e) => { const h = held; if (!h?.b || h.ends !== n || e.button || Math.hypot(e.clientX - h.x, e.clientY - h.y) >= 14) return; setTimeout(() => { if (h.done || h !== held) return; const b = h.e.isConnected ? meant(h.e) : $(`[data-do="${CSS.escape(h.b)}"]`); if (b && !b.disabled) b.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: h.x, clientY: h.y })); else if (!b && SURE.has(kindOf(h.b))) { h.done = true; last = { at: e.timeStamp, any: e.timeStamp, does: h.b, x: h.x, y: h.y }; press(h.b, $("#body")); } }); }, true);
addEventListener("click", (e) => { if (held) held.done = true; if (e.detail) { spot = [e.clientX, e.clientY]; hold(e.target.closest?.(".btn, .row, .pay, .giver")); } hush(); }, true); addEventListener("keydown", (e) => { hold(); hush(); }, true);
/* the last press that counted: when, where, what for, and whether it was a key. any: the last one at all. walked: since then they have gone on by themselves, with Tab, an arrow or a letter */
let last = { at: -1e4, any: -1e4, does: "" }, walked = true; addEventListener("keydown", (e) => { if (!/^(Enter| |Shift|Control|Alt|Meta)$/.test(e.key)) walked = true; }, true); addEventListener("input", () => { walked = true; }, true);
const counts = (e, does, key) => { last = { at: e.timeStamp, any: e.timeStamp, does, x: key ? -99 : e.clientX, y: key ? -99 : e.clientY, key }; walked = false; }; const kindOf = (does) => (does || "").split(":")[0];
/* what a press is for. A field in a row is a field, and not the row */
const meant = (from) => { const at = from.closest?.("[data-do]"), f = from.closest?.("input, textarea, select, label"); return f && !f.dataset.do && at?.contains(f) ? null : at; }, isBox = (x) => (x.closest?.("label")?.control || x).type === "checkbox";
/* A second press in the same place was meant for what stood there before. After a payment the next one has come up under the pointer: nobody has read that in less than 700 ms. So it does nothing. It ticks no box either,
   and it takes no keyboard, which goes when the button goes down: after a double-click on Add a cost, what they typed went into Find.
     With the keyboard the place is wherever the page has put it: Enter twice on "no date yet" took today, and twice on a price left the one after it empty. From one price on to the next is only 350 ms: that is how a list is gone through
     data-again: it may be pressed again and again. Only the same thing, though: Undo twice is never Undo and then Redo
     A finger doesn't rest on the glass: what it comes down on after 300 ms they have looked for. The menu always answers, because it stands where the way back was. As in Guests */
const THROWS = /^(noForm|noQuote|noMoney)$/; /* these throw away what they typed, and there is no Undo for that: one that has come up under a pointer that rests waits longer */
const slip = (e, b, does = b?.dataset.do) => {
  const t = e.timeStamp, same = kindOf(does) === kindOf(last.does); if (e.detail || e.type === "pointerdown" ? Math.hypot(e.clientX - last.x, e.clientY - last.y) >= (finger ? 44 : 14) : !b || walked) return false; // a finger never comes down twice in quite the same place, so its place is larger, as in Guests
  const hand = e.detail || e.type === "pointerdown"; if (hand && does === "phMenu") return false; if (finger && hand) return !(b && "again" in b.dataset && same) && t - last.at < 300;
  return !(b && "again" in b.dataset && same) && (t - last.any < 350 || t - last.at < (THROWS.test(kindOf(does)) ? 1500 : 700) && (b ? does !== last.does && !(same && b.dataset.enter) : isBox(e.target)));
};
/* and what the first press has set off goes on, also when there is nothing in that place any more */
Move.slip = (e) => { const b = meant(e.target), mouse = e.type === "pointerdown"; return (mouse || e.key === "Enter" || e.key === " ") && (slip(e, b) || !b && e.timeStamp - last.at < (mouse && finger ? 300 : 700) && (mouse ? Math.hypot(e.clientX - last.x, e.clientY - last.y) < (finger ? 44 : 14) : !!last.key && !walked)); };
addEventListener("mousedown", (e) => { if (slip(e, meant(e.target))) e.preventDefault(); }, true);
addEventListener("click", (e) => {
  const from = e.detail && held?.e.isConnected && Math.hypot(e.clientX - held.x, e.clientY - held.y) < 14 ? held.e : e.target, b = meant(from), t = e.timeStamp, does = b?.dataset.do;
  if (slip(e, b)) { e.preventDefault(); last.any = t; return; } if (b) counts(e, does, !e.detail);
  if (UI.menu && !e.target.closest(".menu, [data-do=menu]")) { UI.menu = false; draw({ plain: true }); }
  if (b && !b.disabled) (e.detail ? press : byKey)(does, b);
});
/* Going to another window is not leaving the field, and coming back is not going into it: it keeps the keyboard all that time. The browser says the same words for it, so those stop here.
   They didn't, and then a price half typed was saved when somebody went to look the other half up. Closing the page is leaving it */
let away = null; addEventListener("focusout", (e) => { if (document.activeElement !== e.target) return; away = e.target; e.stopImmediatePropagation(); }, true);
addEventListener("focusin", (e) => { const back = away === e.target; away = null; if (back) e.stopImmediatePropagation(); }, true); addEventListener("pagehide", () => document.activeElement?.blur?.());
/* What stood in the field they are in, before they typed. As long as it says something else those are their letters: Ctrl+Z takes them back first, and the browser sees to that. Only then goes the last thing they did.
   Out of the field and into it again, what isn't saved yet is still theirs, letter by letter */
let stood = "", lettersGone = null; const trails = new WeakMap(), untyped = (t) => { stood = t?.value ?? ""; lettersGone = null; if (t) trails.delete(t); }, typedIn = new WeakMap(); addEventListener("focusout", (e) => typedIn.set(e.target, { stood, said: e.target.value }), true);
addEventListener("focusin", (e) => { const t = e.target, o = typedIn.get(t), l = trails.get(t); untyped(t); if (o && o.said === t.value && (!t.dataset?.leave || t.value !== t.defaultValue)) { stood = o.stood; if (l) trails.set(t, l); } }, true);
/* trail: everything that has stood in a field since the page last filled it, letter by letter. As long as that is more than one thing it is about their letters, also when they have just thrown out all of them by hand and it looks as it did.
   orPlan: the browser gives several letters back at once, and never says when it has none left. Then nothing comes, and it is about the plan after all */
const trail = (t) => { let l = trails.get(t); if (!l || l.at(-1) !== t.value) trails.set(t, l = [t.value]); return l; }; addEventListener("beforeinput", (e) => { if (typeof e.target.value === "string") trail(e.target); }, true);
addEventListener("input", (e) => { const t = e.target, l = trails.get(t); if (!l) return; if (e.inputType !== "historyUndo") { l.push(t.value); if (l.length > 400) l.splice(1, 1); return; } const i = l.lastIndexOf(t.value, l.length - 2); if (i < 0) trails.set(t, [t.value]); else l.length = i + 1; }, true);
const orPlan = (t, go) => { let took = false; const f = (e) => { took ||= e.inputType === "historyUndo"; }; t.addEventListener("input", f); setTimeout(() => { t.removeEventListener("input", f); if (!took && document.activeElement === t) { trails.delete(t); go(); } }, 40); };
addEventListener("input", (e) => { const t = e.target, k = t.dataset?.type; lettersGone = e.inputType === "historyUndo" ? t : null; if (k) TYPE[k]?.(t.type === "checkbox" ? t.checked : t.value, t); });
addEventListener("change", (e) => { const t = e.target; if (t.nodeName === "SELECT" && t.dataset.pick) press(t.dataset.pick + (t.dataset.pick.includes(":") ? "|" : ":") + t.value, t); });
/* Leaving a field saves it. leaving: they are on their way to somewhere else, so nothing that comes of it takes the keyboard or opens something. It did, and then the price they typed next became the number of guests.
   A button that uses what stands in the field (data-stay) is still a part of it: on to that with Tab nothing is saved yet, and from there to somewhere else it is */
let leaving = "", waits = null; const leave = (t) => { if (!t.isConnected || t.value === t.defaultValue) return; leaving = t.closest(".row, .bill")?.dataset.k || t.closest(".giv")?.dataset.k || (UI.open ? "r-" + UI.open : "-"); try { press(t.dataset.leave, t); } finally { leaving = ""; } };
addEventListener("focusout", (e) => { if (drawing) return; const t = e.target, to = e.relatedTarget, on = !!to?.closest?.("[data-stay]"), f = waits; if (t.dataset?.leave) { if (on) waits = t; else leave(t); } else if (f && t.closest?.("[data-stay]") && !on) { waits = null; if (to !== f) leave(f); }
  /* what comes next with Tab went away with what they typed: then they are at the price of that row, and not on nothing. And a field they pressed that is something else by now, such as the price in the list when it is one for each person: then they are at what stands there */
  if (to && !to.isConnected) { const row = tabbed && t.closest?.(".row"), k = !tabbed && to.dataset?.k; setTimeout(() => { if (document.activeElement === document.body) (row?.isConnected && $(".pr", row) || k && ($(`#root [data-k="${CSS.escape(k)}"]`) || $(`#root [data-k="${ELSE[k.split("-")[0]]}"]`)) || $("#body")).focus({ preventScroll: true }); }); } });
let tabbed = false; addEventListener("keydown", (e) => { tabbed = e.key === "Tab"; }, true); addEventListener("pointerdown", () => { tabbed = false; }, true);
addEventListener("keydown", (e) => {
  const t = e.target, key = e.key.toLowerCase(), field = !!t.matches?.("input:not([type=checkbox]), textarea, select");
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
    const again = key === "y" || e.shiftKey, row = t.closest?.(".row"), k = t.dataset?.k, go = () => { lettersGone = null; ACT[again ? "redo" : "undo"](); if (!t.isConnected && document.activeElement === document.body) (row?.isConnected && $(".pr", row) || k && $(`#root [data-k="${CSS.escape(k)}"]`) || $("#body")).focus({ preventScroll: true }); /* the same place, with another field in it: they are still there */ };
    if (field && (again ? t.value !== stood || lettersGone === t : trail(t).length > 1)) return again || e.repeat || orPlan(t, go); e.preventDefault(); if (!e.repeat) go(); return; // held down it takes back their letters, and of the plan one step: nobody can follow thirty in a second
  }
  if ((field || isBox(t)) && key === "enter" && t.dataset.enter && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (slip(e, t, t.dataset.enter)) { last.any = e.timeStamp; return; } counts(e, t.dataset.enter, true); byKey(t.dataset.enter, t); return; }
  if (field && key === "escape" && t.dataset.esc) { e.preventDefault(); byKey(t.dataset.esc, t); return; }
  if (key === "escape" && UI.menu) { UI.menu = false; draw({ plain: true }); return; }
  /* at a figure that rests (data-my-rest) they are not typing: from one in the list Up and Down go from line to line, as they do from its name. In the card they do nothing, as before */
  const rests = field && t.matches("[data-my-rest]") && /^arrow(up|down)$/.test(key); if (rests) e.preventDefault(); if (field && !(rests && t.closest(".list"))) return; for (const f of KEYS) if (f(e, key)) { e.preventDefault(); return; }
});
let sizeT = 0; addEventListener("resize", () => { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(() => { land(); draw({ plain: true }); }); });
/* away: another wedding, picked in Guests or in Seating. Without words of its own, what stands beside Undo is the last thing they did, wherever that was. An answer from a phone is said, and has no Undo */
Store.on((S, why) => { if (!drawn) return; if (why.away) return anew(); if (why.kind !== "other") return; const h = NEXT.heard(why); if (h) say(h.last ? h.line[0].text || Store.said : h.line.map((x) => x.text).join(" "), h.last, false, h.line); else say(why.text || null, why.op !== "send"); draw(); Move.here?.(NEXT.missed()); });
/* a field, by its data-k: put words in it even while they are typing there, or put the cursor in it, with everything selected when all is true */
const field = (k) => $(`[data-k="${CSS.escape(k)}"]`), fill = (k, v = "") => { const f = field(k); if (!f) return; f.value = v; if (f === document.activeElement) untyped(f); }, focusOn = (k, all) => { if (leaving) return; const f = field(k); f?.focus({ preventScroll: true }); if (all) f?.select?.(); };
/* a wedding from its beginning, and the page with it: nothing open, nothing looked for or half typed, everything at the top */
let ui0 = "{}"; const anew = (load) => { document.activeElement?.blur?.(); for (const k in UI) delete UI[k]; Object.assign(UI, JSON.parse(ui0)); load?.(); if (Store.name === "short") UI.side = "who"; /* what "Money still to come" is there to show stands in the budget column */ say(null); fill("find"); fill("add"); draw({ plain: true }); $$("[data-scroll]").forEach((e) => { e.scrollTop = 0; }); }, afresh = (w) => anew(() => Store.load(w));
/* the window opens. Every part has been read by then. A scene starts from the beginning: Mara and Finn's wedding, and UI as it was when the page opened (so keep only plain words, numbers and lists in it) */
const START = () => {
  const w = Q.get("w"); ui0 = JSON.stringify(UI); Store.start(w); draw(); document.fonts.ready.then(() => { draw({ plain: true }); setTimeout(warm, 1000); });
  window.__scenes = SCENES.map((s) => s[0]);
  window.__scene = async (n) => { afresh("mara"); await SCENES[n][1](); land(); draw({ plain: true }); };
};
