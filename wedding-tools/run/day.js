/* ===== the page: the day as a list, and the arc beside it =====
   They are one thing. What is pointed at in the one is lit in the other, and what somebody turns, types or adds is seen in both before it is kept.
     seen()        the day as it is shown: { S, id, said, fresh }. As it is kept, or as it would be with what is being tried just now. Nothing of that is kept until they let go or press Enter (turn.js)
     light(id)     the pointer or the keyboard is on this one. It draws nothing again, so it is there in the same frame
     UI.tab        "all", "open" (what is missing), or the id of whoever looks after something          UI.open    the thing whose line is open          UI.type   the one whose hour is a field now
     UI.trial      { op, id, how } a change that is being tried. how: "hand", "pull", "keys" or "type"          UI.along  whether what comes after goes along: null is as it usually does
     UI.add        what stands in the field that adds. UI.addT: the hour, when it is asked for on its own (null: it isn't). UI.flip: the other one of the two hours it could be          UI.seek   what stands in the field with the guest list, or null
     UI.only       { id, m } the last change took others along, and it can be for this one alone          UI.outs   what was taken out is shown */
Object.assign(UI, { find: "", tab: "all", open: "", hot: "", type: "", trial: null, along: null, add: "", addT: null, flip: false, seek: null, outs: false, only: null, last: "" });
const { VIEW, seen, light, readAdd, isGap, nameOf1, shortName, subOf, dateOf, ownOf, carersOf, shortOf, goesAlong, news1 } = (() => {
/* ---------- words ---------- */
const isGap = (x) => !!x.book && !x.book.who, nameOf1 = (x) => (x.id === "dinner" && x.n ? `Dinner for ${x.n}` : x.what), hourText = (m) => clock(m) + (m >= 1440 ? "<small>am</small>" : "");
/* what a piece of the arc is called beside it: one word, two at the most. Somebody's own words stay their own */
const SHORT = { "Flowers arrive": "Flowers", "Cake arrives": "Cake", "Photographer arrives": "Photographer", "The car": "Car", "Guests arrive": "Guests", "Family photos": "Photos", "Everybody to their table": "Tables", "The cake is cut": "Cake is cut", "Evening guests": "Evening", "Photographer leaves": "Photographer leaves", "Hair and make-up": "Hair" }, shortName = (x) => { const s = SHORT[x.what] || (/ gets? dressed$/.test(x.what) ? "Dressing" : ""), t = s || x.what; return !s && t.length > 17 ? `${t.slice(0, 15).replace(/[\s,.'’-]+$/, "")}…` : t; };
/* what is still missing: nobody is booked, or somebody has no chair */
const isOpen = (x) => isGap(x) || x.id === "tables" && !!Store.S.noChair?.length;
const subOf = (x) => [x.long > 10 && x.id !== "dance" && `until ${clock(x.at + x.long)}`, isGap(x) ? "nobody yet" : x.book?.who].filter(Boolean).join(", ") || x.who.map((p) => shortOf(p.name)).join(" and ");
const dateOf = (iso, wide) => `${wide > 330 ? `${weekday(iso)} ` : ""}${dayText(iso, Store.S.day)}`;
const toGo = ({ today, day }) => { const n = day ? daysTo(today, day) : null; return n === null ? "" : n < 0 ? "Married" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : `<b>${n}</b> days to go`; };
/* whoever looks after something or has the sheet: who has it first, then who has most to look after. Their first name, and a letter more when there are two of them */
const carersOf = (S) => { const n = new Map(S.given.map((g) => [g.id, { id: g.id, name: g.name, n: 0, has: true }])); for (const x of S.list) for (const p of x.who) { const c = n.get(p.id) || { id: p.id, name: p.name, n: 0, has: false }; c.n++; if (!c.name) c.name = p.name; n.set(p.id, c); } return [...n.values()].filter((c) => c.name).sort((a, b) => b.has - a.has || b.n - a.n); };
const shortOf = (name, all = carersOf(Store.S)) => { const [one, ...rest] = String(name || "").split(" "); return all.some((c) => c.name !== name && c.name.split(" ")[0] === one) && rest.length ? `${one} ${rest.at(-1)[0]}.` : one; };
/* who comes after it goes along: with what is a part of the day and takes a while. When somebody arrives earlier, dinner doesn't */
const goesAlong = (x) => !x.own && x.long > 0 && !["hair", "flowers", "cake", "car", "dress", "photographer", "leaves", "last"].includes(x.id);

/* ---------- the line somebody types ----------
   The rules read it (words.js). Without an hour in it the hour is asked for on its own (UI.addT), and read as if it had stood there. When it could just as well be the other half of the day, the other one is offered in the line */
const readAdd = () => {
  let l = UI.add.trim() ? Store.read(UI.add) : null; if (l && l.at === null && UI.addT?.trim()) { const m = Store.read(`${UI.add} at ${UI.addT}`); l = m?.at === null || !m ? { ...l, at: hourOf(UI.addT, "day") } : { ...m, what: l.what, who: l.who, id: l.id }; } if (!l) return null;
  return { ...l, ...(UI.flip && l.other !== null && { at: l.other, other: l.at }), other: l.sure || l.other === null ? null : UI.flip ? l.at : l.other };
};
const partOf1 = (m) => (m >= 1440 ? "at night" : m >= 1080 ? "in the evening" : m >= 720 ? "in the afternoon" : "in the morning");

/* ---------- what is shown ---------- */
let LOOK = { S: null, id: "", said: "", fresh: false }; UI.fresh = newOwn(); /* the id of whatever is being typed, and it keeps that when it is in */
const seen = () => LOOK, look = () => {
  const t = UI.trial, w = t && Store.would(...t.op); if (w) return { S: w.S, id: t.id, said: w.said, fresh: false }; if (t) return { S: Store.S, id: t.id, said: "", fresh: false };
  const l = readAdd(), n = l && l.what && l.at !== null && Store.would("add", l, UI.fresh); if (n) { const id = n.S.list.some((x) => x.id === UI.fresh) ? UI.fresh : l.id; return { S: n.S, id, said: n.said, fresh: true }; } return { S: Store.S, id: "", said: "", fresh: false };
};
/* what has another time than it is kept with */
const others = (S) => { const was = new Map(Store.S.list.map((x) => [x.id, x.plan])); return S.list.filter((x) => was.has(x.id) && was.get(x.id) !== x.plan).map((x) => x.id); };
const pick = (S) => (UI.tab === "all" ? null : UI.tab === "open" ? isOpen : (x) => x.who.some((p) => p.id === UI.tab));
const how = () => {
  const { S, id, fresh } = LOOK, t = UI.trial, n = t ? others(S).filter((x) => x !== id).length : 0, hot = t || fresh ? id : UI.last || UI.hot || UI.type || UI.open;
  return { hot, held: t?.how === "hand" || t?.how === "pull" ? id : "", turn: t?.turn, typing: t?.how === "type", only: pick(S), fresh: fresh ? id : "", lag: null, ...(t && { sub: n ? `${n} more ${n > 1 ? "move" : "moves"} with it` : "only this one" }), ...(fresh && { sub: subFresh(S.list.find((x) => x.id === id)) }) };
};
const subFresh = (x) => (x?.who.length ? x.who.map((p) => shortOf(p.name)).join(" and ") : "Enter puts it in");
/* 12 more go along: in the line of what is moved, and in the middle of the arc */
const alongN = () => (UI.trial ? others(LOOK.S).filter((x) => x !== LOOK.id).length : 0);
const light = (id = "") => { if (UI.hot === id) return; UI.hot = id; if (id) UI.last = ""; warm(); if (LOOK.S) Arc.show(LOOK.S, how()); }, warm = () => { for (const e of $$(".ln")) e.toggleAttribute("data-my-hot", e.dataset.id === UI.hot); };

/* ---------- the title row ---------- */
const titleRun = (S) => {
  const D = isPhone() ? { ...S.day, place: "" } : S.day, note = UI.only && UI.done && !UI.done.old && !UI.note ? noteEl().replace(/(?:\d+|one) things?(?: [a-z]+){0,3} moved with (?:it|them)/, (t) => `<button type="button" class="lnk" data-k="only2" data-do="only" tabindex="-1" title="Put ${/^(1|one) /.test(t) ? "it" : "them"} back">${t}</button>`) : noteEl(), rest = !UI.note && !UI.done, by = S.late?.who && S.given.find((g) => g.id === S.late.who)?.name,
    /* on the day somebody can have pressed that they are late. Before it: which times are only the usual ones */
    from = rest && S.late ? `${by ? `${shortOf(by)} says everything` : "Everything"} from ${spoken(S.late.from)} on is ${lasts(S.late.by)} later.` : rest && !S.asks && !Store.canUndo && !isPhone() && S.list.some((x) => x.usual) ? "Usual times. Bold ones are set." : "";
  return `<div class="titlerow" data-k="titlerow">${isPhone() ? NARROW.menu : ""}<div class="tl" data-k="tl"><div class="who" data-k="who"><h1>Run sheet</h1><span class="meta">${Couple.headEl(D, toGo(D), esc) || Couple.undated(Couple.placeEl(D.place, esc))}</span></div>${note}${UI.only && UI.done && !UI.done.old && !UI.note ? `<button type="button" class="only1" data-k="only" data-do="only">Only this one</button>` : ""}${undoEl()}${from ? `<p class="from1${S.late ? " two1" : ""}" data-k="from1">${esc(from)}</p>` : ""}</div></div>`;
};

/* ---------- the tabs, and the one field that adds ---------- */
const tabsOf1 = (S) => { const l = carersOf(S).filter((c) => c.n || c.has).slice(0, innerWidth > 1700 ? 3 : 2), gaps = S.list.filter(isOpen).length; return [["all", "The day", S.list.length], ...l.map((c) => [c.id, shortOf(c.name), c.n]), ...(gaps ? [["open", "Still open", gaps]] : [])]; };
const tabsEl = (S) => { const l = tabsOf1(Store.S); if (!l.some(([k]) => k === UI.tab)) UI.tab = "all"; return `<div class="tabs1" data-k="tabs1"><div class="tbs1" data-k="tbs1" role="tablist" aria-label="The day">${l.map(([k, t, n]) => `<button type="button" class="tb1" data-k="tab-${esc(k)}" role="tab" aria-selected="${k === UI.tab}" tabindex="${k === UI.tab ? 0 : -1}"${act("tab", k)}><span class="tw1" data-t="${esc(t)}">${esc(t)}</span><b>${n}</b></button>`).join("")}<i class="tline1" data-k="tline1" data-own aria-hidden="true"></i></div>${addEl()}</div>`; };
const addEl = () => { const t = UI.add.trim(), l = t && readAdd(), ok = l && l.what && l.at !== null; return `<label class="addf" data-k="addf"><i class="ap" data-k="ap">${ico("plus")}</i><input data-k="add" data-type="add" data-enter="add" data-esc="noadd" value="${esc(UI.add)}" placeholder=" " aria-label="Add something to the day, such as Granny's lift at 1, Rob" autocomplete="off" spellcheck="false"><span class="ph2" data-k="ph2" aria-hidden="true"><b>Add</b> “Granny's lift at 1, Rob”</span>${!t ? "" : `${UI.addT !== null ? `<input class="adt" data-k="addt" data-type="addTime" data-enter="add" data-esc="noaddT" value="${esc(UI.addT)}" placeholder="What time?" aria-label="At what time?" autocomplete="off" spellcheck="false">` : ""}${ok ? `<button type="button" class="ad1" data-k="ad1" data-do="add">Add<kbd aria-hidden="true">Enter</kbd></button>` : UI.addT !== null ? "" : l?.what ? `<button type="button" class="aw" data-k="aw" data-do="askT">What time?</button>` : `<span class="aw" data-k="aw">What is it?</span>`}`}</label>`; };

/* ---------- the list ---------- */
/* its mark is its piece of the arc, small: a piece, a dot for what goes on beside it, the seal, and an empty one when nobody is booked */
const markEl = (x, out) => { const c = isGap(x) ? "gap" : "", col = isGap(x) ? "" : ` style="background:${Arc.tint(!x.usual, x.at)}"`; return x.id === "ceremony" ? `<svg class="mk seal1" data-k="mk" viewBox="-9 -9 18 18" aria-hidden="true"><circle r="9"/><circle class="r2" cx="-1.7" r="2.8"/><circle class="r2" cx="1.7" r="2.8"/></svg>` : `<i class="mk ${out ? "dot2" : ""} ${c}" data-k="mk"${col}></i>`; };
/* where it is known from. A press on the name leads there */
const fromEl = (x, S) => {
  const put = (k, t) => `${ico(k)}<span class="ft" data-k="ft">${t}</span>`, to = (part, id, t) => `<button type="button" class="lnk" data-k="fl"${act("to", part, id)}>${t}</button>`, nav1 = (part, t) => `<button type="button" class="lnk" data-k="fl"${act("nav", part)}>${t}</button>`;
  if (x.book) return put("money", isGap(x) ? (x.book.cost ? to("money", x.book.cost, "nobody yet") : nav1("Money", "nobody yet")) : x.book.cost ? to("money", x.book.cost, esc(x.book.who)) : esc(x.book.who));
  if (x.id === "leaves") { const b = Store.S.list.find((y) => y.id === "photographer")?.book; if (b?.who) return put("money", b.cost ? to("money", b.cost, esc(b.who)) : esc(b.who)); }
  if (x.id === "guests" && S.dinner.n) return put("guests", nav1("Guests", `${innerWidth > 1700 || !S.dinner.children ? count(S.dinner.n, "person", "people") : S.dinner.n}${S.dinner.children ? `, ${S.dinner.children} of them children` : ""}`));
  if (x.id === "evening" && x.n) return put("guests", nav1("Guests", `${x.n} more ${x.n > 1 ? "come" : "comes"}`));
  if (x.id === "tables" && x.n) { const n = S.noChair?.length || 0; return put("seating", nav1("Seating", n ? `${n} ${n > 1 ? "have" : "has"} no chair yet` : "everybody has a chair")); }
  return x.where ? `<span class="ft at1" data-k="ft">${esc(x.where)}</span>` : "";
};
const badge = (name) => `<u aria-hidden="true">${esc((name || "?")[0].toUpperCase())}</u>`, whoText = (x) => x.who.map((p) => shortOf(p.name)).join(" and ");
const whoEl = (x) => `<button type="button" class="wh1${x.who.length ? "" : " none"}" data-k="wh"${act("who", x.id)} aria-label="${esc(x.who.length ? `${whoText(x)} looks after ${x.the}. Change that` : `Who looks after ${x.the}?`)}">${x.who.length ? `${x.who.slice(0, 2).map((p) => badge(p.name)).join("")}<span>${esc(whoText(x))}</span>` : `<span>Who?</span>`}</button>`;
const hourEl = (x) => (UI.type === x.id ? `<input class="hr1 ty1" data-k="hi-${x.id}" data-type="hour" data-of="${x.id}" data-enter="hourDone:${x.id}" data-esc="hourNo:${x.id}" data-leave="hourDone:${x.id}" value="${clock(x.at)}" aria-label="${esc(`At what time? It is ${spoken(x.at)} now`)}" autocomplete="off" spellcheck="false">` : `<button type="button" class="hr1" data-k="hr-${x.id}" data-hour="${x.id}"${act("hour", x.id)} aria-label="${esc(`${nameOf1(x)}, ${spoken(x.at)}. Change the time`)}" title="${x.usual ? "The usual time. " : ""}Press to type another one, or pull it up and down">${hourText(x.at)}</button>`);
/* while an hour is changed: does what comes after go along? The hours of the ceremony and the evening take along what hangs on them */
const alongEl = (x) => {
  const t = UI.trial?.id === x.id ? UI.trial : null, n = alongN(); if (!t && UI.type !== x.id || t && t.op[0] !== "move" && t.op[0] !== "hour") return ""; if (x.id === "ceremony" || x.id === "evening") return `<span class="al1" data-k="al">${n ? `${n} more ${n > 1 ? "go" : "goes"} along${Store.S.list.some((y) => y.id !== x.id && !y.usual) ? ", what people were told stays" : ""}` : "What hangs on it goes along"}</span>`;
  const on = UI.along ?? goesAlong(x), b = (v, t1) => `<button type="button" data-k="al-${v}" aria-pressed="${on === !!v}"${act("along", x.id, v)}>${t1}</button>`; return `<span class="al1 sw2" data-k="al" role="group" aria-label="What goes along">${b(0, "Only this")}${b(1, "All that comes after, too")}</span>`;
};
const rowEl = (x, S, side, moved) => {
  const al = alongEl(x), l = LOOK.fresh && LOOK.id === x.id ? readAdd() : null, open = UI.open === x.id, new1 = LOOK.fresh && LOOK.id === x.id, at = ` data-k="t-${esc(x.id)}" data-id="${esc(x.id)}"`;
  return `<li class="ln${x.usual ? " us" : ""}${open ? " open" : ""}${new1 ? " new1" : ""}${moved.has(x.id) ? " mv" : ""}${x.id === "ceremony" ? " key air" : x.id === "evening" ? " air" : ""}${UI.trial?.id === x.id ? " try" : ""}"${at}><div class="rw1" data-k="rw" data-stay><button type="button" class="rb1" data-k="rb" aria-expanded="${open}"${act("open", x.id)} aria-label="${esc(`${clock(x.at)}, ${nameOf1(x)}${x.note ? `. ${x.note}` : ""}`)}"></button>${markEl(x, side.has(x.id))}${hourEl(x)}${open ? `<input class="nm1 ni1" data-k="ni-${x.id}" data-enter="name:${x.id}" data-esc="shut" data-leave="name:${x.id}" value="${esc(x.what)}" aria-label="What it is called" autocomplete="off" spellcheck="false">` : `<span class="nm1" data-k="nm"><span class="nx">${esc(nameOf1(x))}</span>${x.note ? `<span class="nt1">${esc(x.note)}</span>` : ""}</span>`}${al || `<span class="fm1" data-k="fm">${l && l.other !== null && l.other !== undefined ? `<button type="button" class="lnk flip1" data-k="flip" data-do="flip">or ${clock(l.other)} ${partOf1(l.other)}?</button>` : fromEl(x, S)}</span>${open ? "" : whoEl(x)}`}</div>${open ? bedEl(x, S) : ""}</li>`;
};
/* an open line: how long, who, a word for whoever has the page, and out. What stands there is changed where it stands */
const short1 = (n) => { const h = Math.floor(n / 60), m = n % 60; return !n ? "a moment" : [h && `${h} ${h > 1 ? "hours" : "hour"}`, m && (h ? m : `${m} minutes`)].filter(Boolean).join(" "); };
const bedEl = (x, S) => {
  const has = S.given[0] || carersOf(S)[0], said = UI.seek ?? "", sure = new Set(x.who.map((p) => p.id)), l = UI.seek === null ? [] : (said.trim() ? Store.people(said, 5) : ownOf(S)).filter((p) => !sure.has(p.id)).slice(0, 5);
  return `<div class="bed1" data-k="bed"><div class="lg1" data-k="lg"><button type="button" class="st1" data-k="less" data-again${act("longer", x.id, -1)} aria-label="Shorter"${x.long ? "" : " disabled"}>−</button><span data-k="lt" aria-live="polite">${short1(x.long)}</span><button type="button" class="st1" data-k="more" data-again${act("longer", x.id, 1)} aria-label="Longer">+</button></div>
<div class="wf1" data-k="wf" data-stay>${x.who.map((p) => `<span class="chip1" data-k="c-${p.id}">${badge(p.name)}${esc(shortOf(p.name))}<button type="button" class="cx1"${act("whoNo", x.id, p.id)} aria-label="${esc(`${shortOf(p.name)} doesn't look after it`)}">${ico("cross")}</button></span>`).join("")}<input data-k="wi-${x.id}" data-type="seek" data-enter="whoFirst:${x.id}" data-esc="noseek" value="${esc(said)}" placeholder="${x.who.length ? "and who else?" : "Who looks after it?"}" aria-label="Who looks after it?" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="${!!l.length}">${l.length ? `<div class="pop1" data-k="pop1" role="listbox">${l.map((p, i) => `<button type="button" role="option" data-k="p-${p.id}" class="${i || !said.trim() ? "" : "on"}"${act("whoAdd", x.id, p.id)}>${badge(p.name)}<span>${esc(p.name)}</span></button>`).join("")}</div>` : ""}</div>
<input class="nf1" data-k="nf-${x.id}" data-enter="note:${x.id}" data-esc="shut" data-leave="note:${x.id}" value="${esc(x.note)}" placeholder="${esc(`A note for ${has ? shortOf(has.name) : "whoever has the page"}`)}" aria-label="A note" autocomplete="off">${x.id === "ceremony" ? "" : `<button type="button" class="tk1" data-k="tk"${act("out", x.id)}>Take it out</button>`}</div>`;
};
/* whom one would think of first: whoever looks after something already, the two of them, and whoever has the sheet */
const ownOf = (S) => { const l = carersOf(S).map((c) => ({ id: c.id, name: c.name })), two = Couple.seats(S.day).flatMap((n) => Store.people(n, 1)); return [...new Map([...l, ...two].map((p) => [p.id, p])).values()]; };
const outEl = (S) => (!S.out.length || UI.tab !== "all" ? "" : `<li class="outs1" data-k="outs"><button type="button" class="lnk" data-k="outsb" data-do="outs" aria-expanded="${UI.outs}">${S.out.length} taken out</button>${UI.outs ? S.out.map((x) => `<button type="button" class="ob1" data-k="o-${esc(x.id)}"${act("back", x.id)}><span>${esc(nameOf1(x))}</span><b>Put it back</b></button>`).join("") : ""}</li>`);

/* the arc is one stop for the keyboard: up and down light another piece, left and right turn it (turn.js) */
const arcEl = (S) => { const x = S.list.find((y) => y.id === UI.lit) || S.list.find((y) => y.id === "ceremony") || S.list[0]; return `<div class="arc1" data-k="arc1" data-keep data-own role="slider" tabindex="0" aria-label="The day as an arc. Up and down choose, left and right change the time" aria-valuemin="0" aria-valuemax="1800" aria-valuenow="${x?.at ?? 0}" aria-valuetext="${x ? esc(`${nameOf1(x)}, ${spoken(x.at)}`) : ""}"></div>`; };
const VIEW = () => {
  LOOK = look(); const { S } = LOOK, only = pick(S), side = new Set(arcOf(S).list.filter((p) => p.out).map((p) => p.id)), moved = new Set(others(S)); Arc.span(S);
  const rows = S.list.filter((x) => !only || only(x) || LOOK.fresh && x.id === LOOK.id);
  return `${titleRun(Store.S)}<div class="body1" data-k="body1" data-scroll><div class="left" data-k="left">${tabsEl(S)}<div class="scr1" data-k="scr1" data-scroll><ol class="lst1" data-k="lst1" data-own>${rows.map((x) => rowEl(x, S, side, moved)).join("")}${rows.length ? "" : `<li class="none1b" data-k="none">Nothing yet. Press Who? beside a time.</li>`}${outEl(S)}</ol></div></div><div class="side1${Store.S.asks === "hour" ? ` asks1${S.asks ? " asks2" : ""}` : ""}" data-k="side1" data-give="${UI.give?.at || ""}">${arcEl(S)}${askEl(S)}${giveEl(S)}</div></div>`;
};
/* nobody has said when the ceremony is: that is the only thing to ask, and the day falls into place around the answer */
const askEl = (S) => (Store.S.asks !== "hour" ? "" : `<label class="ask1" data-k="ask1"><span>When is the ceremony?</span><input data-k="askh" data-type="askHour" data-enter="askDone" data-esc="askNo" value="" placeholder="2:00" aria-label="When is the ceremony?" autocomplete="off" spellcheck="false"><i>${UI.trial ? "Enter, and the day stands" : "The day falls into place around it"}</i></label>`);

/* ---------- after every drawing ----------
   Lines that have another place glide there from wherever they are at that moment, and never wait for each other */
const TOPS = new Map(), RUN = new Map(); let first1 = true, wide1 = 0, lit1 = 0;
const glideRows = () => {
  const rows = $$(".lst1 > li"), calm = Move.calm.matches || first1 || wide1 !== innerWidth, now = new Map(); wide1 = innerWidth;
  const at = rows.map((e) => [e, e.dataset.k, e.offsetTop]), off = new Map(at.filter(([, k]) => RUN.get(k)?.playState === "running").map(([e, k]) => [k, new DOMMatrixReadOnly(getComputedStyle(e).transform).m42]));
  for (const [e, k, top] of at) {
    now.set(k, top); if (calm) continue; const was = TOPS.get(k), d = (was === undefined ? 0 : was - top) + (off.get(k) || 0); if (was === top) continue; RUN.get(k)?.cancel();
    if (was === undefined) { if (TOPS.size) RUN.set(k, e.animate([{ opacity: 0, transform: "translateY(-6px)" }, { opacity: 1, transform: "none" }], { duration: 240 * Move.slow, easing: EASE })); continue; }
    if (Math.abs(d) > .5) RUN.set(k, e.animate([{ transform: `translateY(${d}px)` }, { transform: "none" }], { duration: 400 * Move.slow, easing: "cubic-bezier(.25,1.12,.4,1)" }));
  }
  TOPS.clear(); for (const [k, v] of now) TOPS.set(k, v);
};
/* all of the day at once where there is room for it: a line is between 38 and 44 high. Otherwise it is as the others have it, and scrolls */
const fit = () => { const box = field("scr1"), l = field("lst1"); if (!box || !l || isPhone()) return l?.style.removeProperty("--rw"); const n = Math.max(1, LOOK.S.list.length) + (Store.S.out.length ? .8 : 0), top = innerWidth > 1400 ? 44 : 40, fits = (air) => Math.floor((box.clientHeight - 6 - 2 * air) / n), air = fits(14) >= 37 ? 14 : 8, room = fits(air); l.style.setProperty("--rw", `${room >= 36 ? Math.min(top, room) : 40}px`); l.style.setProperty("--air", `${room >= 36 ? air : 12}px`); more1(); };
/* more of it is below the edge: the last lines fade towards it */
const more1 = () => { const box = field("scr1"); if (box) box.toggleAttribute("data-my-more", !isPhone() && box.scrollHeight - box.clientHeight - box.scrollTop > 12); }; addEventListener("scroll", (e) => { if (e.target?.dataset?.k === "scr1") more1(); }, true);
const underline = () => { const t = field(`tab-${UI.tab}`), l = field("tline1"); if (t && l) { l.style.width = `${t.offsetWidth}px`; l.style.transform = `translateX(${t.offsetLeft}px)`; if (first1) requestAnimationFrame(() => l.classList.add("go1")); } };
/* what has moved with it keeps its colour for a moment */
const news1 = (ids) => { clearTimeout(lit1); for (const e of $$(".ln")) e.toggleAttribute("data-my-moved", ids.includes(e.dataset.id)); lit1 = setTimeout(() => $$("[data-my-moved]").forEach((e) => e.removeAttribute("data-my-moved")), 1500 * Move.slow); };
AFTER.push(() => { fit(); glideRows(); underline(); warm(); const a = field("arc1"); if (a) { Arc.mount(a); Arc.show(LOOK.S, how()); if (first1) { Arc.rest(); Arc.begin(); } } first1 = false; });
return { VIEW, seen, light, readAdd, isGap, nameOf1, shortName, subOf, dateOf, ownOf, carersOf, shortOf, goesAlong, news1 };
})();
