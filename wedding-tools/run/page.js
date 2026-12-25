/* ===== the page =====
   Bare on purpose: the title row, the day as a list, and one change with Undo. It shows how things are wired, and how it looks is built on top.
     VIEW(S)          the whole page as text. The kit draws it again after every change and every press, and whatever has the same data-k stays the same element: so a field keeps its words and its cursor
     data-fly="..."   that glides to its new place when the order changes
     ACT.<name>       what a press on data-do="<name>:a|b" does.      do1(op, ...)  one change (CHANGE in changes.js), drawn, and said beside Undo
     UI.lit           the thing somebody came for from another tool */
Object.assign(UI, { lit: null, find: "" /* the kit asks for it */ });
const toGo = ({ today, day }) => { const n = day ? daysTo(today, day) : null; return n === null ? "" : n < 0 ? "Married" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `<b>${n}</b> days to go`; };
const titleRun = (S) => { const D = isPhone() ? { ...S.day, place: "" } : S.day; return `<div class="titlerow" data-k="titlerow">${isPhone() ? NARROW.menu : ""}<div class="tl" data-k="tl"><div class="who" data-k="who"><h1>Run sheet</h1><span class="meta">${Couple.headEl(D, toGo(D), esc) || Couple.undated(Couple.placeEl(D.place, esc))}</span></div>${noteEl()}${undoEl()}</div><div class="tr" data-k="side"></div></div>`; };
/* where it is known from, in words, for whoever looks after it, whoever is booked, or nobody yet */
const whoIs = (x) => (x.who.length ? x.who.map((p) => p.name).join(", ") : !x.book ? "" : x.book.who ? x.book.who : "nobody yet");
const lineEl = (x) => `<li data-k="t-${x.id}" data-fly="t-${x.id}"${UI.lit === x.id ? ` class="lit"` : ""}><b>${clock(x.at)}</b><span>${esc(x.what)}${x.n ? `, ${x.n}` : ""}</span><i>${esc(whoIs(x))}</i><button type="button" class="lnk" data-k="later" data-again${act("later", x.id)} aria-label="${esc(`${x.what}: 15 minutes later`)}">15 later</button></li>`;
const VIEW = (S) => `${titleRun(S)}<div class="left" data-k="left"><ol class="day1" data-k="lst" data-scroll>${S.list.map(lineEl).join("")}</ol></div>`;
Object.assign(ACT, {
  later: (id) => { UI.lit = null; do1("move", id, Store.S.list.find((x) => x.id === id).plan + 15, true); },
  /* somebody has pressed its name in another tool (CORE.door) */
  show: (id, keys) => { UI.lit = id; draw({ plain: true }); const e = field(`t-${id}`); e?.scrollIntoView({ block: "nearest" }); if (keys === true) $("button", e)?.focus({ preventScroll: true }); },
});
