/* ===== adding people =====
   One field. While they type, the line is written where it is going to stand, in grey, so they see how it was understood before it counts. Enter makes it white, and the field is ready for the next.
   A pasted list is the same thing with more lines. While they are still making the list the field stands over it. Later it is behind Add guests, in the column on the right.
     UI.add    null, or what they are typing      UI.eve   the next one is for the evening only. It is asked each time, so that nobody is left out of dinner by a tick that was forgotten      UI.twice   lines that may go in although the name is there already      UI.draft   what they were typing when they went to look somebody up
     UI.named  { line: words }  who a line is that names nobody, as they wrote it beside it. Their own text stays as it is      UI.who1   { line, v }  what they are typing there now
     UI.fine   lines that say a number, "Murphys x4", where the ones they named are all of them      UI.fromAdd   whose panel they looked up from here. The way back stands over it */
Object.assign(UI, { add: null, eve: false, twice: [], draft: "", named: {}, who1: null, fine: [], fromAdd: null });

/* us: the couple typed their own names.  held: somebody is on the list already, and that is asked about first */
const namedIn = (r, words) => {
  const all = (t) => readList(t).flatMap((x) => x.people), t = words.trim(), have = r.people.filter((p) => p.first), n = /^(\d{1,2}|one|two|three|four|five|six)\b/i.exec(t); if (!t) return [];
  if (r.ask === "kids") return [...have, ...(n ? readNames(`A + ${n[1]} kids`).slice(1) : all(t).filter((p) => p.first).map((p) => ({ ...p, child: true, last: p.last || have.at(-1)?.last || "" })))];
  if (have.some((p) => p.last)) return [...have, ...all(t)]; const whole = r.typed.replace(/\s*[x\u00d7]?\s*\(?\d+\)?\s*$/i, ""), of = /^the\s|\b(?:family|household|clan)$/i.test(whole) ? whole : /^\S+$/.test(whole) ? "The " + whole : ""; return all(of ? `${of}: ${t}` : t);
};
/* "Murphys x4", "The Dalys (5)", "Tom Daly + 3": how many they said there are, or 0. Whoever has no name yet is asked for, and nobody is dropped without a word */
const firsts = (ps) => ps.filter((p) => p.first), saidN = (r) => { if (r.ask !== "names" || r.phone) return 0; const more = /\+\s?(\d{1,2})\s*$/.exec(r.typed), all = /(?:[x\u00d7]\s?|\()(\d{1,2})\)?\s*$|[^+\s]\s+(\d{1,2})\s*$/i.exec(r.typed), n = more ? firsts(r.people).length + +more[1] : +(all?.[1] || all?.[2] || 0); return n > 1 && n < 13 ? n : 0; };
const namedAs = (r) => (Object.hasOwn(UI.named, r.typed) ? UI.named[r.typed] : "");
const known1 = (S, r) => {
  const w = namedAs(r), ps = w && asks(r) ? namedIn(r, w) : [], n = saidN(r); if (!firsts(ps).length) return { ...r, n }; if (n > ps.length && !UI.fine.includes(r.typed)) return { ...r, n, so: firsts(ps) };
  const same = [...new Set(ps.filter((p) => sameAs(S, p)).map((p) => `${p.first} ${p.last}`))], own = !r.people.some((p) => p.last) && r.people.some((p) => p.first === r.name); // "Murphys x4" is nobody's name: the four of them are The Murphys
  return { ...r, people: ps, name: own ? /^\S+$/.test(r.name) ? "The " + r.name : r.name : r.people.some((p) => p.last) ? householdName(ps) : r.name, ask: null, told: true, same, twice: same.length > 0 };
};
const rowsOf = (S, text) => readList(text || "", S).filter((r) => r.people.length || r.ask).map((r) => known1(S, r)).map((r) => ({ ...r, us: r.people.length > 0 && r.people.every((p) => !p.last && Couple.named(S).some((c) => fold(c) === fold(p.first))) })), rowsNow = (S) => rowsOf(S, UI.add), heldBack = (r) => r.us || r.twice && !UI.twice.includes(r.typed);
/* "The Murphys", "Murphys x4", "Tom and kids": that is not everybody by name yet, and nobody is guessed at. It stays in the field until they have said who it is */
const asks = (r) => !r.people.length || /names|kids/.test(r.ask || "") || r.people.some((p) => /\d/.test(`${p.first || ""}${p.last || ""}`)), goesIn = (r) => !asks(r) && !heldBack(r);
/* a line as it will stand in the list. Enter makes it white where it stands */
const asLine = (S, r) => { const ps = r.people.map((p, i) => ({ id: "t" + i, first: p.first || "", last: p.last || "", child: !!p.child, plusOf: p.first ? null : "t0", diet: p.diet || null, allergy: p.allergy || null })), h = { id: "t", name: r.name || householdName(ps.filter((p) => p.first)), invited: UI.eve ? "evening" : r.invited || "day", sent: null, again: [], people: ps }; return { who: lineOf(h, ps), say: aside(S, "typed", h, ps) }; };
/* What stands under the field goes up and down with it, each part by its own name */
const rideOn = (k) => ` data-fly="fw-${esc(k)}" data-lead data-rides`;
const typedEl = (S, r, i) => {
  if (asks(r)) {
    const hint = r.ask === "kids" ? "How many children, or their names" : r.people.some((p) => p.first && p.last) ? "Type the other names" : "Type their names", v = UI.who1?.line === r.typed ? UI.who1.v : namedAs(r);
    const have = r.n ? Math.min(r.n, firsts(v.trim() ? namedIn(r, v) : r.people.filter((p) => p.last)).length) : 0, left = r.n - have; // how many of them have a name. It counts while they type
    return `<li class="r gh ask" data-k="a${i}"${rideOn("t-" + r.typed)}><label class="nb wq"><span class="n">${esc(r.typed)}${r.n ? `<i data-raw> ${have} of ${r.n}</i>` : ""}</span><span class="wf" data-k="wf" data-stay><input class="nmi" data-k="who-${i}" data-type="who" data-line="${esc(r.typed)}" value="${esc(v)}" placeholder="${hint}" aria-label="${esc(`${r.typed}: ${low(hint)}`)}" data-enter="whoIs:${i}" data-leave="whoIs:${i}" data-esc="noWho:${i}" autocomplete="off" spellcheck="false">${btn("Done", "whoIs:" + i, { k: "wd", cls: "sm", off: !v.trim() })}</span></label>${r.so && left > 0 && have ? `<span class="f" data-k="so"><span data-raw>${left}</span> ${left > 1 ? "names are" : "name is"} missing. <button type="button" class="lnk" data-k="ot"${act("onlyThese", i)}>Only ${esc(list(firsts(v.trim() ? namedIn(r, v) : r.so).map((p) => p.first)))}</button></span>` : ""}</li>`;
  }
  if (r.us) return `<li class="r gh ask" data-k="a${i}"${rideOn("t-" + r.typed)}><span class="nb"><span class="n">${esc(r.typed)}</span><span class="f">You two are on it already.</span></span></li>`;
  const { who, say } = asLine(S, r), here = r.same?.length === 1 && find(S, r.same[0], 1)[0], him = here?.pid && personBy(S, here.pid); if (heldBack(r)) return `<li class="r gh ask" data-k="a${i}"${rideOn("t-" + r.typed)}><span class="nb"><span class="n">${esc(who.join(""))}</span><span class="f">${fold(list(r.same)) === fold(who.join("").replace(/<[^>]+>/g, "")) ? "On the list already." : `${esc(list(r.same))} ${areWord(r.same.length)} on the list already.`}</span><span class="f"><button type="button" class="lnk" data-k="sh"${act("lookUp", i)}>Show ${him ? esc(called(him.h, him.p)) : "them"}</button> <button type="button" class="lnk" data-k="tw"${act("anyway", i)}>Add another ${esc(r.same[0])}</button></span></span></li>`;
  return `<li class="r gh" data-k="a${i}"${rideOn("t-" + r.typed)}><span class="nb"><span class="n">${esc(who[0])}${who[1] ? `<i>${esc(who[1])}</i>` : ""}</span>${say ? `<span class="f">${say}</span>` : ""}</span>${r.told ? `<button type="button" class="dl lnk" data-k="wa"${act("whoAgain", i)}>Change</button>` : ""}</li>`;
};
/* in the order in which they typed them, so that a line stays where it is when it is asked about or changed. In a long list, which was pasted, the questions come first: further down nobody would see them.
   A pasted list with many who are there already says so in one line */
const typedRows = (S) => {
  const l = rowsNow(S).map((r, i) => [r, i]), held = l.filter(([r]) => !asks(r) && heldBack(r) && !r.us), many = held.length > 3, rest = many ? l.filter((x) => !held.includes(x)) : l, shown = rest.length > 12 ? [...rest.filter(([r]) => !goesIn(r)), ...rest.filter(([r]) => goesIn(r))] : rest;
  return (many ? `<li class="r gh ask" data-k="many"><span class="nb"><span class="n">${held.length} are on the list already</span><span class="f">They stay as they are.</span></span></li>` : "") + shown.slice(0, 120).map(([r, i]) => typedEl(S, r, i)).join("") + (shown.length > 120 ? `<li class="r gh" data-k="rest"><span class="nb"><span class="n">and ${shown.length - 120} more</span></span></li>` : "");
};
const fieldEl = (S) => {
  const rows = rowsNow(S), n = total(rows.filter(goesIn), (r) => r.people.length); // "Evening only" is there from the start: that nobody has said when the evening begins doesn't mean that nobody comes for it
  return `<div class="fw" data-k="fw"${((t) => (t ? ` data-says="${esc(t)}"` : ""))(typedSay(S))}><textarea data-k="add"${rideOn("add")} data-grows="box" data-type="add" data-enter="add" data-esc="noadd" rows="1" aria-label="Who would you like there?" placeholder="Type their names" autocomplete="off" spellcheck="false">${esc(UI.add || "")}</textarea><p class="hint" data-k="how"${rideOn("how")}>${UI.add?.trim() && !rows.length ? "It needs a name." : `<span class="nobr">Like Tom Daly + guest + 2 children.</span> <span class="nobr">Or paste a list.</span>`}</p>
<div class="ago" data-k="ago"${rideOn("ago")}><label class="tk ev" data-k="ev"><input type="checkbox" data-k="eve" data-type="eve"${UI.eve ? " checked" : ""}><span>Evening only</span></label>${btn(!n ? "Add" : `Add ${count(n, "person", "people")}`, "add", { k: "addb", cls: n ? "pri" : "", off: !n, key: n ? "Enter" : "" })}</div></div>`;
};
const addEl = (S) => {
  const just = UI.just.map((id) => houseBy(S, id)).filter(Boolean), typed1 = typedRows(S), ask = just.filter(toAsk); // who of them hasn't heard anything. The same facts as on their line in the list, so the two never say the opposite
  return `<div class="card adds" data-k="adds" data-fly="adds" data-turn="adds"><header><div><h2>Add guests</h2></div><button type="button" class="x" data-k="noadd" data-do="noadd" aria-label="Close Add guests">${ico("cross")}</button></header>${fieldEl(S)}${typed1 ? `<ul class="rows" data-k="typed">${typed1}</ul>` : ""}
${just.length ? `<section class="just" data-k="just"><ul class="rows">${just.slice(0, 8).map((h) => { const [who, more] = lineOf(h, h.people), say = aside(S, "typed", h, h.people); return `<li class="r" data-k="j-${h.id}" data-fly="j-${h.id}" data-quiet><button type="button" class="nb" data-k="b"${act("open", h.id)}><span class="n">${esc(who)}${more ? `<i>${esc(more)}</i>` : ""}</span>${say ? `<span class="f">${say}</span>` : ""}</button><span class="in">${ico("tick")}${toAsk(h) ? "Added" : esc(askedWhen(S, h))}</span></li>`; }).join("")}</ul>${!ask.length ? "" : `<p class="sub" data-k="js"${rideOn("js")}>${ask.length < just.length ? `<span data-raw>${ask.length}</span> of them ${ask.length > 1 ? "haven't" : "hasn't"}` : "They haven't"} heard anything yet. ${ask.length > 1 ? `You send the invitations when you are ready. <button type="button" class="lnk" data-k="jn"${act("jump", "notInvited")}>Show them in the list</button>` : `<button type="button" class="lnk" data-k="jn"${act("sendTo", ask[0].id)}>Send the invitation</button>`}</p>`}</section>` : ""}</div>`;
};
/* the column on the right while they are making the list. It asks for nothing, it only says what comes after */
const readyEl = (S) => {
  const none = !S.households.length, h = none ? LIKE : inOrder("notInvited", partsIn(S, "notInvited"))[0]?.h, t = h && message(S, h, ""); // the words for whoever they added last, so they see them before anything goes out. Before the first name they are for Tom and Mary, who are the example beside the field
  return `<div class="rest" data-k="rest"><section data-k="ready"><h3>When the list is right</h3><p class="sub">You send each family a message from your own phone, and nothing goes out by itself. Their replies appear here.</p>${t ? `<p class="frame" data-k="say1" data-letter>${esc(t)}</p><p class="sub sm1" data-k="say2">${none ? "For example, to Tom and Mary. " : ""}${fromDay(S)}</p>` : ""}<p class="sub" data-k="by">${dateEl(S, "replyBy", "It asks them to reply by").replace(/ data-fly="[^"]*"/, "")}</p>${none ? "" : `<div class="go" data-k="go">${btn("Send the invitations", "run", { k: "runb", cls: isPhone() ? "pri" : "" })}${btn("All invited already", "hasAll", { k: "allb", cls: "bare" })}</div>`}</section>${none ? "" : savedEl()}</div>`;
};
const LIKE = { id: "like", name: "", group: null, invited: "day", sent: null, again: [], came: [], care: null, people: ["Tom", "Mary"].map((first, i) => ({ id: "like" + i, first, last: "Daly", reply: null })) };
/* What they typed stays until they have added it or thrown it out themselves: when they shut this and open it again, while the invitations go out, and when they close the page and come back */
const putBy = () => { if (UI.add?.trim()) UI.draft = UI.add; UI.add = null; }; let keptHere = false; /* only the window that had them may say that they are gone: another one can be open, or a guest's page */ addEventListener("pagehide", () => { const add = UI.add?.trim() ? UI.add : UI.draft; if (add?.trim() || keptHere) { keptHere = true; Mine.type({ add, named: UI.named }); } });
AT_START.push(() => { const t = Mine.typed; if (!t) return; keptHere = true; UI.named = t.named; if (making(Store.S)) UI.add = t.add; else UI.draft = t.add; });
/* only when it is true: a browser can refuse to keep anything */
const savedEl = () => (Store.saved ? `<p class="kept" data-k="kept">${ico("tick")}Everything you type is saved.</p>` : "");

/* the lines of these rows go out of the field. Everything else in it stays as it was typed, also a heading that still has somebody under it. rows: from rowsNow() */
const without = (rows) => {
  const plain1 = (t) => clean(t, 2000).replace(/\s*[,;|\t]\s*/g, ",").replace(/,+/g, ",").replace(/^,|,$/g, ""), had = readList(UI.add || ""), all = rows.map((r) => plain1(r.typed)), gone = [...all], take = (t) => { const i = gone.indexOf(plain1(t)); if (i >= 0) gone.splice(i, 1); return i >= 0; };
  const t = (UI.add || "").split(/\r\n|[\r\n]/).flatMap((l) => { if (!l.trim() || take(l)) return []; const bits = l.split(/\s*[,;|]\s*/), left = bits.filter((b) => !take(b)); return left.length === bits.length ? [l] : left.length ? [left.join(", ")] : []; }).join("\n");
  const now = readList(t), want = had.length - rows.length; return now.length === want ? (want ? t : "") : had.filter((r) => { const i = all.indexOf(plain1(r.typed)); if (i >= 0) all.splice(i, 1); return i < 0; }).map((r) => r.typed).join("\n"); // two on one line that can't be told apart: then line by line, as they were understood
};
/* What is left in the field is put in with the drawing (refill), so that what stands under it is seen going from where it stood.
   fromField: [id, height]  where the line of each new one stood under the field. From there it goes to its place among those who are on the list, over what lies between, on a solid ground and with its tick on (goOver) */
let refill = null, fromField = []; AFTER.unshift(() => { const t = refill; refill = null; if (t !== null) fill("add", t); });
const goOver = () => { const l = fromField, ground = { zIndex: 3, backgroundColor: "var(--panel)" }; fromField = []; for (const [id, y] of l) { const e = field("j-" + id), by = e && y != null ? y - homeOf(e).top : 0; if (Math.abs(by) > 1) move(e, [{ ...ground, transform: `translateY(${by}px)` }, { ...ground, transform: "translateY(0px)" }], travelMs(Math.abs(by)), { ease: "travel", lives: true }); } };
/* these go on the list, and "out" out of the field. What still has a question stays there, with what they wrote beside it */
const putIn = (rows, out = rows) => {
  const at = new Map(rowsNow(Store.S).map((r, i) => [r.typed, topOf(field("a" + i))])), had = new Set(Store.S.households.map((h) => h.id)), left = without(out), t = Store.change("addList", rows.map((r) => ({ ...r, invited: UI.eve ? "evening" : r.invited }))); if (!t) return; say(t);
  UI.add = refill = left; const new1 = Store.S.households.filter((h) => !had.has(h.id)).map((h) => h.id); fromField = new1.length === rows.length ? new1.map((id, i) => [id, at.get(rows[i].typed)]) : []; const still = new Set(readList(left).map((r) => r.typed)), stays = (k) => still.has(k); UI.twice = UI.twice.filter(stays); UI.fine = UI.fine.filter(stays); UI.named = Object.fromEntries(Object.entries(UI.named).filter(([k]) => stays(k))); UI.who1 = null;
  UI.just = [...new1, ...UI.just];
};
Object.assign(ACT, {
  adding: () => { const here = UI.add !== null && !making(Store.S), had = noFind(); if (here) { if (had) draw({ plain: true }); return focusOn("add"); } UI.fed = UI.code = UI.run = null; UI.open = null; UI.just = []; UI.fromAdd = UI.who1 = null; if (!UI.draft) { UI.twice = []; UI.fine = []; UI.named = {}; } UI.add = UI.draft || ""; UI.draft = ""; draw(); fill("add", UI.add); focusOn("add"); },
  noadd: () => { if (making(Store.S)) return document.activeElement?.blur?.(); ACT.notYet(); putBy(); UI.just = []; draw(); if (byTab) focusOn("adding"); },
  /* they go on to something else, and names stand in the field that are not on the list */
  notYet: () => { const l = UI.add === null || making(Store.S) || !isPhone() ? [] : rowsNow(Store.S).filter((r) => !heldBack(r)), one = l.length === 1 && l[0]; if (l.length) say(one ? `${typed(one.name || one.typed)} ${areWord(one.people.length === 1 ? 1 : 2)} not on the list yet. Add guests still has ${one.people.length === 1 ? "that name" : "them"}.` : "Those names are not on the list yet. Add guests still has them.", false); },
  /* Add Zelda adds Zelda, and her panel opens for the rest. Only when there is something to ask about her does she go into the field first */
  addThis: (keys) => { // keys: true when it was Enter, also from Find in another tool. After a click no box stands round anything
    const by = keys === true || byTab, t = UI.find, l = rowsOf(Store.S, t); if (l.length && l.every(goesIn)) {
      const had = new Set(Store.S.households.map((h) => h.id)), said = Store.change("addList", l); if (!said) return; noFind(); say(said); const n = Store.S.households.find((h) => !had.has(h.id)); if (making(Store.S)) { draw({ plain: true }); return focusOn("add"); }
      if (n) { UI.run = null; show(n.id); follows = n.id; } draw({ plain: true }); return ($(by ? ".col .msg .go .btn" : ".col .card h2") || $(".col .card h2"))?.focus({ preventScroll: true });
    }
    noFind(); if (!making(Store.S)) ACT.adding(); UI.add = UI.add?.trim() ? `${UI.add.trimEnd()}\n${t}` : t; fill("add", UI.add); draw({ plain: true }); focusOn("add");
  },
  /* another one with the same name. That line goes in at once, and the others stay in the field */
  anyway: (i) => { const r = rowsNow(Store.S)[i]; if (!r) return; putIn([r]); draw(); goOver(); focusOn("add"); },
  /* who a line is: the names go in beside it, and the cursor goes on to the next question. After the last one it is back where they add them all */
  whoIs: (i) => {
    const r = rowsNow(Store.S)[i], f = field("who-" + i); if (!r || !f) return; const by = !leaving, v = f.value.replace(/[\s,;]+$/, ""); UI.who1 = null; UI.named = { ...UI.named, [r.typed]: v }; draw({ plain: true }); if (!by) return; const now = rowsNow(Store.S), again = now[i]?.so && field("who-" + i);
    if (again) { again.value = v + ", "; again.focus({ preventScroll: true }); again.setSelectionRange(1e4, 1e4); return; } // they said 4 and this is the first of them: the next name goes behind it
    if (now.length === 1 && now.every(goesIn)) return ACT.add(); ($(".wq .nmi") || field("add"))?.focus({ preventScroll: true });
  },
  onlyThese: (i) => { const r = rowsNow(Store.S)[i]; if (!r) return; const f = field("who-" + i); UI.fine = [...UI.fine, r.typed]; if (f) UI.named = { ...UI.named, [r.typed]: f.value.replace(/[\s,;]+$/, "") }; UI.who1 = null; draw({ plain: true }); ($(".wq .nmi") || field("add"))?.focus({ preventScroll: true }); },
  noWho: (i) => { const r = rowsNow(Store.S)[i], f = field("who-" + i); UI.who1 = null; if (f) f.value = r ? namedAs(r) : ""; draw({ plain: true }); focusOn("add"); },
  whoAgain: (i) => { const r = rowsNow(Store.S)[i], t = r && namedAs(r); if (!t) return; const { [r.typed]: _, ...rest } = UI.named; UI.named = rest; UI.fine = UI.fine.filter((x) => x !== r.typed); UI.who1 = { line: r.typed, v: t }; draw({ plain: true }); const f = field("who-" + i); if (f) { f.value = t; f.focus({ preventScroll: true }); f.select(); } }, lookUp: (i) => { const l = find(Store.S, rowsNow(Store.S)[i]?.same?.[0] || "", 1); if (l.length) { show(l[0].hid); UI.fromAdd = l[0].hid; draw(); inSight(); } },
  add: () => {
    const S = Store.S, rows = rowsNow(S), ok = rows.filter(goesIn); if (!ok.length) { again1(); $(".wq .nmi")?.focus({ preventScroll: true }); return; }
    putIn(ok, rows.filter((r) => !asks(r))); UI.eve = false; // whoever is on the list already stays there as they are
    draw(ok.length > 8 ? { plain: true } : {}); goOver(); if (making(Store.S)) { const l = field("lst"); if (l) l.scrollTop = 0; } focusOn("add");
  },
});
/* the first letter makes room for a line, and what stands under it slides down. Everything after that is only words that change */
TYPE.add = (v) => { const a = $$(".gh").length; UI.add = v; if (!a !== !typedRows(Store.S)) draw(); else draw({ plain: true }); }; TYPE.who = (v, el) => { UI.who1 = { line: el.dataset.line, v }; draw({ plain: true }); }; TYPE.eve = (v) => { UI.eve = v; draw({ plain: true }); focusOn("add"); };
