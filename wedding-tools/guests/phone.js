/* ===== Guests on a phone =====
   What the first screen says, and why, stands at the head of phone.css. What Guests has in common with Money here is in frame/phone.js.
   The list is home. Over it stands the ring, and that is the answer; under the ring the tabs, one part of the list at a time, and they stay at the edge when the list is scrolled. The ring of marks is the one a computer has (marks.js), and so are the tabs' names and what stands in each (tabNow, tabsOf in tabs.js).
   A line is a name and two answers. A press on one goes to the ring they can see: the large one, or the small one in the line on top (flyUp, in frame/phone.js). Coming goes there as a stroke, Can't come as a point.
   Everything that opens at a computer is a page here, and it is the same .col with the same card in it: whatever finds something in the column finds it here too.
     UI.beside   "news", "wait", "venue" or "ready": what stands beside the list at a computer, on a page of its own
     UI.over     "add": the family that is open was opened from Add guests, and Back leads there again
     UI.gave     they have answered for somebody themselves. 1: what was new before has gone, and its room stays until they go to another tab (2) */
Object.assign(UI, { beside: null, over: null, gave: 0 }); NARROW.down = [DOWN, WAY, 0, null, { ease: "travel" }];
/* the number that rings: "+353 (0)87 555 0119" is +353 87 555 0119, and of two numbers it is the first (hers/draw.js has the same) */
const ringUp = (n) => { const s = String(n).replace(/^(\s*(?:\+|00)[\d\s.-]*)\(0\)/, "$1"); return (/^(?:\D*?\d){7}[^\/,;(a-z]*/i.exec(s) || [s])[0].replace(/[^\d+]/g, ""); };
const besideNow = (S) => (UI.beside && (UI.beside !== "news" || newsNow(S).length) && (UI.beside !== "ready" || making(S) || UI.run) ? UI.beside : null);
const lies = (S) => {
  if (!inPages() || UI.reply && !UI.peek) return []; if (UI.add !== null && !making(S)) return ["add"]; const h = UI.open && UI.open !== "us" && houseBy(S, UI.open), send = h && UI.code && wordsNow(S, h);
  return [UI.fed && !UI.find.trim() && "fed", besideNow(S), h && UI.over, UI.open === "us" && "us", UI.open === "day" && "day", h && (send ? "send" : "one"), h && !send && UI.more && "more", UI.peek && "look"].filter(Boolean);
};
const besides = () => +!!UI.date + +inFind();
/* a heading: its words and its figures on one line, which stays at the top. What can be done with everybody under it is a line of its own, and goes with them */
const phoneHead = (k, title, n, side, next) => `<h2 class="hd" data-part="${k}" data-k="hd-${k}" data-fly="hd-${k}" data-goes="${k}" data-quiet data-stuck style="--b:0"><span class="edge" data-k="e"></span><span class="hb" data-k="b"><span class="ht">${title}</span>${n ? `<span class="hn" data-k="n">${n}</span>` : ""}</span></h2>${side || next ? `<div class="ph-hs" data-k="hs-${k}" data-fly="hs-${k}" data-goes="${k}" data-quiet>${side}${next}</div>` : ""}`;
/* ---------- under the ring: one thing they may want to know, and never two ----------
   What the venue hasn't heard yet comes first, because only they can say it. Otherwise who has answered since they last looked. While they are still making the list it is what comes after that */
const besideEl = (S) => (making(S) && S.households.length ? `<div class="ph-side" data-k="ph-side">${btn("When the list is right", "beside:ready", { k: "bs-ready" })}</div>` : "");
const underEl1 = (S) => {
  if (!S.households.length || making(S) || isOver(S)) return ""; const put = (does, k, t, link) => `<p class="ph-say${UI.gave && k === "bs-news" ? " seen1" : ""}" data-k="ph-say"><button type="button" class="ph-lk" data-k="${k}"${does}>${t ? `<span>${t}</span> ` : ""}<b>${link}</b></button></p>`, place = esc(S.place || "The venue"), gap = S.told?.final && !house() ? gapOf(S) : [];
  if (gap.length) return put(act("tellThem"), "tellb", `${place} doesn't know yet: ${esc(gap[0].short)}${gap.length > 1 ? ` and ${gap.length - 1} more` : ""}.`, "Tell them");
  const l1 = newsNow(S); if (UI.gave && l1.length > UI.gaveN) UI.gave = 0; /* somebody else has answered since */ const l = UI.gave > 1 ? [] : l1, day = l.length ? esc(whenOn(S, S.looked).replace(/^on /, "")) : ""; if (l.length) return put(act("beside", "news"), "bs-news", `${esc(saidLine(l[0]).replace(/<[^>]*>/g, ""))}.`, l.length > 1 ? `${l.length} new since ${day}` : `New since ${day}`);
  return !S.households.some((h) => h.came.length) && S.households.some((h) => h.sent && waitingIn(h).length) ? put(act("beside", "wait"), "bs-wait", "", "How replies come in") : "";
};

/* ---------- the tabs, and the line under them ---------- */
const SHORT1 = { waiting: "No reply", yes: "Coming", no: "Can't", notInvited: "To invite" };
const phTabsEl = (S) => { const f = facts(S), k = tabNow(S); return making(S) ? `<h2 class="ph-one" data-k="ph-one"><span>On your list</span><b class="num">${f.guests + f.two}</b></h2>` : phTabs(tabsOf(S).map(([t, l]) => ({ k: t, l, s: SHORT1[t], n: inTab(f, t), tm: t })), k, "Your guests"); };
/* what belongs to everybody under this tab: at the left what is true, at the right the one thing to do with them. The number for the venue is one line here, under Coming, and all the rest about it lies behind that */
const lk = (k, does, t, hot = "") => `<button type="button" class="ph-lk${hot && " hot"}" data-k="${k}"${does}>${t}</button>`;
const venueSay = (S) => {
  if (isOver(S) || !facts(S).yes) return ""; const place = esc(S.place || "the venue"), h = house(), to = (t, hot) => lk("nv", act("beside", "venue"), t, hot);
  return h?.off ? to(`You told ${place} ${h.sent.n}. It is ${h.now} now`, true) : h?.sent ? to(`You told ${place} ${h.sent.n}`) : S.told ? to(`What you told ${place}`) : to(S.finalBy ? `<span class="wide1">Final number due</span><span class="narrow1">Number due</span> <span class="ph-u">${esc(dayText(S.finalBy, S))}</span>` : `The number for ${place}`);
};
const phQuiet = (S) => {
  const f = facts(S), k = tabNow(S), put = (a, b = "") => (a || b ? `<div class="ph-q" data-k="ph-q-${k}">${a}${b}</div>` : ""), L = partsIn(S, k); if (making(S)) return "";
  if (k === "waiting") return put(f.waiting || Object.values(UI.stay).some((x) => x.mine) /* the last one of all still has their tick, and stays where it was pressed */ ? dateEl(S, "replyBy", S.replyBy && S.today > S.replyBy ? "You asked for a reply by" : "Replies due by") : "", f.waiting && nextIn(S, k, L) ? lk("ag1", act("askOn", k), "Ask them again", true) : "");
  if (k === "notInvited") return L.length > 1 && !UI.run && !isOver(S) ? `<div class="ph-q two1" data-k="ph-q-${k}">${btn("Send the invitations", "run", { k: "run", cls: "pri" })}${lk("allasked", act("hasAll"), "All invited already")}</div>` : "";
  return k === "yes" ? put(venueSay(S), f.foodOpen && !isOver(S) ? lk("fo", act("hungry"), `Ask ${still1(f.foodOpen, "foodOpen")} what they eat`, true) : "") : "";
};

/* ---------- a line ----------
   The name, and beside it both answers, in two columns that stand at the same place in every line. The word that is hoped for is soft purple. The tick is only there when it is true.
   Two or more have one answer for all of them here. A press on their names opens them, and each has an answer of their own */
const TICK1 = `<svg class="tk1" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="m3.2 8.5 3.1 3.1 6.5-7"/></svg>`, SAYS1 = { yes: "coming", waiting: "no reply yet", notInvited: "not invited yet", no: "can't come" };
const pair1 = (a, b, label, cls = "", did = "") => `<span class="ans${cls}" data-k="q"${did && ` data-did="${did}"`} role="group" aria-label="${esc(label)}"><button type="button" class="a1" data-k="yes" data-next="230"${a[1]}><span class="aw">${TICK1}${a[0]}</span></button><button type="button" class="a2" data-k="no" data-next="230"${b[1]}><span class="aw">${TICK1}${b[0]}</span></button></span>`;
const phRow = (S, k, x, same, hit = false) => {
  const { h, ps, done } = x, id = rowId(x), q = UI.find.trim(), at = standsAt(h, ps[0]), [who, more] = lineOf(h, ps), name = who + more, w = WAYS(ps.length), open = act("open", h.id), y = ps.filter((p) => p.reply === "yes").length, all = ps.every((p) => p.reply);
  const say = [q && !done ? SAYS1[at] : "", aside(S, done && !UI.stay[h.id]?.mine ? ps[0].reply || "waiting" : k, h, ps, same) /* what they have answered here keeps its words, so the line keeps its height */.replace("you asked again", "asked again")].filter(Boolean).join(", ");
  const right = done && all ? (y && y < ps.length ? `<span class="mix1" data-k="q">${y} coming, ${ps.length - y} can't</span>` : pair1([w[0], open], [w[1], open], `${name}: ${y ? "coming" : "can't come"}`, "", y ? "yes" : "no")) : at === "waiting" && !(q && done) && !isOver(S) /* once the day has been nobody is asked */ ? pair1([w[0], act("all", h.id, "yes")], [w[1], act("all", h.id, "no")], `${ps.length > 1 ? "Are" : "Is"} ${name} coming?`) : at === "notInvited" && !making(S) ? pair1(["Invite", act("sendTo", h.id)], ["Has one", act("has", h.id)], `The invitation for ${name}`, " inv") : OPENS;
  return `<li class="r ph1${done ? " done" : ""}${hit ? " hit" : ""}" data-k="${id}" data-h="${h.id}" data-p="${ps.map((p) => p.id).join(" ")}" data-fly="${id}" data-quiet data-goes="${k}"><button type="button" class="nb" data-k="b" data-ground${open} aria-expanded="${UI.open === h.id}"><span class="n">${whole1(h, who).replaceAll("</span>,", ",</span>") /* the comma stays with its name */}${more ? `<i>${esc(more)}</i>` : ""}${right === OPENS || done ? "" : `<i class="opn nmo" aria-hidden="true">${ico("right")}</i>` /* the name opens, as in the other lines. The arrow takes no room, so no name breaks because of it */}</span>${say ? `<span class="f" data-k="f">${say}</span>` : ""}</button>${right}</li>`;
};
/* what stands under a tab when there is nobody, so that it is never only white */
const calmSay = (S, k) => (k === "waiting" ? (facts(S).notInvited ? "Everybody you have asked has replied." : "Everybody has replied.") : k === "no" ? "Nobody has said no." : k === "notInvited" ? "Everybody on your list has an invitation." : "");
const phList = (S) => {
  const q = UI.find.trim(), k = tabNow(S), count1 = Object.create(null); for (const h of S.households) { const n = nameLine(h, h.people); count1[n] = (count1[n] || 0) + 1; } const same = (x) => count1[nameLine(x.h, x.h.people)] > 1;
  if (q) { const got = foundIn(S), n = got.reduce((a, [, , L]) => a + L.length, 0), gone = offRows(S, q), there = elsOf(!!(n || gone)), best = (UI.hit < n || !there.length) && hitOf(got); if (!n) return listEl(S);
    return `<ul class="rows" data-k="ul-found">${got.flatMap(([p, , L]) => L.map((x) => phRow(S, p, x, same(x), !!best && best.h === x.h && best.k === p))).join("")}</ul>${elsEl(there, UI.hit < n ? -1 : Math.min(UI.hit - n, there.length - 1))}${gone ? `<h3 class="offs" data-k="offs">Taken off the list</h3><ul class="rows offl" data-k="ul-off">${gone}</ul>` : ""}`; }
  const L = inOrder(k, partsIn(S, k)), few = L.length || k === "yes" ? "" : `<p class="ph-calm" data-k="calm">${calmSay(S, k)}</p>`;
  return `<ul class="rows ${k}" data-k="ul-${k}">${k === "yes" ? usEl(S) : ""}${L.map((x) => phRow(S, k, x, same(x))).join("")}</ul>${few}<div class="ph-end" data-k="ph-end-${k}" data-fly="ph-end-${k}" data-goes="tail" data-quiet>${btn("Add guests", "adding", { icon: "plus", k: "add2", cls: "ph-add" })}</div>${k === "no" ? offEl(S) : ""}${L.length || k === "yes" ? `<p class="tail" data-k="tail" data-fly="tail" data-goes="tail" data-quiet><button type="button" class="lnk" data-k="save"${act("save")}>${steady("sv", UI.did === "save" ? ico("tick") + "Saved as our-guests.csv" : "Save this list as a spreadsheet", "Save this list as a spreadsheet")}</button></p>` : ""}`;
};
/* the ring in the line on top: the same four parts, and the number that stands in the large one */
const smallEl = (S, k) => { if (making(S)) return ""; const f = facts(S), t = midText(S), now = { n: t.n, w: f.yes ? "for dinner" : "at most" }; return smallRing({ parts: [["--mk-yes", f.coming], ["--mk-waiting", f.waiting], ["--mk-new", f.notInvited], ["--mk-no", f.no]], ...now, says: `${t.n} ${t.say}${k ? "" : ". Back up to the ring"}` }, k); };
/* the large ring can't be seen: whoever is on their way in it has arrived when the small one has taken them in, so that the tabs count at that moment */
NARROW.landed = () => { for (const m of RG.slots) if (m.trip && !m.trip.back) settled(m); };

/* What the venue has to know: how many, large enough to be read out on the telephone, and one button that sends it with everything else they need, the diets and the allergies. The words themselves are one press further, for whoever wants to read them first */
const venuePh = (S) => {
  const place = esc(S.place || "the venue"), share = canShare(), went = share && UI.went === "venue", copied = !share && venueCopied(), done = went || copied, f = facts(S), n = f.diets + f.allergies, l = venueLines(S), fig = (v, w, k) => (v ? `<p data-k="${k}"><b class="num">${v}</b> ${w}</p>` : "");
  return `<section class="ph-ven" data-k="venue"><h3>The number for <span class="nobr">${place}</span></h3><p class="sub" data-k="vs"><span data-swap="vs">${copied ? `Copied. Paste it into an email to ${place}.` : went ? "Has it gone out?" : toldEl(S)}</span></p>${UI.venue ? `<div class="frame ven" data-k="vl" data-out="venue">${l.map((x, i) => (x.t ? `<p data-k="v${i}">${inParts(x.t)}</p>` : `<p class="gp" data-k="v${i}"></p>`)).join("")}</div>` : `<div class="ph-vn" data-k="vn">${fig(f.dinnerNow, "for dinner", "vn1")}${fig(f.eveningYes, "more for the evening", "vn2")}</div>`}
<div class="ph-vb" data-k="vb1">${done ? btn("I've sent it", "told", { k: "va", cls: "pri" }) : ""}${share ? btn(went ? "Send it again" : "Send it", "shareNote", { k: "vb", cls: went ? "" : "pri" }) : copyBtn("venue", "vb", "Copy for an email", { cls: copied ? "" : "pri", label: "Copy for an email" })}</div><button type="button" class="ph-lk" data-k="vm"${act("allVenue")} aria-expanded="${!!UI.venue}"><span class="ph-u">${UI.venue ? "Hide the words" : n ? `Read it first, with ${n > 1 ? `${n} diets and allergies` : "one diet or allergy"}` : "Read it first"}</span></button></section>`;
}, justNow = (S) => /class="just"/.test(addEl(S));
/* everybody who hasn't said what they eat. The same lines as at a computer, and the way back is Done. One press for all the others ends the job, so it waits at the foot: they come to it from the last of the people, and not back at the first. Whoever would rather ask than guess has that beside the count, where the first page has Ask them again */
const fedPage = (S) => { const n = facts(S).foodOpen, l = fedEl(S); return `<div class="rest ph-fed" data-k="rest"><h2 tabindex="-1">What do they eat?</h2><div class="ph-hs" data-k="fed-hs"><p class="sub">${n ? `${still1(n, "foodOpen")} ${n > 1 ? "haven't" : "hasn't"} said yet` : "Everybody has said"}</p>${askFedEl(S)}</div>${l.slice(l.indexOf("<ul"), l.lastIndexOf("</ul>") + 5)}</div>`; };
const fedFoot = (S) => { const n = facts(S).foodOpen; return n > 1 ? `<div class="ph-foot" data-k="ph-foot">${btn("", "restEat", { k: "restall", html: restWords(n, UI.fed.length) })}</div>` : ""; };
/* where the way back leads to, by the name it has there, and what each page is called when it is read aloud */
const BACK_TO = { add: "Add guests", fed: "What do they eat?", news: "New", venue: "The number", ready: "When the list is right" }, PHONE_PAGE = { us: "You two", day: "Where and when", add: "Adding guests", fed: "What they eat", news: "What is new", wait: "How the replies come in", venue: "The number for the venue", ready: "When the list is right", send: "The words to send" };
const phoneView = (S) => {
  const early = making(S), on = lies(S).filter((k) => k !== "look"), top = on.at(-1), h = UI.open && UI.open !== "us" && houseBy(S, UI.open), found = UI.find.trim(), fed = UI.fed;
  const over = found ? "" : `<div class="ph-top${early ? " early" : ""}" data-k="ph-top">${ringMark(S)}${underEl1(S)}</div>${phTabsEl(S)}${phQuiet(S)}`; let rows; UI.fed = null; /* that has a page of its own */ try { rows = early ? listEl(S) : phList(S); } finally { UI.fed = fed; }
  const home = `<div class="two-c" data-k="two"${top ? " inert" : ""}><section class="left" data-k="left"><p class="sr" data-k="fs" role="status">${foundSay(S)}</p><div class="lst" data-k="lst" data-scroll>${over}${early && !found ? `<div class="make${S.households.length ? "" : " new1"}" data-k="make">${fieldEl(S)}</div>${besideEl(S)}` : ""}<div class="ph-rows" data-k="ph-rows">${rows}</div>${early && !S.households.length ? readyEl(S) : ""}</div></section></div>`;
  const rest = (html) => `<div class="rest" data-k="rest">${html}</div>`, what = { add: () => addEl(S), us: () => ourEl(S), day: () => dayEl(S), fed: () => fedPage(S), news: () => rest(newsEl(S)), wait: () => rest(waitEl(S)), venue: () => rest(venuePh(S)), ready: () => readyEl(S), send: () => sendEl(S, h), more: () => cardEl(S, h).replace(/<header[^>]*>[^]*?<\/header>/, `<header data-k="head"><div><h2 tabindex="-1">Phone, notes, more</h2></div></header>`) }[top] || (() => cardEl(S, h));
  const back = top === "more" ? list(withName(h.people).map((p) => called(h, p))) : BACK_TO[on.at(-2)] || "Guests";
  const answers1 = h && !early && (top === "one" || top === "send"), line1 = titleRow(S, early ? (S.households.length > 6 || UI.find ? findEl() : "") : `${findEl()}${btn("Add guests", "adding", { icon: "plus", cls: "add1" })}`).replace("</h1>", (t) => t + smallEl(S));
  return line1
    + (top ? `<section class="ph-page" data-k="page" aria-label="${PHONE_PAGE[top] || (h ? esc(nameLine(h, h.people)) : "One family")}">${backRow(back, answers1 ? smallEl(S, "ph-ring2") : "")}<aside class="col" data-k="col" data-scroll>${what()}</aside>${top === "fed" ? fedFoot(S) : top === "add" && justNow(S) ? `<div class="ph-foot" data-k="ph-foot">${btn("Done", "phBack", { k: "done1" })}</div>` : ""}</section>` : "") + (top ? home.replaceAll(" data-fly=", " data-lies=") /* under a page nothing moves: it would be seen over it */ : home) + (UI.date ? NARROW.cover : "") + calEl(S) + aloudEl;
};
/* whoever was changed under a page has their light when the list is home again: UI.lit has waited for it. And whoever was answered for stands where they stood, with the tick and the light. That is read, and then the line goes as if it had been pressed here */
NARROW.home = (was) => {
  UI.over = null; const new1 = was ? Store.S.households.filter((h) => !houseBy(was, h.id)) : []; if (new1.length && !making(Store.S)) UI.tab = standsAt(new1.at(-1), new1.at(-1).people[0]); /* whoever has just been added can be seen: the list is where they are */ const l = Object.keys(UI.stay); if (!l.length) return; queueMicrotask(() => { for (const id of l) lightUp($(`#root .r[data-h="${id}"] .nb`), 0, true); });
  setTimeout(() => { if (!NARROW.hidden()) foldUp1(); }, (WAY + READ) * Move.slow);
};

/* ---------- a line that has been answered ----------
   The press counts at once: the word is full, with its tick, and the ring is on its way. The line stays where it is while that is read, and nothing else moves. Then it is covered from below, exactly as fast as the next one comes up. At the end of the list the room it had stays until they scroll up again (lessRoom, in frame/phone.js), so the list never slides under the thumb.
   Whoever is quicker than that answers for the family that comes up under the thumb: every press counts, and none that was meant as an answer opens a name. Two presses in less than a quarter of a second can be one (inRun), and a third one says that they weren't.
     covers(e)   what e looks like now. It gives what covers it from below, once the page has been drawn without it      SEEN   how long the tick is read      keptTop   where the list stood */
/* how many presses count now.   run { n how many in a row, owed the second one is still waiting }      gap   ms since the last press there */
const inRun = (run, gap) => { run.n = gap < 360 ? run.n + 1 : 1; const { owed } = run; run.owed = run.n === 2 && gap < 230; return run.owed ? 0 : owed && run.n === 3 ? 2 : 1; };
const SEEN = 320, run3 = { n: 1, owed: false }; let seenT = 0, keptTop = null, downs = -1e4, quick2 = false;
const covers = (e) => {
  if (!e || still()) return () => {}; const l = e.closest("[data-scroll]")?.getBoundingClientRect(), t = e.closest(".lst") && $("#root .ph-tabs")?.getBoundingClientRect(), top = Math.max(l?.top || 0, t?.bottom || 0), q = l && new DOMRect(l.x, top, l.width, l.bottom - top), r = e.getBoundingClientRect(), c = copyOf(e), look = lookOf(e), at = new DOMRect(r.x, r.y - offBy(e), r.width, r.height); c.toggleAttribute("data-seen", true);
  return () => { if (!q || at.bottom > q.top && at.top < q.bottom) ghost(c, at, look, [{ clipPath: clip(0, 0) }, { clipPath: clip(0, at.height) }], travelMs(at.height), 0, q, { ease: "travel", lives: true }); };
};
const foldOf1 = (ids) => { const l = field("lst"), then = ids.map((id) => covers($(`.lst .r.done[data-h="${id}"]`))); for (const id of ids) delete UI.stay[id]; keptTop = l ? l.scrollTop : null; return () => then.forEach((f) => f()); };
const foldUp1 = (ids = Object.keys(UI.stay)) => { ids = ids.filter((id) => UI.stay[id]); if (!ids.length) return; const then = foldOf1(ids); draw(); then(); };
AFTER.push(() => { const l = field("lst"), e = $("#root .ph-rows"), top = keptTop; keptTop = null; if (!l || !e || !inPages() || top === null || top < 1) return; const short = top - (l.scrollHeight - l.clientHeight); if (short > 0) html1.style.setProperty("--ph-rows", `${Math.ceil(e.offsetHeight + short)}px`); l.scrollTop = top; });
/* the answer that comes up at this place, once the line that was answered last has gone from it */
const comesUp = (x, y) => { const l = $$(".lst .r.ph1"), i = l.findIndex((r) => { const t = homeOf(r).top; return y >= t && y < t + r.offsetHeight; }), r = l[i]?.classList.contains("done") ? l.slice(i + 1).find((e) => !e.classList.contains("done")) : l[i]; return (r && $$(".ans > [data-do^=all]", r).find((b) => { const q = b.getBoundingClientRect(); return x >= q.left - 6 && x < q.right + 6; })) || null; };
addEventListener("pointerdown", (e) => {
  if (!inPages()) return; if (e.target.closest?.(".said, .undo1")) { downs = e.timeStamp; run3.n = 1; run3.owed = false; return; } /* what they see there is what they press: Undo, and never the answer that would come up under it */ const gap = e.timeStamp - downs, soon = last.next && /^all/.test(last.does) && e.timeStamp - last.at < 900; downs = e.timeStamp; if (!held || e.button || !soon && !(run3.n > 2 && gap < 400) || far(e, last, finger ? 44 : 14)) { run3.n = 1; run3.owed = false; return; }
  const n = held.run = inRun(run3, gap); if (!n) return; if (n > 1) { const b = comesUp(e.clientX, e.clientY); if (b) { quick2 = true; press(b.dataset.do, b); } }
  const b = comesUp(e.clientX, e.clientY); held.b = b; held.does = b?.dataset.do; if (b) quick2 = true; else held.sent = true;
}, true);
/* a finger that has answered in the same place before: it counts when it is let go, because the line it was on may be gone before the browser says so */
addEventListener("pointerup", (e) => { const h = held; if (!inPages() || e.pointerType === "mouse" || !h?.run || h.sent || !h.b || far(e, h)) return; h.done = h.sent = true; pressed({ timeStamp: e.timeStamp, detail: 1, clientX: h.x, clientY: h.y, target: h.b, preventDefault() {} }, h.b, h.does); }, true);

/* Has one, under Not invited yet: the word says so with its tick, and the line is covered as well once that has been read */
{ const was = Move.leaves; Move.leaves = (c, e) => {
  const q = inPages() && $(".ans", c); if (!q) return was(c, e); const h = houseBy(Store.S, e.dataset.h); if (ring.quick || c.classList.contains("done") || !h || !/^has\b/.test(last.does) || !last.does.includes(h.id)) return false; q.dataset.did = "no"; return true;
}; }

/* ---------- Back ---------- */
const stepBack = () => {
  if (UI.date) return ACT.date(""); if (inFind()) return noFinding(); const top = lies(Store.S).at(-1);
  if (top === "look") ACT.gleave(); else if (top === "more") ACT.more(""); else if (top === "add") ACT.noadd(); else if (top === "fed") ACT.fedDone(); else if (top === "one" && UI.over) toAdd(); else if (/^(one|us|day|send)$/.test(top)) ACT.shut(); else if (top) { UI.beside = null; draw(); }
};
/* from a family back to Add guests: what they had typed is there again, and so is whoever they have just added */
const toAdd = () => { UI.open = UI.code = UI.over = null; reset(); UI.add = UI.draft || ""; UI.draft = ""; draw(); fill("add", UI.add); };
{
  const { open: open1, lookUp, sendTo, askOn, phone, hungry: hungry1, fedDone, ring: ring1, jump, tellThem, first, part: part1, showOff, all: all1, reply: reply1 } = ACT, felt = (el, v, ids) => {
    launch = null; if (ids.length && !UI.gave) { UI.gave = 1; UI.gaveN = newsNow(Store.S).length; } if (!ids.length || !el?.isConnected) return; const r = ($(".tk1", el) || el).getBoundingClientRect(), y = quick2 && el.closest(".lst") ? spot[1] : r.top + r.height / 2; if (ringSeen()) { launch = { v, ids, at: [{ x: r.width > 40 ? r.left + 26 : r.left + r.width / 2, y }] }; return; }
    flyUp(el, ids.length, v, y);
  }, fromAdd = (f) => (...a) => { const add = inPages() && UI.add !== null && !making(Store.S); if (add) UI.over = "add"; f(...a); if (add && !UI.open) UI.over = null; };
  Object.assign(ACT, {
    beside: (k) => { UI.beside = k; draw(); }, open: fromAdd(open1), lookUp: fromAdd(lookUp), sendTo: fromAdd(sendTo),
    /* Ask them again: their words, ready to go, and not their card with everything else in it */
    askOn: (k, b, el) => { const x = inPages() && nextIn(Store.S, k); if (x) ACT.sendTo(x.h.id, "", el); else askOn(k, b, el); },
    phone: (...a) => (isPhone() ? ACT.shut() : phone(...a)), // no code to scan here
    hungry: () => { if (!inPages()) return hungry1(); UI.open = UI.code = UI.run = null; reset(); noFind(); UI.fed = hungry(Store.S); draw(); }, fedDone: () => { if (!inPages()) return fedDone(); UI.fed = null; draw(); },
    ring: () => (isPhone() ? ACT.part("yes") : ring1()), // somebody's own piece of it is as wide as a hair, and a finger isn't
    jump: (k, lit) => { if (lies(Store.S).length) { UI.open = UI.beside = UI.fed = null; putBy(); draw(); } if (inPages()) ACT.tab(k); else jump(k, lit); }, part: (k, ...a) => (inPages() ? ACT.tab(k) : part1(k, ...a)),
    showOff: (...a) => { if (!inPages()) return showOff(...a); ACT.tab("no"); const l = field("lst"); if (l) glide(l, l.scrollHeight); },
    /* h: somebody's mark in the ring was pressed, so their line is what they want to see */
    tab: (k, h) => {
      if (!inPages()) return part1(k); const l = tabsOf(Store.S).map(([t]) => t), was = tabNow(Store.S), id = typeof h === "string" && h; if (UI.find) noFinding(); goOn(); tabTo(l.indexOf(was), l.indexOf(k), () => { UI.tab = k; if (UI.gave) UI.gave = 2; draw({ plain: true }); });
      const r = id && $(`.lst .r[data-h="${id}"]`), e = field("lst"); if (r && e) glide(e, e.scrollTop + r.getBoundingClientRect().top - e.getBoundingClientRect().top - e.clientHeight / 2, () => lightUp($(".nb", r), 0, true));
    },
    /* an answer, and the ring that shows it: the large one when they can see it (launch, in marks.js), or else the small one */
    all: (id, v, el) => {
      if (!inPages()) return all1(id, v, el); const S = Store.S, h = houseBy(S, id), ids = waitingIn(h).map((p) => p.id), before = Object.keys(UI.stay); if (!ids.length) return void (quick2 = false);
      if (!UI.find.trim()) UI.tab = tabNow(S); /* it stays the same one when that was the last of them */ if (quick2) hurry(true); felt(el, v, ids); quick2 = false; const k = standsAt(h, waitingIn(h)[0]), then = foldOf1(before); clearTimeout(seenT);
      do0("replyAll", id, v); UI.stay[id] = { k, ids, mine: true }; draw(); then(); clears($(`.lst .r.done[data-h="${id}"]`)); seenT = setTimeout(() => { foldUp1([id]); const e = !facts(Store.S).waiting && $("#root .ph-calm"); if (e && !still()) move(e, [{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], 320, { delay: 640, fill: "both", lives: true }); /* that was everybody: first the ring closes and its light goes round, then it is said */ }, SEEN * Move.slow);
    },
    /* on their own page: what is no longer asked there is covered from below, and never leaves a hole */
    reply: (id, v, el) => {
      if (!inPages()) return reply1(id, v, el); const now = personBy(Store.S, id), at = () => $$("#root .ph-page .card > :is(.msg, .food)"), had = at().map((e) => [e.dataset.k, covers(e)]); felt(el, v, now?.p.reply === v ? [] : [id]); reply1(id, v, el); const l = at().map((e) => e.dataset.k); for (const [k, f] of had) if (!l.includes(k)) f();
    },
    tellThem: () => { if (!isPhone()) return tellThem(); if (inPages()) UI.beside = "venue"; else { UI.open = UI.code = UI.run = null; reset(); putBy(); } draw(); if (!inPages()) lightUp(field("vl")); }, // it goes from there
    first: () => { const l = UI.find.trim() && foundIn(Store.S).flatMap(([, , L]) => L); if (isPhone() && l && l.length > 1) return field("find")?.blur(); first(); }, // several are found: the keyboard goes, and all of them can be seen
  });
}

/* ---------- the words leave from here ----------
   At a computer a code takes them to the phone. Here they are on it: WhatsApp opens with the message in it, at the person's own number when there is one, and the list of the phone itself has every other way. Only they know whether it was sent, so when they are back the same button says I've sent it.
     UI.went   the household, and what it was about, whose words have just left from here, or "venue".   UI.by   "wa", "share" or "tel": how */
Object.assign(UI, { went: null, by: null });
const aboutNow = (h) => h.id + (UI.about || ""), wentOut = (h) => UI.went === aboutNow(h), canShare = () => typeof navigator.share === "function";
const waLink = (S, h, words1, cls, k) => `<a class="${cls}" data-k="${k}" href="${esc(forPhone(h, wordsNow(S, h), "wa"))}" target="_blank" rel="noopener"${act("went", h.id, "wa")}><span>${words1}</span></a>`;
/* the buttons under the words, and one line about them. tail: what else stands there, such as Skip */
const goHere = (S, h, tail = "") => {
  const land = landline(h), went = wentOut(h), copied = UI.copied === aboutNow(h) || !UI.about && Mine.copied[h.id], to = mobile(h.phone), l = toWhom(S, h), again = (w) => waLink(S, h, w, "lnk", "vp"), as = land ? "I've asked them" : "I've sent it";
  const main = went || copied ? btn(as, "sent:" + h.id, { k: "mb", cls: "pri" }) : land ? `<a class="btn pri" data-k="ma" href="tel:${esc(ringUp(h.phone))}"${act("went", h.id, "tel")}><span>Ring them</span></a>` : waLink(S, h, "Send on WhatsApp", "btn pri", "ma");
  const other = land ? (went || copied ? "" : btn(as, "sent:" + h.id, { k: "cb" })) : canShare() ? btn("Send another way", "share:" + h.id, { k: "cb" }) : copyBtn("copy:" + h.id, "cb", "Copy the words");
  const say1 = copied && !went ? copiedEl(S, h, again("send it on WhatsApp")) : land ? hintEl(h, `Or ${again("send it on WhatsApp")} to another number.`) : went && UI.by === "wa" ? hintEl(h, `WhatsApp opened with the words in it. ${again("Open it again")}`) : went ? hintEl(h, `Or ${again("send it on WhatsApp")}.`) : hintEl(h, to ? "WhatsApp opens with the message ready." : l.length > 1 ? "WhatsApp asks who it's for. One is enough." : "WhatsApp opens and asks who it's for."); // one line each, also at 360 wide: the button under it is pressed, and has to stay under the thumb
  /* what the main button does is said right under it, and what else there is comes after that. The line of a landline is about a third way, so there it comes last */
  return `<div class="go" data-k="go">${main}${land ? "" : say1}${other}${tail}</div>${land ? say1 : ""}`;
};
/* A page with nothing but the words and the way they go: for one family, and for all the invitations one after the other */
const sendEl = (S, h) => {
  const run = UI.run?.includes(h.id) && UI.run, to = mobile(h.phone), done = !run && askedToday(S, h), n = done && nextFor(S, h.id), said = withName(h.people.filter((p) => p.reply)).map((p) => called(h, p));
  const sub = [run ? `Message ${run.indexOf(h.id) + 1} of ${run.length}` : done ? "" : esc(headOfMsg(S, h)) + (roundOf(S, h) && `. ${roundOf(S, h)}`), to ? `<span class="nobr">To ${esc(h.phone)}</span>` : landline(h) && !done && `${esc(h.phone)} is a landline, so ring them`, said.length && `${esc(list(said))} ${said.length > 1 ? "have" : "has"} replied`].filter(Boolean).join(". ");
  return `<div class="card ph-send" data-k="send-${h.id}"><header><div><h2 tabindex="-1">${whole1(h, nameLine(h, h.people))}</h2><p class="sub">${sub}</p></div><button type="button" class="x" data-k="shut" data-do="shut" aria-label="${run ? "Stop here" : "Close"}">${ico("cross")}</button></header>${done ? `<section class="msg" data-k="msg"><p class="ok">${ico("tick")}${h.again.length ? "You asked them again today." : "You invited them today."}</p>${n ? btn(`Next: ${nameLine(n, toAsk(n) ? n.people : waitingIn(n))}`, "sendTo:" + n.id, { k: "nx", cls: "pri" }) : `<p class="hint">That's everybody for now.</p>`}</section>`
    : `<section class="msg" data-k="msg">${letterEl(S, h)}${goHere(S, h, run ? btn("Skip", "skip:" + h.id, { k: "sk" }) : skipFed(S, h))}</section>`}</div>`;
};
const gone1 = (h, how) => { UI.went = aboutNow(h); UI.by = how; UI.copied = null; };
Object.assign(ACT, {
  /* the link itself does the rest, so the page is drawn after the browser has followed it */
  went: (id, how) => { const h = houseBy(Store.S, id); if (!h) return; gone1(h, how); setTimeout(() => draw({ plain: true })); },
  share: async (id) => { const h = houseBy(Store.S, id), t = h && wordsNow(Store.S, h), at = h && aboutNow(h); if (!t) return; try { await navigator.share({ text: t }); } catch (e) { return e.name === "AbortError" ? undefined : ACT.copy(id); } /* they thought better of it, or it isn't allowed here: then the words are copied */ if (houseBy(Store.S, id) && at === aboutNow(h)) { gone1(h, "share"); draw(); } },
  shareNote: async () => { try { await navigator.share({ text: venueWords(Store.S) }); } catch (e) { return e.name === "AbortError" ? undefined : ACT.venue(); } UI.went = "venue"; draw(); },
});
