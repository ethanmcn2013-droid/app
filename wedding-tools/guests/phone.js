/* ===== Guests on a phone =====
   What the first screen says, and why, stands at the head of phone.css. What Guests has in common with Money here is in frame/phone.js.
   The list is home, with the number, the ring and the two things beside it standing over it and scrolled with it. Everything that stands in the column on the right at a computer is a page here, and it is the same .col with the same card in it: whatever finds something in the column finds it here too.
     UI.beside   "news", "wait", "venue" or "ready": what stands beside the list at a computer, on a page of its own
     UI.over     "add": the family that is open was opened from Add guests, and Back leads there again */
Object.assign(UI, { beside: null, over: null }); NARROW.down = [DOWN, WAY, 0, null, { ease: "travel" }];
const besideNow = (S) => (UI.beside && (UI.beside !== "news" || newsNow(S).length) && (UI.beside !== "ready" || making(S) || UI.run) ? UI.beside : null);
const lies = (S) => {
  if (!inPages() || UI.reply && !UI.peek) return []; if (UI.add !== null && !making(S)) return ["add"]; const h = UI.open && UI.open !== "us" && houseBy(S, UI.open), send = h && UI.code && wordsNow(S, h);
  return [UI.fed && !UI.find.trim() && "fed", besideNow(S), h && UI.over, UI.open === "us" && "us", UI.open === "day" && "day", h && (send ? "send" : "one"), h && !send && UI.more && "more", UI.peek && "look"].filter(Boolean);
};
const besides = () => +!!UI.date + +inFind();
/* a heading: its words and its figures on one line, which stays at the top. What can be done with everybody under it is a line of its own, and goes with them */
const phoneHead = (k, title, n, side, next) => `<h2 class="hd" data-part="${k}" data-k="hd-${k}" data-fly="hd-${k}" data-goes="${k}" data-quiet data-stuck style="--b:0"><span class="edge" data-k="e"></span><span class="hb" data-k="b"><span class="ht">${title}</span>${n ? `<span class="hn" data-k="n">${n}</span>` : ""}</span></h2>${side || next ? `<div class="ph-hs" data-k="hs-${k}" data-fly="hs-${k}" data-goes="${k}" data-quiet>${side}${next}</div>` : ""}`;
/* what stands beside the list at a computer is one press away: how many replies are new, and the note to the venue. While they are still making the list it is what comes after that */
const besideEl = (S) => {
  if (!S.households.length || S.today > S.day) return ""; const n = newsNow(S).length, came = S.households.some((h) => h.came.length), waits = !came && S.households.some((h) => h.sent && waitingIn(h).length);
  const l = making(S) ? [["When the list is right", "ready"]] : [n && [`${n} new since ${whenOn(S, S.looked).replace(/^on /, "")}`, "news"], waits && ["How replies come in", "wait"], facts(S).yes && [`A note to ${S.place || "the venue"}`, "venue"]].filter(Boolean);
  return l.length ? `<div class="ph-side" data-k="ph-side">${l.map(([t, k]) => btn(t, "beside:" + k, { k: "bs-" + k })).join("")}</div>` : "";
};
/* everybody who hasn't said what they eat. The same lines as at a computer, and the way back is Done. One press for all the others ends the job, so it waits at the foot: they come to it from the last of the people, and not back at the first. Whoever would rather ask than guess has that beside the count, where the first page has Ask them again */
const fedPage = (S) => { const n = facts(S).foodOpen, l = fedEl(S); return `<div class="rest ph-fed" data-k="rest"><h2 tabindex="-1">What do they eat?</h2><div class="ph-hs" data-k="fed-hs"><p class="sub">${n ? `${still1(n, "foodOpen")} ${n > 1 ? "haven't" : "hasn't"} said yet` : "Everybody has said"}</p>${askFedEl(S)}</div>${l.slice(l.indexOf("<ul"), l.lastIndexOf("</ul>") + 5)}</div>`; };
const fedFoot = (S) => { const n = facts(S).foodOpen; return n > 1 ? `<div class="ph-foot" data-k="ph-foot">${btn("", "restEat", { k: "restall", html: restWords(n, UI.fed.length) })}</div>` : ""; };
/* where the way back leads to, by the name it has there, and what each page is called when it is read aloud */
const BACK_TO = { add: "Add guests", fed: "What do they eat?", news: "New", venue: "The note", ready: "When the list is right" }, PHONE_PAGE = { us: "You two", day: "Where and when", add: "Adding guests", fed: "What they eat", news: "What is new", wait: "How the replies come in", venue: "The note to the venue", ready: "When the list is right", send: "The words to send" };
const phoneView = (S) => {
  const early = making(S), on = lies(S).filter((k) => k !== "look"), top = on.at(-1), h = UI.open && UI.open !== "us" && houseBy(S, UI.open), found = UI.find.trim(), fed = UI.fed;
  const over = found ? "" : `<div class="ph-top" data-k="ph-top">${topEl(S)}${early ? "" : ringEl(S) + besideEl(S)}</div>`; let rows; UI.fed = null; /* that has a page of its own */ try { rows = listEl(S); } finally { UI.fed = fed; }
  const home = `<div class="two-c" data-k="two"${top ? " inert" : ""}><section class="left" data-k="left"><p class="sr" data-k="fs" role="status">${foundSay(S)}</p><div class="lst" data-k="lst" data-scroll>${over}${early && !found ? `<div class="make${S.households.length ? "" : " new1"}" data-k="make">${fieldEl(S)}</div>${besideEl(S)}` : ""}${rows}${early && !S.households.length ? readyEl(S) : ""}</div></section></div>`;
  const rest = (html) => `<div class="rest" data-k="rest">${html}</div>`, what = { add: () => addEl(S), us: () => ourEl(S), day: () => dayEl(S), fed: () => fedPage(S), news: () => rest(newsEl(S)), wait: () => rest(waitEl(S)), venue: () => rest(venueEl(S)), ready: () => readyEl(S), send: () => sendEl(S, h), more: () => cardEl(S, h).replace(/<header[^>]*>[^]*?<\/header>/, `<header data-k="head"><div><h2 tabindex="-1">Phone, notes, more</h2></div></header>`) }[top] || (() => cardEl(S, h));
  const back = top === "more" ? list(withName(h.people).map((p) => called(h, p))) : BACK_TO[on.at(-2)] || "Guests";
  return titleRow(S, early ? (S.households.length > 6 || UI.find ? findEl() : "") : `${findEl()}${btn("Add guests", "adding", { icon: "plus", cls: "add1" })}`)
    + (top ? `<section class="ph-page" data-k="page" aria-label="${PHONE_PAGE[top] || (h ? esc(nameLine(h, h.people)) : "One family")}">${backRow(back)}<aside class="col" data-k="col" data-scroll>${what()}</aside>${top === "fed" ? fedFoot(S) : ""}</section>` : "") + (top ? home.replaceAll(" data-fly=", " data-lies=") /* under a page nothing moves: it would be seen over it */ : home) + (UI.date ? NARROW.cover : "") + calEl(S) + aloudEl;
};
/* whoever was changed under a page has their light when the list is home again: UI.lit has waited for it. And whoever was answered for stands where they stood, with the tick and the light. That is read, and then the line goes as if it had been pressed here */
NARROW.home = () => {
  UI.over = null; const l = Object.keys(UI.stay); if (!l.length) return; queueMicrotask(() => { for (const id of l) lightUp($(`#root .r[data-h="${id}"] .nb`), 0, true); });
  setTimeout(() => { if (!NARROW.hidden() && goOn()) draw(); }, (WAY + READ) * Move.slow);
};

/* ---------- Back ---------- */
const stepBack = () => {
  if (UI.date) return ACT.date(""); if (inFind()) return noFinding(); const top = lies(Store.S).at(-1);
  if (top === "look") ACT.gleave(); else if (top === "more") ACT.more(""); else if (top === "add") ACT.noadd(); else if (top === "fed") ACT.fedDone(); else if (top === "one" && UI.over) toAdd(); else if (/^(one|us|day|send)$/.test(top)) ACT.shut(); else if (top) { UI.beside = null; draw(); }
};
/* from a family back to Add guests: what they had typed is there again, and so is whoever they have just added */
const toAdd = () => { UI.open = UI.code = UI.over = null; reset(); UI.add = UI.draft || ""; UI.draft = ""; draw(); fill("add", UI.add); };
{
  const { open: open1, lookUp, sendTo, askOn, phone, hungry: hungry1, fedDone, ring: ring1, jump, tellThem, first } = ACT, fromAdd = (f) => (...a) => { const add = inPages() && UI.add !== null && !making(Store.S); if (add) UI.over = "add"; f(...a); if (add && !UI.open) UI.over = null; };
  Object.assign(ACT, {
    beside: (k) => { UI.beside = k; draw(); }, open: fromAdd(open1), lookUp: fromAdd(lookUp), sendTo: fromAdd(sendTo),
    /* Ask them again: their words, ready to go, and not their card with everything else in it */
    askOn: (k, b, el) => { const x = inPages() && nextIn(Store.S, k); if (x) ACT.sendTo(x.h.id, "", el); else askOn(k, b, el); },
    phone: (...a) => (isPhone() ? ACT.shut() : phone(...a)), // no code to scan here
    hungry: () => { if (!inPages()) return hungry1(); UI.open = UI.code = UI.run = null; reset(); noFind(); UI.fed = hungry(Store.S); draw(); }, fedDone: () => { if (!inPages()) return fedDone(); UI.fed = null; draw(); },
    ring: () => (isPhone() ? ACT.part("yes") : ring1()), // somebody's own piece of it is as wide as a hair, and a finger isn't
    jump: (k, lit) => { if (lies(Store.S).length) { UI.open = UI.beside = UI.fed = null; putBy(); draw(); } jump(k, lit); },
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
  const main = went || copied ? btn(as, "sent:" + h.id, { k: "mb", cls: "pri" }) : land ? `<a class="btn pri" data-k="ma" href="tel:${esc(h.phone.replace(/[^\d+]/g, ""))}"${act("went", h.id, "tel")}><span>Ring them</span></a>` : waLink(S, h, "Send on WhatsApp", "btn pri", "ma");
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
