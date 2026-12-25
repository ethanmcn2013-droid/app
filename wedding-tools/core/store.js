/* === store ===
   One wedding, one key and one list of steps for all of the tools. The wedding changes the moment something is pressed, and whatever moves on the screen comes after.
     Core.put(part, next, how)   a step. next: the wedding with other quarters in it. how: { text, far, was, again, op, a, at, join, quiet }. Gives the step, or null when nothing changed
     Core.note(next)             something to remember that is no step, such as the table Seating suggests next
     Core.undo(), redo()         the last step of whichever tool, back or again. Gives the step: its part says where it was done
     Core.arrived(house, x)      an answer from a guest's own phone (live.js). It is no step, and it is written into every older version too: no Undo takes it back
     Core.told(t, said)          the number the venue was told (venue.js). No step either, and in every older version too
     Core.load(made, how)        another wedding, in all three. A step like any other. Only in the demo
     Core.on(f)                  f(why) after all of these, and after a change made in another window. why.before: the wedding as it was, for followed()
     Core.met(is, D, tells, known, unsaved, typed)    what somebody else has changed, out of the server's (net.js). No step either, and in every older and newer version too. unsaved: the presses that weren't on the server before it, and whether they are now. typed: the sums they typed for all of it (budgetedBy, in mend.js)
     Core.say(text, refused)     a few words beside Undo, for a while, in whichever tool is up. why.kind is "say" then, and nothing has changed. refused, without words: what they pressed can't be done, and why stands there for good (shut, in line.js)
   A step: { part, at, text, said, far, was, again, op, a, keep }. part: guests, money, seating or run. at: the screen it was done on. said: the whole sentence, when text is only what the step is called ("Orla and Tom at
   Rowan"). far: the sentence with the names in it, for the other parts, when text has none. keep: the old quarters, and only those that changed. when: when it was done. quiet: Money only looks at it, see look(). load, name, top: the wedding that was open before */
const KEEP = "signal-wedding-1", ASIDE = "signal-wedding-unread", SHAPE = 1, MOST = 200, KEPT = 40, ROOM = 1.6e6; // KEPT, ROOM: this many steps are saved, in this many letters. A browser has room for five million
/* A wedding that an older version saved, brought up to date. When W gets another shape: SHAPE goes up by one, and a line comes here from the old number that turns the old W into the new one. It runs on the steps too, so
   it has to do with whatever quarters are there. null from read(): it can't be read. Then the usual wedding opens, and what was saved is put aside under ASIDE, not lost */
const UP = {};
const Core = (() => {
  let W = null, name = "mara", back = [], fwd = [], top = { h: 0, p: 0 }, saved = null, mine = null, wire = null; // wire: net.js, in the app. top: the highest number a household and a person ever had. saved: null not tried, true kept in this browser, false can not be. mine: what this window put there last, or took from there
  /* the same things in both, in whatever order they were written down. Not asked about: rev, which counts the changes, ids, which goes on counting after Undo, and how the tables stand in the room: Seating lays an
     example's room out when it is opened for the first time, and that is no step */
  const equal = (a, b) => a === b || (!!a && !!b && typeof a === "object" && typeof b === "object" && Array.isArray(a) === Array.isArray(b) && [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => /^(rev|ids|[xywh]|shape|sides|rot)$/.test(k) || equal(a[k], b[k])));
  const seen = new Set(), me = crypto.getRandomValues(new Uint32Array(2)).join("-"), tell = (why) => seen.forEach((f) => f(why));
  const kept = (was, is) => Object.fromEntries(PARTS.filter((k) => was[k] !== is[k]).map((k) => [k, was[k]]));
  const now = (is) => { W = { ...is, rev: W.rev + 1 }; const { h, p } = W.people.ids; top = { h: Math.max(top.h, h), p: Math.max(top.p, p) }; };
  /* the wedding without what Money only looks at, and as it was before the last thing they did */
  const still = () => (back.at(-1)?.quiet ? settle({ ...W, ...back.at(-1).keep }) : W), before = () => { const h = back.findLast((h) => !h.quiet); return h ? settle({ ...still(), ...h.keep }) : null; };

  /* ---------- kept in this browser ---------- */
  const get = () => { try { return localStorage.getItem(KEEP); } catch { return null; } };
  const step = (h) => `{"keep":{${Object.keys(h.keep).map((k) => `"${k}":${text(h.keep[k])}`).join()}},${JSON.stringify({ ...h, keep: undefined }).slice(1)}`;
  const write = () => {
    if (wire?.over && get() !== mine) return; let left = ROOM; const l = (from) => { const o = []; for (const h of from.slice(-KEPT).reverse()) { const t = step(h); if ((left -= t.length) < 0) break; o.unshift(t); } return o; }, b = l(back), f = l(fwd), q = JSON.stringify;
    /* a browser with little room left keeps at least the wedding */
    for (const [x, y] of [[b, f], [b.slice(-8), []], [[], []]]) try { const t = `{"v":${SHAPE},"name":${q(name)},"S":{"rev":${W.rev},${FOUR.map((k) => `"${k}":${text(W[k])}`).join()}},"run":${text(W.run)},"top":${q(top)},"fwd":[${y}],"back":[${x}],"by":${q(me)}${wire ? `,"net":${wire.text(W)}` : ""}}`; localStorage.setItem(KEEP, t); mine = t; saved = true; return; } catch { saved = false; }
  };
  /* The run sheet is written beside the other four and not among them: a page from before it refuses a wedding with something in it that it doesn't know. When such a page has written since, nothing is said about the run sheet: then it is as it was here, or as the server has it */
  const FOUR = PARTS.filter((k) => k !== "run"), sheet = (r) => (r === undefined ? W?.run || wire && DOOR.first.W.run || Run.NONE : Run.faults(r).length ? Run.mended(r) : r);
  const save = (small = false, h = null, kind = "do") => { wire?.changed(small, h, kind); write(); }; // small: it was no step, so it can wait for the next one. h: the step, and kind: it was done, undone, or done again
  const obj = (o) => !!o && typeof o === "object" && !Array.isArray(o), SIGN = { day: (q) => Array.isArray(q.couple), people: (q) => Array.isArray(q.households) && obj(q.ids), money: (q) => Array.isArray(q.costs), room: (q) => Array.isArray(q.tables) && Array.isArray(q.freed), run: (q) => !Run.faults(q).length }, sound = (o) => obj(o) && Object.keys(o).every((k) => SIGN[k]) && Object.entries(o).every(([k, q]) => obj(q) && SIGN[k](q));
  /* a step that makes no sense, and all that are older: they stand on it */
  const steps = (l, up) => { const o = []; for (const h of (Array.isArray(l) ? l : []).reverse()) { if (!obj(h) || typeof h.text !== "string" || !Object.hasOwn(TITLE, h.part) || !obj(h.keep) || !Object.keys(h.keep).length || !up(h.keep)) break; o.unshift(h); } return o; };
  const read = (t = get()) => {
    try {
      const o = JSON.parse(t); if (!obj(o) || !(o.v <= SHAPE)) return null;
      const up = (w) => { for (let v = o.v; v < SHAPE; v++) UP[v](w); if (w.money && w.money.m !== 2) w.money = moneyIn(M.renew({ ...moneyOf({ ...o.S, ...w }) }), w.money.typed); return sound(omit(w, ["rev"])); };
      if (!obj(o.S)) return null; o.S.run = sheet(o.run); if (!up(o.S) || !PARTS.every((k) => o.S[k]) || !Number.isInteger(o.S.rev)) return null; const { h, p } = o.S.people.ids, S = settle(o.S); if (!wire && wrong(S).length) return null;
      return { S, name: typeof o.name === "string" ? o.name : "mara", back: steps(o.back, up), fwd: steps(o.fwd, up), top: { h: Math.max(h, +o.top?.h || 0), p: Math.max(p, +o.top?.p || 0) }, by: o.by, net: o.net };
    } catch { return null; }
  };
  const adopt = (o, other = false) => { W = o.S; ({ name, back, fwd, top } = o); wire?.adopt(o.net, W, other); };
  /* Two people, one wedding: what a second window changes is here at once, with all its steps, and can be undone from here. Not every browser passes the message on, so this window also looks for a newer one
     when they come back to it, and before it changes anything */
  const pull = (same = false, t = get()) => {
    if (!t || t === mine) return false; const o = read(t); if (!o || o.by === me) return false; const newer = same ? o.S.rev >= W.rev : o.S.rev > W.rev, how = wire ? wire.meets(o.net, newer) : newer; if (!how || how === "some") return !!how;
    mine = t; o.S.rev = Math.max(o.S.rev, W.rev); const was = W, h = o.back.at(-1), load = o.name !== name; adopt(o, true); tell({ kind: "other", part: h?.part || null, text: h?.said || h?.text || null, step: h, load, before: was }); return true;
  };
  addEventListener("storage", (e) => { if (e.key !== KEEP || !e.newValue || !W) return; pull(true); if (wire && e.newValue !== get()) pull(false, e.newValue); }); // two windows can write in the same moment, and then only one of them is what is kept
  for (const k of ["focus", "pageshow"]) addEventListener(k, () => W && pull());
  document.addEventListener("visibilitychange", () => { if (!document.hidden && W) pull(); });

  /* ---------- changing it ---------- */
  /* before a tool changes anything: is there a newer wedding in another window, and is something only being looked at in Money that has nothing to do with it. True when it was another window's */
  const fresh = (part) => { const newer = pull(); if (part !== "money") forget(); return newer; };
  /* A press that breaks a rule isn't done, whatever they do. They read so, and the console says which rule it was. quiet: nobody has pressed, Money only looks at something. In the demo only the console says it */
  const refused = (quiet, ...why) => { console.error(...why); if (wire && !quiet) tell({ kind: "say", text: "That couldn’t be saved, so it is as it was before." }); return null; }; // the words of the server for the same thing (src/server/wedding/tools/save.ts)
  const put = (part, next, how) => {
    if (wire && !wire.may()) return null; const N = { ...next }; for (const k of PARTS) N[k] = same(next[k], W[k]); const is = settle(N); if (!Object.keys(kept(W, is)).length) return null;
    const about = PARTS.filter((k) => is[k] !== N[k] || k === "room" && is.room !== W.room); let bad = wrong(is, about); if (bad.length && wire) { const had = wrong(W, about); bad = bad.filter((x) => !had.includes(x)); } /* it was so before they touched it */ if (bad.length) return refused(how.quiet, "refused a change that breaks something in another tool:", part, how.op || how.text, bad);
    const q = back.at(-1)?.quiet ? back.pop() : null, { join, joined: say, quiet, ...rest } = how, old = join && back.at(-1)?.join === join ? back.pop() : null; let was = q ? { ...W, ...q.keep } : W; if (old) was = { ...was, ...old.keep }; // what was only looked at is part of the first thing they do to it
    const s = { part, at: part, when: Date.now(), ...rest, ...(join && { join }), ...(quiet && { quiet }), keep: kept(was, is) }; if (old) { s.text = say(was); delete s.far; }
    back.push(s); if (back.length > MOST) back.shift(); if (!quiet) fwd = []; const had = W; now(is); save(false, s); tell({ kind: "do", part, op: s.op, a: s.a, text: how.said || how.text, step: s, before: had }); return s;
  };
  const note = (next) => { const N = { ...next }; for (const k of PARTS) N[k] = same(next[k], W[k]); if (!Object.keys(kept(W, N)).length) return false; W = N; save(true); return true; }; // the number stays: nothing was done
  /* what is only looked at goes away again */
  const forget = () => { if (!back.at(-1)?.quiet) return false; now(settle({ ...W, ...back.pop().keep })); save(); return true; };
  const go = (from, to, kind) => {
    if (pull()) return null; forget(); const h = from().pop(); if (!h) return null; if (wire && !h.load && empty(h)) return go(from, to, kind); const was = W; let is = { ...W, ...h.keep };
    if (is.room !== W.room && is.room.every !== W.room.every) is.room = { ...is.room, every: W.room.every }; // how much they want to see is no step
    if (is.room !== W.room && !is.room.house && !!is.room.passed !== !!W.room.passed && !W.room.house) { const { passed, ...r } = is.room; is.room = W.room.passed ? { ...r, passed: true } : r; } // nor is that they don't want a room of the venue's
    /* the old quarters, and then the same rules once more: a guest may have answered since */
    try { is = settle(is); let bad = wrong(is); if (bad.length && wire) { is = settle(mend(is, was)); const had = wrong(was); bad = wrong(is).filter((x) => !had.includes(x)); } if (bad.length) throw new Error(bad[0]); } catch (e) { from().length = 0; save(); return refused(false, "a step that can not be taken:", e.message); }
    const s = { ...h, ...(kind === "redo" && { when: Date.now() }), keep: h.load ? pick(W, PARTS) : kept(was, is), ...(h.load && { name, top }) }; to().push(s); if (h.load) ({ name, top } = h); now(is); save(false, h, kind); tell({ kind, part: h.part, op: h.op, text: h.text, step: s, load: !!h.load, before: was }); return h;
  };
  const load = (made, how) => { if (wire) return; /* in the app there is one wedding, and it is theirs: no sample ever takes its place */ fresh(null); back.push({ ...how, at: how.part, when: Date.now(), load: true, name, top, keep: pick(W, PARTS) }); if (back.length > MOST) back.shift(); name = made.name; top = { h: 0, p: 0 }; fwd = []; const was = W; now(Run.of(made.W)); save(); tell({ kind: "load", part: how.part, text: how.text, load: true, before: was }); };

  /* ---------- what somebody else did ----------
     is: the wedding with it. D: the same as steps (steps.js), for the versions that are kept: it goes into every one of them, the older and the newer, so Undo only ever takes back what was done here. known: what they knew when they
     did it (onto, in mend.js). Whoever has two chairs in one of them then keeps the new one. A step that nothing is left of goes: the other one has done the same, or has taken away what it was about. tells(was, is): what the tools are told */
  const LEFT = { money: (q) => asTyped({ money: q }).money, room: (q) => omit(q, ["offer", "mine", "did", "queue", "every", "freed"]) }, empty = (h) => Object.entries(h.keep).every(([k, q]) => { const f = LEFT[k] || ((q) => q); return q === W[k] || alike(f(q), f(W[k])); });
  const twice = (R) => { const l = R.tables.flatMap((t) => t.seats.filter(Boolean)); return new Set(l).size < l.length; }, typedAt = (W) => Math.max(0, ...W.money.costs.map((c) => +c.typed || 0)); // a price says after which change it was typed. The other one counts from another number
  /* A step that typed a whole sum: the budget, their own money, what somebody gives, or that they give nothing after all. When the server has put it together with what the other one did to that sum (unsaved has it, with true), then nobody here can say how much of
     what is different now is theirs. Half of the one and half of the other would be a sum that nobody has typed. So it is as it stands now, and nothing is left of the step. For the steps before it, what is new is then what has become of the wedding as
     it was before that step. So it is too with a step that they could do again, when the other one has typed that sum since (typed, as in budgetedBy). When the page is opened again, nobody says what was typed (typed is null): then every sum that is another one now counts as typed */
  const WHOLE = { setBudget: false, weGive: false, gives: true, unhelp: true }, theirs = (h, m, n, unsaved, typed) => {
    if (!h.keep.money || m === n || !typed && unsaved?.get(h.press) === false) return false; const id = h.a?.[0], mine = unsaved?.get(h.press) === true, said = (...l) => !typed || l.some((t) => typed.includes(t));
    if (h.op === "hereIs") { const here = (m) => (m.people.find((p) => p.id === id)?.gifts || []).reduce((n, g) => n + (g.on ? g.amount : 0), 0); return said(`here ${id}`) && here(m) !== here(n); }
    if (!(h.op in WHOLE)) return false; const x = budgeted(m, n).l[0]; if (!x) return false;
    if (!WHOLE[h.op]) return (mine || said("budget", "own")) && !!(x.own || x.none); if (x.gives?.[id]) return mine || said(id);
    const low = (t) => t.trim().toLowerCase(), name = [h.keep.money, m].flatMap((q) => q.people).find((p) => p.id === id)?.name; return !!name && Object.keys(x.gives || {}).some((g) => low(x.names[g]) === low(name)); // whoever was taken off and written down again has another id
  };
  const met = (is, D, tells, known, unsaved, typed = []) => {
    const news = (k, l, known) => once((q) => { if (!l.length) return q; return upon(k === "money" ? asTyped({ day: is.day, money: q }) : { day: is.day, [k]: q }, l, known, is)[k]; }), since = (m, n, typed) => { const f = knownIn({ money: m }); return news("money", diff(asTyped({ money: m }), asTyped({ money: n })), (part, id) => (id === "budget" ? budgetedBy(m, n, typed) : f(part, id))); };
    const into = Object.fromEntries(PARTS.map((k) => [k, news(k, D.filter(([p]) => p[0] === k), known)])), all = (o, money = into.money) => Object.fromEntries(Object.entries(o).map(([k, q]) => [k, (k === "money" ? money : into[k])(q)]));
    const was = W, q = back.at(-1)?.quiet ? back.at(-1) : null, old = Object.fromEntries(PARTS.map((k) => [k, alike(is[k], W[k]) ? W[k] : is[k]])), here = q ? settle({ ...old, ...all(pick(W, Object.keys(q.keep))) }) : old; // what they are only looking at stays there
    const near = (typed || []).filter((t) => t.startsWith("here "));
    for (const l of [back, fwd]) { let a = was, b = here, money, last = l === fwd || !typed?.length; for (let i = l.length - 1; i >= 0 && !l[i].load; i--) { const h = l[i], k = Object.keys(h.keep), sums = h !== q && !!h.keep.money, gone = sums && theirs(h, a.money, b.money, unsaved, l === fwd || !typed ? typed : []) ? b.money : null; if (sums && !last && !unsaved?.has(h.press)) { last = true; money = since(a.money, b.money, typed); } /* they typed it after this step was saved, so theirs is the last word. A step that wasn't saved yet came after it */
      else if (sums && !last && near.length) money = since(a.money, b.money, h.op in WHOLE ? near : []); /* but typing the whole of a sum says nothing about how much of it is here */ a = { ...a, ...h.keep }; b = { ...b, ...(h === q ? pick(old, k) : all(h.keep, money)), ...(gone && { money: gone }) }; if (gone) money = since(a.money, gone); if (twice(b.room)) b = mend(b, a); l[i] = { ...h, keep: pick(b, k) }; } }
    W = { ...W, rev: Math.max(W.rev, typedAt(here)) }; now(here); if (!q) for (const l of [back, fwd]) while (l.length && !l.at(-1).load && empty(l.at(-1))) l.pop();
    const why = tells?.(was, W); if (why) tell({ kind: "other", part: null, text: null, ...why, before: was });
  };
  const say = (text, refused = false) => tell({ kind: "say", text, refused });

  /* ---------- an answer from a phone ----------
     It belongs to the person and not to the invitation: they may have had an invitation of their own since, or not yet, in one version or another. Somebody who is off the list just then has it as well, for when they are put
     back. Gives the sentence for it, "" when it is in and there is nothing to say, and null when there is nobody it could be from */
  const FROM = ["answers", "diets", "allergies", "needs", "names"];
  const arrived = (hid, x) => {
    pull(); const ids = new Set(FROM.flatMap((k) => Object.keys(x[k] || {}))), done = new Map(); let there = false, said = null, apart = null;
    const send = (S, h, noted) => { const a = Object.fromEntries(FROM.map((k) => [k, pick(x[k] || {}, h.people.map((p) => p.id))])); return G.CHANGE.send(S, h.id, { ...a, ...(noted && "note" in x && { note: x.note }) }); };
    const into = (people, day) => {
      if (done.has(people)) return done.get(people); const his = (h) => h.people.some((p) => ids.has(p.id)), S = guestsOf({ rev: 0, day, people }), hit = (h) => his(h) || h.id === hid && "note" in x; let news = [];
      S.households = S.households.map((h) => hit(h) ? JSON.parse(JSON.stringify(h)) : h); const l = S.households.filter(hit), to = l.find((h) => h.id === hid) || l[0]; for (const h of l) { there = true; const old = JSON.stringify(h), t = send(S, h, h === to); if (t) news.push({ t, ...far(t, () => G.cameIn(JSON.parse(old), h)) }); }
      S.off = S.off.map((o) => { if (!his(o.h)) return o; there = true; const h = JSON.parse(JSON.stringify(o.h)); return send({ ...S, households: [h] }, h, false) ? { ...o, h } : o; });
      let r = people; if (news.length || S.off.some((o, i) => o !== people.off[i])) { const bad = G.faults(S); if (bad.length) console.error("refused an answer that breaks a rule:", bad); else r = peopleIn(S); } if (r === people) news = []; done.set(people, r); if (people === W.people) { said = news.map((x) => x.t).join(" ") || null; apart = news.map((x) => x.far || x.t).join(" "); } return r;
    };
    const is = into(W.people, W.day), older = (l) => { let day = W.day; for (let i = l.length - 1; i >= 0 && !l[i].load; i--) { day = l[i].keep.day || day; const o = l[i].keep.people, n = o && into(o, day); if (n && n !== o) l[i] = { ...l[i], keep: { ...l[i].keep, people: n } }; } }; older(back); older(fwd);
    if (![...done].some(([a, b]) => a !== b)) return there ? "" : null; const was = W; now(settle({ ...W, people: is })); save(); if (said) tell({ kind: "other", part: "guests", op: "send", a: [hid, x], text: said, far: apart, before: was }); return said || "";
  };
  /* ---------- the number the venue has ----------
     It has been told, and nothing takes that back there. So this is no step either: it is in every older version of the list too, and whoever isn't on the list in one of them isn't in its number there. t: what is kept of it (Venue.written), said: the sentence */
  const told = (t, said) => {
    const into = once((people) => { const on = new Set(people.households.flatMap((h) => h.people.map((p) => p.id))), ids = t.ids.filter((id) => on.has(id)); return { ...people, told: { ...t, ids, food: pick(t.food, ids.filter((id) => t.food[id])) } }; });
    for (const l of [back, fwd]) for (let i = l.length - 1; i >= 0 && !l[i].load; i--) if (l[i].keep.people) l[i] = { ...l[i], keep: { ...l[i].keep, people: into(l[i].keep.people) } };
    const was = W; now(settle({ ...W, people: into(W.people) })); save(false, { part: "seating", text: said }); tell({ kind: "other", part: "seating", op: "told", text: said, before: was });
  };
  return {
    get W() { return W; }, get name() { return name; }, get saved() { return wire ? !this.late : saved; }, net: null, late: false, links: null, me: null, /* me: which of the couple is looking, 0 or 1, and null when nobody can say for sure. net: net.js, in the app. late: something isn't on the server yet, although it should be. links: each family's own, from the server */ get own() { return get() === mine; }, /* what is kept in this browser is what this window put there */ get there() { try { return JSON.parse(get()).net; } catch { return null; } }, /* and what the server hasn't got of it */ get back() { return back; }, get fwd() { return fwd; }, get top() { return top; }, get still() { return still(); }, get before() { return before(); },
    put, refused, note, fresh, pull, forget, load, arrived, told, met, say, write, wire: (x) => { wire = x; }, drop: () => { back = []; fwd = []; }, asNew: () => !wire && (!back.length || !!back.at(-1).load) && equal(made(name).W, W), /* nothing has been done in it yet, or all of it was taken back */ kept: () => !!read(), undo: () => go(() => back, () => fwd, "undo"), redo: () => go(() => fwd, () => back, "redo"), on: (f) => { seen.add(f); return () => seen.delete(f); },
    /* w: the wedding the address asks for, own: the samples only the asking tool has. Without w it is the one that was saved here, and without that Mara and Finn's. The first tool that starts opens it, for all three.
       A wedding from the address goes on counting from the saved one, or that older one would look like the newer and take its place. It is only saved once something in it has changed */
    start: (w, own) => {
      if (W) return; const t = get(), o = read(); mine = t; if (!o && t) try { localStorage.setItem(ASIDE, t); } catch {}
      if (wire) { name = "yours"; W = Run.of({ ...DOOR.first.W, rev: typedAt(DOOR.first.W) }); if (o?.net) adopt({ ...o, name }); return wire.start(!!o?.net); }
      if (o && !w) { adopt(o); saved = true; return; }
      const m = made(w || "mara", own); name = m.name; W = { ...m.W, rev: o ? o.S.rev : 0 }; const { h, p } = W.people.ids; top = { h, p }; if (!w) save();
    },
  };
})();
/* another wedding, picked in one of the tools, for all three. The one that is open already starts again */
const open = (w, part, own) => { const m = made(w, own); Core.load(m, { part, text: m.name === Core.name ? "You started again." : "You opened another wedding." }); };
