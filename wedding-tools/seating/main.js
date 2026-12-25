/* ===== the window round it, and everything a click or a key can do ===== */
/* everything round the tool is the app it will live in. Here it says so when it is pressed, and the keyboard goes past it */
const nav = (k, label, sel) => sel ? `<button type="button" class="nv sel" aria-current="page" title="${label}">${ico(k)}<span class="wd">${label}</span></button>` : `<button class="nv" tabindex="-1" data-act="shell" aria-label="${label}"${k === "settings" ? "" : ` title="${label}"`}>${ico(k)}<span class="wd">${label}</span></button>`; // the frame gives the last one another name
const navHTML = `<nav aria-label="Signal Studio">${nav("home", "Home")}${nav("analytics", "Analytics")}${nav("files", "Files")}</nav><div class="sec"><span class="wd">Workspace</span></div><nav aria-label="Workspace">${nav("projects", "Projects")}${nav("tasks", "Tasks")}${nav("timeline", "Timeline")}</nav><div class="sec"><span class="wd">Wedding hub</span></div><nav aria-label="Wedding hub">${nav("guests", "Guests")}${nav("money", "Money")}${nav("seating", "Seating", true)}</nav>`;
const TABS = [["seat", "Seat"], ["room", "Room"], ["print", "Print"]];
// Undo and Redo stand at the same place in all three, so they are the same drawings
Object.assign(GL, { undo: `<path d="M6 3.5 3 6.5l3 3"/><path d="M3 6.5h6.2a3.3 3.3 0 0 1 0 6.6H7"/>`, redo: `<path d="m10 3.5 3 3-3 3"/><path d="M13 6.5H6.8a3.3 3.3 0 0 0 0 6.6H9"/>` });
const stepBtn = (k, l) => `<button class="undo1" data-act="${k}" id="${k}B" hidden>${ico(k)}<b>${l}</b></button>`;
$("#root").innerHTML = `<div class="app">
<div class="panel"><div class="head"><button class="menu" data-act="menu" aria-label="Menu">${ico("menu")}</button>
<div class="who"><h1>Seating</h1><span class="meta" id="meta"></span></div>
<div class="tools"><p class="said" id="note" role="status"></p>${stepBtn("redo", "Redo")}${stepBtn("undo", "Undo")}<button class="find-b" data-act="find" aria-label="Find a guest">${ico("search")}</button></div>
<div class="tabs" role="tablist" aria-label="Seating">${TABS.map(([k, l]) => `<button class="tab" role="tab" data-act="tab" data-k="${k}" id="t-${k}" aria-controls="v-${k}"><span data-l="${l}">${l}</span></button>`).join("")}</div>
<div class="tr"><div class="find">${ico("search")}<input id="find" type="text" placeholder="Find a guest" aria-label="Find a guest, or a need such as allergy" role="combobox" aria-expanded="false" aria-controls="found" aria-autocomplete="list" autocomplete="off" spellcheck="false" maxlength="60"><button class="x" data-act="endfind" aria-label="Clear">${ico("close")}</button><div class="found" id="found" role="listbox" aria-label="Guests" hidden></div><span class="vh" id="findSay" role="status"></span></div><div class="fg" id="findGhost" aria-hidden="true">${ico("search")}Find a guest</div><button class="btn add1" data-act="addtable">${ico("plus")}<span>Add a table</span></button></div>
<div class="aside" id="aside"></div></div>
<div class="views" id="views"><section class="view seat" id="v-seat" role="tabpanel" aria-labelledby="t-seat"></section>
<svg id="stage" role="group" aria-label="Every table"><g id="ground"></g><g id="ghost"><rect/></g><g id="tables"></g></svg><div id="names" aria-hidden="true"></div><div id="tags"></div><div id="who" aria-hidden="true"></div><div id="lens"></div>
<section class="view room" id="v-room" role="tabpanel" aria-labelledby="t-room"></section><section class="view print" id="v-print" role="tabpanel" aria-labelledby="t-print"></section></div></div></div><div id="fly" aria-hidden="true"></div><div id="chip" aria-hidden="true"></div>`;
wireStage();

/* ----- the row above every screen: what just happened, Undo, and where this screen has got to ----- */
/* The words stand beside Undo and say what it takes back: white when it has just happened, quieter after eight seconds and when the page is opened again. After Undo they are crossed out, and for as long Redo
   stands there as well. What is no step is said without Undo, and then makes room again. A step keeps its words with it (said), so a reload loses none. On a phone all of it is the line at the foot (frame/bar.css), as in Guests and Money: there Redo and the words that are crossed out stay for as long as it can be done again */
let noteT = 0, topStep = null, noted0 = null, newT = 0;
const saidOf = new Map(), wordsOf = (e) => e.said || saidOf.get(e.label) || e.label + ".";
/* What this tool knows of the other two, once all three are in one page (frame/joint-seating.js). Alone it knows nothing of them
     line()   what stands beside Undo, in pieces (core/line.js): what was done, and what followed from it.   heard(why)   what to say when something came from elsewhere.   to(part, id)   goes to that one thing in another tool */
let NEXT = { line: () => [], heard: () => null, to: () => {}, find: () => [], newFor: () => 0 }; // newFor(): for how long what was done last is still new, also when that was in another tool
const drawNote = () => {
  const n = $("#note"), u = $("#undoB"), r = $("#redoB"), ph = isPhone(), last = history[history.length - 1], nx = future[future.length - 1];
  // same: the card says it in big letters already, so it is only read aloud. once: said the first time only, until a table has been opened
  // hush: what to do next stands in the table and in the bar already, and beside Undo stands only what has happened. It is read aloud
  // tip: how the room works, the first time on a phone. That is said over the room, and not where it says what has happened
  const note = S.note, tip = ph && !!note?.once, txt = !tip && note?.text || "", same = !!note?.hush || (!!note?.same && S.view === "seat"), was = (e, w) => !!e && txt.startsWith(`${w} ${e.label}.`), gone = was(nx, "Undone:"), again = was(last, "Done again:");
  if (last !== topStep) { if (last && txt && !gone && !again && !same && !note.apart) saidOf.set(last.label, last.said = note.first || txt), note.step = last; topStep = last; }
  // old: what was done last stands there quietly. Not after an Undo, when Redo is still possible: the words of something older looked like something that had just happened
  const on = !!txt && !same, over = !on && !!nx, old = over || !on && !!last && !nx, shut = on || old ? [] : CORE.shut(), rest = (w, e) => esc(txt.slice(`${w} ${e.label}.`.length));
  const bits = (l) => l.map((x) => (x.way ? `<a class="lnk way" href="${esc(x.way)}">${esc(x.text)}</a>${esc(x.then || "")}` : x.gone ? `Undone. <s>${esc(x.gone)}</s>` : x.act ? `<button class="lnk" data-act="${x.act}" data-pid="${x.id}">${esc(x.text)}</button>` : x.to ? `<button class="lnk" data-act="to" data-part="${x.to.part}" data-id="${esc(x.to.id)}">${esc(x.text)}</button>` : esc(x.text))).map((s) => (l.length > 1 ? `<span class="bit">${s}</span>` : s)).join(" "), [did, ...rest1] = old && !over ? NEXT.line() : [];
  const html = !on ? over ? bits([{ gone: wordsOf(nx) }]) : old ? bits([{ text: wordsOf(last), to: did?.to }, ...rest1]) : bits(shut) : gone ? `Undone. <s>${esc(wordsOf(nx))}</s>${rest("Undone:", nx)}` : again ? esc(wordsOf(last)) + rest("Done again:", last) : note.l ? bits(note.l) : esc(txt) + (note.low ? `<span class="low"> ${esc(note.low)}</span>` : ""), aloud = tip ? note.text : same ? txt : note?.more || "", key = html + "|" + aloud;
  if (n._k !== key) { n._k = key; n.innerHTML = (html ? `<span>${html}</span>` : "") + (aloud ? `<span class="vh"> ${esc(aloud)}</span>` : ""); }
  const more = old && !over ? NEXT.newFor() : 0; clearTimeout(newT); if (more) newT = setTimeout(() => drawNote(), more + 20); if (html) n.firstElementChild.classList.toggle("old", old && !more);
  const low = $(".low", n), says = html ? n.firstElementChild.textContent.slice(0, low ? -low.textContent.length : undefined) : ""; n.classList.toggle("long", says.length > 62);
  if (note !== noted0) {
    noted0 = note; clearTimeout(noteT); if (on) comeUp(n.firstElementChild);
    const off = () => { if (document.activeElement === r) return void (noteT = setTimeout(off, 2000)); S.note = null; drawHead(); if (tip) comeUp($("#aside").firstElementChild); }; if (txt || tip) noteT = setTimeout(off, tip ? 6000 : 8000); // not while the keyboard stands on Redo
  }
  u.disabled = !last; r.disabled = !nx; r.hidden = !nx || !gone && !over; u.hidden = last ? on && !gone && !again && note.step !== last : !ph || r.hidden;
  u.lastElementChild.textContent = undoIn() ? `Undo in ${undoIn()}` : "Undo"; r.lastElementChild.textContent = D.redoIn ? `Redo in ${D.redoIn}` : "Redo"; for (const [b, e] of [[u, last], [r, nx]]) { const l = `${b.lastElementChild.textContent}${e ? `: ${wordsOf(e)}` : ""}`; b.title = l; b.setAttribute("aria-label", l); }
  const at = [key, innerWidth, u.hidden, r.hidden, gone, S.arrange, !!S.sel].join("|"); if (n._at !== at) { n._at = at; n.classList.remove("small"); if (ph) { const w = (b) => (b.hidden ? 0 : b.offsetWidth), v = document.documentElement.style; v.setProperty("--undo", `${w(u)}px`); v.setProperty("--steps", `${w(u) + w(r)}px`); } if (low) { low.classList.remove("vh"); low.classList.toggle("vh", n.firstElementChild.offsetHeight > 24); } if (html && n.firstElementChild.offsetHeight > 44) n.classList.add("small"); }
  titleRoom();
};
/* The title row is one line. What has just happened stands there whole, with how they stand beside it: for that the place and the days step aside first, and the count last of all */
const titleRoom = () => {
  const h = $(".head"), a = $("#aside"), g = $(".gl-n", a), m = g && $(".mn", g); h.classList.remove("no-day", "no-count"); if (isPhone() || !m || !$("#note > span:not(.vh)")?.offsetWidth) return;
  const wide = () => a.clientWidth - 24, all = m.offsetWidth + $$(".tail", g).reduce((n, e) => n + e.offsetWidth, 0);
  if (all > wide()) h.classList.add("no-day"); if (m.offsetWidth > wide()) h.classList.add("no-count");
};
/* where, how long it still is, and who they are: the wedding's, and not this tool's */
const toGo = () => { const { today, day } = D.S.day; if (!day) return ""; const n = Math.round((Date.parse(day) - Date.parse(today)) / 864e5); return n < 0 ? "Married" : !n ? "Today" : n === 1 ? "Tomorrow" : `${n} days to go`; };
const drawDay = () => { const t = toGo(); setHTML($("#meta"), !t ? Couple.undated(!isPhone() && PLACE && `<span${Couple.far(PLACE) ? ' class="far1"' : ""}>${esc(PLACE)}</span>`) : Couple.far(PLACE) ? Couple.headEl(DAY1, t, esc) : PLACE && t !== "Married" ? `<span>${esc(PLACE)}, </span>${t[0].toLowerCase()}${t.slice(1)}` : esc(Couple.head(DAY1, t))); };
const drawHead = () => {
  drawDay();
  document.documentElement.toggleAttribute("data-arr", S.arrange && S.view === "room");
  // the line under them is one line: it goes from the tab they leave to the one they come to, also when it was still on its way
  const tab0 = $('.tab[aria-selected="true"]'), r0 = tab0?.dataset.k !== S.view && tab0?.getBoundingClientRect() /* measuring has the whole page worked out: only when it goes somewhere */, m0 = r0 && new DOMMatrix(getComputedStyle(tab0, "::after").transform);
  $$(".tab").forEach((b) => { const on = b.dataset.k === S.view; b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1; });
  const tab1 = $('.tab[aria-selected="true"]'), r1 = r0 && tab1.getBoundingClientRect(); if (r0?.width && tab1 !== tab0) anim(tab1, [{ transform: `translateX(${f2(r0.x + m0.e - r1.x)}px) scaleX(${(r0.width * m0.a / r1.width).toFixed(4)})` }, { transform: "none" }], { duration: 160, easing: TRAVEL, pseudoElement: "::after" });
  if (S.note?.once && (opened || S.open || S.view !== "room" || S.arrange || S.carry || S.need || S.show)) S.note = null;
  syncFind();
  setHTML($("#aside"), S.view === "seat" ? seatAside() : S.view === "room" ? roomAside() : printAside()); drawLine();
  drawNote();
};

/* ----- drawing ----- */
/* a suggestion never moves in silence. When what was just done takes away the table they were suggested at, the line that says what was
   done also says where they are suggested now */
let offered = {};
const sayMoved = () => {
  const h = S.queue[0], id = h && upTable()?.id, was = offered; offered = { h, id, o: S.offer[h] };
  if (id && was.id && was.h === h && was.id !== id && was.o === S.offer[h] && S.view !== "print" && S.note?.text && !S.note.once) S.note = { ...S.note, first: S.note.first || S.note.text, text: `${S.note.text} ${cap1(HH[h].short)} ${are()} suggested at ${inText(T(id))} now.` };
};
const drawView = (o = {}) => { stillHeld(); if (!S.hi && !S.carry) S.two = null; sayMoved(); drawHead(); if (S.view === "seat") drawSeat(o); else if (S.view === "room") drawRoom(o); else { drawStage(); drawPrint(o); } if (S.view !== "room") drawLens(); drawVenue(o); airAgain(); };
const drawAll = drawView;
/* on a phone, Back closes what is open before it leaves the screen: a list, a table, the arranging, a sheet looked at closely. One step
   of history stands for all of them. When what it stood for was closed some other way, Back goes on through it */
let extra = false;
const isOver = () => !!($("#sheet") || vp.on && S.view !== "print" || $(".head.finding") || S.show || S.carry || (S.view === "seat" && (S.look || S.hi)) || (S.view === "room" && (S.open || S.arrange)) || $("#v-print.on.in"));
const minded = () => { if (!extra && isOver() && (isPhone() || (S.view === "room" && (S.open || S.arrange || S.going)) || $("#v-print.on.in"))) { extra = true; CORE.core.ways.opened(); } };
for (const n of ["click", "keyup", "pointerup"]) addEventListener(n, () => setTimeout(minded));
addEventListener("popstate", (e) => {
  if (!extra || CORE.core.ways.steps()) return; /* its step is still there: what was closed lay over all of this, like the app's Settings */ extra = false; if (!isOver()) return void window.history.back();
  const was = calm; if (e.hasUAVisualTransition) calm = true; // after a swipe from the edge of the glass the phone has shown the way back by itself, and it isn't shown twice
  try { (document.activeElement || document.body).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); } finally { calm = was; } keys = false; handed = true; minded();
});
/* the sign on the card and the sheet in Print are one thing. It goes from the one place to the other, both ways, and everything else
   only fades */
const signIn = (v) => v === "print" ? $("#v-print.on:not(.in) #pDeck .doc.cur") : v === "seat" ? $("#v-seat.on #tsign:not([hidden])") : null;
const signFrom = (was, v) => { if (calm || S.doc !== "sign" || [was, v].sort().join() !== "print,seat") return null; const e = signIn(was), r = e && $("svg", e) && e.getBoundingClientRect(); return r?.width > 20 ? { left: r.left, top: r.top, width: r.width, o: getComputedStyle(e).opacity } : null; };
const signTo = (r, v) => {
  const d = signIn(v), z = d?.getBoundingClientRect(), view = $("#v-" + v); if (!(z?.width > 20) || !$("svg", d)) return;
  // like a guest on the way to a chair, it goes over everything. The one that waits for it is already where it belongs, unseen
  const c = document.createElement("div"), s = z.width / d.offsetWidth, at = (q, k) => ({ transform: `translate(${f2(q.left)}px,${f2(q.top)}px) scale(${k.toFixed(4)})` }), to = at(z, s);
  c.className = "fly-sign"; c.style.cssText = `width:${d.offsetWidth}px;height:${d.offsetHeight}px`; Object.assign(c.style, to); c.append(...[...d.childNodes].map((n) => n.cloneNode(true)));
  $$("#fly .fly-sign").forEach((e) => e.remove()); $("#fly").append(c); view.classList.add("sent"); const end = () => { if (!c.isConnected) return; c.remove(); view.classList.remove("sent"); };
  /* it is paper, so nothing is read through it on the way: it gets darker instead of thinner. As dark as it looks on the card, where it lets a little of the ground through */
  const lit = (o) => ({ filter: inLight() ? `invert(1) brightness(${o}) invert(1)` /* on white it is as pale as that, and no thinner either */ : `brightness(${(+o + (1 - o) * .14).toFixed(2)})` }); anim(c, [{ ...at(r, s * r.width / z.width), ...lit(r.o) }, { ...to, ...lit(v === "print" ? 1 : getComputedStyle(d).opacity) }], { duration: MS.far, easing: TRAVEL }).finished.then(end, end); // small on the card it is a little quieter. In Print it has its full light all the way, and the one there takes its place in one frame
};
/* what is new when a page comes on which the sheets of paper lie, or which comes after them: its words, and what is printed. The card, the white of the paper and a filled button are there in full from the first frame, or what was there before shines through them */
const WORDS = { left: "#pPage, #pFoot, #pHead, #pActs .btn-keep > *, #pActs .acts-2, #pTabs", seat: "#page, #seatFoot, #seatLegend, #acts .btn-keep > *, #acts .acts-2", room: "#roomFoot > :not(.btn.pri), #roomFoot > .btn.pri > *" };
WORDS.print = `${WORDS.left}, #pDeck .spot > span, #pDeck .doc.cur > .paper > :is(.bg, .un, .ov)`;
/* months before the wedding, when nobody has a chair yet, the first thing to print is the save the date. That is so until they choose another print themselves, or something else has led them to one */
const decided = () => chosen || S.doc !== "sign" && S.doc !== "save";
/* the only way from one screen to another */
const go = (v, o = {}) => {
  if (v === "print" && S.view !== "print" && !decided()) S.doc = PRINT.opens(); const was = S.view, first = document.documentElement.dataset.view == null; closeSheet(false); const sign = first ? null : signFrom(was, v), words = !first && was !== v && WORDS[v] + (v === "seat" ? ", #rHead" : ""); /* the line that says how they stand is there already: it is in the title row in all three */ if (was !== v) $$(".view.sent").forEach((e) => e.classList.remove("sent"));
  if (was === "room" && v !== "room") { keepName(); S.arrange = false; S.sel = S.open = S.going = null; S.renaming = false; }
  if (was !== v && !first) { S.carry = null; if (v === "print") S.show = ""; chip().classList.remove("on"); if (was === "seat") S.look = null; if (v !== "print" && !S.open) S.hi = null; if (!o.keep) S.note = null; }
  S.view = v; document.documentElement.dataset.view = v; if (S.find) endFind();
  if (v === "room" && isPhone() && !opened && !S.open && !S.arrange && !S.note && !CORE.shut().length) S.note = { text: restHint(), once: true };
  $$(".view").forEach((e) => { const on = e.id === "v-" + v, came = on && !first && !e.classList.contains("on"); e.classList.toggle("gave", !!sign && e.id === "v-" + was); e.classList.toggle("on", on); if (came && !words) comeUp(e); }); // the next page is there in the first frame, like the next tool
  const ph = isPhone() && !first && !calm && was !== v, c0 = ph && was === "seat" && v === "room" ? cardXY() : null, r0 = ph && was === "room" && v === "seat" && pose.mode === "floor" ? new Map(pose.at) : null;
  const wall = v === "print" && was !== v && !first && !isPhone(); drawView({ ...o, come: was !== v }); if (sign && !wall) signTo(sign, v); if (words) $$(words).forEach((e) => comeUp(e)); if (wall) PRINT.hang(sign);
  if (c0) fromCard(c0); if (r0 && hero) toCard(r0.get(hero.t.id));
  if (location.hash.slice(1) !== v && !first) { if (extra) { extra = false; window.history.replaceState(null, "", "#" + v); } else window.location.hash = v; }
};

const menuSheet = () => sheet("Signal Studio", `<div class="menu-nav">${navHTML}</div>${ACT.weddings || history.length ? `<h5 aria-level="3">Sample wedding</h5>${ACT.weddings ? row("weddings", "", "Demo weddings", "", { sub: "Another one, in Guests and Money too" }) : ""}${history.length ? row("restart", "", "Start again", "", { sub: "All three parts go back to the beginning" }) : ""}` : ""}`);
/* the sheet that changes a table keeps up with it */
const inEdit = (b, k) => { const st = b.closest("#sheet .stepper"), t = T(b.dataset.id); if (!st || !t) return; st.outerHTML = stepper(t); $("#sheet .bs-h p").textContent = `${taken(t)} of ${t.cap} taken`; ($(`#sheet [data-act="${k}"]:not([disabled])`) || $("#sheet .x")).focus({ focusVisible: false }); };
/* the box, over the button that asked for it. In one row it stands above the buttons, so the way out stays in sight */
const byBtn = (b) => { const r = b.getBoundingClientRect(), a = (b.closest(".acts") || b).getBoundingClientRect(), up = r.width < a.width - 40 ? r.height + 8 : 0; openFind({ top: r.top - up, bottom: r.bottom - up, height: r.height, left: a.left, right: a.right, width: a.width }, true); };
let wrote = false; // something was typed in Find since it got the cursor. Until then Ctrl+Z there is the plan's, as in Guests and Money
const addedFrom = new Map(); // a table that was added from Seat or from Print: Undo goes back to there
const ACT = {
  tab: (b) => go(b.dataset.k), undo: () => { cancelDrag(); endRun(); const on = keys && document.activeElement?.id === "undoB"; const was = S.tables.map((t) => t.id); undo(); const id = was.find((q) => !T(q)), back = S.view === "room" && addedFrom.get(id); if (back) { addedFrom.delete(id); setArrange(false); go(back); } if (on && $("#undoB").hidden) $("#redoB").focus(); }, along: (b) => { S.carry = S.hi; moveTo(b.dataset.id, +b.dataset.seat); }, pick: (b) => pickSeat(b.dataset.id, +b.dataset.seat), ask: (b) => askSeat(b.dataset.id, +b.dataset.seat), bring: bringThem,
  notby: (b) => { byBtn(b); S.not = true; drawFound(); }, theirs: (b) => { const { pid } = b.dataset; go("seat"); ACT.found({ dataset: { pid } }); },
  byname: (b) => { byBtn(b); S.by = true; drawFound(); },
  heard: (b) => { if (b.closest("#sheet")) closeSheet(false); heard(b.dataset.pid, b.dataset.k); }, onday: (b) => daySheet(b.dataset.pid), daydone: () => closeSheet(),
  namethem: () => { const pid = S.carry || S.hi; if (!P[pid]) return; if (S.carry) dropCarry(); nameSheet(pid); }, named: () => { const i = $("#sheet [data-name]"); if (i && !i.value.trim()) i.focus(); }, wholefind: () => { S.whole = S.find.trim(); drawFound(); $("#find").focus(); },
  beside: () => { const pid = $("#sheet").dataset.pid; closeSheet(false); S.look = tableOf(pid).id; S.hi = null; S.carry = pid; S.from = S.look; drawAll(); openFind(); S.by = true; drawFound(); }, atown: () => { const pid = $("#sheet").dataset.pid; closeSheet(); S.look = S.from = tableOf(pid).id; S.hi = null; S.carry = pid; drawAll(); },
  neednames: () => needSheet(S.show), copynames: copyNames, showroom: () => { const q = $("#sheet").dataset.need; closeSheet(false); showNeed(q); }, endshow: () => { const q = S.show; endShow(); if (keys) focusOn($(`:is(#seatLegend, #roomFoot) [data-q="${q}"]`)); }, removeopen: () => { const id = S.open; if (!$("#sheet")) return removeTable(id); if (T(id) && taken(T(id))) { $("#sheet [data-rename]")?.removeAttribute("data-rename"); removeTable(id); } else { closeSheet(false); removeTable(id); } }, redo: () => { cancelDrag(); const on = keys && document.activeElement?.id === "redoB"; redo(); if (on && $("#redoB").hidden) $("#undoB").focus(); }, restart: () => { closeSheet(); startAgain(); }, menu: menuSheet,
  to: (b) => NEXT.to(b.dataset.part, b.dataset.id, b.closest("#found") ? endFind : null, "own" in b.dataset), addthere: () => NEXT.add(S.find.trim()), guests: () => NEXT.guests?.(), find: () => { endWant(); openFind(); }, endfind: () => { if (isPhone()) { endShow(); return endFind(); } S.show ? endShow() : setFind(""); shut = wrote = false; $("#find").focus(); drawFound(); }, /* the cursor stays, for the next name */ found: (b) => { closeSheet(false); goToGuest(b.dataset.pid); onGuest(b.dataset.pid); },
  keep, later, stayput: stayPut, another: () => another(1), split, back: () => { S.look = S.hi = null; S.note = null; drawAll({ swap: true }); }, tryhere: () => { if (S.look) tryAt(S.look); }, lookroom: () => { S.open = S.look; go("room"); }, addfor: addFor, addchair: addChair, dropcarry: () => goHome(),
  both: (b) => { S.carry = S.from = aimed = null; S.seen = S.rest = false; chipGo(); chip().classList.remove("on"); ACT.change(b); },
  list: listSheet, closesheet: () => closeSheet(), first: (b) => { const list = $("#sheet"); closeSheet(); if (S.look || S.carry) { handDown(); S.look = S.hi = S.note = null; } seatFirst(b.dataset.h); drawAll({ turn: 1 }); if (keys && !list) focusOn($("#acts .btn-keep")); }, /* from the list, or from the line under the card. From there the keyboard goes to the button that seats them */ change: (b) => { closeSheet(); unseat(b.dataset.h); S.view === "seat" ? drawAll({ turn: -1 }) : go("seat", { keep: true }); },
  seetable: (b) => { closeSheet(); const id = b.dataset.id; if (!S.queue.length) { S.open = id; S.hi = null; return go("room"); } S.look = id; S.hi = null; S.note = null; drawAll({ swap: true }); },
  see: (b) => { closeSheet(); const l = b.dataset.pid.split(","); S.two = l; S.hi = l[0]; if (!S.queue.length) { S.open = b.dataset.id; return go("room"); } S.look = b.dataset.id; S.note = { text: `${andList(names(l))} ${l.length > 1 ? "have" : "has"} a chair at ${inText(T(S.look))}.`, same: true }; drawAll({ swap: true }); }, // the row is the family, and so is what it opens
  sheetpick: (b) => { closeSheet(); tryAt(b.dataset.id); }, sheetlook: (b) => { closeSheet(); S.look = b.dataset.id; S.hi = null; drawAll({ swap: true }); }, sheetsplit: () => { closeSheet(); split(); },
  sendto: (b) => { S.carry = $("#sheet")?.dataset.pid || S.carry; closeSheet(); moveTo(b.dataset.id); }, swapat: (b) => swapSheet(b.dataset.id), swapwith: (b) => { const pid = b.dataset.pid, t = tableOf(pid); S.carry = $("#sheet").dataset.pid; closeSheet(); moveTo(t?.id, t?.seats.indexOf(pid)); },
  every: () => { if (S.view === "seat") { const on = keys; S.every = true; save(); go("room"); if (on) focusOn($('#roomFoot [data-act="every"]')); return; } S.every = !S.every; save(); drawNames.bloom = S.every; drawAll({ swap: false }); },
  show: (b) => { if (!isPhone() || S.view === "print") return showNeed(b.dataset.q); endFind(); needSheet(b.dataset.q); },
  person: (b) => pickUp(b.dataset.pid), take: (b) => moveTo(b.dataset.id, +b.dataset.seat),
  shell: (b) => { closeSheet(); S.note = { text: `${b.dataset.l || b.getAttribute("aria-label")} is not part of this demo.` }; drawHead(); },
  addtable: () => { const from = S.view, n = S.tables.length; if (from !== "room") go("room"); if (!S.arrange) setArrange(true); add("round"); if (from !== "room" && S.tables.length > n) addedFrom.set(S.tables.at(-1).id, from); },
  toprint: () => { if (S.view === "seat" && settling()) return; const on = keys; S.doc = "sign"; go("print"); if (on) focusOn($('[data-act="tab"][data-k="print"]')); }, toroom: () => go("room"), toseat: () => go("seat"),
  own: (b) => { const m = moreTable(), t = m?.id === b.dataset.id ? m : T(b.dataset.id), hh = nowHH(), p = t && hh?.people[offerSeats(t).indexOf(+b.dataset.seat)]; if (p) seatOne(p); }, disc: () => onDisc(),
  roomkeep: roomKeep, seathere: seatHere, close: closeTable, rename: () => { nameKeys = keys; S.renaming = true; drawLens(); },
  less: (b) => { setCap(b.dataset.id, -1); inEdit(b, "less"); }, more: (b) => { setCap(b.dataset.id, 1); inEdit(b, "more"); },
  arrange: () => { const on = keys; setArrange(true); if (on) setTimeout(() => focusOn($('#roomFoot [data-act="arrdone"]'))); /* not in the same press, or that press would be the one that ends it */ }, arrdone: () => { endRun(); const i = $("#roomFoot [data-rename]"); if (i && document.activeElement === i) endRename(true); const on = keys; setArrange(false); if (on) setTimeout(() => focusOn($('#roomFoot [data-act="arrange"]'))); }, desel: () => { const id = S.sel; select(null); if (keys) focusOn(id === "dance" ? $("#dance") : $(`#tables [data-id="${CSS.escape(id || "-")}"]`)); },
  edittable: (b) => tableEdit(b.dataset.id), add: (b) => add(b.dataset.k), dance: toggleDance, layouts: layoutSheet, layout: (b) => { closeSheet(); setLayout(b.dataset.k); }, shape: (b) => setShape(b.dataset.k), turn: turnTable, remove: () => removeTable(), staygo: () => { const g = S.going; if (!g) return; S.going = null; if (g.back && !S.arrange && T(g.id)) S.open = g.id; drawAll(); }, moveout: () => { sheetEnd = null; closeSheet(false); moveOut(); },
  ...PRINT_ACT, ...VENUE_ACT,
};
/* A double press is one press. Its second half never lands on something that was not there for the first: the row that closed up under the
   mouse, or the button that has taken the place of the one just used. One that lays the whole room out anew waits longer still.
   With a finger it is 300 ms and no more, and the menu always answers, as in Guests and Money */
let struck = null, finger = false; addEventListener("pointerdown", (e) => { finger = e.pointerType === "touch"; }, true);
addEventListener("click", (e) => {
  if (!e.detail) return; const b = e.target.closest?.("[data-act], .rt[data-id]"), k = b ? JSON.stringify({ ...b.dataset, or: "", ...(b.dataset.act === "seatat" && { h: "" }), act: KIND[b.dataset.act] || b.dataset.act }) : "", was = struck; /* its shorter words are no other button, and one family after the other is the same press, as with Enter */
  const again = was && b?.dataset.act !== "menu" && (was.k !== k || b?.matches('.rt, [data-act="disc"]')) && Math.hypot(e.clientX - was.x, e.clientY - was.y) < 12 && (!finger && e.detail > 1 || e.timeStamp - was.t < (was.k === k || finger ? 300 : /^(layout|dance|arrange|takeroom|usenew)$/.test(b?.dataset.act) ? 1500 : 500));
  struck = { k: again ? was.k : k, x: e.clientX, y: e.clientY, t: again ? was.t : e.timeStamp }; if (again) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);
/* And Enter twice in a hurry: the second one counts only where it does what the first one did. One family after the other sits down that way. Print, or going back and then seating somebody, does not */
let entered = { does: "", at: -1e4 }; for (const t of ["pointerdown", "keydown"]) addEventListener(t, (e) => { if (e.key !== "Enter") entered.at = -1e4; }, true); /* two in a row, and nothing between them: another key or the mouse, and the next Enter is a new one */
const KIND = { keep: "seat", addchair: "seat", roomkeep: "seat" }, tooSoon = (act) => { const does = KIND[act] || act, now = performance.now(), no = now - entered.at < 500 && entered.does !== does; if (!no) entered = { does, at: now }; return no; };
/* the sign Enter is where Enter works now: while another button has the keyboard it isn't on the big one */
const signOwn = () => { const a = document.activeElement, own = !handed && !!a?.matches?.(":is(button, a, [role=button], [role=tab]):focus-visible") && a !== enterBtn(); if (document.documentElement.hasAttribute("data-own") !== own) document.documentElement.toggleAttribute("data-own", own); const at = !!a?.matches?.(".views input, .views textarea"); if (document.documentElement.hasAttribute("data-at") !== at) document.documentElement.toggleAttribute("data-at", at); };
for (const n of ["focusin", "focusout", "keyup", "click"]) document.addEventListener(n, () => setTimeout(signOwn));
/* the button that says Enter: the big one in Seat, and the indigo one in the bar under the room */
const enterBtn = () => $$(".btn-keep, #roomFoot .btn.pri").find((q) => q.offsetParent && getComputedStyle(q).visibility === "visible" && [...q.children].some((c) => c.matches("kbd") && c.textContent === "Enter"));
/* a name that takes no more letters says so, instead of only standing still */
document.addEventListener("input", (e) => { const i = e.target; if (!i.matches?.(".pf, .rd-i, [data-rename]") || !(i.maxLength > 0) || i.value.length < i.maxLength) return; const text = "That is as long as a name can be."; if (S.note?.text !== text) { S.note = { text }; drawHead(); } });
$("#found").addEventListener("mousedown", (e) => e.preventDefault()); // the box keeps the keyboard while a row is pressed
$("#found").addEventListener("pointermove", (e) => { const k = e.movementX || e.movementY ? rowsNow().indexOf(e.target.closest?.(".fd-row")) : -1; if (k >= 0 && k !== lit) light(k); });
/* while the box stands beside a chair, what stands in its place at the top is still what it was: the way to look for anybody */
$("#findGhost").addEventListener("pointerdown", (e) => { e.preventDefault(); ACT.find(); });
document.addEventListener("focusin", (e) => { if (e.target.id !== "find") return; wrote = false; if (!e.relatedTarget?.closest?.(".find")) cameFrom = e.relatedTarget; $(".head").classList.add("finding"); shut = false; if (!S.find) drawFound(); if (S.show) e.target.select(); });
$("#find").addEventListener("click", (e) => { if (S.find) return; shut = false; drawFound(); if (S.show) e.target.select(); });
document.addEventListener("focusout", (e) => { if (e.target.closest?.(".find") && !S.find) setTimeout(() => { if (!S.find && !document.activeElement?.closest?.(".find")) { $(".head").classList.remove("finding"); endWant(); findHome(); drawFound(); } }); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act]");
  if (S.find && !e.target.closest(".find") && b?.dataset.act !== "find") endFind();
  if (!b || b.disabled) return;
  if (run) endRun(); // a table being nudged with the arrow keys is finished first, so it is a step of its own
  ACT[b.dataset.act]?.(b, e);
  // a mouse click does not hold on to Enter: the next Enter is for the household
  const f = document.activeElement; if (!keys && f?.tagName === "BUTTON" && (f === b || f.dataset.act === b.dataset.act) && !f.closest("#sheet")) f.blur();
});
document.addEventListener("input", (e) => { justIn = null; if (e.target.id === "find") { wrote = true; setFind(e.target.value); } if (e.target.matches?.("[data-rename]")) { growName(e.target); const t = T(S.arrange ? S.sel : S.open), bad = t && tableNameProblem(t, e.target.value); e.target.classList.toggle("bad", !!bad); if (bad !== (S.note?.text || "") && (bad || S.note?.bad)) { S.note = bad ? { text: bad, bad: true } : null; drawHead(); } const say = $("#sheet .ed-say"); if (say) { say.textContent = bad || ""; if (!bad) $("#sheet h4").textContent = "Change " + e.target.value.trim(); } } });
/* pressing a name to change it picks out all of it, so typing replaces it. A second press puts the caret where it lands */
let justIn = null;
document.addEventListener("focusin", (e) => { const id = e.target.closest?.("#tables .rt[data-id]")?.dataset.id; nameOver(id && (keys || id === nameTo) ? id : null); /* pressed with the mouse, it keeps the names it has */ justIn = e.target.matches?.("[data-rename]") ? e.target : null; });
document.addEventListener("click", (e) => { if (justIn && e.target === justIn) justIn.select(); justIn = null; }, true);
/* The field for a table's name is left. (It is kept in i: by the time this runs the event is over, and its target is gone.)
   Left by a press, what was pressed is still under the hand: drawn again now, it would be another button by the time it is let go, and the press would count for nothing. So the name is put down first, then comes what was pressed, and only then is anything drawn again */
let down = false, left = null; addEventListener("pointerdown", () => { down = true; left = null; }, true); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { down = false; }, true);
addEventListener("click", () => { if (left?.isConnected && keepName()) setTimeout(drawHead); left = null; }, true); // that it has a new name is said whatever was pressed
document.addEventListener("focusout", (e) => {
  const i = e.target; if (!i.matches?.("[data-rename]") || !i.isConnected) return; const end = () => { if (i.isConnected && document.activeElement !== i && (S.renaming || S.arrange)) endRename(true) || endRename(false); };
  if (!down) return void setTimeout(end); left = i; const up = () => { for (const n of ["pointerup", "pointercancel"]) removeEventListener(n, up, true); setTimeout(end); }; for (const n of ["pointerup", "pointercancel"]) addEventListener(n, up, true);
});
document.addEventListener("keydown", (e) => {
  justIn = null; const a = document.activeElement, typing = a?.matches?.("input, textarea"), k = e.key, low = k.length === 1 ? k.toLowerCase() : k;
  if ((e.ctrlKey || e.metaKey) && (!typing || a.id === "find" && !wrote || a.matches("[data-rename]") && a.value === T(S.arrange ? S.sel : S.open)?.name /* nothing written yet: it is the table that goes */) && (low === "z" || low === "y")) { e.preventDefault(); land(); if (dr) return void cancelDrag(); low === "y" || e.shiftKey ? ACT.redo() : ACT.undo(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (run && !k.startsWith("Arrow") && k !== "Shift") endRun();
  if (k === "Enter" && e.repeat && !typing) return e.preventDefault(); // held down, it still only counts once
  const sh = $("#sheet"), onBtn = !typing && !handed && a?.matches?.("button, a, [role=button], [role=tab], .rt[data-id]");
  if (k === "Enter" && !e.repeat && tooSoon(sh ? "sheet" : typing ? "words" : (onBtn ? a : enterBtn())?.dataset.act || "") && !sh && !typing) return e.preventDefault();
  if (sh) {
    if (k === "Escape") { e.preventDefault(); if (typing && T(S.open)) a.value = T(S.open).name; return closeSheet(); }
    // Enter keeps a table's name and leaves the list open, because its places are the next thing down
    if (k === "Enter" && typing) { e.preventDefault(); const ren = a.matches("[data-rename]"), id = S.arrange ? S.sel : S.open; if (a.classList.contains("bad") || (ren && !endRename(true))) return; if (!ren) return closeSheet(); tableEdit(id); return focusOn($('#sheet [data-act="more"]:not([disabled])') || $("#sheet .x"), true); }
    const l = $$("button:not([disabled]), input", sh); if (k === "Tab" && l.length) { const i = l.indexOf(a); if (i < 0 || (e.shiftKey ? !i : i === l.length - 1)) { e.preventDefault(); l[e.shiftKey ? l.length - 1 : 0].focus(); } }
    if ((k === "ArrowDown" || k === "ArrowUp") && l.length) { e.preventDefault(); l[(l.indexOf(a) + (k === "ArrowDown" ? 1 : -1) + l.length) % l.length].focus(); }
    return;
  }
  if (typing) {
    if (a.id === "find") {
      if (k === "Escape") { e.preventDefault(); escFind(); } else if (k === "Enter") { e.preventDefault(); if (S.need) { const q = S.need; endFind(); needSheet(q); } else if (!e.repeat) rowsNow()[lit]?.click(); }
      else if (k === "ArrowDown" || k === "ArrowUp") { e.preventDefault(); if (shut) { shut = false; drawFound(); } light(lit + (k === "ArrowDown" ? 1 : lit > 0 ? -1 : 0), true); }
    }
    else if (a.matches("[data-rename]")) { if (k === "Enter") { e.preventDefault(); endRename(true); } if (k === "Escape") { e.preventDefault(); endRename(false); if (S.arrange && S.sel) select(null); } }
    else printKey(e);
    return;
  }
  // a button that says Enter is what Enter does, unless somebody has gone to another one with the keyboard
  if (k === "Enter" && handed && a?.matches?.("button, a, [role=button], [role=tab]")) { const b = enterBtn(); if (b) { e.preventDefault(); b.click(); return; } }
  if (k === "Escape") {
    if (dr) return void cancelDrag(); if (heldHH()) { dropHH(); hold0 = { dead: true, on: true }; return; } if (S.carry) { letGo(); return goHome(); }
    if (S.view === "seat" && (S.look || S.hi)) return ACT.back(); if (S.view === "room" && S.open) return closeTable(); if (S.find) return endFind(); if (S.show) return ACT.endshow();
    if (S.view === "seat" && movedFrom()) return stayPut(); if (S.view === "seat" && untry()) return;
    if (S.view === "room") { if (S.going) return ACT.staygo(); if (S.sel) return select(null); if (S.arrange) return ACT.arrdone(); }
    return printKey(e);
  }
  const ar = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k], onT = a?.matches?.(".rt[data-id]");
  const end = { Home: 0, End: -1 }[e.key]; if ((ar || end != null) && a?.getAttribute("role") === "tab") { const l = $$(".tab"), n = ar ? l[(l.indexOf(a) + ar[0] + ar[1] + l.length) % l.length] : l.at(end); e.preventDefault(); go(n.dataset.k); n.focus(); return; }
  // a letter, a digit or / goes into Find, whatever has the keyboard
  if (k.length === 1 && /[\p{L}\p{N}/]/u.test(k) && !dr && !hold0?.on && !(S.view === "print" && $("#v-print.in"))) { if (k === "/") e.preventDefault(); if (run) endRun(); return openFind(); }
  if ((k === "Enter" || k === " ") && (onT || a?.id === "dance")) { e.preventDefault(); if (!e.repeat) onT ? tapTable(a.dataset.id) : select("dance"); return; }
  if (S.view === "print") return printKey(e);
  if (k === "Enter" && S.view === "room" && !a?.matches?.("button, a, [role=button], [role=tab]")) { const b = enterBtn(); if (b) { e.preventDefault(); b.click(); } return; }
  if (ar && (S.view === "room" || onT)) {
    e.preventDefault(); if (!S.arrange || S.going) return roam(...ar);
    // the arrows move what the keyboard is on, never another table: the first press chooses it, the next one moves it
    const on = onT ? a.dataset.id : a?.id === "dance" ? "dance" : ""; if (on && on !== S.sel && (S.sel || on === "dance")) return select(on); return S.sel ? nudge(...ar, e.shiftKey) : roam(...ar);
  }
  if (S.view !== "seat") return;
  // Enter is the big button. Held down, it still only counts once
  if (k === "Enter" && !a?.matches?.("button, a, [role=button]")) { e.preventDefault(); if (!e.repeat) { const b = $("#acts .btn-keep"); if (b) ACT[b.dataset.act](b); } }
  else if (k === "Enter" && e.repeat) e.preventDefault();
  else if (ar?.[0] && !e.repeat && S.queue.length && !S.carry) { e.preventDefault(); another(ar[0]); } // Another table has an arrow on it. The other arrow goes back round
});
/* pointing at a name, or at a chair, lights that chair on the card and on the table behind it */
let pointed = "";
const pointAt = (t, i) => { const k = t ? t.id + i : ""; if (k === pointed) return; pointed = k; $$(".dot.pt").forEach((e) => e.classList.remove("pt")); if (t) for (const e of [hero?.t === t && $(`#hero .tsvg .dot[data-i="${i}"]`), $$(`#tables [data-id="${CSS.escape(t.id)}"] .rt-dots > .dot`)[i]]) e?.classList?.add("pt"); };
addEventListener("pointerover", (e) => { if (e.pointerType !== "mouse" || dragging) return; const q = e.target.closest?.("#hero [data-seat], #lens [data-seat]"); pointAt(q && (q.closest("#lens") ? T(S.open) : hero?.t), q && +q.dataset.seat); const f = e.target.closest?.("#hero .det-dot.pick"); if (f || !e.target.closest?.("#stage")) peek(f ? hero?.t : null, f && +f.dataset.seat); });
/* anything that is moving lands as soon as somebody does something else */
addEventListener("wheel", () => land(), { passive: true });
let rz = 0, wasPhone = isPhone();
/* on a phone somebody who has typed something isn't going about with the keyboard: what they come back to has no ring round it. Only Tab says that they are (shell.css) */
addEventListener("pointerdown", () => document.documentElement.toggleAttribute("data-my-thumb", true), true); addEventListener("keydown", (e) => { if (e.key === "Tab") document.documentElement.toggleAttribute("data-my-thumb", false); }, true);
addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (wasPhone !== isPhone()) { wasPhone = isPhone(); closeSheet(false); } if ($(".find.near")) endFind(); lastMode = "none"; drawView(); }); });

/* ----- opening: from what was saved, unless the address asks for something in particular ----- */
const Q = new URLSearchParams(location.search), VIEWS = TABS.map((t) => t[0]), fromHash = () => VIEWS.find((v) => "#" + v === location.hash);
D.start(Q.get("w")); sit();
if (Q.get("done")) { for (let r = 1; S.queue.length && r;) r = moreTable() ? withMore(kinTable()) : offerTable() && commitKeep(); history.splice(known + 1); } // one step
let chosen = false; if (Q.get("doc") in DOCS) { S.doc = Q.get("doc"); chosen = true; } /* which print they want was said: by the address, or by a press on one */ for (const k of ["doc", "toprint"]) { const act = ACT[k]; ACT[k] = (...a) => { chosen = true; return act(...a); }; }
if (Q.get("style") === "az") S.style = "az";
if (Q.get("names")) S.every = true;
if (Q.get("layout") in LAYOUTS) applyLayout(Q.get("layout"));
save();
addEventListener("hashchange", () => { const v = fromHash() || "seat"; if (v !== S.view) go(v); });
const v0 = fromHash() || (VIEWS.includes(Q.get("view")) ? Q.get("view") : Q.get("open") || Q.get("arrange") ? "room" : Q.get("doc") ? "print" : "seat");
if (v0 === "room") { if (Q.get("arrange")) { S.arrange = true; if (T(Q.get("sel"))) S.sel = Q.get("sel"); } else if (T(Q.get("open"))) S.open = Q.get("open"); }
if (v0 === "print" && !decided()) S.doc = PRINT.opens();
S.view = v0; go(v0);
document.fonts?.ready.then(() => drawView());
setTimeout(warmUp, 600); setTimeout(greenAhead, 1100);
