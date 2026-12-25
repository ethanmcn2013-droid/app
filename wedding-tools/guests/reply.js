/* ===== the page a guest opens =====
   White, with emerald. Every press is the answer: it is sent at once, and whoever stops after the first one has answered. Only "Who will be there?" waits for Done, because it is
   answered one by one: until then its ticks are only here, Back takes them off again, and whoever closes the page before Done hasn't answered. What they said stays in sight as a line, and
   each line can be changed: the same question comes back, with what they chose ticked. The next question comes under it. Nothing about anybody else, and no number.
   Full green is only the one thing that leads on. What they chose is pale with a tick, and Send and Done are pale until there is something to send.
     UI.reply   the household, or null: then it is the couple's own window       UI.peek   the couple are looking at it themselves, as on a phone, over their own window. Nothing they press is kept
     UI.g       { open: null | "will" | "each" | "food" | "words", eats: person id | null, picks: { person id: "yes" | "no" } ticked and not sent, skip: { who, food, words: true }, tries: [], typed: { field: letters that are not sent yet }, said: what is read out }
   Its address is linkOf(S, h). guestPlan(S) is the plan with what they tried in it
   Not every wedding has all of it. couple can be ["", ""]: then there is called ("The Murphy wedding"), or host, the first name of whoever invites them, or neither. The day, the place, the times and the last day to
   reply can each be missing, and each is left out, or said in words of its own. In the app this same page is made by wedding-tools/reply, on the server first */
const FRESH_G = () => ({ open: null, eats: null, picks: {}, skip: {}, tries: [], typed: {}, said: "" });
Object.assign(UI, { reply: null, peek: false, g: FRESH_G() });
const guestPlan = (S) => { if (!UI.peek || !UI.g.tries.length) return S; const T = clone(S); for (const x of UI.g.tries) CHANGE.send(T, UI.reply, x); return T; };
const sendIt = (x) => { if (UI.peek) UI.g.tries = [...UI.g.tries, x]; else Store.change("send", UI.reply, x); };
/* who it is from, over the page and in a sentence. One name alone is whoever does the inviting, and that can be a mother: so it isn't called her wedding */
const gBdi = (t) => `<bdi>${esc(t)}</bdi>`, gTwo = (S) => (S.couple[0] && S.couple[1] ? `${gBdi(S.couple[0])} and ${gBdi(S.couple[1])}` : "");
const gOver = (S) => gTwo(S) || (S.called ? gBdi(S.called) : S.host ? `An invitation from ${gBdi(S.host)}` : "You're invited"), gThem = (S) => gTwo(S) || (S.host ? gBdi(S.host) : "the couple");
const gName = (S) => (gTwo(S) ? S.couple.join(" and ") : S.called || (S.host ? possess(S.host) + " wedding" : "The wedding")); // in their calendar, in plain words
/* Somebody without a name whom nobody brings is "You" when they are alone, and otherwise "Guest 1". Father and son with one first name are told apart by the rest of it */
const gLone = (p) => !p.first && !p.plusOf, gCalled = (h, p) => {
  if (gLone(p)) return h.people.length < 2 ? "You" : `Guest ${h.people.filter(gLone).indexOf(p) + 1}`; const n = called(h, p); return p.first && h.people.some((x) => x !== p && x.first && called(h, x) === n) ? inFull(h, p) : n;
};
const gNames = (h, ps) => list(ps.map((p) => gBdi(gCalled(h, p)))), gAre = (h, ps) => (ps.length > 1 || h.people.length < 2 && gLone(ps[0]) ? "are" : "is"), gHouse = () => houseBy(guestPlan(Store.S), UI.reply), gYes = (h = gHouse()) => h.people.filter((p) => p.reply === "yes");
const gDone = (k, words, change) => `<div class="gl" data-k="d-${k}" data-fly="d-${k}">${ico("tick")}<p>${words}</p><button type="button" class="lnk" data-k="c" data-do="${change}" aria-label="Change: ${plain(words.replace(/<[^>]+>/g, ""))}">Change</button></div>`;
const gNo = (k, words, change) => gDone(k, words, change).replace(ico("tick"), `<i class="dash"></i>`);
const gBtn = (l, does, cls = "", k = does) => `<button type="button" class="gb ${cls}" data-k="${esc(k)}" data-do="${esc(does)}">${l}</button>`;
/* one of several answers. on: it is the one they gave */
const gPick = (l, does, on, cls = "", k = does) => `<button type="button" class="gb ${on ? cls.replace("main", "") : cls}" data-k="${esc(k)}" aria-pressed="${!!on}" data-do="${esc(does)}">${on ? ico("tick") : ""}${l}</button>`;
const gAsk = (k, head, body, line = "") => `<section class="gq" data-k="q-${k}" data-fly="q-${k}"><h2 tabindex="-1">${head}</h2>${line ? `<p class="gs">${line}</p>` : ""}${body}</section>`;
const EATS2 = [["vegetarian", "Vegetarian"], ["vegan", "Vegan"], ["pescatarian", "Pescatarian"], ["halal", "Halal"]];

const guestEl = (S0) => {
  const S = guestPlan(S0), h = houseBy(S, UI.reply), G = UI.g, us = gThem(S);
  if (!h) return `<main class="gp" data-k="gp"><div class="gc"><h1>This page isn't in use any more</h1><p class="gs">${gTwo(S).replace(" and ", " or ") || (S.host ? gBdi(S.host) : "Whoever invited you")} can help.</p></div></main>`;
  const P = h.people, open = waitingIn(h), Y = gYes(h), N = P.filter((p) => p.reply === "no"), eve = h.invited === "evening", many = P.length > 1, over = !!S.day && S.today > S.day, out = [];
  if (over) return `<main class="gp" data-k="gp"><div class="gc"><header data-k="gh"><h1>${gTwo(S) || (S.called ? gBdi(S.called) : "The wedding")}</h1><p>${weekday(S.day)} ${dayText(S.day)} ${S.day.slice(0, 4)}</p></header><section class="gq end" data-k="q-over"><h2>${Y.length ? "Thank you for being there" : "Thank you for thinking of them"}</h2></section></div></main>`; // the day has been
  const at = (eve ? S.eveningAt ? `from ${S.eveningAt}` : "for the evening" : S.at || "").replace(/ (?=o['\u2019]clock)/, "\u00a0"), where = [S.place, S.where].filter(Boolean).map(esc).join(", ");
  const when = S.day ? `${weekday(S.day)} ${dayText(S.day)} ${S.day.slice(0, 4)}${at ? `, ${esc(at)}` : ""}` : `${at ? `${esc(cap(at))}. ` : ""}The date is still to come`; // without a day somebody would think that the page has lost it
  /* who is coming. guest: one person who may bring somebody nobody has named yet. For them the question is whether they do */
  const all = (v) => P.every((p) => p.reply === v), some = !open.length && Y.length > 0 && N.length > 0, guest = P.length === 2 && P.some((p) => p.first) && P.find((p) => !p.first && !p.child), host = guest && P.find((p) => p !== guest);
  const back = gBtn("Back", "gback", "bare"), can = (ps) => `${gNames(h, ps)} can reply later, on this same page.`; // a press by mistake has a way back that sends nothing
  const pick = (p) => G.picks[p.id] || p.reply, left0 = P.filter((p) => !pick(p)), each = () => gAsk("each", "Who will be there?", `<ul class="gw">${P.map((p) => `<li data-k="${esc(p.id)}"><span>${gNames(h, [p])}</span><span class="g2">${[["yes", "Coming"], ["no", "Can't come"]].map(([v, l]) => gPick(l, `gone:${p.id}|${v}`, pick(p) === v, "small", v)).join("")}</span></li>`).join("")}</ul><div class="gbs">${gBtn("Done", "gok", "main").replace("<button", left0.length < P.length ? "$&" : "$& disabled")}</div>${back}`, left0.length === P.length ? `Answer for whoever knows. The other${P.length > 2 ? "s" : ""} can reply later, on this same page.` : left0.length ? can(left0) : "That's everybody.");
  const will = () => gAsk("will", `${P.some((p) => p.first) ? `${gNames(h, P.filter((p) => p.first))}, will` : "Will"} you be there${eve ? " for the evening" : ""}?`, `<div class="gbs">${guest
    ? gPick("Yes, and I'm bringing somebody", "gall:yes", all("yes"), "main") + gPick("Yes, on my own", "gonly:" + host.id, some && host.reply === "yes") + gPick("I can't come", "gall:no", all("no"))
    : gPick(P.length > 2 ? "We'll all be there" : many ? "We'll both be there" : "I'll be there", "gall:yes", all("yes"), "main") + (P.length > 2 ? gPick("Some of us", "gopen:each", some) : many ? P.map((p) => gPick("Only " + gNames(h, [p]), "gonly:" + p.id, some && p.reply === "yes")).join("") : "") + gPick(many ? "We can't come" : "I can't come", "gall:no", all("no"))}</div>${P.length === 2 && !guest ? gBtn("One of us doesn't know yet", "gopen:each", "bare") : ""}${G.open === "will" ? back : ""}`, S.replyBy && S.today <= S.replyBy ? `You can reply until ${dayText(S.replyBy, S)}, and change it until then.` : "");
  if (G.open === "each") out.push(each()); else if (G.open === "will" || !Y.length && !N.length) out.push(will());
  else {
    const alone = guest && N.length === 1 && N[0] === guest, will1 = open.length ? "gopen:each" : "gopen:will"; // while somebody of them hasn't said, the question for all of them would answer for that one too
    if (Y.length) out.push(gDone("yes", `${gNames(h, Y)} ${gAre(h, Y)} coming${alone ? ", without a guest" : ""}`, will1)); if (N.length && !alone) out.push(gNo("no", `${gNames(h, N)} can't come`, will1));
    if (open.length) out.push(`<div class="gl" data-k="d-open" data-fly="d-open"><i class="ring"></i><p>${can(open).replace(/\.$/, "")}</p><button type="button" class="lnk" data-k="c" data-do="gopen:each">Reply now</button></div>`);
  }
  const rest = !G.open || !["will", "each"].includes(G.open);
  if (rest && Y.length) {
    /* who they bring */
    const p = Y.find((x) => !x.first), by = p && P.find((x) => x.id === p.plusOf); let next = false;
    if (p && !G.skip.who) { next = true; out.push(gAsk("who", p.child ? "What is your child called?" : P.filter((x) => x.first && !x.child).length > 1 ? `Who is ${gNames(h, [by])} bringing?` : "Who are you bringing?", `<div class="gf"><input data-k="gn-${esc(p.id)}" data-type="g" value="${esc(typedG("gn-" + p.id) || "")}" name="gname" aria-label="Their name" placeholder="First name and surname" maxlength="120" autocomplete="off" data-enter="gname:${esc(p.id)}">${gBtn("Send", "gname:" + p.id, "main")}</div>${gBtn("I don't know yet", "gskip:who", "bare")}`, "For the place card.")); }
    /* what they eat. As soon as one of them has said something the green button names who is left, so that nobody presses "we eat everything" beside a name that says Vegetarian */
    if (!next && !eve) {
      const left = Y.filter((x) => !x.ate), E = G.eats && Y.find((x) => x.id === G.eats), special = Y.filter(foodOf), others = Y.filter((x) => !foodOf(x)), one = Y.length < 2, name = many && one ? gNames(h, Y) : "";
      /* What they said before stands there with a tick: Everything above the four, and otherwise one of the four */
      if (E) { next = true; out.push(gAsk("eat-" + E.id, many ? `What does ${gNames(h, [E])} eat?` : "What do you eat?", `${E.ate ? `<div class="gbs one">${gPick(many ? `${gNames(h, [E])} eats everything` : "I eat everything", `geat:${E.id}|`, !foodOf(E))}</div>` : ""}<div class="gbs two">${EATS2.map(([v, l]) => gPick(l, `geat:${E.id}|${v}`, E.diet === v, "", v)).join("")}</div><div class="gf"><input data-k="ga-${esc(E.id)}" data-type="g" name="gfood" aria-label="An allergy, or something else" placeholder="An allergy, or something else" maxlength="300" value="${esc(typedG("ga-" + E.id) ?? (E.allergy || ""))}" autocomplete="off" data-enter="gother:${esc(E.id)}">${gBtn("Send", "gother:" + E.id, "main")}</div>${back}`, "For the kitchen, and for whoever helps on the day.")); }
      else if (left.length || G.open === "food") {
        /* What was said already stands there with a tick, as in the question before it. all1: they said it for everybody at once. last1: only one of them hasn't said, so it is about that one, and what the others said stands last */
        next = true; const we = Y.length > 2 ? "We all eat everything" : "We both eat everything", all1 = !left.length && !special.length, some1 = left.length < Y.length && !all1, last1 = some1 && left.length === 1 && gNames(h, left);
        const done = one ? name ? `${name} eats everything` : "I eat everything" : !some1 ? we : !left.length ? "That's everybody" : last1 ? `${last1} eats everything` : "The others eat everything", said = (x) => { const on = some1 && x.ate; return gPick(gNames(h, [x]) + (on ? `<small>${esc(cap(foodOf(x) || "eats everything"))}</small>` : ""), "gwho:" + x.id, on); };
        out.push(gAsk("food", last1 ? `And ${last1}?` : some1 && left.length ? "And the others?" : `Is there anything ${one ? name || "you" : Y.length > 2 ? "any of you" : "either of you"} can't eat?`, `<div class="gbs">${gPick(done, "gfed", all1, "main")}${one ? gBtn("Yes", "gwho:" + Y[0].id) : last1 ? gBtn(`${last1} can't eat something`, "gwho:" + left[0].id) + Y.filter((x) => x.ate).map(said).join("") : Y.map(said).join("")}</div>`, one || last1 ? "" : some1 ? left.length ? "Choose who, or say that they all eat everything." : "Choose who, to change it." : `Choose who, or say that you ${Y.length > 2 ? "all" : "both"} eat everything.`));
      } else { const same = special.length ? others : []; out.push(gDone("food", special.length ? special.map((x) => `${many ? gNames(h, [x]) + ": " : ""}${esc(many ? foodOf(x) : cap(foodOf(x)))}`).join(", ") + (!same.length ? "" : same.length < 2 ? `. ${gNames(h, same)} eats everything` : ". The others eat everything") : many && !one ? Y.length < 4 ? `${gNames(h, Y)} eat everything` : "Everybody eats everything" : name ? `${name} eats everything` : "You eat everything", "gopen:food")); }
    }
    if (!next) out.push(wordsG());
  } else if (rest && N.length && !open.length) out.push(wordsG());
  function wordsG() {
    if (h.note && G.open !== "words") return gDone("words", `\u201c${esc(h.note)}\u201d`, "gopen:words") + endG(); if (G.skip.words && G.open !== "words") return endG();
    return gAsk("words", h.note ? `Your words for ${us}` : `A few words for ${us}, if you like`, `<div class="gf tall"><textarea data-k="gt" data-type="g" name="gnote" rows="2" maxlength="500" aria-label="A few words" placeholder="${Y.length ? "A song, a seat near the door, anything" : "Anything you'd like to say"}">${esc(typedG("gt") ?? (h.note || ""))}</textarea></div><div class="gbs">${gBtn("Send", "gwords", "main")}${h.note ? gBtn("Take it away", "gunsay") : gBtn("Not now", "gskip:words")}</div>`, h.note ? "" : "They have your answer already. This is extra.");
  }
  function endG() {
    return `<section class="gq end" data-k="q-end" data-fly="q-end"><h2 tabindex="-1">${Y.length ? `That's everything. See you ${S.day ? `on ${weekday(S.day)} ${dayText(S.day, S)}` : "at the wedding"}` : "Thank you for letting them know"}</h2>${Y.length && S.day ? `<div class="gbs">${gBtn("Add it to your calendar", "gday", "main")}</div>${typeof diaryNote === "function" && diaryNote() ? `<p class="gs" data-k="gd">${diaryNote()}</p>` : ""}` : ""}<p class="gs" data-k="gu">${S.finalBy && S.today >= S.finalBy ? "Plans changed? Change it here, and give them a ring too." : S.replyBy && S.today <= S.replyBy ? `You can change all of this until ${dayText(S.replyBy, S)}, on this same page.` : ""}</p>${h.note ? "" : gBtn(typedG("gt")?.trim() ? "Your few words aren't sent yet. Go back to them" : `Add a few words for ${us}`, "gopen:words", "bare")}</section>`;
  }
  return `<main class="gp" data-k="gp" data-scroll><div class="gc" data-k="gc"><header data-k="gh"><h1>${gOver(S)}</h1><p>${when}</p>${where ? `<p>${where}</p>` : ""}</header><div class="gs-all" data-k="all">${out.join("")}</div><p class="vh" role="status" data-k="gst">${esc(G.said)}</p></div></main>`;
};
/* the couple look at it: the page stands over their window the way it stands on a phone, and what is under it doesn't move */
const lookEl = (S) => { const h = houseBy(S, UI.reply), ps = h ? h.people.filter((p) => p.first) : []; return `<div class="look" data-k="look" data-fly="look" role="dialog" aria-modal="true" aria-label="The page your guests see"><div class="look-b" data-k="look-b" data-do="gleave"></div><div class="gbar" data-k="gbar"><p>This is what ${gNames(h, ps)} ${ps.length > 1 ? "see" : "sees"}. Try it, nothing is sent.</p>${btn("Back to your guests", "gleave", { k: "leave", icon: "back" })}</div>${guestEl(S)}</div>`; };
OTHER = (S) => { const own = !!UI.reply && !UI.peek; document.documentElement.classList.toggle("guest", own); return own ? guestEl(S) : UI.reply ? windowEl(S).replace('<div class="app"', '<div class="app" inert') + lookEl(S) : null; };
const gClose = () => { UI.g.open = null; UI.g.eats = null; UI.g.picks = {}; };
/* After an answer its question is gone, and the keyboard with it. It goes to the heading of the question that comes next, so that is read, and the line that has just been written is said first */
const gDraw = () => {
  const lines = () => $$('[data-k="all"] > .gl > p').map((e) => e.textContent.trim()), was = new Set(lines()); draw(); const said = lines().filter((t) => !was.has(t)).join(". "); if (said) { UI.g.said = said + "."; const e = field("gst"); if (e) e.textContent = UI.g.said; }
  const a = document.activeElement; if (!a || a === document.body) $$('[data-k="all"] > .gq > h2').at(-1)?.focus({ preventScroll: true });
};
/* what they typed and have not sent stays in its field, also when they go back to change something else first. taken: it goes out now */
TYPE.g = (v, el) => { (UI.g.typed ||= {})[el.dataset.k] = v; }; const typedG = (k) => UI.g.typed?.[k], taken = (k) => { const v = typedG(k); if (UI.g.typed) delete UI.g.typed[k]; return v; };
/* somebody of them still has to say what they eat: then that question comes back */
const gNextFood = () => { UI.g.eats = null; UI.g.open = gYes().length > 1 && gYes().some((p) => !p.ate) ? "food" : null; };
Object.assign(ACT, {
  gall: (v) => { sendIt({ answers: Object.fromEntries(gHouse().people.map((p) => [p.id, v])) }); gClose(); gDraw(); },
  gonly: (id) => { sendIt({ answers: Object.fromEntries(gHouse().people.map((p) => [p.id, p.id === id ? "yes" : "no"])) }); gClose(); gDraw(); },
  gone: (id, v) => { UI.g.picks[id] = v; gDraw(); }, gok: () => { const l = UI.g.picks; if (Object.keys(l).length) sendIt({ answers: l }); gClose(); gDraw(); },
  gopen: (k) => { gClose(); UI.g.open = k; const y = gYes(); if (k === "food" && y.length === 1) UI.g.eats = y[0].id; gDraw(); if (k === "words") focusOn("gt"); }, gback: () => { if (UI.g.eats && gYes().length > 1) { UI.g.eats = null; UI.g.open = "food"; } else gClose(); gDraw(); }, gskip: (k) => { gClose(); UI.g.skip[k] = true; gDraw(); },
  gname: (id) => { const t = clean($('[name="gname"]').value, 120); if (!t) return $('[name="gname"]').focus(); taken("gn-" + id); sendIt({ names: { [id]: t } }); gDraw(); },
  gwho: (id) => { UI.g.eats = id; gDraw(); }, gfed: () => { const none = Object.fromEntries(gYes().filter((p) => !foodOf(p)).map((p) => [p.id, null])); if (Object.keys(none).length) sendIt({ diets: none }); gClose(); gDraw(); },
  /* an allergy they typed first goes with it. A vegetarian who can't have nuts presses Vegetarian last, and the nuts were gone */
  geat: (id, v) => { const t = taken("ga-" + id); sendIt({ diets: { [id]: v || null }, ...(!v ? { allergies: { [id]: null } } : t === undefined ? {} : { allergies: { [id]: clean(t, 300) || null } }) }); gNextFood(); gDraw(); },
  gother: (id) => { const t = clean($('[name="gfood"]').value, 300); if (!t) return $('[name="gfood"]').focus(); taken("ga-" + id); sendIt({ allergies: { [id]: t } }); gNextFood(); gDraw(); },
  gwords: () => { const t = clean($('[name="gnote"]').value, 500); if (!t) return $('[name="gnote"]').focus(); taken("gt"); sendIt({ note: t }); UI.g.skip.words = true; gClose(); gDraw(); },
  gunsay: () => { taken("gt"); sendIt({ note: "" }); UI.g.skip.words = true; gClose(); gDraw(); },
  gleave: () => { UI.reply = null; UI.peek = false; UI.g = FRESH_G(); draw(); onTo('[data-k="see"]'); },
});
/* the couple look at it before they send it */
const peekAt = (hid) => { UI.reply = hid; UI.peek = true; UI.g = FRESH_G(); draw(); $('[data-k="gp"]')?.scrollTo(0, 0); if (byTab) focusOn("leave"); };
