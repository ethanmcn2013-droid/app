/* ===== the page: everybody, under how they stand =====
   One line for each family, the same line from the first name to the last answer. The open ones come first, with both answers in the line. Nothing to choose and nothing to learn.
   Everybody stands exactly once. A heading says how many people that is, and how many of them for dinner and for the evening, so nobody has to add anything up. At its right end is the one thing to do with them.
   What they press happens at once: the line is ticked and goes to its new place. No line ever moves later, by itself, and what comes in from outside waits until the pointer has left the list.
   Only the heading they are under sticks to the top. The ones further down wait at the foot, and a press on one goes there.
     UI.find    what they are looking for          UI.open    the family in the column on the right, or "us": the couple themselves
     UI.hot     who has just been answered for: their tick is green for a moment
     UI.stay    { household id: { k, ids } }  who has replied on their own page while the pointer was on the list. They stay where they stood until it has left
     UI.lit     the households that have just gone to their new place. It is light for a moment          UI.just   who was added since the page opened, the newest first, and a list in its own order. They stand on top
     UI.fed     null, or the ids of who hadn't said what they eat when that was pressed. They stay until they go back to everybody, or look up somebody else
     UI.date    the day that is being changed: "replyBy" or "finalBy"      UI.month   the month that is shown for it      UI.day   the day the keyboard stands on
     UI.found   the family that opened by itself, because it is the only one that was found      UI.at0   where the list stood before the food list was opened
     UI.hit     which of those that were found is light: the one that Enter opens. 0: the best one      UI.viaFind   the card was opened with Enter in Find: that is where Escape leads back to
     UI.here    whose line in the card is light for a moment: they have just been answered for, or were looked for by name, and others stand there with them
     UI.sort1   { id, at: { part: name }, ids: { part: id } }  the family whose card is open, and where its lines stood when it was opened. They stay there until it shuts, whoever of them can't come
     UI.kept    { id, at: { person: part } }  the family whose reply was taken back, or who were moved to the evening, in its open card. Its line stays where it stood, and light, until the card shuts */
Object.assign(UI, { kept: null, hot: [], find: "", open: null, stay: {}, lit: [], litAt: {}, just: [], fed: null, date: null, month: null, day: null, found: null, at0: 0, hit: 0, viaFind: false, here: [], sort1: null });

const PARTS = [["waiting", "No reply yet"], ["notInvited", "Invitation not sent yet"], ["yes", "Coming"], ["no", "Can't come"]], az = new Intl.Collator("en", { sensitivity: "base" });
/* nobody has been asked and nobody has answered: they are still making the list. It becomes the other list when they press Send the invitations: from then on each one that goes out is one line that moves */
const making = (S) => !UI.run && !S.households.some((h) => h.sent || h.people.some((p) => p.reply));
/* from the one to the other, and back, it goes as one and comes as one. What they were typing is there again */
let drawnAs = null; Move.wholeNow = () => { makeOn(); const m = making(Store.S), was = drawnAs; drawnAs = m; return was !== null && was !== m ? "left" : ""; }; /* back to making the list, whichever way: what they had typed before is in the field again */ const makeOn = () => { if (making(Store.S) && UI.draft) { UI.add = [UI.add, UI.draft].filter((t) => t?.trim()).join("\n"); UI.draft = ""; } };
/* a line: { h, ps, done }. A family whose people stand in different ways has a line in each part. done: their reply came in while the pointer was on the list, and the line stays until it has left */
const stays = (h) => { const s = UI.stay[h.id]; return s && !h.people.some((p) => s.ids.includes(p.id) && standsAt(h, p) === s.k) ? s : null; };
const partsIn = (S, k) => S.households.flatMap((h) => { const s = stays(h), ps = h.people.filter((p) => (UI.kept?.id === h.id && UI.kept.at[p.id] || (s?.ids.includes(p.id) ? s.k : standsAt(h, p))) === k); return ps.length ? [{ h, ps, k, done: s?.k === k }] : []; });
const keepRow = (id) => { const h = houseBy(Store.S, id); if (UI.kept?.id !== id) UI.kept = { id, at: Object.fromEntries(h.people.map((p) => [p.id, standsAt(h, p)])) }; };
/* where the open family stood when its card was opened */
const stood = (h) => (UI.sort1?.id === h.id && UI.open === h.id ? UI.sort1 : null), rowId = (x) => stood(x.h)?.ids[x.k] || x.h.id + (x.ps.length === x.h.people.length ? "" : `-${x.k}-${x.ps.length}`);

/* ---------- a line, in words: nameLine() and isEats() are in model.js, because a message and the line beside Undo say it the same way ---------- */
const sortName = (x) => stood(x.h)?.at[x.k] || called(x.h, withName(x.ps)[0] || x.ps[0]), invOf = (x) => stood(x.h)?.inv || x.h.invited, byName = (x, y) => (invOf(x) === invOf(y) ? az.compare(sortName(x), sortName(y)) || az.compare(nameLine(x.h, x.ps), nameLine(y.h, y.ps)) : invOf(x) === "day" ? -1 : 1); // dinner first, and who only comes in the evening after them
const WAYS = (n) => [n > 2 ? "All coming" : n > 1 ? "Both coming" : "Coming", "Can't come"]; // the second word is the same on every line, so it is read once
/* what is different about them, in grey after the names. Mostly there is nothing. What somebody can't eat is a shade lighter: that one matters. It gives html */
const aside = (S, k, h, ps, same) => {
  const out = [], by = new Map(), kids = k === "typed" ? withName(ps).filter((p) => p.child) : []; if (kids.length) out.push(esc(`${list(kids.map((p) => called(h, p)))} ${kids.length > 1 ? "are children" : "is a child"}`)); if (same && h.group) out.push(esc(low(h.group) === h.group.toLowerCase() && !S.couple.some((c) => h.group.startsWith(c)) ? low(h.group) : h.group)); if (h.invited === "evening") out.push("evening only"); // "Mara's school friends": that is a name
  if (UI.kept?.id === h.id && standsAt(h, ps[0]) !== k && !ps[0].reply) out.push(standsAt(h, ps[0]) === "waiting" ? "no reply yet" : "not asked again yet");
  if (k === "notInvited" && h.was) out.push(`said yes to ${h.was.to === "day" ? "the whole day" : "the evening"}`); if (k === "waiting" && h.again.length) out.push(`you asked again ${esc(whenOn(S, lastAsked(h)))}`);
  if (k !== "no" && (h.invited === "day" || k === "typed")) for (const p of ps) if (foodOf(p)) by.set(eats(p), [...(by.get(eats(p)) || []), p]); for (const [w, l] of by) out.push(`<em>${esc(ps.length === 1 ? w : `${list(l.map((p) => called(h, p)))} ${isEats(l[0], l.length)}`)}</em>`);
  return out.join(", ");
};

/* ---------- a line ---------- */
/* one control with two halves. After the press the ring goes, and a tick is drawn before the word: every answer takes a box off the page */
const halves = (a, b, label, on = null, hot = false) => `<span class="q" data-k="q"${hot ? " data-hot" : ""} role="group" aria-label="${esc(label)}">${[a, b].map(([k, l, does], i) => `<button type="button" data-k="${k}"${does}${on === null ? "" : ` aria-pressed="${on === i}"`}><span>${ticked(on === i, l)}</span></button>`).join("")}</span>`;
/* the word that was pressed stays where it stood, and the tick is drawn before it. A press on it opens them, so a slip can be put right */
const doneEl = (h, ps, k, second = false) => {
  const y = ps.filter((p) => p.reply === "yes"), n = ps.filter((p) => p.reply === "no"), w = k === "waiting" ? WAYS(ps.length) : ["Sent", "Already invited"], at = k === "waiting" ? (n.length ? 1 : 0) : +second; if (y.length && n.length) return `<span class="q did" data-k="q"><button type="button" class="mix" data-k="mix"${act("open", h.id)}><span>${ps.length < 3 ? `${esc(list(y.map((p) => called(h, p))))} coming, ${esc(list(n.map((p) => called(h, p))))} can't` : `${y.length} coming, ${n.length} can't`}</span></button></span>`;
  return `<span class="q did${k === "waiting" ? "" : " inv"}" data-k="q">${["yes", "no"].map((b, i) => (i === at ? `<button type="button" class="it" data-k="${b}"${act("open", h.id)}><span>${ico("tick")}${w[i]}</span></button>` : `<button type="button" data-k="${b}" disabled aria-hidden="true" tabindex="-1"><span>${k === "waiting" ? w[i] : ["Send invitation", "Already invited"][i]}</span></button>`)).join("")}</span>`;
};
/* a line that has nothing to press at its right end says that it opens, with the same arrow as in Money */
const OPENS = `<i class="opn" data-k="opn" aria-hidden="true">${ico("right")}</i>`;
const rowEl = (S, k, x, same, hit = false) => {
  const { h, ps, done } = x, id = rowId(x), [who, more] = lineOf(h, ps), say = aside(S, done ? ps[0].reply || "waiting" : k, h, ps, same), on = UI.open === h.id, w = WAYS(ps.length), name = who + more;
  const right = done ? doneEl(h, ps, k) : k === "waiting" ? halves(["yes", w[0], act("all", h.id, "yes")], ["no", w[1], act("all", h.id, "no")], `${ps.length > 1 ? "Are" : "Is"} ${name} coming?`) : k === "notInvited" && !making(S) ? halves(["yes", "Send invitation", act("sendTo", h.id)], ["no", "Already invited", act("has", h.id)], `The invitation for ${name}`).replace('class="q"', 'class="q inv"') : OPENS;
  return `<li class="r${on ? " on" : ""}${done ? " done" : ""}${hit ? " hit" : ""}" data-k="${id}" data-h="${h.id}" data-p="${ps.map((p) => p.id).join(" ")}" data-fly="${id}" data-quiet${making(S) ? "" : ` data-goes="${k}"`}><button type="button" class="nb" data-k="b" data-ground${act("open", h.id)} aria-expanded="${on}"><span class="n">${esc(who)}${more ? `<i>${esc(more)}</i>` : ""}${hit ? `<kbd class="en" data-k="en" aria-hidden="true">Enter</kbd>` : ""}</span>${say ? `<span class="f" data-k="f">${say}</span>` : ""}</button>${right}</li>`;
};
const usEl = (S) => { const on = UI.open === "us", f = S.us.map((p, i) => foodOf(p) && `<em>${esc(`${S.couple[i]} ${isEats(p)}`)}</em>`).filter(Boolean); return `<li class="r${on ? " on" : ""}" data-k="us" data-h="us" data-fly="us" data-quiet${making(S) ? "" : ` data-goes="yes"`}><button type="button" class="nb" data-k="b"${act("open", "us")} aria-expanded="${on}"><span class="n">${esc(S.couple.join(" and "))}</span><span class="f" data-k="f">${["you two", ...f].join(", ")}</span></button>${OPENS}</li>`; };

/* ---------- a heading, and everybody under it ---------- */
const tick = (k, n, of = "") => `<b data-swap="${k}"${of ? ` data-n="${of}"` : ""}>${n}</b>`, still1 = (n, of) => `<b data-n="${of}">${n}</b>`;
/* how many are there for dinner, and how many come for the evening. No sum of the two: beside the large number it would be a second answer to the same question. Who can't come is one number */
const allOf = (k) => (k === "yes" ? "coming" : k);
const split = (S, f, k) => { const n = f[allOf(k)], d = k === "yes" ? "dinnerNow" : "day" + cap(k), e = "evening" + cap(k); return !n ? "" : k === "no" || !S.households.some((h) => h.invited === "evening") ? still1(n, allOf(k)) : f[d] && f[e] ? `${still1(f[d], d)} for dinner, ${still1(f[e], e)} more for the evening` : f[d] ? `${still1(f[d], d)} for dinner` : `${still1(f[e], e)} for the evening`; };
/* the same in fewer words, for a narrow window. Never the two added up: "67" beside "60 coming to dinner" is a riddle */
const splitS = (S, f, k) => { const d = k === "yes" ? "dinnerNow" : "day" + cap(k), e = "evening" + cap(k); return k !== "no" && k !== "notInvited" && f[d] && f[e] ? `${still1(f[d], d)} for dinner, ${still1(f[e], e)} for the evening` : still1(f[allOf(k)], allOf(k)); };
/* a day that can be changed where it stands: the day itself is what they press. When another day is shorter or longer, the words before it and the day slide as one: they never run into each other, and no word jumps. data-stuck: it stands in a heading that sticks to the edge, where nothing else counts as seen */
const dateEl = (S, k, says, cls = "") => { const none = k === "replyBy" ? "Pick a day to reply by" : "When do they need the final number?", w = S[k] ? `<span>${esc(says)}</span> ` : ""; return `<span class="dw ${cls}" data-k="dw-${k}" data-fly="dw-${k}${S[k] ? "" : "0"}" data-stuck>${w}<button type="button" class="dl lnk" data-k="dl-${k}"${act("date", k)} aria-haspopup="dialog" aria-expanded="${UI.date === k}"${S[k] ? ` aria-label="${esc(`${says} ${dayText(S[k])}. Change the day`)}"` : ""}><span data-swap="dl-${k}">${S[k] ? esc(dayText(S[k])) : none}</span></button></span>`; };
/* one month to pick a day from, the same one as in Money: its size, its cells, its keys, a ring for today and for the wedding, white for the day that is chosen. It hangs from the day that was pressed, and says what else that day has to do with */
const monthOf = (iso) => iso.slice(0, 7), addMonths = (m, n) => { const [y, q] = m.split("-").map(Number), t = y * 12 + q - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, "0")}`; }, monthNow = (S) => UI.month || monthOf(S[UI.date] || S.today);
const calEl = (S) => {
  const k = UI.date; if (!k) return ""; const m = monthNow(S), [y, n] = m.split("-").map(Number), one = m + "-01", days = Array.from({ length: daysTo(one, addMonths(m, 1) + "-01") }, (_, i) => addDays(one, i)), ok = (d) => d >= S.today && d <= S.day, at = [UI.day, S[k]].find((d) => d && monthOf(d) === m && ok(d)) || days.find(ok);
  const turn = (n, i) => `<button type="button" class="x" data-k="m${n}" data-again${act("month", n)} aria-label="${MONTHS[+addMonths(m, n).slice(5) - 1]}"${n < 0 && m <= monthOf(S.today) || n > 0 && m >= monthOf(S.day) ? " disabled" : ""}>${ico(i)}</button>`, foot = k === "replyBy" && S.finalBy ? `${S.place || "The venue"} needs the final number by ${dayText(S.finalBy)}` : `The wedding is on ${dayText(S.day)}`, is = (d) => (d === S.day ? " wed" : d === S.today ? " today" : "");
  return `<div class="cal" data-k="cal" data-own role="dialog" aria-label="${k === "replyBy" ? "The day to reply by" : "The day they need the final number"}"><div class="mo" data-k="mo">${turn(-1, "back")}<p aria-live="polite">${MONTHS[n - 1]} ${y}</p>${turn(1, "right")}</div><div class="wk" aria-hidden="true">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span>${d}</span>`).join("")}</div>
<div class="ds" data-k="ds-${m}">${days.map((d, i) => `<button type="button" class="day${is(d)}" data-k="d-${d}"${act("setDay", k, d)}${i ? "" : ` style="grid-column:${(new Date(utc(d)).getUTCDay() + 6) % 7 + 1}"`}${ok(d) ? "" : " disabled"} aria-pressed="${d === S[k]}" tabindex="${d === at ? 0 : -1}"${d === S.today ? ' aria-current="date"' : ""} aria-label="${esc(`${weekday(d)} ${dayText(d)}${d === S.day ? ", the wedding" : d === S.today ? ", today" : ""}`)}">${i + 1}</button>`).join("")}</div>${foot ? `<p class="cf">${esc(foot)}</p>` : ""}</div>`;
};
/* the same day can stand over the list and in the column: the one they pressed */
const dayAt = (k) => { const l = $$(`[data-k="dl-${k}"]`).filter((e) => e.offsetWidth); return l.find((e) => !!e.closest(".col") === !!UI.dateIn) || l[0]; };
/* under the day, or over it when there is more room, or beside it */
const hang = () => {
  const c = field("cal"), a = UI.date && dayAt(UI.date); if (!c || !a) return; const r = a.getBoundingClientRect(), w = c.offsetWidth, h = c.offsetHeight, under = r.bottom + 6 + h <= innerHeight - 8, over = r.top - 6 - h >= 8, x = under || over ? a.closest(".col") ? a.closest("section, .card").getBoundingClientRect().left : r.right - w + 12 : r.left - w - 16; // in the column on its edge, as in Money
  c.style.left = Math.max(8, Math.min(window.realWidth - w - 8, x)) + "px"; c.style.top = (under ? r.bottom + 6 : over ? r.top - 6 - h : Math.max(8, Math.min(innerHeight - h - 8, r.top - h / 2))) + "px";
};
/* What lies on top of the page made nothing make room, so it goes as a whole. A month and the demo weddings show for 50 ms what was picked in them, and are gone in one frame. The page of a guest is gone in one frame too: its black words lay across the white ones of the list for a moment */
let laid = null; const calGone = () => {
  const c = field("look") || field("cal") || field("menu"), w = laid;
  if (w && !w.e.isConnected) {
    const x = copyOf(w.e), d = Store.S[w.k], on = (q, a, k) => { const b = $(`[data-k="${k}"]`, x); if (!b || b.hasAttribute(a) && b.getAttribute(a) === "true") return false; for (const o of x.querySelectorAll(q)) o.setAttribute(a, o === b); return true; };
    if (w.name === "look") { /* gone */ } else if (w.name === "cal" ? on("[aria-pressed]", "aria-pressed", "d-" + d) : on("[aria-current]", "aria-current", "load-" + Store.name)) ghost(x, w.r, w.look, [{ opacity: 1 }, { opacity: 1 }], 50);
  }
  laid = c ? { e: c, name: c.dataset.k, r: c.getBoundingClientRect(), look: lookOf(c), k: UI.date, y: $(".gp", c)?.scrollTop || 0 } : null;
};
addEventListener("scroll", (e) => { if (laid?.name === "look" && laid.e.contains(e.target)) laid.y = e.target.scrollTop; }, { capture: true, passive: true });
/* Behind its small words a heading says how to go on with those under it, one after the other: it opens the first who wasn't asked in the last 7 days, with the message, as a press on their name does. After "I've sent it" the card has the next one.
   Whoever has no invitation yet is written to in the same way. From three families on Send the invitations stands there, and is enough */
const nextIn = (S, k, L = partsIn(S, k)) => (k === "waiting" ? inOrder(k, L).find((x) => !x.done && daysTo(lastAsked(x.h), S.today) > 6) : k === "notInvited" && L.length < 3 && !UI.run ? inOrder(k, L)[0] : null) || null;
const nextEl = (S, k, L) => (nextIn(S, k, L) ? `<span class="ag" data-k="ag" data-fly="ag-${k}" data-stuck><button type="button" class="dl lnk" data-k="ag1"${act("askOn", k)}>${k === "waiting" ? "Ask them again" : L.length > 1 ? "Send the invitations" : "Send the invitation"}</button></span>` : "");
/* at its right end a heading has the one thing to do with everybody under it. The last one says where to find who was taken off */
const small = (k, does, label) => `<button type="button" class="dl lnk" data-k="${k}"${does}>${label}</button>`;
const sideOf = (S, f, k, L, last) => {
  const out = [], off = last ? offNow(S) : [], who = off.length === 1 ? offName(S.off[off[0]]) : "";
  if (k === "waiting") out.push(dateEl(S, "replyBy", S.replyBy && S.today > S.replyBy ? "You asked for a reply by" : "Replies due by")); // the day the venue needs the number stands beside what goes to the venue, and only there
  if (k === "notInvited" && L.length > 2 && !UI.run) out.push(small("allasked", act("hasAll"), "All invited already"), btn("Send the invitations", "run", { k: "run", cls: "sm" }));
  if (k === "yes" && f.foodOpen) out.push(small("fo", act("hungry"), `${still1(f.foodOpen, "foodOpen")} ${f.foodOpen > 1 ? "haven't" : "hasn't"} said what they eat`));
  if (off.length) out.push(small("ob", act("showOff"), who && who.length < 26 ? `Taken off: ${esc(who)}` : "Taken off the list")); return out.join("");
};
const headEl = (k, title, n, side, below, short = "", next = "") => `<h2 class="hd" data-part="${k}" data-k="hd-${k}" data-fly="hd-${k}" data-goes="${k}" data-quiet data-stuck style="--b:${below}"><span class="edge" data-k="e"></span><${k === "fed" ? "span" : "button type=\"button\""} class="hb" data-k="b"${k === "fed" ? "" : act("jump", k)}><span class="ht">${title}</span>${n ? `<span class="hn${side && short ? ` long ${k}` : ""}" data-k="n">${n}</span>${side && short ? `<span class="hn short ${k}" data-k="n1">${short}</span>` : ""}` : ""}</${k === "fed" ? "span" : "button"}>${next}${side ? `<span class="hs" data-k="hs">${side}</span>` : ""}</h2>`;
/* who was just added stands on top, in the order they were typed. Who hasn't replied: whoever has waited longest. A family keeps its place there when one of them has replied */
const newest = (x) => { const i = UI.just.indexOf(x.h.id); return i < 0 ? 1e6 : i; }, inOrder = (k, L) => L.sort(k === "waiting" ? (x, y) => (x.h.invited !== y.h.invited ? byName(x, y) : lastAsked(x.h) < lastAsked(y.h) ? -1 : lastAsked(x.h) > lastAsked(y.h) ? 1 : byName({ h: x.h, ps: x.h.people }, { h: y.h, ps: y.h.people })) : (x, y) => newest(x) - newest(y) || byName(x, y));

/* What is found stands in the order in which it fits, the best one first, and so do the parts it is in. [[part, its heading, lines]] */
const foundIn = (S) => {
  const rank = new Map(), put = (k, i) => { if (!rank.has(k)) rank.set(k, i); }; find(S, UI.find.trim(), 999).forEach((x, i) => { const h = houseBy(S, x.hid), p = x.pid && h.people.find((y) => y.id === x.pid); if (p) put(h.id + standsAt(h, p), i); else for (const [k] of PARTS) put(h.id + k, i); put(h.id, 1e3 + i); });
  const at = (x) => rank.get(x.h.id + x.k) ?? rank.get(x.h.id); return PARTS.map(([k, l]) => [k, l, partsIn(S, k).filter((x) => rank.has(x.h.id)).sort((x, y) => at(x) - at(y))]).filter(([, , L]) => L.length).sort(([, , a], [, , b]) => at(a[0]) - at(b[0]));
};
const hitOf = (parts) => { const l = parts.flatMap(([, , L]) => L); return l[Math.max(0, Math.min(UI.hit, l.length - 1))]; };
/* What they type may be in another tool. It is a line like the others, after them, and with nobody found here it has the light and Enter goes there. had: somebody is found here */
const elsOf = (had) => NEXT.find(UI.find.trim(), had), elsEl = (l, at) => l.length ? `<ul class="rows els" data-k="ul-els">${l.map((x, i) => `<li class="r${i === at ? " hit" : ""}" data-k="els-${esc(x.id)}" data-quiet><button type="button" class="nb" data-k="b" data-ground${act("to", x.part, x.id)}><span class="n">${esc(x.name)} <i>${esc(x.tail)}</i>${i === at ? `<kbd class="en" data-k="en" aria-hidden="true">Enter</kbd>` : ""}</span></button></li>`).join("")}</ul>` : "";
/* how many, and who Enter opens, for whoever has it read to them */
const foundSay = (S) => { const q = UI.find.trim(); if (!q || making(S)) return ""; const parts = foundIn(S), n = parts.reduce((a, [, , L]) => a + L.length, 0), x = n && hitOf(parts); return n ? `<span data-raw>${n}</span> found. Enter opens ${esc(nameLine(x.h, x.ps))}.` : `Nobody on the list is called ${esc(q)}.${elsOf(false).slice(UI.hit, UI.hit + 1).map((y) => ` ${esc(`${y.name} ${y.tail}`)}. Enter goes there.`).join("") || ` Enter adds ${esc(q)}.`}`; };

const listEl = (S) => {
  const f = facts(S), q = UI.find.trim(), hits = q && find(S, q, 999), ids = q ? new Set(hits.map((x) => x.hid)) : null;
  const gone = q ? offRows(S, q) : "", there = q && !making(S) ? elsOf(!!(ids.size || gone)) : []; if (q && !ids.size) return gone ? `<ul class="rows offl" data-k="ul-off">${gone}</ul>${elsEl(there, -1)}` : `${elsEl(there, UI.hit < there.length ? UI.hit : -1)}<div class="none${UI.hit < there.length ? "" : " hit"}" data-k="none"><p>Nobody on the list is called ${esc(q)}.</p>${btn(`Add ${q}`, "addThis", { icon: "plus", key: "Enter" })}</div>`; if (UI.fed && !q) return fedEl(S);
  const count1 = {}; for (const h of S.households) { const n = nameLine(h, h.people); count1[n] = (count1[n] || 0) + 1; } const got = q ? foundIn(S) : null, n1 = q ? got.reduce((a, [, , L]) => a + L.length, 0) : 0, best = q && (UI.hit < n1 || !there.length) && hitOf(got), rows = (k, L) => L.map((x) => rowEl(S, k, x, count1[nameLine(x.h, x.h.people)] > 1, !!best && best.h === x.h && best.k === k)).join(""), end = q ? elsEl(there, UI.hit < n1 ? -1 : Math.min(UI.hit - n1, there.length - 1)) + (gone ? `<h3 class="offs" data-k="offs">Taken off the list</h3><ul class="rows offl" data-k="ul-off">${gone}</ul>` : "") : offEl(S) + (S.households.length ? `<p class="tail" data-k="tail" data-fly="tail" data-goes="tail" data-quiet><button type="button" class="lnk" data-k="save"${act("save")}>${steady("sv", UI.did === "save" ? ico("tick") + "Saved as our-guests.csv" : "Save this list as a spreadsheet", "Save this list as a spreadsheet")}</button></p>` : "");
  if (making(S)) return `<ul class="rows${S.households.length || UI.add ? "" : " solo"}" data-k="ul-all" data-part="notInvited">${q ? "" : usEl(S) + typedRows(S)}${rows("notInvited", q ? got.flatMap(([, , L]) => L) : inOrder("notInvited", partsIn(S, "notInvited")))}</ul>${end}`;
  const parts = got || PARTS.map(([k, l]) => [k, l, partsIn(S, k)]).filter(([k, , L]) => L.length || k === "yes");
  return parts.map(([k, l, L], i) => headEl(k, l, q ? "" : split(S, f, k), q ? "" : sideOf(S, f, k, L, i === parts.length - 1), parts.length - 1 - i, splitS(S, f, k), q ? "" : nextEl(S, k, L)) + `<ul class="rows ${k}" data-k="ul-${k}" style="--b:${parts.length - 1 - i}">${k === "yes" && !q ? usEl(S) : ""}${rows(k, q ? L : inOrder(k, L))}</ul>`).join("") + end;
};
/* everybody who hasn't said what they eat, one line each, and the answer in it */
const hungry = (S) => S.households.filter((h) => h.invited === "day").flatMap((h) => h.people.filter((p) => p.reply === "yes" && !p.ate && !foodOf(p)).map((p) => p.id));
const fedEl = (S) => {
  const n = facts(S).foodOpen, l = UI.fed.map((id) => personBy(S, id)).filter(Boolean);
  return headEl("fed", "What do they eat?", n ? `${still1(n, "foodOpen")} ${n > 1 ? "haven't" : "hasn't"} said yet` : "Everybody has said", `${n > 1 ? btn("The rest eat everything", "restEat", { k: "restall", cls: "sm" }) : ""}${btn("Done", "fedDone", { k: "allb", cls: "sm" })}`, 0, n ? `${still1(n, "foodOpen")} left` : "Everybody has said") + `<ul class="rows eat" data-k="ul-fed">${l.map(({ h, p }) => {
    const asked = UI.other === p.id, set = !!p.allergy || MORE_FOODS.some(([v]) => v === p.diet), is = (v) => p.ate && (p.diet || "") === v && !p.allergy && (v !== "" || !asked), other = asked || !!foodOf(p) && !FOODS.some(([v]) => is(v)); return `<li class="r${UI.open === h.id && (!UI.eat || UI.eat === p.id) ? " on" : ""}" data-k="fd-${p.id}"><button type="button" class="nb" data-k="b"${act("open", h.id)}><span class="n">${esc(inFull(h, p))}</span></button><span class="q q4" data-k="q" role="group" aria-label="What does ${esc(called(h, p))} eat?">${FOODS.map(([v, w]) => `<button type="button" data-k="f-${v}" aria-pressed="${is(v)}"${act("eats", p.id, v)}><span>${ticked(is(v), w)}</span></button>`).join("")}<button type="button" data-k="f-more" aria-pressed="${other}"${act("eatsOther", p.id)}><span>${ticked(set, `<span class="cut">${esc(other && foodOf(p) && !asked ? cap(eats(p)) : "Allergy or other")}</span>`)}</span></button></span></li>`; }).join("")}</ul>`;
};
/* they are found as well, so that nobody makes a second Kevin while the first one is only off the list */
const offName = (x) => nameLine(x.all ? x.h : { ...x.h, name: "" }, x.h.people); // one of a family: only that one, and not the name of all of them
const offRow = (S, x, i) => `<li class="r" data-k="off-${x.h.people[0].id}" data-fly="off-${x.h.people[0].id}" data-goes="off" data-quiet><span class="nb"><span class="n">${esc(offName(x))}</span><span class="f">taken off ${esc(whenOn(S, x.on))}</span></span><span class="q one" data-k="q"><button type="button" data-k="pb"${act("putBack", i)}><span>Put back</span></button></span></li>`;
const offRows = (S, q) => (S.off.length ? [...new Set(find({ households: S.off.map((x, i) => ({ ...x.h, id: "o" + i })) }, q, 99).map((x) => +x.hid.slice(1)))].filter((i) => canBack(S, i)).map((i) => offRow(S, S.off[i], i)).join("") : "");
/* who can be put back, the last one first. It is tried on a copy, so it is worked out once for each plan */
let offOf = [null, []]; const offNow = (S) => { if (offOf[0] !== S) offOf = [S, S.off.map((x, i) => i).filter((i) => canBack(S, i)).reverse()]; return offOf[1]; };
const offEl = (S) => !offNow(S).length ? "" : `<h3 class="offs" data-k="offs" data-fly="offs" data-goes="off" data-quiet><span class="band" data-k="band"></span><span class="ol" data-k="ol">Taken off the list</span></h3><ul class="rows offl" data-k="ul-off">${offNow(S).map((i) => offRow(S, S.off[i], i)).join("")}</ul>`;

/* ---------- the number ----------
   Until the first yes it is the most it can be: that is what the room and the money depend on. From the first yes on it is how many are coming. When the last one for dinner has answered the line under it says that this is the number */
/* when only one family is left for dinner they are named: "68 if Rachel comes" */
const lastOnes = (S) => { const l = S.households.filter((h) => h.invited === "day" && waitingIn(h).length), ps = l.length === 1 && waitingIn(l[0]); return ps && ps.length < 4 ? `${esc(list(ps.map((p) => called(l[0], p))))} ${ps.length > 1 ? "come" : "comes"}` : ""; };
const topEl = (S) => {
  const f = facts(S), place = esc(S.place || "The venue"), early = !f.yes, all = !early && !f.dayOpen, over = f.seatsShort ? `${place} seats ${f.seats}, ${f.seatsShort} too few` : "", gap = !early && S.told?.final ? gapOf(S) : [], eve = making(S) && f.eveningGuests ? ` ${still1(f.eveningMost, "eveningMost")} more for the evening.` : ""; // later the headings say it
  const big = !f.guests ? `<span data-swap="big"><b>Just you two</b>, so far</span>` : early ? `${tick("dinnerNow", f.dinnerMost, "dinnerMost")} <span data-swap="big" data-with="dinnerNow">for dinner, <span class="nobr">if everybody comes</span></span>` : `${tick("dinnerNow", f.dinnerNow, "dinnerNow")} <span data-swap="big" data-with="dinnerNow">coming to dinner</span>`, first = !f.guests ? "J" : String(early ? f.dinnerMost : f.dinnerNow)[0];
  const so = !f.guests ? "Who else would you like there? Nobody hears anything until you send it." : gap.length ? `${place} doesn't know yet: ${esc(gap.slice(0, 2).map((x) => x.short).join(", "))}${gap.length > 2 ? ` and ${gap.length - 2} more` : ""}. <button type="button" class="lnk" data-k="tellb"${act("tellThem")}>${steady("tb", UI.did === "venue" && UI.viaLink ? ico("tick") + "Copied" : "Copy it for them", "Copy it for them")}</button>`
    : early ? `Counting you two.${eve}${over ? ` ${over}.` : f.seats ? ` ${place} seats ${f.seats}.` : ""}${making(S) ? "" : " Nobody has replied yet."}`
    : `Counting you two. ${all ? (f.dayGuests ? `${f.waiting + f.notInvited ? "Everybody has replied for dinner." : "Everybody has replied."} This is your final number.` : "") : `${tick("t-most", f.dinnerMost, "dinnerMost")} if ${lastOnes(S) || "everybody says yes"}${over ? `, and ${over}` : f.seats && !lastOnes(S) ? `, and ${place} seats ${f.seats}` : ""}.`}${eve}`;
  return `<div class="top" data-k="top" data-still><p class="big" data-g="${first}"><span>${big}</span></p><p class="so" data-k="so">${so}</p></div>`;
};

const findEl = () => `<label class="find" data-k="findl">${ico("search")}<input data-k="find" data-type="find" data-enter="first" data-esc="unfind" value="${esc(UI.find)}" placeholder="Find a guest" aria-label="Find a guest" autocomplete="off" spellcheck="false">${UI.find ? `<button type="button" class="fx" data-k="fx" data-do="unfind" aria-label="Show everybody">${ico("cross")}</button>` : ""}</label>`;
const VIEW = (S) => {
  const early = making(S), side = sideEl(S);
  return titleRow(S, early ? (S.households.length > 6 || UI.find ? findEl() : "") : `${findEl()}${btn("Add guests", "adding", { icon: "plus", cls: "add1" })}`)
    + `<div class="two-c" data-k="two"><section class="left" data-k="left"><p class="sr" data-k="fs" role="status">${foundSay(S)}</p>${topEl(S)}${early ? `<div class="make${S.households.length ? "" : " new1"}" data-k="make">${fieldEl(S)}</div>` : ""}<div class="lst" data-k="lst" data-scroll>${listEl(S)}</div><i class="veil" data-k="veil" data-own data-still aria-hidden="true"></i></section><div class="rt" data-k="rt">${ringEl(S)}<aside class="col" data-k="col" data-scroll aria-label="${UI.open ? "One family" : UI.add !== null ? "Adding guests" : "For the venue"}">${side}</aside></div></div>${calEl(S)}`;
};
const sideEl = (S) => { const h = UI.open && UI.open !== "us" && houseBy(S, UI.open); return UI.add !== null && !making(S) ? addEl(S) : UI.open === "us" ? ourEl(S) : h ? cardEl(S, h) : making(S) ? readyEl(S) : restEl(S); };
/* purple is what is settled, in the ring, and the one button that settles the next thing. Nothing else on the page is */

/* ---------- when the lines move ----------
   At once, with the press. Only what comes in from outside waits, so that nothing moves under a hand that is about to press: that line has its tick, and goes when the pointer has left the list or with their next change */
let over = false, prev = null;
const goOn = () => { const ids = Object.keys(UI.stay); if (!ids.length) return false; UI.lit = [...UI.lit, ...ids]; UI.stay = {}; return true; };
const hands = (now) => { if (now === over) return; over = now; if (!over && goOn()) draw(); };
addEventListener("pointerover", (e) => hands(e.pointerType === "mouse" && !!e.target.closest?.('[data-k="lst"]'))); document.documentElement.addEventListener("pointerleave", () => hands(false));
AT_START.push(() => { prev = Store.S; });
BEFORE.push((S, why) => {
  const P = prev; prev = S; if (!P || why.kind === "load") { UI.stay = {}; UI.lit = []; UI.just = []; return; } UI.just = UI.just.filter((id) => houseBy(S, id)); if (making(S)) return; if (making(P) && !UI.add) UI.add = null; // UI.just: whoever was added and undone is gone from there too. The next one gets the same number
  const was = new Map(P.households.map((h) => [h.id, h])), went = S.households.filter((h) => { const a = was.get(h.id), p = a && h.people.find((p) => { const q = a.people.find((x) => x.id === p.id); return q && standsAt(a, q) !== standsAt(h, p); }); if (p) UI.litAt[h.id] = standsAt(h, p); return !a || p; }); // litAt: where the one who has answered stands now. Somebody else of the family may stand under another heading
  if (why.kind !== "other" || !over) { goOn(); UI.lit = [...new Set([...UI.lit, ...went.map((h) => h.id)])]; return; }
  for (const h of went) { const a = was.get(h.id), open = a ? waitingIn(a) : [], now = h.people.filter((p) => open.some((o) => o.id === p.id)); if (now.length && now.every((p) => p.reply)) UI.stay[h.id] = { k: standsAt(a, open[0]), ids: now.map((p) => p.id) }; else UI.lit = [...UI.lit, h.id]; }
});
/* a line that was answered is read before it goes: the word that was pressed stays where it stood, with a tick. Whoever is taken off the list has that word too, where the arrow stood */
Move.leaves = (c, e) => {
  c.classList.remove("on", "hit"); $(".en", c)?.remove(); const nb = $(".nb", c); if (nb && $(".f", nb) && field("left")?.clientWidth >= 860) Object.assign(nb.style, { display: "grid", gridTemplateColumns: "var(--nb)", columnGap: "24px" }); // it keeps the columns of its line. A copy stands outside the one that is measured
  const off = Store.S.off.at(-1), ids = (e.dataset.p || "").split(" "); if (/^off/.test(last.does) && !ring.quick && off && ids.every((id) => off.h.people.some((p) => p.id === id))) { $(".q, .opn", c)?.remove(); c.classList.add("on"); c.insertAdjacentHTML("beforeend", `<span class="q did one"><button type="button" class="it"><span>Taken off</span></button></span>`); return true; }
  const h = houseBy(Store.S, e.dataset.h), k = e.dataset.goes, ps = h ? ids.map((id) => h.people.find((p) => p.id === id)).filter(Boolean) : [], q = $(".q", c);
  if (!q || !ps.length || q.matches(".did") || ring.quick || /^(sent|reply)\b/.test(last.does)) return false; // Undo and Redo: they have read it before, so it simply goes. "I've sent it" and an answer in the card were pressed in the card, and that is where they are reading
  const said = ps.filter((p) => (k === "waiting" ? p.reply : k === "notInvited" && standsAt(h, p) !== k)); if (!said.length) return false;
  if (said.length < ps.length) { const [who, more] = lineOf(h, said); $(".n", c).innerHTML = esc(who) + (more ? `<i>${esc(more)}</i>` : ""); $(".f", c)?.remove(); } // one of them: it says who has answered. The others stand there again when it has gone
  q.outerHTML = doneEl(h, said, k, last.does.startsWith("has")); c.classList.add("on"); return true; // with the light of an open line until it sets off: it says yes, so it is never darker than under the pointer
};
/* what can be seen of the list between the heading at its top and the ones that wait at its foot. of: homeOf, or where they are seen at this moment */
const between = (l, of = homeOf) => { const q = l.getBoundingClientRect(); let top = q.top, bottom = q.bottom; for (const h of $$(".hd", l)) { const r = of(h), b = +h.style.getPropertyValue("--b"); if (r.top <= q.top + 1) top = Math.max(top, r.bottom); else if (r.bottom >= q.bottom - b * r.height - 1) bottom = Math.min(bottom, r.top); } return { top, bottom }; };
Move.frameOf = (s) => (s.dataset.k === "lst" ? between(s, (h) => h.getBoundingClientRect()) : s.getBoundingClientRect());
/* the next heading pushes the one at the top away, so that no words are ever cut through. up: how far each is pushed. --u: how much of the rows has gone under it, from 0 to 1. As soon as it is more than nothing there is a line under the heading, and the rows fade before they reach it */
const up = new WeakMap(), pushOff = () => { const l = field("lst"); if (!l) return; const top = l.getBoundingClientRect().top, hs = $$(".hd", l), at = hs.map((h) => homeOf(h).top - (h.style.translate ? up.get(h) : 0)); hs.forEach((h, i) => { const over = i + 1 < hs.length && at[i] <= top + 1 ? Math.min(h.offsetHeight, Math.max(0, at[i] + h.offsetHeight - at[i + 1])) : 0; if (over || h.style.translate) { up.set(h, -over); h.style.translate = over ? `0 ${-over}px` : ""; h.style.setProperty("--o", over ? Math.max(0, 1 - over / 12) : 1); }
  const n = h.nextElementSibling, u = over || !n || at[i] > top + 1 ? 0 : Math.max(0, Math.min(1, (at[i] + h.offsetHeight - homeOf(n).top) / 12)); if (+h.style.getPropertyValue("--u") !== u) h.style.setProperty("--u", u); }); };
/* a heading says as much as there is room for. "10 for dinner, 2 more for the evening" first, then "10 dinner, 2 evening". Then the long one again without the rarer thing at its end, and then the short one without it. Before the link behind them, or the day at the end, has no room they go themselves */
const fits1 = new Map(), roomy = () => { for (const h of $$(".hd", $("#root"))) {
  const s = $(".hs", h)?.lastElementChild; if (!s) continue; const set = (t) => { if ((h.dataset.myTight || "0") !== String(t)) h.dataset.myTight = t; };
  const k = `${innerWidth} ${innerHeight} ${h.textContent.replace(/[0-9]/g, "0")}`; if (fits1.has(k)) { set(fits1.get(k)); continue; } // a digit is as wide as any other, so this is only measured when the words are new
  let t = 0; for (; t < 5; t++) { set(t); if (s.getBoundingClientRect().right <= h.getBoundingClientRect().right - 11) break; } if (document.fonts.status === "loaded") fits1.set(k, Math.min(t, 4));
} };
document.fonts.addEventListener("loadingdone", () => { fits1.clear(); roomy(); }); // the letters have come, and they are wider or narrower than the ones that stood in for them
/* where words run on under something they fade into it, over the last 24 px: a row that is cut by the headings that wait at the foot of the list, and the end of the column on the right */
const edges = () => {
  const l = field("lst"), v = field("veil"), c = field("col"); for (const s of [l, c]) s?.toggleAttribute("data-my-none", s.scrollHeight <= s.clientHeight + 1);
  if (l && v) {
    const q = between(l), r = l.scrollHeight - l.clientHeight - l.scrollTop > 2 && $$(".r, .tail .lnk, .offs", l).map((e) => { const r = homeOf(e), in1 = e.matches(".lnk") ? Math.max(0, (r.height - 24) / 2) : 0; return { top: r.top + in1, bottom: r.bottom - in1, height: r.height - 2 * in1 }; }).find((r) => r.top < q.bottom - .4 && r.bottom > q.bottom - 2), see = r ? Math.min(24, q.bottom - r.top + 2) : 0; // with the line above it: two lines close together would say that this is a total
    v.style.bottom = `${field("left").getBoundingClientRect().bottom - q.bottom}px`; v.style.height = `${see}px`; v.style.opacity = r && r.bottom > q.bottom + 1 ? Math.min(1, (r.bottom - q.bottom) / r.height * 4) : 0;
  }
  if (c && !offBy(c.firstElementChild)) { // while the card is on its way (cardTo) its end can't be measured: it was before it set off, and is again when it has come
    /* the main button of a message is never cut and never faded. While its message runs on under the edge it waits there (held), as long as some of the words that it sends can be read above it. fd: how far what runs on fades, which is never as far as the button */
    const g = $(".msg .go", c), w = g && $("[data-letter]", g.parentElement), edge = c.getBoundingClientRect().bottom; let held = false, fd = 36;
    if (w) { const q = w.getBoundingClientRect(), y = offIn(w, c), css = getComputedStyle(g), low = q.bottom - y + parseFloat(css.marginTop) + g.offsetHeight, end = low - parseFloat(css.paddingBottom); held = low > edge && !UI.and && !UI.out && q.top - y + 44 < edge - g.offsetHeight; if (held) fd = 0; else if (end <= edge) fd = Math.min(36, edge - end); g.style.setProperty("--up", `${held ? low - edge : 0}px`); } // measured where it is at home, also while it is still on its way there. up: how far it is lifted. At 0 it stands in its own place, so nothing hops when it is let go
    let z = c.lastElementChild; while (z?.lastElementChild && !z.matches(".lnk, .btn, p")) z = z.lastElementChild; const under = z?.matches(".lnk") && z.offsetHeight ? Math.max(0, c.scrollHeight - c.scrollTop + c.getBoundingClientRect().top - z.getBoundingClientRect().bottom + offIn(z, c) + (z.offsetHeight - 24) / 2) : 0; // under the words of the last line there is nothing more to come
    c.toggleAttribute("data-more", c.scrollHeight - c.clientHeight - c.scrollTop > 4 + Math.min(under, 48)); c.toggleAttribute("data-my-up", c.scrollTop > 2); c.toggleAttribute("data-my-held", held); c.style.setProperty("--fd", `${fd}px`);
  }
};
addEventListener("scroll", (e) => { const k = e.target.dataset?.k; if (k === "lst") pushOff(); if (k === "lst" || k === "col") { edges(); hang(); } }, { capture: true, passive: true });
addEventListener("wheel", (e) => { const c = e.target.closest?.('[data-k="lst"], [data-k="col"]'); if (!c) return; c.toggleAttribute("data-my-moves", true); clearTimeout(c.rests); c.rests = setTimeout(() => c.toggleAttribute("data-my-moves", false), 700); }, { capture: true, passive: true }); // while they scroll the bar is there, also under a pointer that rests
addEventListener("transitionend", (e) => { if (e.target.matches?.(".more")) edges(); }); // the text for the venue is as long as it will be
AFTER.push(roomy, pushOff, edges, hang, calGone, () => { UI.hot = []; });
/* here it is: the whole line, in the shape it has under the pointer, or a heading. All of the light first, and then down in a straight line. far: they pressed in the other column and are still on their way here, so it lasts twice as long */
const lightUp = (e, delay = 0, far = false) => { if (!e) return; if (e.matches(".edge")) { const k = {}; e.myLit = k; e.toggleAttribute("data-my-lit", true); setTimeout(() => { if (e.myLit === k) e.toggleAttribute("data-my-lit", false); }, (delay + (far ? 1200 : 600)) * Move.slow); } const part = e.matches(".nb, .nmb, .new") ? "::before" : undefined, own = getComputedStyle(e, part).backgroundColor, lit = "rgba(255,255,255,.12)"; move(e, [{ backgroundColor: lit, offset: 0, easing: "linear" }, { backgroundColor: lit, offset: far ? .5 : .4, easing: "linear" }, { backgroundColor: own, offset: 1 }], far ? 1200 : 600, { ease: "own", fill: "none", delay, part, lives: true }); };
/* in the card, whoever it is about, when others stand there with them */
AFTER.push(() => { const ids = UI.here; UI.here = []; for (const id of ids) lightUp($(`.ps > [data-k="${id}"] .nmb`)); });
/* Whoever has just been added or put back, or has a new place when their card shuts, can be seen in the list. When no line of theirs is in sight the list stands there in the first frame, and the line is light.
   An answer never moves the list, wherever it was given: whoever goes down it keeps their place, and the heading says where that family is now */
let follows = null; AFTER.push(() => {
  const id = follows, l = field("lst"), rs = id && l ? $$(`.r[data-h="${id}"]`, l) : []; follows = null; if (!rs.length || UI.find.trim()) return; const q = between(l), sees = (e) => { const r = homeOf(e); return r.top >= q.top - 1 && r.bottom <= q.bottom + 1; }; if (rs.some(sees)) return;
  const r = rs.find((x) => x.dataset.goes === UI.litAt[id]) || rs[0], by = homeOf(r).top - q.top - (q.bottom - q.top) / 3, tops = $$(".r", l).map((x) => homeOf(x).top - q.top).filter((y) => y >= by - 1); l.scrollTop += tops.length ? Math.min(...tops) : by; Move.stands = l; pushOff(); edges();
});
/* where they went is light for a moment: their own line, or the heading they are under now. While Find hides them nothing is: the sentence and the figures say it */
AFTER.push((S) => {
  if (!UI.lit.length) return; const ids = UI.lit, l = field("lst"), q = l && between(l), lit = new Set(); UI.lit = []; if (!q) return;
  for (const id of ids) { const h = houseBy(S, id), rs = $$(`.r[data-h="${id}"]`, l), r = rs.find((x) => x.dataset.goes === UI.litAt[id]) || rs.at(-1), b = r && homeOf(r); if (b && ids.length < 7 && b.top >= q.top - 1 && b.bottom <= q.bottom + 1) lit.add($(".nb", r)); else if (h && !UI.find.trim()) lit.add($(`.hd[data-part="${r ? r.dataset.goes : standsAt(h, h.people[0])}"] .edge`, l)); }
  UI.litAt = {}; Move.hold = 0; queueMicrotask(() => { for (const e of lit) lightUp(e, Move.hold); }); // when their answer is read first, their line sets off after that, with its light on
});

/* ---------- what a press does ---------- */
const reset = () => { const was = UI.kept, h = was && houseBy(Store.S, was.id); UI.kept = null; if (h) { UI.lit = [...UI.lit, h.id]; UI.litAt[h.id] = standsAt(h, waitingIn(h)[0] || h.people[0]); } UI.eatNext = false; UI.eat = UI.who = UI.other = UI.fix = UI.about = UI.told1 = UI.copied = UI.found = UI.nm1 = UI.sure = UI.fromAdd = UI.sort1 = null; UI.and = UI.out = UI.more = UI.kid = UI.viaFind = false; UI.withv = ""; };
const show = (id) => { UI.code = null; if (UI.open !== id) { reset(); UI.at = null; $('[data-k="col"]')?.scrollTo(0, 0); const at = PARTS.map(([k]) => partsIn(Store.S, k).find((x) => x.h.id === id)).filter(Boolean); UI.sort1 = { id, inv: houseBy(Store.S, id)?.invited, at: Object.fromEntries(at.map((x) => [x.k, sortName(x)])), ids: Object.fromEntries(at.map((x) => [x.k, rowId(x)])) }; } UI.open = id; if (UI.fed && !houseBy(Store.S, id)?.people.some((p) => UI.fed.includes(p.id))) UI.fed = null; if (UI.add !== null && !making(Store.S)) { UI.draft = UI.add; UI.add = null; if (UI.draft.trim()) UI.fromAdd = id; } }; // names that are still in the field: the way back to them stands over the card
/* the line of the card that is open: all of it, clear of the headings. When an edge cuts it off the list moves by no more than that, and from anywhere else it comes to a third of the way down. Either way a whole line stands under the heading at the top, never half of one. A family can stand in two parts of the list: then it is the line that was pressed (UI.at: its part) */
const partOf = (el) => el?.closest?.("[data-goes]")?.dataset.goes || null;
const inSight = (soft) => {
  const e = UI.at && $(`.lst .r.on[data-goes="${UI.at}"]`) || $(".lst .r.on"), l = field("lst"); if (!e || !l) return; const r = homeOf(e), q = between(l), seen = r.bottom > q.top && r.top < q.bottom, by0 = !seen ? r.top - q.top - (q.bottom - q.top) / 3 : r.top < q.top - .5 ? r.top - q.top : r.bottom > q.bottom + .5 ? r.bottom - q.bottom + 6 : 0; if (!by0) return;
  const whole = $$(".r", l).map((x) => homeOf(x).top - q.top).filter((y) => y >= by0 - 1), by = whole.length ? Math.min(...whole) : by0; if (soft) glide(l, l.scrollTop + by); else l.scrollTop += by;
};
const noFind = () => { UI.found = null; UI.hit = 0; if (!UI.find) return false; UI.find = ""; fill("find"); return true; };
/* A search has ended and the whole list is back. What they are looking at keeps its height in the window in that same frame (holdAt): the line of the open card, or the heading they asked for in the ring. Everybody above it has gone under the heading at the top, as when they scroll.
   y: where it stood, or null when it stood nowhere. Only what can't be seen there is brought into sight */
const openRow = () => UI.at && $(`.lst .r.on[data-goes="${UI.at}"]`) || $(".lst .r.on"), topOf = (e) => e?.getBoundingClientRect().top ?? null, holdAt = (e, y) => { field("lst").scrollTop += homeOf(e).top - y; pushOff(); edges(); };
const listBack = (y) => { const l = field("lst"), e = openRow(); if (!l) return; l.scrollTop = 0; pushOff(); if (!e) return; if (y !== null) holdAt(e, y); inSight(); }, unfound = () => { const y = topOf(openRow()); noFind(); draw({ plain: true }); listBack(y); };
/* who of a family was looked for by name: one of them, and not two */
const whoFound = (id) => { const q = UI.find.trim(), h = q && houseBy(Store.S, id), l = h && h.people.length > 1 ? find({ ...Store.S, households: [h] }, q, 99) : [], same = l.filter((x) => x.pid && x.why === l[0].why); return same.length === 1 ? [same[0].pid] : []; };
/* from what was found, or from the list, to one family */
const goTo = (id, part, r) => { ACT.notYet(); const y = UI.find ? topOf(r) : null, who = whoFound(id), had = noFind(); UI.run = null; show(id); UI.at = part; UI.here = who; draw(had ? { plain: true } : {}); if (had) listBack(y); else inSight(true); if (id !== "us") toAnswer(id); };
/* The keyboard goes into the card. For whoever goes round with it that is a name, theirs who was looked for or else the first, with the white line round it. It is no answer: one more Enter would answer for them.
   Everybody else gets no box round anything, so there it is the heading, which shows nothing */
const toCard = (who) => { const c = field("col"), e = $(".nmi:focus", c) || byTab && ($(`.ps > [data-k="${who}"] .nmb`, c) || $(".ps .nmb", c)) || $(".card h2", c); e?.focus({ preventScroll: true }); if (byTab && e?.matches(".nmb, .nmi")) uncover(e); };
/* With the keyboard they stay in the list, on the same answer of the next family that has it. The families stand in the order in which they are seen. "": there is no other one */
const nextOf = (el) => { const r = el?.closest?.(".lst .r"), L = r ? $$(`.lst .r[data-goes="${r.dataset.goes}"]:not(.done)`) : [], i = L.indexOf(r), n = L[i + 1] || L[i - 1]; return n && el.closest(".q") ? `.lst .r[data-h="${n.dataset.h}"][data-goes="${r.dataset.goes}"] .q [data-k="${el.dataset.k}"]` : ""; };
let backAt = null; // { id, to }  where the keyboard is in the list, after an answer, while the card of the one who was answered for is open. Shift and Tab go into that card from there, and Tab goes back
const onNext = (to, id) => { const e = to && $(to); backAt = null; if (!e) return keepFocus(id); backAt = { id, to }; e.focus({ preventScroll: true }); uncover(e); };
/* Up and Down on a name while a family is open: the next one opens, as in Money and in Seating */
const stepTo = (r) => { const { h, goes } = r.dataset; UI.run = null; show(h); UI.at = goes; draw(); inSight(true); ($(`.lst .r[data-h="${h}"][data-goes="${goes}"] .nb`) || $(`.lst .r[data-h="${h}"] .nb`))?.focus({ preventScroll: true }); };
/* done: when the list stands there. seen: as soon as that place can be seen. What is too far to be followed isn't passed: twenty lines in half a second are a flicker. So it stands close to it at once, all of it as bright as ever, and the rest of the way is seen */
const glide = (l, to0, done, seen) => {
  const from = l.scrollTop, to = Math.max(0, Math.min(l.scrollHeight - l.clientHeight, to0)), way = to - from, end = () => { seen?.(); done?.(); }; if (Math.abs(way) < 2) return end();
  const near = Math.abs(way) > 440 ? 440 * Math.sign(way) : way; l.scrollTop = to - near; seen?.(); tween(Math.abs(near) > 160 ? 320 : WAY, (v) => { l.scrollTop = to - near * (1 - v); }, { ease: "travel", done });
}, toTop = () => { const l = field("lst"); if (l) l.scrollTop = 0; };
Object.assign(ACT, {
  /* the one that opened by itself while they were looking is meant when it is pressed: it stays, and so does what was found. The next press shuts it */
  open: (id, part, el) => { if (UI.open === id && (UI.add === null || making(Store.S)) && !UI.code) { if (UI.found !== id) return ACT.shut(); UI.found = null; return; } goTo(id, part || partOf(el), el?.closest?.(".r")); },
  shut: () => { const back = UI.viaFind && byKeys && !!document.activeElement?.closest?.(".col"); follows = UI.kept?.id || null; UI.open = UI.run = UI.code = null; UI.words = false; reset(); draw(); if (back) focusOn("find"); },
  /* the way on that stands in a heading. Their card is open already: then it shows its first page again, with the message. The keyboard goes on from the button that sends it */
  askOn: (k) => { const x = nextIn(Store.S, k); if (!x) return; if (UI.open === x.h.id) { UI.code = null; reset(); } goTo(x.h.id, k); onTo(".msg .go .btn", ".card h2"); },
  /* Enter in the search field opens the one that is light */
  first: () => { if (!UI.find.trim()) return; const there = $(".lst .els .hit .nb"); if (there) return ACT.to(...there.dataset.do.slice(3).split("|"), there); const x = hitOf(foundIn(Store.S)); if (!x) return ACT.addThis(true); const [who] = whoFound(x.h.id); goTo(x.h.id, x.k, $(".lst .r.hit")); UI.viaFind = true; toCard(who); },
  /* Escape, or the cross: the words go and the cursor stays for the next name. Escape in an empty field leaves it */
  unfind: (_, __, el) => { const f = field("find"), inIt = !!el; if (!UI.find) { f?.blur(); return; } unfound(); if (inIt) focusOn("find"); },
  all: (id, v, el) => { const to = byTab ? nextOf(el) : ""; show(id); askFood(); UI.about = null; const h = houseBy(Store.S, id); UI.hot = waitingIn(h).map((p) => p.id); UI.here = UI.hot.length < h.people.length ? UI.hot : []; if (houseBy(Store.S, id).ours && v === "no") UI.told1 = id; do1("replyAll", id, v); onNext(to, id); },
  has: (id, _, el) => { const to = byTab ? nextOf(el) : ""; do1("invited", id); onNext(to, id); }, hasAll: () => { do1("invitedAll"); }, sendTo: (id, _, el) => { const part = partOf(el); show(id); UI.at = part; UI.words = false; UI.code = !houseBy(Store.S, id).phone || mobile(houseBy(Store.S, id).phone) ? "wa" : null; draw(); inSight(); }, // one family gets the same as a whole round of them: the code at once. A landline is rung
  /* a list of invitations that has not gone out yet: one after the other, and the phone stays in the hand */
  run: () => { const L = inOrder("notInvited", partsIn(Store.S, "notInvited")); if (!L.length) return; noFind(); UI.run = L.map((x) => x.h.id); show(UI.run[0]); UI.code = "wa"; UI.words = false; putBy(); draw(); inSight(true); },
  /* their first line stands right under the heading. When the list is too short for that, the heading that was meant is light for a moment */
  jump: (k, lit) => { if (!lit && UI.find) return ACT.part(k); const l = field("lst"), u = field("ul-" + k), hd = field("hd-" + k); if (!l || !u || !hd) return; const top = l.getBoundingClientRect().top + hd.offsetHeight, most = l.scrollHeight - l.clientHeight, to = l.scrollTop + u.getBoundingClientRect().top - top, end = to > most + 1, rows = end ? $$(".r", l).map((r) => l.scrollTop + homeOf(r).top - top).filter((y) => y <= most + 1) : []; glide(l, rows.length ? Math.max(...rows) : to, null, () => lightUp($(".edge", hd), 0, !!lit)); }, showOff: () => { const l = field("lst"); if (l) glide(l, l.scrollHeight, null, () => lightUp(field("band"))); },
  date: (k, _, el) => { const was = UI.date; UI.date = k && k !== was ? k : null; UI.month = UI.day = null; if (el?.dataset?.k?.startsWith("dl-")) UI.dateIn = !!el.closest(".col"); draw({ plain: true }); if (UI.date) $('.cal [tabindex="0"]')?.focus({ preventScroll: true }); else if (was) dayAt(was)?.focus({ preventScroll: true }); },
  month: (n) => { UI.month = addMonths(monthNow(Store.S), +n); UI.day = null; draw({ plain: true }); }, setDay: (k, v) => { UI.date = UI.month = UI.day = null; if (!do1("setUp", { [k]: v })) draw({ plain: true }); if (byTab) dayAt(k)?.focus({ preventScroll: true }); }, // with the mouse nobody asked for a box round the day
  hungry: () => { UI.at0 = field("lst")?.scrollTop || 0; UI.open = UI.code = UI.run = null; reset(); noFind(); UI.fed = hungry(Store.S); draw({ whole: "left" }); toTop(); }, fedDone: () => { UI.fed = null; draw({ whole: "left" }); const l = field("lst"); if (l) l.scrollTop = UI.at0; }, restEat: () => { do1("eatAll", hungry(Store.S)); },
  eats: (id, v) => { const p = personBy(Store.S, id)?.p; if (UI.other === id) UI.other = null; if (p?.ate && (p.diet || "") === v && !p.allergy) draw(); else do1("editPerson", id, { diet: v || null, ate: true, ...(v ? {} : { allergy: null }) }); }, eatsOther: (id, _, el) => { if (blankOther(id)) { ACT.noOther(id); if (byTab) el?.focus({ preventScroll: true }); return; } show(personBy(Store.S, id).h.id); UI.eat = UI.other = id; draw(); inSight(); focusOn("al-" + id); },
  /* it does what Copy does, and shows where: the words for the venue, on the right */
  tellThem: () => { UI.open = UI.code = UI.run = null; reset(); putBy(); UI.viaLink = true; ACT.venue().then(() => lightUp(field("vl"))); },
  save: async () => { const r = await saveList(Store.S), t = { true: "Look in your downloads for our-guests.csv.", wait: "That was a lot at once. Try again in a moment.", here: "This window can't save files." }[r]; if (t) say(t, false); if (r === true) did("save"); draw(); }, putBack: (i, _, el) => { const y = topOf(el?.closest?.(".r")), id = Store.S.off[i]?.h.id, pid = Store.S.off[i]?.h.people[0].id, had = noFind(); if (id && !making(Store.S)) show(id); do0("putBack", i); if (UI.open && UI.open !== "us" && !houseBy(Store.S, UI.open)) UI.open = null; const now = personBy(Store.S, pid); if (now) { follows = now.h.id; UI.lit = [...UI.lit, follows]; UI.litAt[follows] = standsAt(now.h, now.p); } draw(had ? { plain: true } : {}); if (had) listBack(y); },
});
/* the button that was pressed is gone after it. The keyboard goes on from the same line, and with the keyboard on to what is asked next */
const keepFocus = (id) => { if (byTab) return focusFirst(); if (document.activeElement === document.body) $(`.lst .r[data-h="${id}"] .nb`)?.focus({ preventScroll: true }); };
const askedIn = (c) => c && ($(".food .chip4 button", c) || $(".wh .nmi", c) || $$(".ps .q", c).find((q) => !$('[aria-pressed="true"]', q))?.firstElementChild), focusFirst = () => askedIn(field("col"))?.focus({ preventScroll: true });
const toAnswer = (id) => { const h = houseBy(Store.S, id); if (h && !waitingIn(h).length && h.people.some((p) => !p.first && !p.child && p.reply === "yes")) $('[data-k="col"] .wh .nmi')?.focus({ preventScroll: true }); };
/* The only one that is found opens by itself, and the cursor stays where they type. What they opened themselves stays as it is while they type. The one that opened by itself goes when it isn't among them any more */
TYPE.find = (v) => {
  const over = !v.trim() && !!UI.find.trim(), y = over ? topOf(openRow()) : null; UI.find = v; UI.hit = 0; if (v) UI.fed = null; /* over: the last letter has gone, and that is the end of a search as well */ const ids = v.trim() ? [...new Set(find(Store.S, v, 999).map((x) => x.hid))] : null, free = UI.add === null || making(Store.S);
  if (ids && UI.open && UI.found === UI.open && !ids.includes(UI.open)) { UI.open = UI.code = UI.run = null; reset(); }
  if (ids?.length === 1 && UI.open !== ids[0] && free) { show(ids[0]); UI.run = null; UI.found = ids[0]; UI.here = whoFound(ids[0]); } draw({ plain: true }); if (over) listBack(y); else if (ids) toTop();
};
/* ---------- the keyboard ----------
   Up and down go from line to line: from a name to the next name, from an answer to the same answer in the next line. In Find they move the light, and out of an empty Find they go into the list */
const lines1 = () => $$(".lst .r").filter((r) => $("button:not(:disabled)", r)), onLine1 = (r, a) => { const b = r && (a && !a.matches(".nb") && $(`.q [data-k="${a.dataset.k}"]:not(:disabled)`, r) || $("button.nb", r) || $("button:not(:disabled)", r)); if (!b) return; b.focus({ preventScroll: true }); uncover(b); };
KEYS.push((e, k) => { const a = document.activeElement, r = a?.closest?.(".lst .r"), d = { arrowdown: 1, arrowup: -1 }[k]; if (!d || !r || UI.date || UI.reply) return false; const L = lines1(), to = L[L.indexOf(r) + d]; if (to?.dataset.h && UI.open === r.dataset.h && a.matches(".nb") && UI.add === null && !UI.code && !UI.find.trim()) stepTo(to); else if (to) onLine1(to, a); else if (d < 0) focusOn("find"); return true; });
addEventListener("keydown", (e) => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], a = e.target; if (!d || a.dataset?.k !== "find" || e.isComposing) return; e.preventDefault(); if (!UI.find.trim()) { if (d > 0) onLine1(lines1()[0]); return; }
  const n = $$(".lst .rows:not(.offl) > .r, .lst .none .btn").length; if (!n) return; UI.hit = Math.max(0, Math.min(n - 1, UI.hit + d)); draw({ plain: true }); const h = $(".lst .r.hit"); if (h) uncover($("button", h));
}, true);
/* A card belongs to the line it was opened from: Tab goes from that line into it, and from its end on to the next line. After the list comes the ring. The card has been read already then, so Tab leaves the page from there */
const inCard = () => $('.col :is(.ps, .us2, .say1, .go) button:not(:disabled)'), stops = (box) => $$('button:not(:disabled), input:not(:disabled), textarea', box).filter((e) => e.tabIndex >= 0 && e.offsetWidth && getComputedStyle(e).visibility !== "hidden");
addEventListener("keydown", (e) => {
  if (e.key !== "Tab" || !UI.open || UI.reply || UI.date || e.ctrlKey || e.altKey || e.metaKey) return; const a = document.activeElement, r = openRow(), c = field("col"); if (!r || !c) return;
  const L = stops(field("lst")), C = stops(c), own = L.filter((x) => r.contains(x)).at(-1), i = L.indexOf(own), o = field("ring"), end = (o && stops(o).at(-1)) || L.at(-1); if (!C.length || !own) return; const near = backAt?.id === UI.open ? $(backAt.to) : null;
  const to = e.shiftKey ? (a === C[0] ? near || own : near && a === near ? askedIn(c) || C.at(-1) : a === L[i + 1] ? C.at(-1) : null) : a === own ? C[0] : a === C.at(-1) ? near || L[i + 1] : null; if (to) { e.preventDefault(); to.focus({ preventScroll: true }); uncover(to); } else if (!e.shiftKey && a === end) C.at(-1).focus({ preventScroll: true });
}, true);
/* Whoever goes round with the keyboard never ends up on nothing. When what they pressed is gone they are at the first thing it opened, or at what it came from: the line of the family that has shut, the button that opens it again, and at last Undo */
let cameFrom = null; addEventListener("focusin", (e) => { if (e.target.dataset?.k === "find" && e.relatedTarget?.dataset) cameFrom = e.relatedTarget; }); // what had the keyboard before Find did
const HOME1 = { unfind: () => cameFrom?.isConnected && cameFrom.offsetWidth && !cameFrom.disabled ? cameFrom : $("button.nb", lines1()[0]), out: () => $(".offb .btn") || field("o-some"), and: () => field("and"), more: () => field("less") || field("det"), about: () => (UI.about ? $(".msg .go .btn") : field("fask") || field("nask")), fedDone: () => field("fo"), hungry: () => $(".eat .q button"), noadd: () => $('[data-do="adding"]'), adding: () => field("add"), shut: () => null, off: () => field("o-some") || field("and"), offAll: () => field("undo"), putBack: () => $(".col .card h2"), sent: () => $(".say1 .btn") || $(".msg .btn") || $(".col .btn"), /* the next message, before the names above it */ skip: () => $(".say1 .btn, .go .btn"), words: () => field("ph"), told: () => field("vb"), run: () => $(".phone .go .btn"), sendTo: () => $(".phone .go .btn") };
const athome = (does, was) => setTimeout(() => {
  if (!byTab || document.activeElement !== document.body || UI.reply || !field("lst")) return; const k = (does || "").split(":")[0], line = was.open && $(`.lst .r[data-h="${was.open}"] .nb`);
  const e = [HOME1[k]?.(), UI.open && UI.open !== was.open && $(".col .card h2"), was.open && UI.open !== was.open && line, UI.open && inCard(), was.add && $('[data-do="adding"]'), line, field("undo"), $(".lst button.nb")].find((x) => x && !x.disabled && x.offsetWidth); if (e) { e.focus({ preventScroll: true }); uncover(e); }
});
const nowAt = () => ({ open: UI.open, add: UI.add !== null }); addEventListener("click", (e) => { if (!e.detail) athome(e.target.closest?.("[data-do]")?.dataset.do, nowAt()); }, true); addEventListener("keydown", (e) => { if (e.key === "Escape" || e.key === "Enter" && e.target.dataset?.enter) athome(e.target.dataset?.[e.key === "Enter" ? "enter" : "esc"], nowAt()); }, true);

/* in the month: a day to either side, a week up and down, and Page Up and Page Down for another month. Tab goes round inside it */
addEventListener("keydown", (e) => { const c = e.key === "Tab" && UI.date && field("cal"); if (!c) return; const l = $$("button:not(:disabled)", c).filter((b) => b.tabIndex >= 0), i = l.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); l[(i + (e.shiftKey ? -1 : 1) + l.length) % l.length]?.focus({ preventScroll: true }); }, true);
const STEP = { arrowleft: -1, arrowright: 1, arrowup: -7, arrowdown: 7 };
KEYS.push((e, k) => {
  if (!UI.date) return false; if (k === "escape") { ACT.date(""); return true; } const S = Store.S, a = document.activeElement?.dataset.k || "", d = a.startsWith("d-2") ? a.slice(2) : UI.day || S[UI.date] || S.today; if (!(k in STEP) && !/^page(up|down)$/.test(k)) return false;
  const m = k in STEP ? "" : addMonths(monthOf(d), k === "pageup" ? -1 : 1), to = m ? `${m}-${String(Math.min(+d.slice(8), daysTo(m + "-01", addMonths(m, 1) + "-01"))).padStart(2, "0")}` : addDays(d, STEP[k]); UI.day = to < S.today ? S.today : to > S.day ? S.day : to; UI.month = monthOf(UI.day); draw({ plain: true }); focusOn("d-" + UI.day); return true;
});
KEYS.push((e, k) => {
  if (UI.reply) { if (k !== "escape" || !UI.peek) return false; ACT.gleave(); return true; } // the page they are looking at lies over their own, so that is what goes
  if (UI.date) return false; if (k === "escape") { if (UI.add !== null && !making(Store.S)) ACT.noadd(); else if (UI.code) UI.run ? ACT.shut() : ACT.phone(""); else if (UI.open && UI.fix) ACT.fix(""); else if (UI.open && UI.more) UI.sure ? ACT.unsure() : ACT.more(""); else if (UI.open && UI.other) ACT.noOther(UI.other); else if (UI.open && UI.out) ACT.out(""); else if (UI.open && UI.and) ACT.and(""); else if (UI.open && UI.about) ACT.about(""); else if (UI.open && UI.who) { const id = UI.who; ACT.who(id); onTo(`[data-k="${id}"] .nmb`); } else if (UI.open) ACT.shut(); else if (UI.find) ACT.unfind(); else if (UI.fed) ACT.fedDone(); else return false; return true; }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && /[\p{L}\p{N}/]/u.test(e.key)) { const to = UI.and && e.target.closest?.('.col [data-k="foot"]') ? "with" : field("find") ? "find" : making(Store.S) ? "add" : ""; if (to) focusOn(to); return k === "/"; } return false; // beside the name of somebody they are adding it belongs to that name
});
/* A second press on a button that has just gone off (Add, once the names are in) takes the cursor nowhere: they were typing, and they still are.
   And Enter that is held down from a button before writes nothing in the field that button led to */
addEventListener("focusout", (e) => { const t = e.target; if (e.relatedTarget || !t.matches?.("input, textarea")) return; setTimeout(() => { if (document.activeElement === document.body && t.isConnected && document.elementFromPoint(...spot)?.closest("button:disabled")) t.focus({ preventScroll: true }); }); });
let enterOn = null; addEventListener("keydown", (e) => { if (e.key !== "Enter") return; if (!e.repeat) enterOn = e.target; else if (e.target !== enterOn && e.target.matches?.("input, textarea")) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
