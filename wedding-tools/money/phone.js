/* ===== Money on a phone =====
   What the first screen says, and why, stands at the head of phone.css. What Money has in common with Guests here is in frame/phone.js: the tabs, the small ring, how a press gets there.
   The list is home. The ring with its drawing, what to pay next and the sum stand over it and are scrolled with it, and under them stay the tabs, Costs and Payments (UI.tab). A cost opens under its own line. Everything else that opens is a page, in the .col a computer had for it.
     UI.side   has two more here: "pays", which is the tab, and "guesses", the costs whose price is still a guess, which Find shows at a computer
     UI.over   "add" or "guesses": the cost that is open was opened from that page, and Back leads there again. A cost that was opened in Payments is a page as well, and Back leads to Payments */
UI.over = null; NARROW.down = [DOWN, WAY, 0, null, "travel"];
const SIDES = { add: "Add a cost", who: "Your budget", print: "Print", guesses: "Guesses" };
const inLine = () => !!UI.open && !UI.over && UI.tab !== "pays"; // the cost that is open stands under its line, and not on a page
const lies = (S) => { if (!inPages()) return []; const c = UI.open && costBy(S, UI.open); return [c && UI.over, c ? (inLine() ? "" : "one") : UI.side in SIDES && UI.side, c && UI.more && "more"].filter(Boolean); };
const besides = () => +!!UI.pop + +inFind() + +!!UI.near; // UI.near: a page of Print, closer (closer.js)

/* ---------- the ring, and what to pay next ----------
   paid1: { id, pid, amount, at }, what has just been paid. For as long as that lasts the button says Paid and the drawing is still that one, so they see what their press did. Then comes the next one. Everything is saved with the press */
let paid1 = null, paidT = 0; const PAID1 = 1050, justPaid = (S) => (paid1 && payBy(S, paid1.pid)?.p.paid ? paid1 : null);
const nextOne = (S) => { const l = toPay(S); return l.find((x) => x.due) || l.find((x) => x.p) || null; }, cut1 = (n, of) => (of > 0 ? Math.min(1, Math.max(0, n / of)) : 0), num1 = (n, name) => `<span class="num" data-n="${name}">${fmt(n, Store.S.cur)}</span>`, raw1 = (t) => `<bdi data-raw>${esc(t)}</bdi>`;
/* all of the money, from twelve o'clock on: paid, next, later, for surprises, left over, over the budget */
const sharesOf = (S, f) => { const whole = Math.max(f.budget || 0, f.cost), over = f.budget == null ? 0 : Math.max(0, f.cost - f.budget), n1 = nextOne(S)?.amount || 0, a = Math.min(f.paid, whole - over), n = Math.min(n1, whole - over - a), b = Math.min(Math.max(0, f.toPay - n1), whole - over - a - n), k = Math.min(f.surprises, whole - over - a - n - b); return [a, n, b, k, Math.max(0, whole - over - a - n - b - k), over].map((v) => cut1(v, whole)); };
const sharesSay = (S, f) => { const m = (n) => fmt(n, S.cur); return `${f.budget != null && !f.over ? `Of your budget of ${m(f.budget)}` : `Of the ${m(f.cost)} it all costs`}, ${m(f.paid)} is paid and ${m(f.toPay)} still to pay.${f.budget == null ? "" : f.over ? ` ${m(f.over)} is over your budget.` : `${f.surprises ? ` ${m(f.surprises)} is for surprises, and` : ""} ${m(f.leftOver)} is left over.`}`; };
const coinEl1 = (S, f) => {
  const h = justPaid(S), x = nextOne(S), c = h ? costBy(S, h.id) : x?.c, w = c && rowOf(S, c), open = w ? w.pays.filter((p) => !p.paid) : [], nx = (!h && open.find((p) => p.id === x?.p?.id)) || open.find((p) => p.id === w?.next?.id) || open[0];
  const art = w ? Drawing.of(w.name) : f.allPaid ? "champagne" : f.costs ? "gift" : "rings", guess = !w ? !f.allPaid : w.price == null || w.about && !w.paid && !w.pays.some((p) => p.due), p0 = w && w.price ? cut1(w.paid, w.price) : w ? 0 : 1, p1 = w && w.price && nx ? cut1(w.paid + nx.amount, w.price) : p0;
  return `<div class="coin ph-coin" data-k="coin"><div class="cring${!f.cost && !f.paid ? " none" : ""}" data-k="cring" data-of="all" data-parts="${sharesOf(S, f).map((v) => v.toFixed(5)).join(" ")}" role="img" aria-label="${esc(sharesSay(S, f))}"><svg data-k="csvg" data-keep viewBox="0 0 440 440" aria-hidden="true"></svg><div class="cdraw" data-k="cdraw" data-keep data-art="${art}" data-of="${esc(w ? w.id : "-")}" data-paid="${p0.toFixed(5)}" data-next="${p1.toFixed(5)}"${guess ? " data-guess" : ""}></div><p class="cpaid"><b class="num" data-k="cnum" data-keep data-n="paid" data-to="${f.paid}">${fmt(f.paid, S.cur)}</b><span data-k="cund">paid in all</span></p></div></div>`;
};
const PAIDTICK = `<svg class="ph-pt" viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="m4.6 10.6 3.7 3.7 7.3-8.1"/></svg>`;
const nowEl1 = (S, f, next) => {
  const h = justPaid(S), x = nextOne(S), wrap = (k, words, b) => `<div class="ph-now" data-k="ph-now" data-says1="${esc(k)}">${words}${b}</div>`, name = (c, first) => `<button type="button" class="ph-nh" data-k="nh"${act("open", c.id)}>${first}${raw1(c.name)}</button>`, sum = (n, c, t = "") => `<p class="ph-na" data-k="na">${t}<b>${n}</b>${c.who ? ` to ${raw1(c.who)}` : ""}</p>`, go = (does, words, o = "") => `<button type="button" class="btn pri ph-pay${o}" data-k="main" data-again data-do="${does}">${PAIDTICK}<span data-t="${words}">${words}</span></button>`;
  if (h) { const c = costBy(S, h.id), w = rowOf(S, c); return wrap("paid-" + h.pid, `${name(c, "")}${sum(fmt(h.amount, S.cur), c)}<p class="ph-nd" data-k="nd">${w.done ? "Paid in full" : `${fmt(w.toPay || 0, S.cur)} still to pay`}</p>`, go("phPaid", "Paid", " isPaid1")); }
  if (!x) return next?.top ? `<div class="ph-now all2" data-k="ph-now" data-says1="done">${next.top}</div>` : "";
  const { c, p, due, amount } = x, days = due ? daysTo(S.today, due) : 0, day = (words) => `<button type="button" class="small txt"${opens("day", { at: "now-", then: "payDay:" + p.id, value: p.due || "", none: true, max: "", title: `${c.name}, to pay by` })} aria-label="${esc(p.due ? `${c.name}, to pay by ${onDate(S, p.due)}. Change the day.` : `${c.name}, no date yet. Add one.`)}">${words}</button>`;
  return wrap("next-" + p.id, `${name(c, `<span class="nx">Next: </span>`)}${sum(num1(amount, "pay:" + p.id), c, x.about ? "about " : "")}<p class="ph-nd" data-k="nd">${!due ? day("Add a date to pay by") : days < 0 ? `<i class="dot needs"></i>${count(-days, "day")} late, due ${day(onDate(S, due))}` : `by ${day(`${weekday(due)} ${onDate(S, due)}`)}, ${inDays(days)}`}</p>`, go("pay:" + p.id, "We've paid this"));
};
/* what was paid goes, and what comes next takes its place. The button stays where it is all the while: only its word changes, and the tick is drawn in the first frame */
let said1 = null; AFTER.push(() => {
  const e = $("#root .ph-now"), k = e?.dataset.says1 || "", was = said1; said1 = k; if (!e || was == null || was === k || still()) return; const b = $(".ph-pay", e), on = k.startsWith("paid-"), l = on ? [$(".ph-nd", e)] : [$(".ph-nh", e), $(".ph-na", e), $(".ph-nd", e)];
  l.forEach((x, i) => x && move(x, [{ opacity: 0, transform: on ? "none" : "translateY(8px)" }, { opacity: 1, transform: "none" }], on ? 160 : 300, { delay: on ? 0 : i * 40, fill: "backwards", lives: true }));
  if (b && (on || was.startsWith("paid-"))) { move($("span", b), [{ opacity: 0 }, { opacity: 1 }], 140, { lives: true }); if (on) { move($(".ph-pt path", b), [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 260, { ease: "own", lives: true }); move(b, [{ transform: "scale(.965)" }, { transform: "scale(1.012)", offset: .5 }, { transform: "none" }], 320, { lives: true }); } }
});
/* the small ring in the line on top, and at the end of the line over a cost that was opened in Payments */
const smallOf = (S, f, k) => { if (!f.cost && !f.paid) return ""; const [a, n, b, s, left, over] = sharesOf(S, f); return smallRing({ parts: [["--coin-paid", a], ["--coin-next", n], ["--coin-later", b], ["--coin-kept", s], ["--coin-left", left], ["--needs", over]], n: fmt(f.paid, S.cur), w: "paid", says: `${fmt(f.paid, S.cur)} paid in all${k ? "" : ". Back up to the ring"}` }, k); };

/* ---------- Costs and Payments ---------- */
/* everything there is still to pay, by month. A tick here is a payment, and its line stays where it is, ticked, for as long as they are in this list. So nothing comes up under the thumb, and a second press takes the tick off again (UI.stays, UI.order: view.js) */
const billId = (x) => (x.p ? x.p.id : "g-" + x.c.id), stayed = (S) => {
  const all = toPay(S), at = (k) => (UI.order || []).indexOf(k); for (const s of [...UI.stays].sort((a, b) => at(a.pid) - at(b.pid))) { const x = payBy(S, s.pid); if (!x?.p.paid) continue; const i = all.findLastIndex((y) => at(billId(y)) >= 0 && at(billId(y)) < at(s.pid)); all.splice(i + 1, 0, { ...x, amount: s.amount, due: s.due, stays: true }); } return all;
};
const payRow1 = (S, x, where) => {
  const id = billId(x), is = !!x.stays, days = x.due && !is ? daysTo(S.today, x.due) : 0, sum = fmt(x.amount, S.cur), day = x.due ? `${weekday(x.due).slice(0, 3)} ${+x.due.slice(8)}` : "", who = x.c.who ? raw1(x.c.who) : "";
  return `<div class="pay${is ? " is" : ""}" data-k="pay-${id}" data-cost="${x.c.id}"${x.p && !is ? ` data-pay="${x.p.id}"` : ""} data-fly="pay-${id}" data-goes="${where}" data-quiet${act("open", x.c.id)}>${x.p ? `<button type="button" class="tickb" role="checkbox" aria-checked="${is}" aria-label="${esc(is ? `${sum} for ${x.c.name}, paid` : `Mark as paid: ${sum} for ${x.c.name}`)}" data-k="x-${id}"${act(is ? "notPaid" : "pay", x.p.id)}><svg viewBox="0 0 20 20" aria-hidden="true"><path pathLength="1" d="m5.2 10.4 3.2 3.2 6.4-7"/></svg></button>` : "<i></i>"}<button type="button" class="nm" data-k="n"${act("open", x.c.id)}>${raw1(x.c.name)}</button><span class="wi">${is ? "Paid" : days < 0 ? `<i class="dot needs"></i>${count(-days, "day")} late` : day}${who ? `${is || day ? ", " : ""}${who}` : ""}</span><span class="am">${x.about ? `<span class="ab">about</span> ` : ""}${num1(x.amount, x.p ? "pay:" + x.p.id : "price:" + x.c.id)}</span></div>`;
};
const paysOf1 = (S, f) => {
  const months = []; for (const x of stayed(S)) { const k = x.due ? x.due.slice(0, 7) : "none"; if (months.at(-1)?.k !== k) months.push({ k, xs: [] }); months.at(-1).xs.push(x); } const named = (k) => k === "none" ? "No date yet" : MONTHS[+k.slice(5) - 1] + (+k.slice(0, 4) !== yearOf(S) ? " " + k.slice(0, 4) : "");
  return `<div class="pane pays" data-k="pane-pay">${months.map((m) => { const l = m.xs.filter((x) => !x.stays), sum = total(l, (x) => x.amount); return `<section class="month" data-k="m-${m.k}"><h2 class="hd" data-k="h" data-fly="m-${m.k}" data-goes="m-${m.k}" data-quiet><span>${named(m.k)}</span>${sum && m.xs.length > 1 ? `<span class="r">${l.some((x) => x.about) ? `<span class="ab">about</span> ` : ""}${num1(sum, m.k === "none" ? "undated" : "month:" + m.k)}</span>` : ""}</h2>${m.xs.map((x) => payRow1(S, x, m.k)).join("")}</section>`; }).join("") || `<p class="ph-say">${f.allPaid ? "Everything is paid." : "Nothing to pay yet. What you owe comes here once a cost has a price."}</p>`}</div>`;
};
/* A cost, under its own line. Its name and its ring stand there already, so what comes first is who it is with and what it costs, as two fields, and then its payments. Its name is changed with its phone and its notes */
const openedOf = (c, html) => { const w = html.replaceAll(" data-scroll", "").replace(/<header>[\s\S]*?<\/header>/, "").replace(/<div class="ring[\s\S]*?(?=<div class="mid)/, `<div class="fld1" data-k="fld1">`); return `<div class="ph-open" data-k="o-${c.id}" data-cost="${c.id}" role="group" aria-label="${esc(c.name)}">${w}</div>`; };
const under1 = (html, id, more) => { const at = html.indexOf(`data-k="r-${id}"`), end = at < 0 ? -1 : html.indexOf("</div>", at) + 6; return end < 6 ? html : html.slice(0, end) + more + html.slice(end); };

/* the sum has one line here, so what stands under its figures is said in few words */
const sumEl1 = (html) => html.replace(/>including (<button[^>]*data-do="guesses")/, ">$1").replace(/(data-do="whyShort"[^>]*>)but (<span class="num")/, "$1$2").replace("Everything so far", "Costs so far").replace("Everything costs", "Costs").replace(/(<label for="in-budget">)Your budget/, "$1Budget").replace(/(class="lb">|<label for="in-aside">)For surprises/, "$1Surprises").replace("Over your budget", "Over budget").replace(/(data-do="keepSome")>Keep some for surprises</, '$1 aria-label="Keep some for surprises">Keep some<span class="more1">\u00a0for surprises</span><').replace(/>Add or take out</, ' aria-label="Add or take out"><span class="more2">Add or take out</span><span class="less2">Change</span><').replace(/(<p[^>]*>)((?:(?!<p).)*?)(?: of|all) (<button[^>]*data-k="aside-b".*?<\/button>) gone on costs/s, (all, p, n, b) => `${p}<span class="more3">${n ? n + " of" : "all"}</span><span class="less3">of</span> ${b}<span class="more3"> gone on costs</span>`);
/* When that has no room side by side it says less (data-my-few), then less still ("2"), and when the figures themselves are too long for one line each has a line of its own (data-my-lines). Measured once for each length */
const sumFits = new Map(); let sumPen = null; AFTER.push(() => {
  const e = inPages() && $("#root .ph-top .sum:not(.ask)"); if (!e) return; const k = `${innerWidth} ${document.fonts.status} ${e.textContent.replace(/\d/g, "0")} ${$$("input", e).map((x) => x.value.replace(/\d/g, "0"))}`;
  sumPen ||= document.createElement("canvas").getContext("2d"); for (const x of $$("input", e)) { const c = getComputedStyle(x), t = x.value || x.placeholder; sumPen.font = `${c.fontWeight} ${c.fontSize} ${c.fontFamily}`; x.style.setProperty("--w", `${Math.ceil(sumPen.measureText(t).width + (parseFloat(c.letterSpacing) || 0) * t.length) + 18}px`); } // a field is as wide as what stands in it
  const put = (n) => { if (n) e.setAttribute("data-my-few", n); else e.removeAttribute("data-my-few"); e.toggleAttribute("data-my-lines", n > 2); };
  if (!sumFits.has(k)) { let n = 0; for (; n < 3; n++) { put(n); const at = (x) => x.getBoundingClientRect(), inkOf = (p) => { const r = document.createRange(); r.selectNodeContents(p); return at(r); }, notes = $$(".fig > p:not(:empty)", e).map(inkOf).filter((r) => r.width), figs1 = $$(".fig, .op", e).map(at); if (figs1.every((r, i) => !i || r.left >= figs1[i - 1].right + 2) && figs1.at(-1).right <= at(e).right + 1 && notes.every((r, i) => r.right <= at(e).right + 1 && (!i || r.left >= notes[i - 1].right + 8))) break; } sumFits.set(k, n); }
  put(sumFits.get(k));
});

/* at: what VIEW can make, each of them asked for only when it is shown.  The page stands before the list in the document: whatever looks for the ring, the card or the main button finds the one they are looking at */
const named1 = (t, html) => `<header class="ph-t" data-k="ph-t"><h2 tabindex="-1">${t}</h2></header>${html}`; // the name of a page that has none at a computer, where it is a part of something else
const phoneView = (S, f, c, at) => {
  const on = lies(S), top = on.at(-1), q = UI.find.trim(), pays = UI.tab === "pays" && !q, what = { add: at.add, who: at.budget, print: at.print, guesses: at.guesses, more: () => { const l = at.cost(), t = /<textarea class="box ttl"[\s\S]*?<\/textarea>/.exec(l)?.[0] || ""; return named1("Phone, notes, more", `<label class="ph-name"><span class="lb">Name</span>${t}</label>${l.slice(l.indexOf('<div class="pane one'))}`); } }[top] || at.cost;
  const n = S.costs.length - (Store.looking ? 1 : 0), due = toPay(S).filter((x) => x.p).length, next = q ? null : at.next(), ring = f.costs || f.budget != null;
  const over = q ? "" : `<div class="ph-top" data-k="ph-top">${ring ? coinEl1(S, f) + nowEl1(S, f, next) : ""}${sumEl1(at.sum())}${next?.tip || ""}</div>${f.costs ? phTabs([{ k: "costs", l: "Costs", n }, { k: "pays", l: "Payments", n: due }], UI.tab === "pays" ? "pays" : "costs", "Costs or payments") : ""}`;
  const end = q || UI.row1 || S.usual || !n ? "" : `<div class="ph-end" data-k="ph-end-costs" data-fly="ph-end-costs" data-goes="tail" data-quiet>${btn("Add a cost", "side:add", { icon: "plus", k: "add2", cls: "ph-add" })}</div>`, print = q || !f.costs ? "" : `<p class="tail" data-k="tail" data-fly="tail" data-goes="tail" data-quiet><button type="button" class="lnk" data-k="print-b" data-do="side:print">Print the costs and payments</button></p>`;
  let l = at.list(over + "<!--rows-->"); const cutAt = l.indexOf("<!--rows-->"), first = l.slice(0, cutAt), gone = l.indexOf('<section class="gone"', cutAt), last = l.lastIndexOf("</div>"); let rows = pays ? paysOf1(S, f) : l.slice(cutAt + 11, gone < 0 ? last : gone);
  if (c && inLine() && !pays) rows = under1(rows, c.id, openedOf(c, UI.more ? "" : at.cost()));
  l = `${first}<div class="ph-rows ${q ? "found" : pays ? "pays1" : "costs1"}" data-k="ph-rows">${rows}${pays ? "" : end}${pays || gone < 0 ? "" : l.slice(gone, last)}${print}</div></div>`;
  const home = `<div class="duo" data-k="duo"${top ? " inert" : ""}><div class="left" data-k="left">${l}</div></div>`, back = top === "more" ? c.name : top === "one" && !UI.over ? (UI.tab === "pays" ? "Payments" : "Money") : SIDES[on.at(-2)] || "Money";
  /* the page scrolls as one, so its panes don't */
  const page = top ? `<section class="ph-page" data-k="page" aria-label="${esc(SIDES[top] || c.name)}">${backRow(back, top === "one" ? smallOf(S, f, "ph-ring2") : "")}<aside class="col" data-k="col" data-scroll>${what().replaceAll(" data-scroll", "")}</aside>${top === "print" ? `<div class="ph-foot" data-k="ph-foot">${at.save()}</div>` : ""}</section>` : "";
  return titleRow(S, at.tools).replace("</h1>", (t) => t + smallOf(S, f)) + page + (top ? home.replaceAll(" data-fly=", " data-lies=") /* under a page nothing moves: it would be seen over it */ : home);
};
/* the list is home again: the light is on what is different from when they left it, and a cost that was added meanwhile can be seen */
NARROW.home = (was) => {
  UI.over = null; if (!was || was === Store.S) return; if (UI.tab === "pays" && Store.S.costs.some((x) => !costBy(was, x.id))) { UI.tab = "costs"; draw({ plain: true }); } queueMicrotask(() => {
    const c = Store.S.costs.findLast((x) => !costBy(was, x.id)), r = c && $(`#root .left [data-k="r-${CSS.escape(c.id)}"]`), l = r && within($("#root .left"));
    if (l) { const a = r.getBoundingClientRect(), b = l.getBoundingClientRect(); if (a.bottom > b.bottom - 8) l.scrollTop += a.bottom - b.bottom + a.height; else if (a.top < b.top + 56) l.scrollTop -= b.top + 64 - a.top; }
    Move.back(was, 1200);
  });
};

/* ---------- Back ---------- */
let added1 = []; // who had just been added when one of them was opened from there
const stepBack = () => {
  if (UI.near) return farther(); if (UI.pop) return leavePop(); if (inFind()) return noFinding(); const top = lies(Store.S).at(-1), to = UI.over; if (!top) return; if (top === "more") return ACT.more(); UI.over = null;
  if (!to) return ACT.shut(); ACT.side(to); if (to === "add") { UI.added = added1; draw({ plain: true }); }
};
{
  const { open, choose, shut, guesses, tab, side, pay, notPaid } = ACT, L2 = ["costs", "pays"], calmer = () => { UI.stays = []; UI.order = null; };
  /* the press is answered by the ring they can see: the large one, or the small one, and then something goes up to it */
  const paidBy = (pid, el, does) => { const S = Store.S, x = payBy(S, pid), seen = ringSeen(), amount = toPay(S).find((y) => y.p?.id === pid)?.amount ?? x?.p.amount; if (!x) return does(); clearTimeout(paidT); paid1 = null; if (seen || el?.closest?.(".ph-now")) paid1 = { id: x.c.id, pid, amount, at: performance.now() }; if (!seen && el?.isConnected) flyUp(el, 3); does(); if (Store.S === S) { if (paid1) { paid1 = null; draw({ plain: true }); } return; } if (paid1) paidT = setTimeout(() => { paid1 = null; draw({ plain: true }); }, PAID1 * Move.slow); };
  Object.assign(ACT, {
    open: (id, ...a) => { const from = inPages() && !UI.open && /^(add|guesses)$/.test(UI.side || "") ? UI.side : null, l = homeList(); if (inPages() && l && UI.open && UI.open !== id && inLine() && lineOf(id)) { const y0 = lineOf(id).getBoundingClientRect().top; UI.open = null; UI.more = false; draw({ plain: true }); const by = lineOf(id).getBoundingClientRect().top - y0; if (Math.abs(by) > .5) l.scrollTop += by; } /* the one that was open shuts first, and the line under the thumb stays there */ byPress = true; const y = l?.scrollTop, stays = [UI.stays, UI.order]; added1 = UI.added; if (from) UI.over = from; open(id, ...a); if (!UI.open) UI.over = null; if (!inPages()) { byPress = false; return; } if (UI.tab === "pays" && !from) [UI.stays, UI.order] = stays; if (UI.open && inLine()) { const m = homeList(); if (m) { m.scrollTop = y; shown1(id); } } byPress = false; },
    choose: (id) => { UI.over = null; choose(id); }, shut: () => { const stays = [UI.stays, UI.order]; if (isPhone()) UI.viaFind = false; shut(); if (inPages() && UI.tab === "pays") { [UI.stays, UI.order] = stays; draw({ plain: true }); } }, // viaFind: the keyboard would come up over the list
    guesses: () => (inPages() ? ACT.side("guesses") : guesses()), side: (k, ...a) => (inPages() && k === "pays" ? ACT.tab("pays") : side(k, ...a)),
    tab: (k) => { if (!inPages()) return tab(k); const was = UI.tab === "pays" ? "pays" : "costs"; if (UI.find) noFinding(); if (UI.open) ACT.shut(); calmer(); tabTo(L2.indexOf(was), L2.indexOf(k), () => { UI.tab = k; draw({ plain: true }); }); },
    pay: (pid, b, el) => (inPages() ? paidBy(pid, el, () => pay(pid, b, el)) : pay(pid, b, el)), phPaid: () => { if (!paid1 || performance.now() - paid1.at < 450) return; clearTimeout(paidT); paid1 = null; draw({ plain: true }); }, // the second of two quick taps is no second payment. A later one brings the next at once
  });
}
/* what has opened under its line comes into sight, as much of it as there is room for, and its line stays in sight over it. Its lines come down one after the other */
let openWas = null, byPress = false; const lineOf = (id) => $(`#root .left [data-k="r-${CSS.escape(id)}"]`), topOf = (e) => { let y = 0; for (; e; e = e.offsetParent) y += e.offsetTop; return y; };
AFTER.push(() => { const now = inPages() && inLine() ? UI.open : null, was = openWas; openWas = now; if (now && now !== was && !byPress) queueMicrotask(() => shown1(now)); }); // it was opened by something else: Find, or another tool
const shown1 = (id) => {
  const l = homeList(), o = $(`#root [data-k="o-${CSS.escape(id)}"]`), r = $(`#root .left [data-k="r-${CSS.escape(id)}"]`), t = $("#root .ph-tabs"); if (!l || !o || !r) return; const a = r.getBoundingClientRect(), b = o.getBoundingClientRect(), v = l.getBoundingClientRect(), edge = v.top + (t?.offsetHeight || 0), foot = v.bottom - (parseFloat(getComputedStyle(l).paddingBottom) || 0), by = Math.max(0, Math.min(b.bottom - foot, a.top - edge - 4));
  if (!still()) { move(o, [{ clipPath: "inset(0 0 100% 0)", opacity: .3 }, { clipPath: "inset(0 0 0 0)", opacity: 1 }], 240, { lives: true }); let e = o.nextElementSibling; const h = o.offsetHeight; for (let i = 0; e && i < 9; i++, e = e.nextElementSibling) move(e, [{ transform: `translateY(${-h}px)` }, { transform: "none" }], 240, { lives: true }); } if (by > 1) l.scrollBy({ top: by, behavior: still() ? "auto" : "smooth" });
};
