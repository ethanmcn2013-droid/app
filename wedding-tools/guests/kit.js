/* ===== the window and the loop =====
   What every screen gets for nothing: the app's window, drawing, presses, typing, keys, undo, the line that says what happened, copying.
     VIEW(S)                        gives everything inside the window as text. It is drawn again after every change and every press
     ACT.<name> = (a, b, el) => {}  what data-do="<name>:a|b" does.   act("open", h.id) writes that attribute
     TYPE.<name> = (value, el)      every letter in a field with data-type="<name>".  data-enter="<name>:a" what Enter in it does (Shift+Enter makes a new line in a textarea),
                                    data-esc="<name>:a" what Escape in it does,  data-leave="<name>:a" when they leave it after changing it
     KEYS.push((e, key) => true)    a key nobody is typing with. true: it was yours
     do1(op, ...)                   one change to the plan (CHANGE in changes.js), draws it, and says it beside Undo.  do0: the same without drawing
     draw()                         draws again. What has a data-k stays the same element, so a field keeps its cursor. What has a data-fly="name" glides to its new place,
                                    a number with data-swap="name" turns over (see motion.js)
     say(text)                      what just happened, beside Undo in the title row. It stays until the next change.  say(text, false) when Undo has nothing to do with it: then it goes by itself
     data-leave, data-stay          what leaving a field does, and what is a part of it. See further down
     BEFORE.push((S, why) => {})    after a change to the plan, also one from another device, and before it is drawn
     fill("add", "")                words in a field, also while they are typing in it.  focusOn("add") puts the cursor there
     SCENES.push(["name", () => {}])  a state to take a picture of. It starts from the beginning each time
   A part that scrolls has data-scroll. */
const ICO = {
  home: '<path d="M3 7.5 8 3.5l5 4V13H9.5v-3h-3v3H3z"/>', analytics: '<path d="M4 13V9M8 13V4M12 13V7"/>', files: '<path d="M4.5 2.5h5l2.5 2.5v8.5h-7.5z"/><path d="M9.5 2.5V5H12"/>', projects: '<path d="M2.5 4.5h4l1.2 1.3h5.8v7h-11z"/>', tasks: '<rect x="3" y="3" width="10" height="10" rx="2"/><path d="m5.8 8 1.6 1.6 3-3.2"/>', timeline: '<path d="M3 4.5h6M5 8h8M3 11.5h5"/>', guests: '<circle cx="6" cy="6" r="2.2"/><path d="M2.5 13c.4-2.2 1.8-3.3 3.5-3.3s3.1 1.1 3.5 3.3"/><circle cx="11" cy="6.5" r="1.7"/><path d="M10.6 9.8c1.6 0 2.6 1 2.9 3"/>', money: '<rect x="2.5" y="4" width="11" height="8.5" rx="1.6"/><path d="M2.5 6.8h11"/><circle cx="10.6" cy="9.6" r=".6"/>', seating: '<circle cx="8" cy="8" r="2.6"/><circle cx="8" cy="2.6" r=".9"/><circle cx="8" cy="13.4" r=".9"/><circle cx="2.6" cy="8" r=".9"/><circle cx="13.4" cy="8" r=".9"/>',
  swap: '<path d="M3 5.5h9M9.5 3 12 5.5 9.5 8M13 10.5H4M6.5 8 4 10.5 6.5 13"/>', search: '<circle cx="7" cy="7" r="4"/><path d="m10 10 3 3"/>', grid: '<rect x="3" y="3" width="4" height="4" rx="1"/><rect x="9" y="3" width="4" height="4" rx="1"/><rect x="3" y="9" width="4" height="4" rx="1"/><rect x="9" y="9" width="4" height="4" rx="1"/>', plus: '<path d="M8 3.5v9M3.5 8h9"/>', undo: '<path d="M6 3.5 3 6.5l3 3"/><path d="M3 6.5h6.2a3.3 3.3 0 0 1 0 6.6H7"/>', redo: '<path d="m10 3.5 3 3-3 3"/><path d="M13 6.5H6.8a3.3 3.3 0 0 0 0 6.6H9"/>', back: '<path d="M9.5 3.5 5 8l4.5 4.5"/>', right: '<path d="M6.5 3.5 11 8l-4.5 4.5"/>', down: '<path d="m3.5 6 4.5 4.5L12.5 6"/>', up: '<path d="m3.5 10 4.5-4.5 4.5 4.5"/>',
  tick: '<path d="m3.5 8.4 3 3 6-6.6"/>', cross: '<path d="m4.5 4.5 7 7M11.5 4.5l-7 7"/>', copy: '<rect x="5.5" y="5.5" width="7.5" height="7.5" rx="1.5"/><path d="M10.5 5.5V4.4A1.4 1.4 0 0 0 9.1 3H4.4A1.4 1.4 0 0 0 3 4.4v4.7a1.4 1.4 0 0 0 1.4 1.4h1.1"/>', more: '<circle cx="3.6" cy="8" r=".7"/><circle cx="8" cy="8" r=".7"/><circle cx="12.4" cy="8" r=".7"/>', pen: '<path d="m3 13 .7-2.8 7-7a1.2 1.2 0 0 1 1.7 0l.4.4a1.2 1.2 0 0 1 0 1.7l-7 7z"/>', bin: '<path d="M3.5 4.5h9M6.5 4.5V3h3v1.5M4.7 4.5l.6 8.5h5.4l.6-8.5"/>', link: '<path d="M6.8 9.2a2.4 2.4 0 0 0 3.4 0l2-2a2.4 2.4 0 0 0-3.4-3.4l-.8.8M9.2 6.8a2.4 2.4 0 0 0-3.4 0l-2 2a2.4 2.4 0 0 0 3.4 3.4l.8-.8"/>', eye: '<path d="M1.8 8S4 3.8 8 3.8 14.2 8 14.2 8 12 12.2 8 12.2 1.8 8 1.8 8z"/><circle cx="8" cy="8" r="1.8"/>', print: '<path d="M4.5 6V2.8h7V6M4.5 11.5H3A1 1 0 0 1 2 10.500V7a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v3.500a1 1 0 0 1-1 1h-1.500"/><path d="M4.500 9.500h7v3.700h-7z"/>', user: '<circle cx="8" cy="5.600" r="2.500"/><path d="M3.500 13.200c.500-2.600 2.300-3.900 4.500-3.900s4 1.300 4.500 3.900"/>', note: '<path d="M3 3.500h10v7l-2.500 2.500H3z"/><path d="M5.500 6.500h5M5.500 9h3"/>', moon: '<path d="M12.800 9.600A5.200 5.200 0 0 1 6.400 3.200a5.200 5.200 0 1 0 6.400 6.400z"/>',
};
const ico = (k) => `<svg class="ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;

const UI = { note: null, done: null, menu: false }, ACT = {}, TYPE = {}, KEYS = [], SCENES = [], BEFORE = [];
/* byKeys: the last thing they did was with the keyboard. Typing is that too, so it says nothing about who they are.
   byTab: are they using the keyboard? This is the one answer, and everything asks it. They go round with Tab, or have pressed a button or a line with a key, or have the page read to them, and haven't touched the mouse since. Only for them does the keyboard go on by itself after Enter or Escape: to everybody else the white box round Change looks like the next thing to press */
let byKeys = false, byTab = true;
addEventListener("keydown", (e) => { byKeys = true; if (e.key === "Tab" || /^(Enter| |ArrowUp|ArrowDown)$/.test(e.key) && e.target.matches?.("button")) byTab = true; }, true); addEventListener("pointerdown", () => { byKeys = byTab = false; }, true);
const act = (name, ...a) => ` data-do="${esc(name + (a.length ? ":" + a.join("|") : ""))}"`;
/* btn("Copy message", "copy:h3", { icon: "copy", cls: "pri", off: false, key: "Enter", label: "what is read aloud" }) */
const btn = (label, does, o = {}) => `<button type="button" class="btn ${o.cls || ""}" data-k="${esc(o.k || does)}" data-do="${esc(does)}"${o.off ? " disabled" : ""}${o.label ? ` aria-label="${esc(o.label)}"` : ""}>${o.icon ? ico(o.icon) : ""}<span>${o.html || esc(label)}</span>${o.key ? `<kbd aria-hidden="true">${o.key}</kbd>` : ""}</button>`;
const count = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
/* "today", "yesterday", "on Tuesday", "on 8 June" */
const whenOn = (S, iso) => { const n = daysTo(iso, S.today); return n < 1 ? "today" : n < 2 ? "yesterday" : n < 7 ? "on " + weekday(iso) : "on " + dayText(iso, S); };

/* ---------- the window: the same one Money and Seating have ---------- */
const nav = (k, l) => `<button type="button" class="nv" data-k="nav-${k}"${k === "guests" ? ' aria-current="page"' : /^(guests|money|seating)$/.test(k) ? "" : ' tabindex="-1"'}${{ guests: ' aria-keyshortcuts="Alt+1"', money: ' aria-keyshortcuts="Alt+2"', seating: ' aria-keyshortcuts="Alt+3"' }[k] || ""} data-do="nav:${l}" title="${l}">${ico(k)}<span class="wd">${l}</span></button>`;
const logo = `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="9" fill="none" stroke="var(--indigo-mark)" stroke-width="2.2"/><circle cx="11" cy="11" r="3.6" fill="var(--indigo-mark)"/></svg>`;
const MENU = CORE.weddings; // the same in all three. The other samples in weddings.js open with ?w= in the address
/* the demo's own guest. Whoever has waited longest answers on their page, when the menu has shut and they are looking at the list again. Every third one can't come */
const SAID = [["yes", "Can't wait to see you both."], ["yes", "Counting the days."], ["no", "So sorry to miss it. Have a lovely day."]]; let said1 = 0;
const menuEl = () => !UI.menu ? "" : `<div class="menu" data-k="menu" role="dialog" aria-label="Demo weddings">${facts(Store.S).waiting ? `<button type="button" class="in1" data-k="in1" data-do="comeIn"><b>Let a reply come in</b><span>As if somebody had just answered on their own page</span></button>` : ""}<p>This is a demo, and the people in it are invented. The wedding you pick starts from the beginning.</p>${MENU.map(([k, l]) => `<button type="button" data-k="load-${k}" data-do="load:${k}"${Store.name === k ? ' aria-current="true"' : ""}>${esc(l)}</button>`).join("")}</div>`;
/* Guests, and in plain words where and when: The Orchard, 79 days to go (whenEl, in day.js). What has just happened stands beside Undo, and Undo ends where the list ends. side: what stands over the column on the right */
const titleRow = (S, side = "") => `<div class="titlerow" data-k="titlerow">${isPhone() ? NARROW.menu : ""}<div class="tl" data-k="tl"><div class="who" data-k="who"><h1>Guests</h1>${whenEl(S)}</div>${noteEl()}${undoEl()}</div><div class="tr" data-k="side">${side}</div></div>`;
/* Undo never stands there alone: beside it are the words of what it takes back, white for eight seconds after it was done, wherever they are by then, and quieter from then on (old). Something that came from outside is said for a while without it.
   After Undo they are crossed out, and for as long Redo stands there as well. Undo keeps its name and its place, so that a second press goes one further back. When those words go, older ones don't come up in their place: they looked like something that had just happened */
const noteEl = () => { const n = UI.note || UI.done, l = byUndo(), t = l.map((x) => plain(x.gone || x.text) + (x.then || "")).join(" "); return `<div class="said${t.length > 62 ? " long" : ""}" data-k="note" role="status" aria-live="polite"><span data-k="n" data-swap="note"${t && (!n || n.old) && !CORE.shut().length ? ' class="old"' : ""}>${n?.gone ? `Undone. <s>${words(t)}</s>` : l.map((x, i) => (x.gone ? `Undone. <s>${words(x.gone)}</s>` : x.to ? `<button type="button" class="lnk" data-k="to${i}-${esc(x.to.id)}"${act("to", x.to.part, x.to.id)}>${words(x.text)}</button>` : x.way ? `<span class="bit"><a class="lnk" href="${esc(x.way)}">${esc(x.text)}</a>${esc(x.then || "")}</span>` : l.length > 1 ? `<span class="bit">${words(x.text)}</span>` : words(x.text))).join(" ")}</span></div>`; }; // two sentences break between them. Each has a name of its own: both can lead to the same table, and with one name the second took the place of the first as soon as anything was drawn again
/* What this tool knows of the other two, once all three are in one page (frame/joint-guests.js). Alone it knows nothing of them
     line()       what stands beside Undo, in pieces (core/line.js): what was done, and what followed from it.   heard(why)   what to say when something came from elsewhere.   to(part, id)   goes to that one thing in another tool */
let NEXT = { line: () => [], heard: () => null, to: () => {}, find: () => [], sits: () => null };
let ONE = (l) => l; /* how many of the things that followed from it stand there: at a computer only the first (tabs.js) */ const byUndo = () => { if (UI.note) return UI.note.l || [{ text: UI.note.text }]; const [did, ...rest] = ONE.none?.() ? [] /* there is something else to say, so what followed in the other two tools isn't worked out */ : NEXT.line(), t = UI.done?.text || !Store.canRedo && Store.canUndo; return t ? [{ text: t, to: did?.to }, ...ONE(rest)] : CORE.shut(); };
const stepBtn = (k, what) => { const at = k === "undo" ? Store.undoIn : Store.redoIn, l = `${k === "undo" ? "Undo" : "Redo"}${at ? ` in ${at}` : ""}`, t = esc(`${l}: ${plain(what)}`); return `<button type="button" class="undo1" data-k="${k}" data-do="${k}" data-again aria-label="${t}" title="${t}">${ico(k)}<b>${l}</b></button>`; };
const undoEl = () => { const n = UI.note, redo = n?.gone && Store.canRedo, can = (!n || n.gone) && Store.canUndo; if (!isPhone()) return redo ? (can ? stepBtn("undo", can) : "") + stepBtn("redo", redo) : can ? stepBtn("undo", can) : ""; /* at a computer the last one, at the edge of the page, always takes back what has just happened: Undo, and after it Redo in the same place. A second press right away is part of the first (slip), and one more step back stands before it */ return `${redo ? stepBtn("redo", redo) : ""}${can ? stepBtn("undo", can) : redo ? `<span class="undo1 none1" data-k="undo0" aria-hidden="true">${ico("undo")}<b>Undo</b></span>` : ""}`; }; // Undo keeps its place, also empty: a second press on it to be sure brought back what they wanted gone
/* the first sentence of what was said, for Undo to cross out. A full stop inside a name is not the end of one */
const first1 = (t) => { let d = 0; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === "\u2066" || c === "\u2068") d++; else if (c === "\u2069") d--; else if (c === "." && !d && (i + 1 === t.length || t[i + 1] === " ")) return t.slice(0, i + 1); } return t; };
/* A phone, or a tablet held upright: as wide as Seating says. How the page is laid out there stands in phone.js and phone.css.  page(paint): a page comes in over the list, or goes back. True when that has drawn it */
const isPhone = () => innerWidth <= 900, inPages = () => isPhone(), /* a phone, and a tablet held upright: what is opened is a page over the list */ NARROW = { menu: "", unfind: "", cover: "", down: [], far: false, top: () => "", page: () => false, hidden: () => false };
const windowEl = (S) => {
  return `<div class="app" data-k="app"><div class="panel" data-k="panel"><div class="content" id="body" data-k="content">${VIEW(S)}</div></div></div>`;
};

/* ---------- drawing ---------- */
let drawn = false; const AT_START0 = [];
/* another page than the app's window, for whoever has one: the page a guest opens. It gives null when it is not its turn */
let OTHER = () => null;
/* a field that the drawing takes away says that somebody left it. Nobody did: whoever took it away has seen to what was in it, and a drawing inside a drawing would tear the page */
let painting = false; const paint = () => { painting = true; try { morph($("#root"), OTHER(Store.S) ?? windowEl(Store.S)); } finally { painting = false; } AFTER.forEach((f) => f(Store.S)); };
const AFTER = []; // f(S) after every drawing
/* plain: nothing glides, for typing and for things that only show or hide.   whole: "left": that part becomes another one altogether, so it goes and comes as one */
const draw = (o = {}) => { const whole = Move.wholeNow?.() || o.whole || Move.whole || ""; Move.whole = ""; if (drawn && NARROW.page(paint)) return; if (!drawn || o.plain || still()) paint(); else carry(paint, { whole }); drawn = true; };
/* when the last thing was done, in whichever tool that was: the core writes it on the step (when, in core/store.js) */
let noteT = 0, noteN = 0; const LIT = 8000, doneAt = () => CORE.core?.back.findLast((h) => !h.quiet)?.when || 0;
/* undo: it is what Undo takes back. gone: it has just been taken back. After eight seconds it is not news any more */
const say = (text, undo = true, gone = false, l = null, at = 0) => { // l: the same in pieces, when a piece of it is a link.  at: when it was done, if that wasn't just now
  clearTimeout(noteT); const left = at ? at + LIT - Date.now() : LIT, n = text ? { text, n: ++noteN, gone, l, old: left <= 0 } : null; if (UI.done) UI.done.old = true;
  if (undo) { UI.done = n; UI.note = null; if (left > 0 && n) noteT = setTimeout(() => { n.old = true; draw({ plain: true }); }, left); return; }
  UI.note = n; const off = () => { if (document.activeElement?.dataset.k === "redo") noteT = setTimeout(off, 2000); else { UI.note = null; draw(); } }; if (n) noteT = setTimeout(off, gone ? 5000 : 8000); }; // not while the keyboard stands on it
/* two moments that only come once: the first yes of all, and the last reply */
const moment = (P, S) => { const a = facts(P), b = facts(S), open = (f) => f.waiting + f.notInvited; return !a.yes && b.yes ? " Your first yes." : open(a) && !open(b) && b.guests >= a.guests ? " That's everybody." : ""; };
const do0 = (op, ...a) => { const P = Store.S, t = Store.change(op, ...a); if (t) say(t + (/^(reply|replyAll)$/.test(op) ? moment(P, Store.S) : "")); return t; }, do1 = (op, ...a) => { const t = do0(op, ...a); draw(); return t; }; // do0: without drawing, for whoever has more to change first
const copyText = async (t) => {
  try { await navigator.clipboard.writeText(t); return true; } catch {}
  const a = document.createElement("textarea"), had = document.activeElement; a.value = t; a.style.cssText = "position:fixed;left:-99px;top:0;opacity:0"; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand("copy"); } catch {} a.remove(); had?.focus?.({ preventScroll: true }); return ok;
};

/* ---------- presses, letters and keys ---------- */
const press = (does, el) => { const i = does.indexOf(":"), k = i < 0 ? does : does.slice(0, i), a = i < 0 ? [] : does.slice(i + 1).split("|"); if (!ACT[k]) return console.error("nothing is called " + k); ACT[k](...a, ...(a.length < 2 ? Array(2 - a.length) : []), el); };
Object.assign(ACT, {
  undo: () => { const t = Store.undo(); if (t) { say(null); say(first1(t), false, true); } draw(); if (!Store.canUndo && document.activeElement === document.body) field("redo")?.focus({ preventScroll: true }); }, redo: () => { const t = Store.redo(); if (t) say(t); draw(); },
  to: (part, id, ...a) => { const el = a.pop(); NEXT.to(part, id, el?.closest(".els") ? unfound : null, a[0]); }, menu: () => { UI.menu = !UI.menu; draw({ plain: true }); }, nav: (l) => { if (l !== "Guests") { say(`${l} is not part of this demo.`, false); draw(); } },
  comeIn: () => { UI.menu = false; draw({ plain: true }); const e = field("lst"); if (e) glide(e, 0); setTimeout(() => { const l = inOrder("waiting", partsIn(Store.S, "waiting")).filter((x) => !x.done), x = l.find((x) => x.h.id !== UI.open) || l[0], [v, note] = SAID[said1++ % SAID.length]; if (x) Store.arrived(x.h.id, { answers: Object.fromEntries(x.ps.map((p) => [p.id, v])), note }); }, 600); },
  load: (w) => { afresh(); Store.load(w); anew(); },
});
/* After a press, or a letter, something else can stand under a pointer that hasn't moved. It doesn't light up: nobody pointed at it. Only when the pointer has really moved does the page answer to it again (data-hush).
   What was lit already and is still the same thing stays lit (data-my-warm): a press that changes nothing puts nothing out, neither the line under the pointer nor the bar of its list. glow: what that is, and what a press on it did then. A bar that had nothing to scroll wasn't there */
let spot = [0, 0], hushAt = null, finger = false; const glow = new Map(), hush = () => {
  if (!hushAt && !finger) for (let e = document.elementFromPoint(...spot); e && e !== document.documentElement; e = e.parentElement) if (!("scroll" in e.dataset) || e.scrollHeight > e.clientHeight + 1) { glow.set(e, e.dataset.do || ""); e.toggleAttribute("data-my-warm", true); }
  hushAt = spot; document.documentElement.toggleAttribute("data-hush", true);
}, cooled = (all) => { for (const [e, does] of glow) if (all || !e.isConnected || (e.dataset.do || "") !== does) { e.removeAttribute("data-my-warm"); glow.delete(e); } }; AFTER.push(() => cooled());
addEventListener("pointermove", (e) => { spot = [e.clientX, e.clientY]; if (hushAt && Math.hypot(spot[0] - hushAt[0], spot[1] - hushAt[1]) > 4) { hushAt = null; document.documentElement.removeAttribute("data-hush"); cooled(true); } }, { capture: true, passive: true });
/* held: what was under the pointer when it went down, and what it was for then. That is what they read, so that is what happens, whatever has become of it when the pointer comes up. What they had typed is saved in between, or a reply comes in,
   and then the same button is for somebody else: an allergy typed for Eoghan, then Vegetarian, and Ailbhe was the vegetarian. In a list that moves something else can be there by then. Or the button has gone, and then the browser says that nothing was pressed */
let held = null; const far = (e, o, by = 14) => Math.hypot(e.clientX - o.x, e.clientY - o.y) >= by;
addEventListener("pointerdown", (e) => { spot = [e.clientX, e.clientY]; finger = e.pointerType === "touch"; const at = (q) => e.target.closest?.(q) || null, b = at("[data-do]"); held = { b, does: b?.dataset.do, field: at("input, textarea, select, label"), x: e.clientX, y: e.clientY }; hush(); }, true); addEventListener("keydown", hush, true);
addEventListener("pointerup", (e) => { const h = held; if (!h?.b || e.pointerType !== "mouse" || e.button || far(e, h)) return; const now = () => pressed({ timeStamp: e.timeStamp, detail: 1, clientX: h.x, clientY: h.y, target: h.b, preventDefault() {} }, h.b, h.does); if (h.run) { h.done = h.sent = true; now(); return; } /* one of several quick answers: the next one can be there before the browser has said anything */ setTimeout(() => { if (!h.done && h === held) now(); }); }, true); // with a finger the browser says it later, and always
addEventListener("click", () => { if (held) held.done = true; }, true);
/* the last press that counted: when, where, and what for. any: the last one at all. walked: since then they have gone on to something else themselves, with Tab or with a letter */
let last = { at: -1e4, any: -1e4, does: "", next: false, x: -99, y: -99 }, walked = true; addEventListener("keydown", (e) => { if (!/^(Enter| |Shift|Control|Alt|Meta)$/.test(e.key)) walked = true; }, true); addEventListener("input", () => { walked = true; }, true);
/* A second press in the same place was meant for what stood there before. After an answer the next line has moved up under the pointer, and after "I've sent it" the next family's code is there: nobody has read that in less than 700 ms.
   It doesn't count, it ticks nothing (Holly was a child after a double-click on "something they need"), and it doesn't take the keyboard either: a double-click on Change would shut the field that the first press opened, and after one on Add guests the names would go into Find.
   A finger never comes down twice in quite the same place, so for a finger the place is larger. And it doesn't rest on the glass: what it comes down on after 300 ms they have looked for. The menu always answers: it stands where the way back was, and who went back and wanted the menu got nothing.
   With the keyboard the place is wherever the page has put it: Enter twice on "I've sent it" was two families, and twice on Add guests added what still stood in the field.
     data-again   each press counts, however quick, as long as it is the same thing: the arrows of the calendar
     data-next    the same question about the next of them comes up in the same place, and is answered as quickly. Only a double-click is one press. It has to be the same question: the first time it comes up nobody has read it yet
                  a number in it: how many ms a double-click takes there. Nobody double-clicks with Enter, so with the keyboard it is less */
const box = (x) => (x.closest?.("label")?.control || x).type === "checkbox", slip = (e, b, does = b?.dataset.do) => {
  const t = e.timeStamp; if (e.detail && held?.run !== undefined) return !held.run; /* one of several answers in the same place, and tabs.js has counted them */ if (e.detail ? far(e, last, finger ? 44 : 14) : !b || walked) return false; if (b && "again" in b.dataset && does === last.does) return false; if (e.detail && does === "phMenu") return false; if (finger && e.detail) return t - last.at < 300;
  return last.next && b && "next" in b.dataset ? t - last.at < (+b.dataset.next ? (e.detail ? +b.dataset.next : 120) : 350) : t - last.any < 350 || t - last.at < 700 && (b ? does !== last.does : box(e.target));
};
addEventListener("mousedown", (e) => { if (slip(e, e.target.closest?.("[data-do]"))) e.preventDefault(); }, true);
const counts = (e, does, b) => { last = { at: e.timeStamp, any: e.timeStamp, does, next: !!b && "next" in b.dataset, x: e.detail ? e.clientX : -99, y: e.detail ? e.clientY : -99 }; walked = false; };
const pressed = (e, b, does) => {
  if (slip(e, b, does)) { e.preventDefault(); last.any = e.timeStamp; return; } if (b) counts(e, does, b);
  if (UI.menu && !e.target.closest(".menu, [data-do=menu]") || UI.date && !e.target.closest(".cal, .dw, .ph-cover")) { UI.menu = false; UI.date = null; draw({ plain: true }); }
  if (b && !b.disabled) try { press(does, b); } catch (x) { if (b.isConnected) throw x; } // whoever it was about has just been taken off the list somewhere else
};
addEventListener("click", (e) => { const h = held; if (h?.sent && e.detail) return; const mine = h?.b && e.detail && !far(e, h), b = mine ? h.b : e.target.closest("[data-do]"); pressed(e, b, mine ? h.does : b?.dataset.do); });
/* Going to another window is not leaving the field, and coming back is not going into it: it keeps the keyboard all that time. The browser says the same words for it, so those stop here. Otherwise half a phone number is saved when somebody goes to look the other half up.
   Closing the page is leaving it */
let away = null; addEventListener("focusout", (e) => { if (document.activeElement !== e.target) return; away = e.target; e.stopImmediatePropagation(); }, true);
addEventListener("focusin", (e) => { const back = away === e.target; away = null; if (back) e.stopImmediatePropagation(); }, true); addEventListener("pagehide", () => document.activeElement?.blur?.());
/* What has stood in a field since the page last filled it, letter by letter. As long as that is more than one thing, Ctrl+Z is about their letters and the browser sees to it, also when they have just thrown out all of them. Only then goes the last thing they did to the plan */
const trails = new WeakMap(), trail = (t) => { let l = trails.get(t); if (!l || l.at(-1) !== t.value) trails.set(t, l = [t.value]); return l; }; addEventListener("beforeinput", (e) => { if (typeof e.target.value === "string") trail(e.target); }, true);
addEventListener("input", (e) => { const t = e.target, l = trails.get(t); if (!l) return; if (e.inputType !== "historyUndo") { l.push(t.value); if (l.length > 400) l.splice(1, 1); return; } const i = l.lastIndexOf(t.value, l.length - 2); if (i < 0) trails.set(t, [t.value]); else l.length = i + 1; }, true);
/* the last thing they did. When the field they are in goes back with it, they are at the question it came from */
const goBack = (t, again) => { ACT[again ? "redo" : "undo"](); if (byTab && !t.isConnected) focusFirst(); };
/* The browser takes several letters back at once, and doesn't say how often it can. When it had none left it says nothing, and then it is about the plan after all */
const orPlan = (t) => { let took = false; const f = (e) => { took ||= e.inputType === "historyUndo"; }; t.addEventListener("input", f); setTimeout(() => { t.removeEventListener("input", f); if (took || document.activeElement !== t) return; trails.set(t, [t.value]); if (!UI.reply) goBack(t); }, 40); };
let lettersGone = null; // the field whose letters Ctrl and Z has just taken back, so that Ctrl and Y can bring them again
addEventListener("input", (e) => { const t = e.target, k = t.dataset?.type; lettersGone = e.inputType === "historyUndo" ? t : null; if (k) TYPE[k]?.(t.type === "checkbox" ? t.checked : t.value, t); });
addEventListener("change", (e) => { const t = e.target; if (painting) return; if (t.nodeName === "SELECT" && t.dataset.pick) press(t.dataset.pick + (t.dataset.pick.includes(":") ? "|" : ":") + t.value, t); });
/* Leaving a field saves it, and nothing that comes of that takes the keyboard: they are on their way to somewhere else (leaving).
   Whatever stands with it in data-stay is still a part of it, such as the button that says Add: on to that with Tab nothing is saved yet, and from there to somewhere else it is */
let leaving = false, waits = null; const leave = (t) => { if (!t.isConnected || !(t.dataset.type ? t.value.trim() : t.value !== t.defaultValue)) return; leaving = true; try { press(t.dataset.leave, t); } finally { leaving = false; } }, withField = (x) => x?.closest?.("[data-stay]") || null;
/* where the keyboard goes. Safari doesn't give it to a button that is pressed, and says nothing: then it is the button under the pointer. No browser says it of the words beside a tick */
const whereTo = (e) => e.relatedTarget || (byKeys ? null : held?.b || held?.field) || null;
addEventListener("focusout", (e) => {
  if (painting) return; const t = e.target, to = whereTo(e), on = withField(t), same = !!on && on === withField(to), f = waits;
  if (t.dataset?.leave) { if (same) waits = t; else leave(t); } else if (f && on === withField(f) && !same) { waits = null; leave(f); }
});
/* Where Tab goes has to be seen. A heading or a foot that sticks lies over the list, and what stands in the list asks for that much room (scroll-margin). Chrome keeps it. Safari doesn't when it is Tab that scrolls, so the line they were on lay under "Can't come".
   Only after Tab: what the page itself gives the keyboard stays where it is */
let tabs = false; addEventListener("keydown", (e) => { if (e.key === "Tab") { tabs = true; setTimeout(() => { tabs = false; }); } }, true);
const uncover = (e) => {
  const l = e.closest("[data-scroll]"); if (!l) return; for (let x = e; x !== l; x = x.parentElement) if (getComputedStyle(x).position === "sticky") return;
  const r = e.getBoundingClientRect(), y = offIn(e, l), q = l.getBoundingClientRect(), s = getComputedStyle(e), down = r.bottom - y + parseFloat(s.scrollMarginBottom) - q.bottom, up = r.top - y - parseFloat(s.scrollMarginTop) - q.top; // y: where it is at home, also while it is on its way there
  if (down > 1) l.scrollTop += down; else if (up < -1) l.scrollTop += up;
};
addEventListener("focusin", (e) => { if (tabs && !painting) { const i = e.target; requestAnimationFrame(() => { if (i === document.activeElement) uncover(i); }); }; });
addEventListener("keydown", (e) => {
  const t = e.target, key = e.key.toLowerCase(), field = !!t.matches?.("input:not([type=checkbox]), textarea, select");
  /* On a guest's page there is no plan to go back in: nobody could see what it undoes, what was sent is sent, and there is a Change beside it */
  if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) { const again = key === "y" || e.shiftKey; if (field && (trail(t).length > 1 || again && lettersGone === t)) return again || e.repeat || orPlan(t); e.preventDefault(); if (!e.repeat && !UI.reply) goBack(t, again); return; } // held down it takes letters back, and of the plan one step: nobody can follow thirty in a second
  if (field && key === "enter" && t.dataset.enter && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (slip(e, t, t.dataset.enter)) { last.any = e.timeStamp; return; } counts(e, t.dataset.enter); press(t.dataset.enter, t); return; }
  if (field && key === "escape" && t.dataset.esc) { e.preventDefault(); press(t.dataset.esc, t); return; }
  if (field && key === "escape" && UI.peek) { e.preventDefault(); const h = $("h2", t.closest(".gq") || t); if (h) h.focus({ preventScroll: true }); else t.blur(); return; } // leaves the field. The next one closes the page
  if (key === "escape" && UI.menu) { UI.menu = false; draw({ plain: true }); return; }
  if (field) return; for (const f of KEYS) if (f(e, key)) { e.preventDefault(); return; }
});
/* in another window the list stays where it stands. The words beside a name are measured anew, and a line that is one line again took everybody under it 8 px along (the browser holds on to what is in sight), unless another tool was up meanwhile */
let sizeT = 0; addEventListener("resize", () => { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(() => { const l = field("lst"), y = l?.scrollTop; land(); draw({ plain: true }); if (l?.isConnected && l.scrollTop !== y) l.scrollTop = y; }); });
let had = null; AT_START0.push(() => { had = Store.S; const t = !Store.canRedo && Store.canUndo, at = doneAt(); if (t && Date.now() - at < LIT) say(t, true, false, null, at); }); // the first time they come here it may have been done a moment ago in another tool
Store.on((S, why) => {
  const P = had; had = S; if (why.away) afresh(); BEFORE.forEach((f) => f(S, why)); if (!drawn) return; if (why.away) return anew(); if (why.kind !== "other") return; // away: another wedding, picked in Money or in Seating
  if (why.refused) { say(null); return draw({ plain: true }); } // nothing came of what they pressed, whatever was said about it
  /* The words beside Undo are those of what it would take back, also when that was done in another part. An answer from a phone is said for a while, and has no Undo */
  const h = NEXT.heard(why), more = why.op === "send" && P ? moment(P, S) : ""; if (h?.last || !h && why.op !== "send" && why.text) say(h?.line[0].text || why.text || Store.canUndo, true, false, null, doneAt()); else if ((UI.done?.text || null) !== Store.canUndo) say(Store.canUndo, true, false, null, doneAt());
  if (h && !h.last) { const l = more ? [...h.line, { text: more.trim() }] : h.line; say(l.map((x) => x.text).join(" "), false, false, l); } else if (!h && why.op === "send") say(`Just in: ${why.text}${more}`, false); draw();
});
/* a field, by its data-k: put words in it even while they are typing there, or put the cursor in it, with everything selected when all is true */
const field = (k) => $(`[data-k="${CSS.escape(k)}"]`), fill = (k, v = "") => { const f = field(k); if (f) f.value = v; }, focusOn = (k, all) => { if (leaving) return; const f = field(k), new1 = f !== document.activeElement; f?.focus({ preventScroll: true }); if (all) f?.select?.(); else if (new1 && f?.value && k !== "find" /* a word in there is for one time: the frame marks it, and the next letter takes its place */ && f.matches("textarea, input:not([type=checkbox])")) try { f.setSelectionRange(1e6, 1e6); } catch {} }; // what stands in it already stays, and they write on behind it. A field for an email can't be asked where the cursor is
/* the window opens. Every part has been read by then. A scene starts from the beginning: Mara and Finn's wedding, and UI as it was when the page opened (so keep only plain words, numbers and lists in it) */
const AT_START = AT_START0; // what has to happen when the plan is there, and nothing is drawn yet
let ui0 = "{}"; const afresh = () => { for (const k in UI) delete UI[k]; Object.assign(UI, JSON.parse(ui0)); }, scrollUp = () => $$("[data-scroll]").forEach((e) => { e.scrollTop = 0; }), anew = () => { say(null, false); say(Store.canUndo || null, true, false, null, doneAt()); draw({ plain: true }); scrollUp(); };
const START = () => {
  const w = Q.get("w"); ui0 = JSON.stringify(UI); Store.start(w); Mine.start(w); AT_START.forEach((f) => f()); draw(); document.fonts.ready.then(() => { draw({ plain: true }); requestAnimationFrame(() => setTimeout(warm)); });
  window.__scenes = SCENES.map((s) => s[0]);
  window.__scene = async (n) => { ACT.load("mara"); document.activeElement?.blur?.(); await SCENES[n][1](); land(); draw({ plain: true }); };
};
