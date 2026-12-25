/* ===== the page at a computer =====
   Left what they work in, right the ring. Everything opens in the list, under the name it belongs to, so the ring never moves.
     the tabs         who hasn't replied, who is coming, who can't come. Each has its mark from the ring, so the tabs are its legend. At the right end of their row a field that finds, and Add guests
     the quiet line   what belongs to that part of the list, and the one thing to do with it
     the list         one part of it. Whoever was added since stands on top
     the first line   only while they add, and while they make the list: a name, Enter, the next name. A pasted list goes in the same way (add.js understands it). It stands over the people who have no invitation yet, because that is where a new name goes
   A phone has its own page (phone.js), with the same lines and cards.
     UI.tab    which part is shown. "": the first one that has something to do      UI.pin   { id, k }  the open family, and the part it was opened in: its line stays there until it shuts
     UI.adds   the first line is open      UI.from   the part they came from when they opened it
     UI.stay   { id: { k, ids, mine } }  a line that has just been answered stands where it stood (list.js). mine: they answered it themselves, with the mouse
     UI.asks   who has just said yes and hasn't said what they eat: the sentence beside Undo asks it      UI.finder   the field behind the magnifier is open, in a window that has no room for it */
Object.assign(UI, { tab: "", pin: null, asks: null, finder: false, adds: false, from: "" });
const TABS = [["waiting", "No reply yet"], ["yes", "Coming"], ["no", "Can't come"], ["notInvited", "Not invited yet"]], onDesk = () => !isPhone();
const inTab = (f, k) => (k === "yes" ? f.coming : f[k]), tabNow = (S) => { const f = facts(S); if (making(S)) return "notInvited"; if (UI.tab && (UI.tab !== "notInvited" || f.notInvited || UI.adds)) return UI.tab; return f.waiting ? "waiting" : f.notInvited ? "notInvited" : "yes"; };
const tabsOf = (S) => { const f = facts(S), k = tabNow(S); return TABS.filter(([t]) => t !== "notInvited" || f.notInvited || k === t); };
/* a window with no room for the field has the magnifier alone */
const tight = (S) => innerWidth <= 1400 || innerWidth <= 2060 && !making(S) && tabsOf(S).length > 3;
const tabsEl = (S) => {
  const f = facts(S), k = tabNow(S), q = UI.find.trim(), one = making(S), none = !S.households.length;
  /* the numbers turn by themselves, as those who are on their way arrive (marks.js). What is read aloud is true at once */
  const tabs = one ? `<h2 class="tab" data-k="tab-one" data-part="notInvited">${none ? "Who would you like there?" : `<i class="tm notInvited" data-k="tm"></i><span class="tw">On your list</span><b class="tn" data-k="tn" data-keep>${f.guests + f.two}</b>`}</h2>` : tabsOf(S).map(([t, l]) => `<button type="button" class="tab" data-k="tab-${t}" data-part="${t}" role="tab" aria-selected="${!q && t === k}" tabindex="${t === k ? 0 : -1}" aria-label="${l}, ${inTab(f, t)}"${act("tab", t)}><i class="tm ${t}" data-k="tm"></i><span class="tw" data-t="${l}">${l}</span><b class="tn" data-k="tn" data-keep>${RG.list ? countOf(f, t) : inTab(f, t)}</b></button>`).join("");
  return `<div class="tabs${q ? " off" : ""}${!one && tabsOf(S).length > 3 ? " four" : ""}" data-k="tabs"><div class="tbl" data-k="tbl"${one ? "" : ' role="tablist" aria-label="Your guests"'}>${tabs}</div>${none ? "" : `<div class="tre" data-k="tre">${finderEl(S)}${btn("Add guests", "adding", { icon: "plus", cls: "addg", label: "Add guests" })}</div>`}<i class="tline" data-k="tline" data-own aria-hidden="true"></i></div>`;
};
const finderEl = (S) => { const small = tight(S), on = !small || UI.finder || !!UI.find; return `<label class="fnd${small ? " tight" : ""}${on ? " on" : ""}" data-k="fnd">${on ? `<i class="fgo" data-k="fgi">${ico("search")}</i>` : `<button type="button" class="fgo" data-k="fgo" data-do="finder" aria-label="Find a guest">${ico("search")}</button>`}<input data-k="find" data-type="find" data-enter="first" data-esc="unfind" value="${esc(UI.find)}" placeholder="Find a guest" aria-label="Find a guest" tabindex="${on ? 0 : -1}" autocomplete="off" spellcheck="false">${UI.find ? `<button type="button" class="fgx" data-k="fgx" data-do="nofind" aria-label="Show everybody">${ico("cross")}</button>` : ""}</label>`; };

/* ---------- the quiet line ---------- */
const word1 = (k, does, t, cls = "") => `<button type="button" class="ql1 ${cls}" data-k="${k}"${does}>${t}</button>`;
/* the number the venue needs: the one line about it, and everything else is behind it */
const numberSay = (S) => {
  if (isOver(S) || !facts(S).yes) return ""; const place = esc(S.place || "the venue"), Place = esc(S.place || "The venue"), h = house(), to = (t, hot) => word1("nv", act("open", "venue"), t, hot ? "hot" : "");
  if (h?.off) return to(`You told ${place} ${h.sent.n}. It is ${h.now} now`, true); if (h?.sent) return to(`You told ${place} ${h.sent.n}`); if (S.told) return to(`What you told ${place}`);
  return to(S.finalBy ? `${Place} needs the number by ${esc(dayText(S.finalBy, S))}` : `The number for ${place}`);
};
/* f: the facts, or while somebody is on their way to the ring the ones that can be seen (factsSeen) */
const quietSay = (S, f) => {
  const k = tabNow(S), n = split(S, f, k), parts = / for /.test(n) ? n : ""; if (UI.find.trim()) { const n = foundIn(S).reduce((a, [, , L]) => a + L.length, +usFound(S)); return n ? `${n} found` : offRows(S, UI.find.trim()) ? "" : "Nobody on your list is called that"; }
  if (making(S)) return "Nobody hears anything until you send it"; if (k === "yes") return UI.open === "venue" ? "" : numberSay(S); /* open, it is the heading of its card */ if (k === "no") return ""; if (k !== "waiting") return parts || "Nobody hears anything until you send it";
  return !f.waiting ? "" : f.yes && f.dayOpen && !isOver(S) ? `${still1(f.dinnerMost, "dinnerMost")} for dinner if ${lastOnes(S) || "everybody says yes"}` : parts;
};
const quietNow = (S) => { const e = onDesk() && field("qa"); if (!e || UI.find.trim() || tabNow(S) !== "waiting") return; const t = quietSay(S, factsSeen(S)); if (e.says !== t) { e.says = t; if (e.innerHTML !== t) e.innerHTML = t; } };
const quietEl = (S) => {
  const f = facts(S), k = tabNow(S), put = (r = "") => `<div class="ql" data-k="ql"><p class="qa" data-k="qa">${quietSay(S, factsSeen(S))}</p><div class="qb" data-k="qb">${r}</div></div>`; if (UI.find.trim()) return put();
  if (making(S)) return put(S.households.length ? dateEl(S, "replyBy", "It asks them to reply by") : "");
  const L = partsIn(S, k); if (k === "waiting") return put(f.waiting ? dateEl(S, "replyBy", S.replyBy && S.today > S.replyBy ? "You asked for a reply by" : "Replies due by") + (nextIn(S, k, L) ? word1("ag1", act("askOn", k), "Ask them again", "hot") : "") : "");
  if (k === "notInvited") return put(L.length > 1 && !UI.run && !isOver(S) ? word1("allasked", act("hasAll"), "All invited already") + btn("Send the invitations", "run", { k: "run", cls: "sm pri" }) : "");
  return put(k === "yes" && !UI.fed && f.foodOpen && !isOver(S) ? word1("fo", act("hungry"), `${f.foodOpen} ${f.foodOpen > 1 ? "haven't" : "hasn't"} said what they eat`, "hot") : "");
};

/* ---------- the first line ---------- */
const firstEl = (S) => {
  if (!UI.adds && !making(S) || UI.find.trim()) return ""; const t = UI.add || "", rows = t.trim() ? rowsNow(S) : [], ok = rows.filter(goesIn), n = total(ok, (r) => r.people.length), one = rows.length === 1 && ok.length === 1 && asLine(S, ok[0]), as = one && one.who.join(""), say = one && [fold(as) === fold(t) ? "" : esc(as), one.say].filter(Boolean).join(", ");
  return `<div class="first${t.trim() ? " has" : ""}${rows.length > 1 ? " many" : ""}" data-k="first"${((x) => (x ? ` data-says="${esc(x)}"` : ""))(typedSay(S))}><label class="fl1" data-k="fl1"><i class="fp" data-k="fp0">${ico("plus")}</i><textarea data-k="add" data-type="add" data-enter="add" data-esc="noadd" rows="${Math.min(4, Math.max(1, t.split("\n").length))}" aria-label="Add a guest" placeholder="${S.households.length ? "Their names" : "Type the first names"}" autocomplete="off" spellcheck="false">${esc(t)}</textarea></label><span class="fr" data-k="fr">${!t.trim() ? `<span class="fh" data-k="fh">Like Tom Daly + guest + 2 children<span class="ph2">, or paste a list</span></span>${making(S) ? "" : `<button type="button" class="fdn" data-k="fdn" data-do="noadd">Done</button>`}` : `${say ? `<span class="fs1" data-k="fs1">${say}</span>` : ""}<label class="tk ev" data-k="ev"><input type="checkbox" data-k="eve" data-type="eve"${UI.eve ? " checked" : ""}><span>Evening only</span></label>${btn(n > 1 ? `Add ${n}` : "Add", "add", { k: "addb", cls: `sm${n ? " pri" : ""}`, off: !n, key: "Enter" })}`}</span></div>`;
};
/* what isn't clear yet, or is more than one line: it stands under the field as it is going to stand in the list */
const typedNow = (S) => { const l = UI.add?.trim() ? rowsNow(S) : []; return l.length > 1 || l.some((r) => !goesIn(r)) ? `<ul class="rows typed" data-k="typed">${typedRows(S)}</ul>` : ""; };

/* ---------- a line, and what opens under it ---------- */
const BED = `<i class="bed" data-k="bed" data-own aria-hidden="true"></i>`, ICO_TICK = `<svg class="tk1" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="m3.2 8.5 3.1 3.1 6.5-7"/></svg>`;
/* its words are there twice, on its ground and on the colour that spreads over it (data-l), so they can be read in every moment */
/* n: how many of them it is about. Coming has a stroke of the ring for each, Can't come has the point, and they are what flies there (marks.js). 0: it isn't an answer */
const B2 = (cls, k, does, l, more = "", n = 1) => `<button type="button" class="${cls}" data-k="${k}" data-l="${l}" data-n="${Math.min(n, 4)}" data-own${does}${more}><span class="aw">${n ? `<i class="bm" data-k="bm">${"<i></i>".repeat(cls === "a1" ? Math.min(n, 4) : 1)}</i>` : ""}${cls === "a1" ? ICO_TICK : ""}${l}</span></button>`;
/* did: it has been given, and stands there until the line goes. some: the third way, for whoever is not alone on their line */
const answers = (a, b, label, { cls = "", some = "", did = "", n = 1 } = {}) => `<span class="ans${cls}" data-k="q"${did ? ` data-did="${did}"` : ""} role="group" aria-label="${esc(label)}">${some}${B2("a1", "yes", a[1], a[0], ' data-next="230"', n)}${B2("a2", "no", b[1], b[0], ' data-next="230"', n)}</span>`;
/* the same two for one of them, in the card. The one that is true says so, and the other one is only a word */
const pairEl = (h, p) => { const on = isOn(p), b = (i, k, l) => B2("a" + (i + 1), k, act("reply", p.id, k), l, ` data-next aria-pressed="${on === i}"`); return `<span class="ans pair${on < 0 ? "" : " set"}" data-k="q" role="group" aria-label="${esc(`Is ${called(h, p)} coming?`)}">${b(0, "yes", "Coming")}${b(1, "no", "Can't come")}</span>`; };
const foldOf = (S, id) => `<div class="fold" data-k="fold" data-fly="fold-${id}" data-open data-fade><aside class="col" data-k="col" aria-label="${id === "day" ? "Where and when" : id === "venue" ? "For the venue" : id === "us" ? "You two" : esc(nameLine(houseBy(S, id), houseBy(S, id).people))}">${id === "us" ? ourEl(S) : id === "day" ? dayEl(S) : id === "venue" ? noteEl1(S) : cardEl(S, houseBy(S, id))}</aside></div>`;
/* What the venue has to know: the number, and one button that copies all of it for an email. The words themselves are there for whoever wants to read them first */
const venue1 = (S) => {
  const place = esc(S.place || "the venue"), copied = venueCopied(), open = !!UI.venue, f = facts(S), l = venueLines(S), nums = l.filter((x) => / for (dinner|the evening)\b/.test(x.t)).slice(0, 2), n = f.diets + f.allergies, line = (x, i) => (x.t ? `<p data-k="v${i}">${inParts(x.t)}</p>` : `<p class="gp" data-k="v${i}"></p>`);
  const head = copied ? `Copied. Paste it into an email to ${place}.` : !house() && !S.told ? dateEl(S, "finalBy", `${S.place || "The venue"} ${S.today > S.finalBy ? "needed" : "needs"} the number by`) : `For ${place}`;
  return `<section class="v1" data-k="venue"><h3 data-k="vh" data-says>${head}</h3>${copied || !house() && !S.told ? "" : `<p class="sub" data-k="vs">${toldEl(S)}</p>`}${open ? `<div class="ven" data-k="vl">${l.map(line).join("")}</div>` : `<div class="v1n" data-k="vn">${nums.map((x, i) => `<p data-k="vn${i}">${esc(x.t)}</p>`).join("")}</div>`}
<div class="v1b" data-k="vb1">${copied ? btn("I've sent it", "told", { k: "va", cls: "sm pri" }) : ""}${copyBtn("venue", "vb", "Copy for an email", { cls: "sm" + (!copied && !house() ? " pri" : ""), label: "Copy for an email" })}<button type="button" class="ql1" data-k="vm"${act("allVenue")} aria-expanded="${open}">${open ? "Hide the words" : n ? `With ${n > 1 ? `${n} diets and allergies` : "one diet or allergy"}` : "Read it first"}</button></div></section>`;
};
const noteEl1 = (S) => `<div class="card" data-k="card-venue"><button type="button" class="x" data-k="shut" data-do="shut" aria-label="Close">${ico("cross")}</button>${venue1(S)}</div>`;
const SOME1 = (n) => (n > 2 ? "Only some" : "Only one");
/* the letters that were found, from the start of a word. Accents and capitals don't matter (fold), so it is looked for as it is written */
const marked = (t, q) => { const f = fold(q), l = f ? [f, ...f.split(" ")] : []; let out = "", i = 0; while (i < t.length) { let n = 0; if (!i || /[\s'\u2019-]/.test(t[i - 1])) for (const w of l) { for (let m = 1; !n && m <= t.length - i && m < w.length + 5; m++) if (fold(t.slice(i, i + m)) === w) n = m; if (n) break; } out += n ? `<mark>${esc(t.slice(i, i + n))}</mark>` : esc(t[i]); i += n || 1; } return out; };
/* one of the two of them is meant: their own line stands first */
const usFound = (S) => { const f = fold(UI.find.trim()); return !!f && Couple.seats(S).some((n) => (" " + fold(n)).includes(" " + f)); };
/* what they were found by, when it isn't their name */
const whyOf = (S, h, y) => { if (!y) return ""; const t = String(y.hit || ""); return y.why === "group" ? esc(Couple.group(S, h.group)) : /^(phone|email|address)$/.test(y.why) ? marked(t, UI.find.trim()) : /^(note|ours)$/.test(y.why) ? `“${marked(t.length > 44 ? t.slice(0, 42).trimEnd() + "…" : t, UI.find.trim())}”` : ""; };
const lineNow = (S, k, x, same, hit = false) => {
  const { h, ps, done } = x, id = rowId(x), q = UI.find.trim(), at = standsAt(h, ps[0]), on = UI.open === h.id && (!UI.pin || UI.pin.k === k || !!q), all = on ? h.people : ps /* a line is about those of them who are in this part. A card is about the whole family, whoever has been answered for in it */, [who, more] = lineOf(h, all), side1 = aside(S, k, h, ps, same).replace("you asked again", "asked again"), why = q ? whyOf(S, h, x.why1) : "", say = [side1.includes(why) ? "" : why, q && !done ? SAY[at] : "", side1].filter(Boolean).join(", "), w = WAYS(ps.length), name = who + more, open = act("open", h.id), y = ps.filter((p) => p.reply === "yes"), did = done && ps.every((p) => p.reply) ? (y.length === ps.length ? "yes" : y.length ? "" : "no") : null;
  const right = on ? `<button type="button" class="x rx" data-k="rx" data-do="shut" aria-label="Close ${esc(name)}">${ico("cross")}</button>` : did === "" ? `<span class="mixd" data-k="q">${y.length} coming, ${ps.length - y.length} can't</span>` : did ? answers([w[0], open], [w[1], open], `${name}: ${did === "yes" ? low(w[0]) : "can't come"}`, { did, n: ps.length })
    : at === "waiting" && k !== "yes" && k !== "no" ? answers([w[0], act("all", h.id, "yes")], [w[1], act("all", h.id, "no")], `${ps.length > 1 ? "Are" : "Is"} ${name} coming?`, { n: ps.length, some: ps.length > 1 ? `<button type="button" class="so1" data-k="some"${open} aria-label="${SOME1(ps.length)} of them can come: open ${esc(name)}"><span class="aw">${SOME1(ps.length)}</span>${ico("down")}</button>` : "" }) : at === "notInvited" && !making(S) ? answers(["Send invitation", act("sendTo", h.id)], ["Already invited", act("has", h.id)], `The invitation for ${name}`, { cls: " inv", n: 0 }) : `<i class="opn" data-k="opn" aria-hidden="true">${ico("down")}</i>`;
  return `<li class="r nw${on ? " on" : ""}${done ? " done" : ""}${hit ? " hit" : ""}" data-k="${id}" data-h="${h.id}" data-p="${all.map((p) => p.id).join(" ")}" data-fly="${id}" data-quiet data-goes="${k}">${BED}<div class="rw1" data-k="rw1"><button type="button" class="nb" data-k="b" data-ground${open} aria-expanded="${on}"><span class="n">${q ? marked(who, q) : esc(who)}${more ? `<i>${esc(more)}</i>` : ""}${hit ? `<kbd class="en" data-k="en" aria-hidden="true">Enter</kbd>` : ""}</span>${say && !on ? `<span class="f" data-k="f">${say}</span>` : ""}</button>${right}</div>${on ? foldOf(S, h.id) : ""}</li>`;
};
const usNow = (S, hit = false) => { const on = UI.open === "us", f = [...(Couple.known(S) ? ["you two"] : []), ...usFood(S).map((t) => `<em>${esc(t)}</em>`)].join(", "); return `<li class="r nw${on ? " on" : ""}${hit ? " hit" : ""}" data-k="us" data-h="us" data-fly="us" data-quiet data-goes="yes">${BED}<div class="rw1" data-k="rw1"><button type="button" class="nb" data-k="b"${act("open", "us")} aria-expanded="${on}"><span class="n">${UI.find.trim() ? marked(Couple.you(S), UI.find.trim()) : esc(Couple.you(S))}${hit ? `<kbd class="en" data-k="en" aria-hidden="true">Enter</kbd>` : ""}</span>${on ? "" : `<span class="f" data-k="f">${f || "counted for dinner"}</span>`}</button>${on ? `<button type="button" class="x rx" data-k="rx" data-do="shut" aria-label="Close">${ico("cross")}</button>` : `<i class="opn" data-k="opn" aria-hidden="true">${ico("down")}</i>`}</div>${on ? foldOf(S, "us") : ""}</li>`; };
const atTop = (S) => (UI.open === "day" || UI.open === "venue" ? `<li class="r nw on own1" data-k="own-${UI.open}" data-fly="own-${UI.open}" data-quiet>${BED}${foldOf(S, UI.open)}</li>` : "");
/* the one thing to do when the last of them has replied */
const after1 = (S, f) => { if (isOver(S)) return ""; if (f.notInvited) return btn(`${f.notInvited} ${f.notInvited > 1 ? "have" : "has"} no invitation yet`, "tab:notInvited", { k: "nx" }); if (f.foodOpen) return btn(`Ask what ${f.foodOpen > 1 ? `${f.foodOpen} of them eat` : "one of them eats"}`, "hungry", { k: "nx" }); const t = numberSay(S); return t ? `<p class="nx1">${t}</p>` : ""; };
const listNow = (S) => {
  const k = tabNow(S), q = UI.find.trim(), f = facts(S), count1 = Object.create(null); for (const h of S.households) { const n = nameLine(h, h.people); count1[n] = (count1[n] || 0) + 1; } const same = (x) => count1[nameLine(x.h, x.h.people)] > 1, tail = S.households.length ? `<p class="tail" data-k="tail" data-fly="tail" data-quiet><button type="button" class="lnk" data-k="save"${act("save")}>${steady("sv", UI.did === "save" ? ico("tick") + "Saved as our-guests.csv" : "Save this list as a spreadsheet", "Save this list as a spreadsheet")}</button></p>` : "";
  if (q) { const gone = offRows(S, q), got = foundIn(S), us = usFound(S), n = got.reduce((a, [, , L]) => a + L.length, +us), there = making(S) ? [] : elsOf(!!(n || gone)), best = (UI.hit < n || !there.length) && got.flatMap(([, , L]) => L)[Math.max(0, Math.min(UI.hit, n - 1)) - us]; return (n ? `<ul class="rows" data-k="ul-found">${us ? usNow(S, !UI.hit) : ""}${got.flatMap(([p, , L]) => L.map((x) => lineNow(S, p, x, same(x), !!best && best.h === x.h && best.k === p))).join("")}</ul>` : "") + elsEl(there, UI.hit < n ? -1 : Math.min(UI.hit - n, there.length - 1)) + (gone ? `<h3 class="offs" data-k="offs">Taken off the list</h3><ul class="rows offl" data-k="ul-off">${gone}</ul>` : "") + (n || gone ? "" : `<div class="none${UI.hit < there.length ? "" : " hit"}" data-k="none">${btn(`Add ${q}`, "addThis", { icon: "plus", key: "Enter", cls: UI.hit < there.length ? "" : "pri" })}</div>`); }
  if (UI.fed) return fedEl(S);
  const L = partsIn(S, k), pin = UI.pin?.k === k && UI.pin.id === UI.open && !L.some((x) => x.h.id === UI.open) && houseBy(S, UI.open); if (pin) L.push({ h: pin, ps: pin.people, k });
  const rows = inOrder(k, L), top = making(S) ? rows.filter((x) => UI.just.includes(x.h.id)).length : 0, say1 = (l) => l.map((x) => lineNow(S, k, x, same(x))).join("");
  const empty = rows.length || k === "yes" || making(S) || k === "notInvited" && UI.adds ? "" : `<div class="calm" data-k="calm"><p>${k === "waiting" ? (f.notInvited ? "Everybody you have asked has replied." : "Everybody has replied.") : k === "no" ? "Nobody has said no." : "Everybody on your list has an invitation."}</p>${k === "waiting" ? after1(S, f) : ""}</div>`;
  return `<ul class="rows" data-k="ul-${k}">${atTop(S)}${say1(rows.slice(0, top))}${k === "yes" || making(S) ? usNow(S) : ""}${say1(rows.slice(top))}</ul>${empty}${k === "no" || making(S) ? offEl(S) : ""}${rows.length || k === "yes" ? tail : ""}<i class="spare" data-k="spare" data-own aria-hidden="true"></i>`;
};

/* ---------- under the ring: one other thing, and never more ---------- */
/* What has changed since they told the venue comes first, because it is theirs to say. Otherwise who has answered since they last looked: two lines, and the words of a guest only where they fit beside it */
const LINE1 = 44, underEl = (S) => {
  const put = (t = "") => `<div class="under" data-k="under">${t}</div>`, place = esc(S.place || "the venue");
  if (making(S)) return put(S.households.length ? `${btn("Send the invitations", "run", { k: "runb", cls: "pri" })}<p class="us1" data-k="us1">One message for each family, from your own phone. <button type="button" class="ql1" data-k="allb"${act("hasAll")}>All invited already</button></p>` : ""); if (isOver(S)) return put();
  const gap = S.told?.final && !house() ? gapOf(S) : [], l = newsNow(S), most = UI.news ? 6 : 2; if (gap.length) return put(`<h3 class="uh" data-k="uh">${S.place ? place : "The venue"} doesn't know yet</h3><ul class="new say" data-k="gl">${gap.slice(0, 2).map((x, i) => `<li data-k="g${i}"><p>${esc(cap(x.short))}</p></li>`).join("")}</ul>${gap.length > 2 ? `<p class="um">and ${gap.length - 2} more</p>` : ""}${btn("Tell them", "tellThem", { k: "tellb", cls: "sm one1" })}`);
  if (!l.length) return put(!S.households.some((h) => h.came.length) && S.households.some((h) => h.sent && waitingIn(h).length) ? `<p class="us1" data-k="us1">Each guest replies from the link in your message, and this fills by itself.</p>` : "");
  return put(`<h3 class="uh" data-k="uh">New since ${esc(whenOn(S, S.looked).replace(/^on /, ""))}</h3><ul class="new" data-k="nl">${l.slice(0, most).map((h) => { const w = saidLine(h), note = h.note && h.came.some((c) => c.on > S.looked && c.note) && w.length + h.note.length < LINE1 ? h.note : ""; return `<li data-k="n-${h.id}"><button type="button" data-k="b"${act("open", h.id)}><span>${esc(w)}</span>${note ? ` <q>${esc(note)}</q>` : ""}</button></li>`; }).join("")}</ul>${l.length > most ? `<button type="button" class="ql1 um" data-k="nm"${act("allNews")}>and ${l.length - most} more</button>` : ""}`);
};

/* the card and the line it belongs to are in the part that is shown. Whoever opens one from elsewhere (the ring, what is new, another tool) is taken there */
const settleTab = (S) => {
  if (!UI.open) { UI.pin = null; return; } if (UI.open === "venue" || UI.open === "us") { if (!UI.find.trim() && !making(S)) UI.tab = "yes"; UI.pin = { id: UI.open, k: "yes" }; return; } const h = houseBy(S, UI.open); if (!h) { UI.pin = null; return; }
  if (UI.pin?.id === UI.open) return; const now = tabNow(S), all = [...new Set(h.people.map((p) => standsAt(h, p)))], to = making(S) ? "notInvited" : UI.just.includes(h.id) ? all[0] : UI.at && all.includes(UI.at) ? UI.at : all.includes(now) ? now : all[0]; if (!UI.just.includes(h.id)) UI.tab = to; UI.pin = { id: UI.open, k: to };
};
/* after a yes there is one thing to do next, and never two: say what they eat, or if that is known look at their chairs (kit.js puts it beside Undo) */
const asksFood = (S) => (UI.asks && UI.done && !UI.note && UI.open !== UI.asks && houseBy(S, UI.asks) ? foodless(houseBy(S, UI.asks)) : []); ONE = (l) => (!onDesk() ? l : asksFood(Store.S).length ? [] : l.slice(0, 1).map((x) => ({ ...x, text: x.text.replace(/^(\S.* and .+) costs (more|less) now/, "$1 cost $2 now") })));
const deskView = (S) => {
  settleTab(S); const eat = asksFood(S);
  return titleRow(S, "").replace(/<\/span><\/div>(?=<button type="button" class="undo1" data-k="undo")/, (t) => (eat.length ? ` <button type="button" class="lnk eat1" data-k="eat1"${act("open", UI.asks, "yes")}>What ${eat.length > 1 ? "do they" : `does ${esc(called(houseBy(S, UI.asks), eat[0]))}`} eat?</button>` : "") + t)
    + `<div class="two-c now" data-k="two"><section class="left" data-k="left"><p class="sr" data-k="fs" data-says aria-hidden="true">${foundSay(S)}</p>${aloudEl}${tabsEl(S)}${quietEl(S)}${firstEl(S)}<div class="lst" data-k="lst" data-scroll>${typedNow(S)}${listNow(S)}</div><i class="veil" data-k="veil" data-own data-still aria-hidden="true"></i></section><div class="rt now" data-k="rt">${ringMark(S)}${underEl(S)}</div></div>${calEl(S)}`;
};

/* ---------- the line under the tabs goes to the one that is chosen ----------
   Its front edge is quicker than its back, so it stretches on its way and closes up when it is there */
let lineAt = ""; const tabLine = (S) => {
  const e = $(".tline"), b = $(`.tabs:not(.off) .tab[data-part="${tabNow(S)}"]`), box = $(".tabs"); if (!e || !box) return; e.classList.toggle("no", !b || making(S)); if (!b) return; const l = b.offsetLeft, r = box.offsetWidth - l - b.offsetWidth, key = `${l} ${r}`; if (key === lineAt) return; const first = !lineAt, was = +lineAt.split(" ")[0]; lineAt = key;
  e.style.transition = first || still() ? "none" : l > was ? "left 380ms cubic-bezier(.3,1.2,.4,1), right 240ms cubic-bezier(.3,.9,.3,1)" : "left 240ms cubic-bezier(.3,.9,.3,1), right 380ms cubic-bezier(.3,1.2,.4,1)"; e.style.left = l + "px"; e.style.right = r + "px";
}; AFTER.push((S) => { if (onDesk()) tabLine(S); }); for (const [o, w] of [[document.fonts, "loadingdone"], [window, "resize"]]) o.addEventListener(w, () => { lineAt = ""; if (onDesk()) tabLine(Store.S); });
let wasTight = null; addEventListener("resize", () => { const now = onDesk() && tight(Store.S); if (wasTight !== null && now !== wasTight) draw({ plain: true }); wasTight = now; });
/* One list goes and the other comes, from the side its tab is on: a short way, and all of it at once. The old one is gone before the new one can be read, and in a quarter of a second it is over */
const comeIn1 = (dir) => { const l = field("lst"); if (!l || still()) return; for (const e of l.children) move(e, [{ opacity: 0, transform: `translateX(${12 * dir}px)` }, { opacity: 1, transform: "none" }], 190, { delay: 72, lives: true }); const a = field("ql"); if (a) for (const e of a.children) move(e, [{ opacity: 0 }, { opacity: 1 }], 150, { delay: 50, lives: true }); };
const goOut1 = (dir) => { const l = field("lst"); if (!l || still()) return; const q = l.getBoundingClientRect(), w = document.createElement("div"), c = l.cloneNode(true); w.className = "now gone1"; w.style.cssText = `left:${q.left - 14}px;top:${q.top}px;width:${q.width + 28}px;height:${q.height}px;padding:0 14px`; c.className = ""; c.style.padding = getComputedStyle(l).padding; for (const x of [c, ...c.querySelectorAll("[id], [data-fly]")]) { x.removeAttribute("id"); x.removeAttribute("data-fly"); } w.append(c); ghosts().append(w); w.scrollTop = l.scrollTop; move(c, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: `translateX(${-8 * dir}px)` }], 70, { ease: "own", fill: "both", lives: true, done: () => w.remove() }); };
/* the ground of the open line grows as its card is uncovered, and closes with it. Whatever makes the card higher or lower takes it along */
const bedOf = (r, from, to) => { const b = r && $(".bed", r); if (b && !still() && Math.abs(to - from) > 3) move(b, [{ height: from + "px", opacity: 1 }, { height: to + "px", opacity: from < to || r.matches(".on") ? 1 : 0 }], travelMs(Math.abs(to - from)), { ease: "travel", lives: true }); };
let bed1 = null; AFTER.push(() => { if (!onDesk()) return void (bed1 = null); const r = $(".lst .r.nw.on"), id = r?.dataset.k, h = r ? r.offsetHeight : 0, was = bed1; bed1 = r ? { id, h } : null; if (was && was.id !== id) { const o = $(`.lst .r[data-k="${was.id}"]`); if (o) bedOf(o, was.h, o.offsetHeight); } if (r) bedOf(r, was?.id === id ? was.h : $(".rw1", r)?.offsetHeight || 12, h); if (r && was?.id === id && h > was.h + 3) requestAnimationFrame(() => sightOf($(".lst .r.nw.on"))); }); // and when it has grown, all of it stays in sight
/* a new drawing of the page has written the last number there already, and it is counted with the ones who land */
AFTER.push(() => { const e = onDesk() && field("qa"); if (e) e.says = null; });
/* the sentence beside Undo needs its line for itself when there is no room for both (tabs.css) */
AFTER.push(() => { const t = onDesk() && field("tl"), s = t && $(".said > span", t); if (!s) return; t.removeAttribute("data-my-full"); if (s.scrollWidth > s.clientWidth + 4 || s.scrollHeight > s.clientHeight + 12) t.setAttribute("data-my-full", ""); });
/* a list that has been scrolled goes under the first line, and doesn't stop at it */
addEventListener("scroll", (e) => { const l = field("lst"); if (l && (e.target === l || e.target === document)) field("left")?.toggleAttribute("data-my-under", l.scrollTop > 2); }, true); AFTER.push(() => { const l = onDesk() && field("lst"); if (l) field("left")?.toggleAttribute("data-my-under", l.scrollTop > 2); });
/* all of the open line can be seen, and its name first */
const sightOf = (e, soft = true) => { const l = field("lst"); if (!e || !l) return; const q = l.getBoundingClientRect(), r = homeOf(e), by = r.top < q.top ? r.top - q.top : r.bottom > q.bottom - 12 ? Math.min(r.top - q.top, r.bottom - q.bottom + 16) : 0; if (Math.abs(by) < 2) return; if (soft) glide(l, l.scrollTop + by); else l.scrollTop += by; };

/* ---------- a line that has been answered ----------
   It says so where it was pressed, for as long as it takes to see. Then, while the hand is still there, the line goes and the next one comes up in its place, so somebody can answer for one family after the other without moving.
   Once the hand has gone on down the list nothing moves under it: the line keeps its place, quiet, with its tick, until the pointer has left the list or has rested for a second somewhere where nothing can be answered.
   With the keyboard the line goes as soon as it has been read, and the keyboard is on the same answer of the next one (list.js).
     hand   { id, x, y, away }  the last answer with the mouse, where it was, and whether the pointer has moved on since */
const FOLD = 340, REST = 1000; let hand = null, foldT = 0, restT = 0, holdTop = null, spare = 0;
/* these lines go. It gives what has to be done after the page has been drawn: each is covered from below, exactly as fast as the next one comes up */
const goesOff = (ids) => {
  const l = field("lst"), q = l?.getBoundingClientRect(), gone = !l || still() ? [] : ids.map((id) => $(`.lst .r.done[data-h="${id}"]`)).filter(Boolean).map((e) => { const r = e.getBoundingClientRect(), y = offBy(e); const c = copyOf(e); c.toggleAttribute("data-seen", true); return { c, r: new DOMRect(r.x, r.y - y, r.width, r.height), look: lookOf(e) }; }).filter((g) => g.r.bottom > q.top && g.r.top < q.bottom);
  for (const id of ids) delete UI.stay[id]; holdTop = l ? l.scrollTop : null;
  return () => { for (const g of gone) ghost(g.c, g.r, g.look, [{ clipPath: clip(0, 0) }, { clipPath: clip(0, g.r.height) }], travelMs(g.r.height), 0, q, { ease: "travel", lives: true }); };
};
const foldNow = (ids = Object.keys(UI.stay)) => { ids = ids.filter((id) => UI.stay[id]); if (!ids.length) return false; const then = goesOff(ids); draw(); then(); return true; };
/* at the foot of a list that has been scrolled there is one line less now. The list would slide down by that much, and the wrong family would be under the pointer: so the room stays until the pointer has left */
AFTER.push(() => { const l = field("lst"), s = field("spare"), top = holdTop; holdTop = null; if (!l || !s || !onDesk() || top === null || top < 1) return; const short = top - (l.scrollHeight - l.clientHeight); if (short > 0) { spare += short; s.style.height = spare + "px"; } l.scrollTop = top; });
const noSpare = (soft) => { const l = field("lst"), s = field("spare"), end = () => { spare = 0; if (s) s.style.height = ""; }; if (!spare || !l || !s) return void (spare = 0); const to = Math.max(0, l.scrollHeight - spare - l.clientHeight); if (soft && l.scrollTop > to) glide(l, to, end); else end(); };
const leftList = () => { clearTimeout(restT); foldNow(); noSpare(true); };
const rests = () => { restT = 0; if (!onDesk() || !Object.keys(UI.stay).length) return; const on = document.elementFromPoint(...spot); if (on?.closest?.(".ans:not([data-did])")) restT = setTimeout(rests, REST); else foldNow(); };
addEventListener("pointermove", (e) => { if (!hand || e.pointerType === "touch") return; if (!hand.away && far(e, hand, 10)) hand.away = true; if (hand.away && Object.keys(UI.stay).length) { clearTimeout(restT); restT = setTimeout(rests, REST * Move.slow); } }, { passive: true }); addEventListener("wheel", () => { if (hand) hand.away = true; }, { passive: true });
/* where the pointer comes in is where the colour of an answer spreads from, and it goes back to where it leaves */
for (const k of ["pointerover", "pointerout"]) addEventListener(k, (e) => { const b = e.target.closest?.(".ans > :is(.a1, .a2)"); if (!b || b.contains(e.relatedTarget)) return; const r = b.getBoundingClientRect(); b.style.setProperty("--x", `${Math.round(e.clientX - r.left)}px`); b.style.setProperty("--y", `${Math.round(e.clientY - r.top)}px`); }, { passive: true });

/* As quickly as a hand can, and always in the same place. Every press there is an answer, for the family that comes up under the pointer: nobody waits until the last line has gone.
   Two presses within 230 ms can be a double-click, which is one press. A third one right after them says that it was a run after all, and then the second counts as well; from there on every one counts. It gives how many of them count now.
     run   { n how many in a row, owed the second one is still waiting }      gap   ms since the last press there */
const inRun = (run, gap) => { run.n = gap < 360 ? run.n + 1 : 1; const { owed } = run; run.owed = run.n === 2 && gap < 230; return run.owed ? 0 : owed && run.n === 3 ? 2 : 1; };
const run1 = { n: 1, owed: false }; let downAt = -1e4, quick1 = false;
const hurry = (end) => { for (const a of [...Move.run]) { const e = a.of, out = e?.matches?.("#ghosts > .r"), w = Move.hold * Move.slow; if (!out && !e?.closest?.(".lst")) continue; if (out || end) { a.finish(); continue; } if ((a.currentTime ?? 0) < w) a.currentTime = w; a.updatePlaybackRate?.(3); } };
/* the answer that is at home at this place, once the line that was answered last has gone from it */
const upHere = (x, y) => { const rs = $$(".lst .r.nw:not(.on)"), i = rs.findIndex((r) => { const t = homeOf(r).top; return y >= t && y < t + r.offsetHeight; }), r = rs[i]?.classList.contains("done") ? rs.slice(i + 1).find((e) => !e.classList.contains("done")) : rs[i]; return r && $$(".ans > [data-do^=all]", r).find((b) => { const q = b.getBoundingClientRect(); return x >= q.left - 4 && x < q.right + 4; }); };
const soon1 = (e) => onDesk() && last.next && /^all/.test(last.does) && e.timeStamp - last.at < 900;
addEventListener("pointerdown", (e) => {
  const gap = e.timeStamp - downAt; downAt = e.timeStamp; if (!held || e.button || !soon1(e) && !(run1.n > 2 && gap < 400) || far(e, last, finger ? 44 : 14)) { run1.n = 1; run1.owed = false; return; } const n = held.run = inRun(run1, gap); if (!n) return;
  if (n > 1) { const b = upHere(e.clientX, e.clientY); if (b) { hurry(); quick1 = true; press(b.dataset.do, b); } } const b = upHere(e.clientX, e.clientY) || null; held.b = b; held.does = b?.dataset.do; if (b) { hurry(); quick1 = true; } else held.sent = true; /* nobody is left to answer for, and the last line isn't opened by a press that was meant as an answer */
}, true);
addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat && soon1(e) && e.target.closest?.(".ans")) { hurry(); quick1 = true; } }, true);

/* ---------- what a press does ---------- */
{
  const was = { ...ACT }, desk = (k, f) => { const w = ACT[k]; ACT[k] = (...a) => (onDesk() ? f(...a) : w?.(...a)); }, clear1 = () => { UI.stay = {}; hand = null; noSpare(false); }, top1 = () => { const l = field("lst"); if (l) l.scrollTop = 0; edges(); };
  desk("tab", (k, h) => {
    const S = Store.S, now = tabNow(S), had = !!UI.find || !!UI.fed, i = (t) => TABS.findIndex(([x]) => x === t); if (making(S)) return; const dir = Math.sign(i(k) - i(now)) || 0; if (dir) goOut1(dir); clear1(); noFind(); UI.finder = false; UI.fed = null; if (dir && (UI.note?.gone || UI.done?.gone)) say("", !UI.note); quietTab = RG.of?.k === k || k === tabUnder() ? k : "";
    if (dir || had) { UI.open = UI.code = UI.run = null; reset(); } if (k !== "notInvited") UI.adds = false; UI.tab = k; draw({ plain: true }); if (quietTab) pointAt({ k }); const l = field("lst"); if (dir || had) { top1(); comeIn1(dir || 1); } else if (!h && l) glide(l, 0);
    const r = h && $(`.lst .r[data-h="${h}"]`); if (r) { sightOf(r, !dir); lightUp($(".nb", r), dir ? 160 : 0, true); }
  });
  desk("all", (id, v, el) => {
    const S = Store.S, h = houseBy(S, id), ids = waitingIn(h).map((p) => p.id), keys = byTab, to = keys ? nextOf(el) : "", before = quick1 && hand && UI.stay[hand.id] ? hand.id : null; if (quick1) { hurry(true); quick1 = false; } if (!ids.length) return;
    /* where its marks are. When the line above goes in the same moment, that is where this one comes to */
    const r = el.closest(".r"), up = before && $(`.lst .r.done[data-h="${before}"]`), y = up ? homeOf(up).top - homeOf(r).top : 0, q = el.getBoundingClientRect(), t = q.top - offBy(r) + y; launch = { v, ids, at: marksIn(el, { top: t, height: q.height }) };
    if (!UI.find.trim()) UI.tab = tabNow(S); UI.asks = v === "yes" && h.invited === "day" ? id : null; if (UI.open === id) UI.open = null;
    const then = before ? goesOff([before]) : null; clearTimeout(foldT); if (!keys) { UI.stay[id] = { k: standsAt(h, waitingIn(h)[0]), ids, mine: true }; hand = { id, x: spot[0], y: spot[1], away: false }; foldT = setTimeout(() => { if (hand?.id === id && !hand.away && onDesk()) foldNow([id]); }, FOLD * Move.slow); }
    do1("replyAll", id, v); then?.(); onNext(to, id);
  });
  desk("reply", (id, v, el) => { const { p } = personBy(Store.S, id); if (p.reply === v) return; launch = { v, ids: [id], at: marksIn(el) }; UI.asks = null; was.reply(id, v, el); });
  /* The line for a new name opens over the list that is there, and the lines make room. The part with the new ones comes with the first name */
  const opens1 = () => { const e = field("first"); if (e) move(e, [{ height: "0px", marginBottom: "0px", opacity: 0 }, { height: `${e.offsetHeight}px`, marginBottom: "8px", opacity: 1 }], 240, { ease: "travel", delay: 60, lives: true }); };
  const toAdds = () => { const S = Store.S, now = tabNow(S), had = UI.adds || making(S); clear1(); noFind(); UI.finder = false; if (had) return draw({ plain: true }); UI.fed = UI.open = UI.code = UI.run = null; reset(); UI.from = UI.tab = now; UI.adds = true; draw({ plain: true }); top1(); opens1(); };
  desk("adding", () => { toAdds(); focusOn("add"); });
  desk("noadd", () => {
    if (UI.add?.trim()) { UI.add = making(Store.S) ? "" : null; UI.named = {}; UI.twice = []; UI.who1 = null; fill("add", ""); draw({ plain: true }); return; } if (making(Store.S)) return void document.activeElement?.blur?.();
    UI.adds = false; UI.from = ""; draw(); if (byKeys) $(".addg")?.focus({ preventScroll: true });
  });
  /* whoever looked for somebody and has seen it is back in the list they were in, with nothing open */
  const before1 = () => { UI.open = UI.code = UI.run = UI.pin = null; reset(); if (UI.was1) UI.tab = UI.was1; UI.was1 = ""; };
  desk("finder", () => { UI.finder = true; draw({ plain: true }); focusOn("find"); });
  desk("nofind", () => { noFind(); UI.finder = false; document.activeElement?.blur?.(); before1(); draw({ plain: true }); top1(); if (byKeys) $(".fnd :is(button, input:not([tabindex='-1']))")?.focus({ preventScroll: true }); });
  desk("unfind", () => { if (UI.find) { noFind(); before1(); draw({ plain: true }); focusOn("find"); return; } UI.finder = false; field("find")?.blur(); draw({ plain: true }); });
  /* Enter opens the one that is light, in the part of the list where they stand */
  desk("first", () => { if (!UI.find.trim()) return; const there = $(".lst .els .hit .nb"); if (there) return ACT.to(...there.dataset.do.slice(3).split("|"), there); const us = usFound(Store.S); if (us && !UI.hit) { clear1(); noFind(); UI.finder = false; show("us"); draw({ plain: true }); top1(); $(".lst .r.on .nb")?.focus({ preventScroll: true }); return; } const x = us ? foundIn(Store.S).flatMap(([, , L]) => L)[UI.hit - 1] : hitOf(foundIn(Store.S)); if (!x) return ACT.addThis(true); const [who] = whoFound(x.h.id); noFind(); UI.finder = false; UI.fed = null; clear1(); show(x.h.id); UI.pin = null; UI.at = UI.tab = x.k; UI.viaFind = true; draw({ plain: true }); top1(); sightOf($(".r.on"), false); lightUp($(".r.on .rw1 .nb"), 0, true); if (byTab && who) toCard(who); else $(".lst .r.on .nb")?.focus({ preventScroll: true }); });
  desk("open", (id, part, el) => {
    if (UI.open === id && !UI.code) return ACT.shut(); UI.write = null; const r = el?.closest?.(".r"), q = !!UI.find, done = r?.classList.contains("done"), k0 = r?.dataset.goes; UI.pin = null; UI.asks = null; UI.adds = UI.adds && !!r; UI.run = UI.fed = null; if (id === "venue") { if (q) noFind(); show(id); draw(); return sightOf($(".r.on")); }
    delete UI.stay[id]; show(id); UI.at = part || partOf(el); if (part) UI.tab = ""; if (done && k0) { UI.tab = k0; UI.pin = { id, k: k0 }; } if (q && !r) noFind(); UI.here = whoFound(id); const l = field("lst"), was1 = tabNow(Store.S); draw(); if (tabNow(Store.S) !== was1 && l) comeIn1(1); sightOf($(".r.on")); if (byTab && el?.dataset.k === "some") toCard("");
  });
  desk("shut", () => { follows = null; UI.open = UI.run = UI.code = UI.pin = null; UI.words = false; reset(); draw(); });
  desk("part", (k) => ACT.tab(k)); desk("jump", (k) => ACT.tab(k)); desk("showOff", () => { ACT.tab("no"); const l = field("lst"); if (l) glide(l, l.scrollHeight); });
  desk("hungry", () => { clear1(); UI.open = UI.code = UI.run = null; reset(); noFind(); UI.tab = "yes"; UI.fed = hungry(Store.S); draw({ plain: true }); top1(); comeIn1(1); }); desk("fedDone", () => { UI.fed = null; draw({ plain: true }); top1(); comeIn1(-1); });
  desk("tellThem", () => { UI.code = UI.run = null; reset(); UI.viaLink = false; const now = tabNow(Store.S); UI.open = "venue"; draw(); if (now !== "yes") comeIn1(1); sightOf($(".r.on")); });
  desk("askOn", (k) => { const x = nextIn(Store.S, k); if (!x) return; UI.code = null; reset(); UI.pin = null; show(x.h.id); UI.at = k; UI.round = x.h.id; draw(); sightOf($(".r.on")); onTo(".msg .go .btn"); });
  desk("add", () => {
    const S = Store.S, rows = rowsNow(S), ok = rows.filter(goesIn); if (!ok.length) { again1(); $(".wq .nmi")?.focus({ preventScroll: true }); return; } const f = field("add"), from = f?.getBoundingClientRect(), had = new Set(S.households.map((h) => h.id)), none = !S.households.length;
    putIn(ok, rows.filter((r) => !asks(r))); UI.eve = false; if (!UI.add) UI.add = making(Store.S) ? "" : null; const goes = !making(Store.S) && tabNow(S) !== "notInvited"; if (goes) goOut1(1); if (!making(Store.S)) { UI.adds = true; UI.tab = "notInvited"; } UI.lit = []; /* one light, and it is the one below */ holdTop = null; const l = field("lst"); if (l) l.scrollTop = 0; draw(goes || ok.length > 8 ? { plain: true } : {}); fill("add", UI.add || ""); fromField = []; focusOn("add");
    const new1 = Store.S.households.filter((h) => !had.has(h.id)); if (goes) for (const e of $$(".lst .r .ans, .lst .tail")) move(e, [{ opacity: 0 }, { opacity: 1 }], 150, { delay: 72, lives: true }); /* not before the other list has gone */ if (from && new1.length < 9) for (const h of new1) { const n = $(`.lst .r[data-h="${h.id}"] .n`), q = n?.getBoundingClientRect(); if (!q) continue; move(n, [{ transform: `translate(${from.left - q.left}px, ${from.top + 10 - homeOf(n).top}px)` }, { transform: "none" }], 340, { ease: "travel", lives: true }); lightUp($(`.lst .r[data-h="${h.id}"] .nb`), 120, true); } if (new1.length && !none) takeIn("notInvited", 160);
  });
  desk("addThis", () => { const t = UI.find; toAdds(); UI.add = UI.add?.trim() ? `${UI.add.trimEnd()}\n${t}` : t; fill("add", UI.add); draw({ plain: true }); const l = rowsNow(Store.S); if (l.length === 1 && l.every(goesIn)) return ACT.add(); focusOn("add"); });
}
/* the tab the pointer is on */
const tabUnder = () => document.elementFromPoint(...spot)?.closest?.(".tab")?.dataset.part || "";
{
  const add1 = TYPE.add, find1 = TYPE.find; TYPE.add = (v, el) => { if (!onDesk()) return add1(v, el); UI.add = v || (making(Store.S) ? "" : null); draw({ plain: true }); };
  TYPE.find = (v, el) => { if (!onDesk()) return find1(v, el); if (v.trim() && !UI.find.trim()) UI.was1 = tabNow(Store.S); UI.find = v; UI.hit = 0; UI.finder = true; UI.stay = {}; if (v) UI.fed = null; draw({ plain: true }); toTop(); };
  addEventListener("focusin", (e) => { if (onDesk() && e.target.dataset?.k === "find" && !UI.finder && !painting) { UI.finder = true; draw({ plain: true }); } }); addEventListener("focusout", (e) => { if (onDesk() && e.target.dataset?.k === "find" && !painting && !UI.find.trim()) { const i = e.target; setTimeout(() => { if (document.activeElement !== i && UI.finder && !UI.find.trim()) { UI.finder = false; noFind(); draw({ plain: true }); } }); } });
  addEventListener("keydown", (e) => { const t = e.target.closest?.("button.tab"), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key], end = { Home: 0, End: -1 }[e.key]; if (!t || !d && end === undefined) return; e.preventDefault(); const l = $$("button.tab"), to = d ? l[(l.indexOf(t) + d + l.length) % l.length] : l.at(end); ACT.tab(to.dataset.part); $(`.tab[data-part="${to.dataset.part}"]`)?.focus({ preventScroll: true }); }, true);
}
/* With the keyboard, or when it was answered in the card, the line that goes says where the button was what it was. Then it is gone, and the next one stands where it stood */
{ const was = Move.leaves; Move.leaves = (c, e) => {
  if (!onDesk() || !c.classList.contains("nw")) return was(c, e); $(".fold", c)?.remove(); c.classList.remove("on", "hit"); $(".en", c)?.remove(); if (ring.quick || e.classList.contains("done") || !/^(all|has)\b/.test(last.does)) return false; const h = houseBy(Store.S, e.dataset.h), q = $(".ans", c), v = last.does.startsWith("all") ? last.does.split("|")[1] : "no"; if (!q || !h || !last.does.includes(h.id)) return false; q.dataset.did = v; return true;
}; }
