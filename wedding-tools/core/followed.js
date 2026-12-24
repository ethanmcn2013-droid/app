/* === followed ===
   What a change means to each of the three tools.
     followed(was, is, part, { by, many })    was, is: the wedding before it and after it. part: the tool that asks. by: the one it was done in, null for an answer from a phone. Gives { also, touched }
       also      what followed from it there, to stand behind the sentence that says what was done. Guests hears about chairs, Money what something costs now, Seating about chairs and meals. One sentence, two when two things
                 happened, null when nothing did. The part it was done in has said the rest already: Money hears nothing about its own prices, and Seating nothing about its own chairs. No amount ever leaves Money
       touched   what is different on that tool's screen now, by its id: households in Guests ("us" is the couple's own card), costs in Money, tables and people in Seating
     many: several changes at once, so there is no sentence in front that says who "they" are
   It is worked out when somebody asks, from the two weddings, and kept nowhere. So it is the same for Undo, Redo, an answer from a phone and what another window did, and it is still right when the page was loaded again */
const followed = (() => {
  const NOTHING = { also: null, touched: [] }, t = JSON.stringify;
  const say = (l) => l.filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase() + s.slice(1) + ".").join(" ") || null, less = (n) => (n < 0 ? "less" : "more");
  const sitting = (room) => new Map(room.tables.flatMap((t) => t.seats.flatMap((id, i) => (id ? [[id, { id, t, i }]] : [])))); // person -> { id, t: the table, i: the chair }

  /* next to each other, with nothing between them. A long table has two sides */
  const beside = (x, y) => { if (!x || x.t !== y?.t) return false; const { shape, sides, cap } = x.t, side = shape === "long" && sides === 2 ? Math.ceil(cap / 2) : cap, d = Math.abs(x.i - y.i); return d === 1 && Math.floor(x.i / side) === Math.floor(y.i / side) || shape === "round" && d === cap - 1; };
  /* who is kept apart now and wasn't, or was and isn't any more */
  const apart = (was, is) => { const [a, b] = [was, is].map((W) => W.people.apart), but = (l, o) => l.filter((x) => !o.some((y) => t(y) === t(x))); return a === b ? [] : [...but(b, a), ...but(a, b)]; };

  /* ---------- who came, who went, who said yes, and what that did to the chairs ----------
     up: their chair is free now, and nobody else has it by now.  again: they have the one back that was theirs.  got: it was in pencil until now.  needs: coming, without one.  full: the table of a family that one more has joined, when it has no chair left.  near: two who are to be kept apart from now on, and sit side by side */
  const moves = (was, is) => {
    const a = mayCome(was.people), b = mayCome(is.people), from = sitting(was.room), to = sitting(is.room), theirs = new Set(was.room.freed.map((x) => x.id)), begun = [...to.keys()].some((id) => !PAIR.includes(id)); // before anybody has a chair everybody needs one, and that is no news
    const yes = (m, id) => m.get(id)?.p.reply === "yes", all = [...new Set([...a.keys(), ...b.keys()])].filter((id) => a.has(id) !== b.has(id) || yes(a, id) !== yes(b, id)), m = { a, b, to, all, up: [], again: [], got: [], needs: [], full: null, near: null };
    for (const id of all) {
      const x = to.get(id), more = !a.has(id); if (!b.has(id)) { const o = from.get(id), t = o && is.room.tables.find((t) => t.id === o.t.id); if (t?.seats[o.i] === null) m.up.push({ ...o, t }); continue; }
      if (x) { if (more && theirs.has(id)) m.again.push(x); else if (yes(b, id)) m.got.push(x); continue; } if (!begun) continue;
      if (yes(b, id)) m.needs.push({ id }); if (more) { const home = [...new Set(b.get(id).h.people.map((p) => to.get(p.id)?.t).filter(Boolean))]; if (home.length === 1 && home[0].seats.every(Boolean)) m.full = home[0]; }
    }
    m.near = apart(was, is).find((l) => is.people.apart.includes(l) && beside(to.get(l[0]), to.get(l[1]))); return m;
  };
  /* The same in words. name, table: how somebody, and a table, is called there. "They" is everybody the sentence in front was about. Somebody on their own is called by name, because nobody has written down whether it is a he or a she */
  const words = (m, name, table, many) => {
    const at = (l) => [...new Set(l.map((x) => x.t))].map((t) => (t.name === "Top table" ? "the top table" : table(t.name))), there = (l) => (at(l).length === 1 ? ` at ${at(l)[0]}` : ""), n = m.up.length, free = at(m.up);
    const who = (l) => (!many && l.length > 1 && l.length === m.all.length ? "they" : l.length < 3 ? G.list(l.map((x) => name(x.id))) : `${l.length} guests`), one = (l, a, b) => (l.length ? `${who(l)} ${l.length === 1 ? a : b}` : "");
    return {
      free: !n ? "" : n === 1 ? `a chair${there(m.up)} is free` : free.length === 1 ? `${n} chairs${there(m.up)} are free` : `${n} chairs are free${free.length < 4 ? `, at ${G.list(free)}` : ""}`,
      again: one(m.again, `has a chair${there(m.again)} again`, `have their chairs${there(m.again)} again`), got: one(m.got, `has a chair${there(m.got)}`, `have chairs${there(m.got)}`), needs: one(m.needs, "needs a chair", "need chairs"),
      full: m.full ? `${at([{ t: m.full }])[0]} is full` : "", near: m.near ? `${many ? G.list(m.near.map(name)) : "they"} are side by side at ${at([m.to.get(m.near[0])])[0]}` : "",
    };
  };

  /* what every cost is now and was before. Where somebody has just said something, in Guests or while seating, and nothing else followed from it, the cost that moved with it is named there and leads to Money. No amount goes along */
  const priced = (was, is) => {
    const [a, b] = [was, is].map((W) => ({ guests: { ...heads(W), ...W.money.guests }, costs: W.money.costs })), off = [], touched = [];
    for (const c of b.costs) { const o = a.costs.find((x) => x.id === c.id), n = o ? M.priceOf(b, c) - M.priceOf(a, o) : 0; if (n) off.push({ name: c.name, n }); if (n || o !== c && t(o) !== t(c)) touched.push(c.id); }
    return { b, off, touched, sum: off.reduce((n, x) => n + x.n, 0) };
  };
  const costly = (was, is) => { const { off, sum } = priced(was, is); return off.length === 1 ? say([`${off[0].name} costs ${less(sum)} now`]) : off.length && sum ? `${off.length} costs are ${sum < 0 ? "lower" : "higher"} now.` : null; };

  const guests = (was, is, by, many) => {
    if (was.people === is.people && was.day === is.day) return NOTHING; const m = moves(was, is), old = new Map(was.people.households.map((h) => [h.id, t(h)]));
    const w = words(m, (id) => { const { h, p } = m.b.get(id); return G.typed(G.called(h, p)); }, G.typed, many), us = (W) => t([W.day.couple, W.people.us]), two = new Set(apart(was, is).flat());
    const also = say([w.free, w.full || w.needs, w.again, !w.free && w.got /* one can come and one can't: the chair that is free is what is new */, w.near]);
    return { also, cost: !also && by === "guests" ? costly(was, is) : null, touched: [...(us(was) === us(is) ? [] : ["us"]), ...is.people.households.filter((h) => old.get(h.id) !== t(h) || h.people.some((p) => two.has(p.id))).map((h) => h.id)] };
  };

  /* Somebody said yes and no price has moved: they were counted all along, and that is what one would wonder */
  const counted = (was, is, { b }, many) => {
    if (was.people === is.people || is.people.told?.final) return ""; const c = b.costs.filter((x) => x.head), had = mayCome(was.people), l = [...mayCome(is.people)].filter(([id, { p }]) => p.reply === "yes" && had.has(id) && had.get(id).p.reply !== "yes").map(([, { h, p }]) => G.called(h, p));
    return c.length !== 1 || !l.length || l.length > 1 && many ? "" : `${c[0].name} already counts ${l.length > 1 ? "them" : G.typed(l[0])}`;
  };

  const money = (was, is, by, many) => {
    const eu = (n) => M.fmt(Math.abs(n), is.day.cur), p = priced(was, is), { off, touched, sum } = p, also = !off.length ? counted(was, is, p, many) : off.length < 3 ? off.map((x) => `${x.name} is ${eu(x.n)} ${less(x.n)}`).join(", and ") : sum && `${off.length} costs are ${eu(sum)} ${less(sum)} together`;
    return { also: by === "money" ? null : say([also]), touched };
  };

  const seating = (was, is, by, many) => {
    if (was.people === is.people && was.day === is.day) return NOTHING; /* only its own chairs are other ones */ const m = moves(was, is), { a, b } = m, [v, n] = [was, is].map(seats), w = words(m, (id) => n.P[id].n, (t) => t, many);
    /* the kitchen cooks for everybody who may come */
    const kids = (l) => [...l.values()].filter(({ p }) => p.child).length, d = b.size - a.size, k = d ? 0 : kids(b) - kids(a), meals = (n, one, more) => (Math.abs(n) === 1 ? `there is one ${less(n)} ${one}` : `there are ${Math.abs(n)} ${n < 0 ? "fewer" : "more"} ${more}`), meal = d ? meals(d, "meal", "meals") : k ? meals(k, "child's meal", "children's meals") : "";
    const eats = (o, p) => ["diet", "allergy"].some((k) => p[k] && p[k] !== o[k]), food = [...b].some(([id, { p }]) => a.has(id) && eats(a.get(id).p, p)) || is.people.us.some((p, i) => eats(was.people.us[i], p));
    const told = is.people.told;
    const chair = w.free || w.again || w.needs || w.full, also = [
      [chair || meal || (many ? "" : w.got) /* a yes, and their chairs were there in pencil: where they sit */, chair && chair === w.needs && w.full].filter(Boolean).join(", and "), w.free && (w.again || w.needs), food && "it is on the kitchen list", w.near,
      told?.final && t(told) !== t(was.people.told) && `the kitchen list says ${told.adults + told.children}`];
    const others = Object.keys(n.P).filter((id) => t(v.P[id]) !== t(n.P[id]) || a.get(id)?.h.id !== b.get(id)?.h.id);
    return { also: by === "seating" ? null : say(also), cost: by === "seating" ? costly(was, is) : null, touched: [...new Set([...m.up.map((x) => x.t.id), ...others, ...apart(was, is).flat().filter((id) => n.P[id])])] };
  };

  const OF = { guests, money, seating };
  return (was, is, part, { by = null, many = false } = {}) => (was === is ? NOTHING : OF[part](was, is, by, many));
})();
