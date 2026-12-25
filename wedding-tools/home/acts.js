/* === acts ===
   What a press on Home does. Money changes as if it had been pressed in Money: the same change, the same step, the same Undo. A task is ticked on the board, and the board is told after it stands here already, so that the page answers at once.
     ACTS.run(op)     op as the view gives it (model.js): ["tick", task], ["pay", cost, payment], ["pick", cost, offer, task or null], ["book", cost, task or null]. Gives { said, thing }, or { refused } with why not
     ACTS.undo()      takes the last thing back, whichever it was. { said, thing }, { refused } when it has been changed since, and null when there is nothing
     ACTS.last        { said, thing } for as long as it can be taken back, else null.      said: "The band is booked", without a full stop
     ACTS.date(iso)   the day of the wedding. A promise of { said } or { refused }
     ACTS.on(f)       f({ said, thing, undone, refused }) after every change, from here or from the other one of the two. When nobody here did it, all of these are empty */
const ACTS = (() => {
  const { money: M } = CORE.rules, Core = CORE.core, LOST = "That couldn’t be saved, so it is as it was before", MOVED = "It has been changed since, so it stays as it is";
  const Money = CORE.money({ CHANGE: M.CHANGE, faults: M.faults, WEDDINGS: M.WEDDINGS, document, listen: addEventListener });
  const seen = new Set(), tell = (x = {}) => seen.forEach((f) => f(x)), view = () => HomeModel.of(Core.W, Core.home);
  let last = null; const onWay = new Map(); // onWay: tasks as they were put here, for as long as the board hasn't said yes. Newer ones from the server don't know that yet

  /* ---------- the board ---------- */
  const task = (id) => Core.home.tasks.find((t) => t.id === id), lay = () => { if (onWay.size) Core.home.tasks = Core.home.tasks.map((t) => (onWay.has(t.id) ? { ...t, ...onWay.get(t.id) } : t)); };
  const put = (id, is, was, send) => {
    const mark = { ...is }; onWay.set(id, mark); lay();
    const over = (ok) => { if (onWay.get(id) !== mark) return; /* pressed again since */ onWay.delete(id); if (ok) return; if (last?.task === id) last = null; Core.home.tasks = Core.home.tasks.map((t) => (t.id === id ? { ...t, ...was } : t)); tell({ refused: LOST }); };
    Promise.resolve().then(send).then((ok) => over(ok !== false), () => over(false));
  };
  const as = ({ column, done, finished }) => ({ column, done, finished }), tick = (t) => put(t.id, { column: Core.home.columns.find((c) => c.done)?.key ?? t.column, done: true, finished: Core.W.day.today }, as(t), () => Core.home.tick(t.id));

  /* ---------- in words ---------- */
  /* "The car is booked", "Hair and make-up is booked", "The flowers are booked". What it is called is what the picture calls it */
  const booked = (name, c) => { if (!name) return `${c.name}: that is settled`; if (/^Dinner/.test(name)) return "Dinner is booked"; const own = /^(Hair|The |Make)/.test(name) || (name === c.name.trim() && !/^(Cake|Flowers|Ceremony|Band|Car|Photographer|Drinks|Video|DJ|Rooms|Coach|Invitations|Gifts)$/.test(name)); return `${own ? name : `The ${/^[A-Z]{2}/.test(name) ? name : name[0].toLowerCase() + name.slice(1)}`} ${/[^s]s$/.test(name) ? "are" : "is"} booked`; };
  const SAID = [[/^(?:book|reserve|hire) /i, "booked"], [/^(?:choose|decide on|pick(?! up)) /i, "chosen"], [/^(?:send|post) /i, "sent"], [/^(?:write|draft) /i, "written"], [/^order (?!of)/i, "ordered"], [/^pay /i, "paid"], [/^read /i, "done"]];
  /* "The menu is done", "The photographer is booked". Only when what it is about can stand in front of the verb, else "Done: find two bakers" */
  const saidOf = (t) => { const x = SAID.find(([r]) => r.test(t.title)), it = x && t.title.replace(x[0], ""); if (x && /^(the|our|a|an) \S/i.test(it) && it.length < 40 && !/,| with | from | for /.test(it)) return `${it[0].toUpperCase()}${it.slice(1)} ${/\band\b|[^s]s$/i.test(it) ? "are" : "is"} ${x[1]}`; const s = t.title.trim(); return `${t.repeats ? "Done for now" : "Done"}: ${s.length > 50 ? `${s.slice(0, 48).trimEnd()}…` : s}`; };
  const eu = (n) => M.fmt(n, Core.W.day.cur), same = (a, b) => !!a && !!b && a.join() === b.join();
  const thingOf = (op) => { const v = view(), n = v.next; return (n && (same(n.do?.op, op) || n.choices?.some((c) => same(c.op, op))) ? n.thing : null) || v.things.find((t) => same(t.do?.op, op) || t.choices?.some((c) => same(c.op, op)))?.id || null; };

  /* ---------- the presses ---------- */
  const step = () => Core.back.findLast((h) => !h.quiet), stands = () => { if (!last) return false; const h = last.step && step(); return (!last.step || !!h && h.when === last.step.when && h.op === last.step.op) && (!last.task || !!task(last.task)?.done); };
  const DO = {
    pay: (cid, pid) => { const x = M.duePays(Money.S).find((x) => x.p.id === pid); if (!x) return "That is paid already"; return Money.change("payNow", pid) ? { said: `${eu(x.amount)} ${x.c.who ? `to ${x.c.who}` : `for ${x.c.name}`} is paid` } : null; },
    pick: (cid, qid) => { const q = Money.S.costs.find((c) => c.id === cid)?.quotes.find((q) => q.id === qid); return q && Money.change("pick", cid, qid) ? { said: `${q.who} it is` } : null; },
    /* the price they had in mind stands now, and is no guess any more: what "about" does in Money when it is taken off */
    book: (cid, tid, name) => { const c = Money.S.costs.find((c) => c.id === cid); return c && Money.change("price", cid, M.priceOf(Money.S, c), false) ? { said: booked(name, c) } : null; },
  };
  const run = ([what, ...a]) => {
    if (what === "tick") { const t = task(a[0]), thing = thingOf([what, ...a]); if (!t) return { refused: "That isn’t on the board any more" }; if (t.done) return { refused: "That is done already" }; const said = saidOf(t); tick(t); /* one that comes again has another day then: that can't be taken back in one press */ last = t.repeats ? null : { said, thing, task: t.id, was: as(t) }; tell({ said, thing }); return { said, thing }; }
    const thing = thingOf([what, ...a]), tid = what === "pay" ? null : a.at(-1), had = step(), r = DO[what](a[0], a[1], view().things.find((t) => t.id === thing)?.name); if (!r) return { refused: LOST }; if (typeof r === "string") return { refused: r };
    const t = tid && task(tid), h = step(); if (t && !t.done) tick(t); last = { said: r.said, thing, step: h !== had ? h : null, ...(t && !t.done && { task: tid, was: as(t) }) }; tell({ said: r.said, thing }); return { said: r.said, thing };
  };
  const undo = () => {
    if (!last) return null; const l = last; if (!stands()) { last = null; return { refused: MOVED }; } last = null;
    if (l.step && !Core.undo()) return { refused: MOVED }; // somebody has a newer one, or it breaks a rule by now: the core has said so
    if (l.task) { const t = task(l.task), is = as(t); put(l.task, l.was, is, () => Core.home.untick(l.task, l.was.column)); } const r = { said: l.said, thing: l.thing, undone: true }; tell(r); return r;
  };
  const date = async (iso) => { let r; try { r = await Core.home.date(iso); } catch { r = false; } if (r === true) { const d = new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).replace(",", ""); tell({ said: `${d} it is` }); return { said: `${d} it is` }; } return { refused: typeof r === "string" ? r : LOST }; };

  Core.on((why) => { if (!why.step?.quiet) tell(); }); Core.home?.on?.(() => { lay(); tell(); });
  return { run, undo, date, get last() { return stands() ? { said: last.said, thing: last.thing } : null; }, on: (f) => { seen.add(f); return () => seen.delete(f); } };
})();
