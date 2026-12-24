/* === mend ===
   One wedding out of what two people did at the same moment, or out of rows that an older screen wrote.
     take(W, steps, was)   the steps on this wedding, whoever changed it in between: settled, and whole. settled and whole it is without mending when nobody did
     onto(W, steps, was)   the same steps, for a wedding that has moved on since they were made. Whoever is moved, put back or taken off the list comes as a whole, and somebody else may have typed something about them in
                       the meantime: so only what was changed by whoever moved them goes into the one that is here now. And what is new, but here already, stays as it is
                       was(part, id): what they knew of this one when they did it, or undefined. knownIn(W) says that for a whole wedding, and knownOf(steps, was) are the few of them these steps are about
     paidUp(W, steps)  no price below what has been paid, for the costs these steps are about: one of them can have paid while the other one lowered it.
                       A price for each guest is another thing: it goes with the list, and what stands beside it as amount is from before, and nobody looks at it
     mend(W, was)      a wedding put right where two changes don't go together. One that is right comes back as the same object. What somebody typed stays, unless it can't be true any more
                       was: how it stood before the newest changes. Somebody who is in two places now stays in the one that is new: the newest press counts
     asTyped(W)        without what the count made of the bills (typed, in wedding.js). Steps are only ever about this one: the count makes the bills anew on whatever comes out
   Nothing in here knows about a screen, a row or the way there */
const asTyped = (W) => { const { typed, ...m } = W.money; return typed ? { ...W, money: { ...m, costs: m.costs.map((c) => typed[c.id] || c) } } : W; };
/* What a step is about was taken off the list by somebody else, or put with another household. It is kept in off and in gone, just as it was: so what was typed goes into that copy, and is there when it is put back */
const elsewhere = (W, [part, list, id, ...on]) => {
  if (!on.length) return null; const last = (l, f) => { for (let i = l.length - 1; i >= 0; i--) if (f(l[i])) return i; return -1; };
  if (part === "money" && list === "costs") { const i = last(W.money.gone || [], (g) => g.c.id === id); return i < 0 ? null : ["money", "gone", i, "c", ...on]; } if (part !== "people" || list !== "households") return null;
  const { households, off } = W.people, pid = on[0] === "people" && on.length > 2 ? on[1] : null, h = pid && households.find((h) => h.people.some((p) => p.id === pid)); if (h) return h.id === id ? null : ["people", "households", h.id, ...on];
  const i = last(off, ({ h }) => (pid ? h.people.some((p) => p.id === pid) : h.id === id)); return i < 0 || !pid && households.some((h) => h.id === id) ? null : ["people", "off", i, "h", ...on];
};
const { onto, knownIn, knownOf } = (() => {
  const box = (x) => x !== null && typeof x === "object", named = (x) => box(x) && !Array.isArray(x) && typeof x.id === "string", kept = (o, n) => (Object.keys(o).every((k) => n[k] === o[k]) ? o : n);
  /* everything in a quarter that has an id. In the room that can be a table, or somebody whose chair came free: so only in the other two */
  const things = once((q) => { const out = new Map(), go = (x) => { if (named(x) && !out.has(x.id)) out.set(x.id, x); if (box(x)) for (const k in x) go(x[k]); }; go(q); return out; }), plain = once((money) => asTyped({ money }).money);
  const knownIn = (W) => (part, id) => { const q = part === "people" ? W.people : part === "money" && W.money && plain(W.money); return q ? things(q).get(id) : undefined; };
  const knownOf = (steps, was) => { const out = new Map(), go = (part, v) => { if (!box(v)) return; const x = named(v) && was(part, v.id); if (x) out.set(v.id, x); else for (const k in v) go(part, v[k]); }; for (const [[part], v] of steps) go(part, v); return [...out.values()]; };
  const onto = (W, steps, was = () => undefined) => {
    const here = knownIn(W), at = (path) => path.reduce((x, k) => (Array.isArray(x) ? x.find((y) => y?.id === k) : x?.[k]), W);
    const carry = (part, v) => {
      if (!box(v)) return v; if (Array.isArray(v)) return kept(v, v.map((x) => carry(part, x))); const old = named(v) && was(part, v.id), is = old && here(part, v.id);
      return is ? (alike(is, old) ? v : apply({ x: is }, diff({ x: old }, { x: v })).x) : kept(v, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, carry(part, x)])));
    };
    return steps.flatMap((step) => { const [path, v] = step; if (!box(v)) return [step]; if (named(v) && path.at(-1) === v.id && !was(path[0], v.id) && at(path)) return []; const n = carry(path[0], v); return [n === v ? step : [path, n]]; });
  };
  return { onto, knownIn, knownOf };
})();
const paidUp = (W, steps) => { const about = new Set(steps.flatMap(([p]) => (p[0] === "money" && p[1] === "costs" && (p.length < 4 || p[3] === "amount" || p[3] === "pays") ? [p[2]] : []))), costs = W.money.costs.map((c) => { const paid = about.has(c.id) && c.state === "agreed" && !c.open && !c.head && c.amount != null ? M.paidOut(c) : 0; return paid > c.amount ? { ...c, amount: paid } : c; }); return costs.every((c, i) => c === W.money.costs[i]) ? W : { ...W, money: { ...W.money, costs } }; };
const take = (W, steps, was) => { const old = asTyped(W), is = paidUp(apply(old, onto(old, steps, was), elsewhere), steps); try { const N = settle(is); if (!wrong(N).length) return N; } catch { /* then it needs mending as well */ } return settle(mend(is, old)); };

const mend = (() => {
  const { clean, isDate, partnerOf, householdName } = G, FOODS = ["vegetarian", "vegan", "pescatarian", "halal"], sum = (l, f) => l.reduce((n, x) => n + f(x), 0), words = (t, most) => (typeof t === "string" && clean(t, most)) || null;
  const only = () => { const seen = new Set(); return (k) => !seen.has(k) && !!seen.add(k); };
  /* everybody in one place: in the newest one. places: [[id, place], ...], old: the places from before */
  const newest = (places, old) => { const at = new Map(); for (const [id, k] of places) if (!at.has(id) || !old.has(k)) at.set(id, k); return at; };

  /* ---------- the people ---------- */
  const people = (W, was) => {
    const P = copy(W.people), today = W.day.today, upTo = (d) => (!isDate(d) ? null : d > today ? today : d), all = (P) => P.households.flatMap((h) => h.people.map((p) => [p.id, h.id + " " + p.id])), at = newest(all(P), new Set(was ? all(was.people).map((x) => x[1]) : []));
    for (const h of P.households) h.people = h.people.filter((p) => at.get(p.id) === h.id + " " + p.id); P.households = P.households.filter((h) => h.people.length);
    for (const h of P.households) {
      const l = h.people, by = (id) => l.find((p) => p.id === id), here = (id) => !!by(id);
      for (const p of l) { p.first = clean(p.first, 60); p.last = clean(p.last, 60); if (!p.first && p.last) { p.first = p.last; p.last = ""; } if (p.plusOf && p.first === "" && p.last) p.last = ""; }
      /* whose guest somebody is */
      for (const p of l) { const x = by(p.plusOf); if (p.plusOf && (!x || x === p || x.plusOf || x.child)) p.plusOf = null; }
      for (const p of l) if (p.plusOf && !p.child && l.find((x) => x.plusOf === p.plusOf && !x.child) !== p) p.plusOf = null;
      for (const p of l) if (!p.first && !p.plusOf) { const x = l.filter((x) => x !== p && x.first && !x.plusOf && !x.child && (p.child || !l.some((y) => y.plusOf === x.id && !y.child))).sort((a, b) => !!a.pair - !!b.pair)[0]; if (x) p.plusOf = x.id; else p.first = p.child ? "Child" : "Guest"; }
      h.name = clean(h.name, 120) || householdName(l); for (const k of ["group", "note", "ours", "email", "phone", "address"]) h[k] = words(h[k], 1000);
      /* when they were asked, and what for */
      h.sent = upTo(h.sent); if (h.sent) { h.sentFor ||= h.invited; h.again = h.again.map(upTo).filter((d) => d && d >= h.sent).sort(); } else Object.assign(h, { sentFor: null, again: [], undated: false });
      /* the answers. The yes that was put aside when they were invited for something else comes back when they are invited for that again */
      if (h.was) { for (const [id, a] of Object.entries(h.was.said)) if (!here(id) || a.reply !== "yes" || !upTo(a.on)) delete h.was.said[id]; if (h.was.to === h.invited) for (const p of l) if (!p.reply && h.was.said[p.id]) Object.assign(p, h.was.said[p.id]); if (!h.sent || h.was.to !== h.sentFor || h.was.to === h.invited || !Object.keys(h.was.said).length) h.was = null; }
      for (const p of l) {
        if (p.reply) { p.how ||= "told"; p.on = upTo(p.on) || today; const b = p.before; if (b && (b.reply === p.reply || !isDate(b.on))) p.before = null; else if (b && b.on > p.on) b.on = p.on; } else p.how = p.on = p.before = null;
        if (!FOODS.includes(p.diet)) p.diet = null; p.allergy = words(p.allergy, 300); p.needs = words(p.needs, 120); p.short = words(p.short, 40); p.ate = !!(p.ate || p.diet || p.allergy);
      }
      h.came = h.came.map((c) => ({ ...c, on: upTo(c.on) || today, ...Object.fromEntries(["said", "food", "needs", "named"].map((k) => [k, c[k].filter((id) => here(id) && (k !== "said" || by(id).how === "link"))])) })).sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)); h.answers = h.came.length;
    }
    /* who is with whom, and who is kept apart: both ways, and nobody twice */
    const on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, { h, p }]))), both = (a, b) => a && b && a.p !== b.p && !a.p.child && !b.p.child && a.p.pair === b.p.id && b.p.pair === a.p.id && partnerOf(a.h, a.p) === b.p.id && partnerOf(b.h, b.p) === a.p.id;
    for (const x of [...on.values()].filter((x) => x.p.pair && !both(x, on.get(x.p.pair)))) x.p.pair = null;
    const new1 = only(); P.apart = P.apart.filter((two) => { const [a, b] = two.map((id) => on.get(id)); return a && b && a.p !== b.p && partnerOf(a.h, a.p) !== b.p.id && new1([...two].sort().join()); });
    /* whoever is on the list isn't off it as well */
    const new2 = only(); for (const id of on.keys()) new2(id);
    P.off = P.off.map((x) => { const l = x.h.people, keep = l.map((p) => new2(p.id)); return { ...x, on: upTo(x.on) || today, h: { ...x.h, name: clean(x.h.name, 120) || householdName(l), people: l.filter((_, i) => keep[i]) }, spots: l.map((_, i) => x.spots[i] ?? i).filter((_, i) => keep[i]) }; }).filter((x) => x.h.people.length);
    P.looked = upTo(P.looked); for (const x of P.us) { if (!FOODS.includes(x.diet)) x.diet = null; x.allergy = words(x.allergy, 120); }
    const t = P.told; if (t) { t.on = upTo(t.on) || today; const new3 = only(); t.ids = t.ids.filter((id) => on.has(id) && new3(id)).slice(0, Math.max(0, t.adults + t.children - 2)); for (const id of Object.keys(t.food)) if (!t.ids.includes(id)) delete t.food[id]; t.us = t.us.map((w) => clean(w, 400)); }
    return same(P, W.people);
  };

  /* ---------- the money ---------- */
  const money = (W) => {
    const S = JSON.parse(JSON.stringify(moneyOf(W))), new1 = only(), own = (l) => l.filter((x) => new1(x.id)); S.people = own(S.people); S.costs = own(S.costs);
    const { paidOut, openPays, backOf } = M, whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0), us = () => { if (!S.people.length) S.people.push({ id: S.costs[0]?.id.replace(/^\w+-/, "ws-") || "ws-ours", name: "Our savings", promised: null, for: null, gifts: [] }); return S.people[0].id; };
    /* whose money it was adds up to what was paid. What isn't said is their own */
    const fit = (l, n) => { const out = []; for (const x of l || []) { const k = Math.min(n, whole(x.amount)); if (!k || !S.people.some((p) => p.id === x.from)) continue; n -= k; const same = out.find((y) => y.from === x.from); if (same) same.amount += k; else out.push({ from: x.from, amount: k }); } if (n > 0) { const id = us(), same = out.find((y) => y.from === id); if (same) same.amount += n; else out.push({ from: id, amount: n }); } return out; };
    for (const c of S.costs) {
      c.pays = own(c.pays); c.quotes = own(c.quotes); if (c.head && c.each) delete c.each; if (c.state !== "agreed") c.pays = c.pays.filter((p) => p.paid);
      let rest = false; for (const p of c.pays) { if (p.paid) { p.rest = false; p.amount = whole(p.amount); p.parts = p.amount ? fit(p.parts, p.amount) : []; continue; } p.parts = []; if (p.rest && rest) p.rest = false; rest ||= p.rest; }
      for (const l of ["Last payment", "Next payment", "The rest", "In full"]) c.pays.filter((p) => p.label === l).slice(l === "In full" && c.pays.length > 1 ? 0 : 1).forEach((p) => { p.label = "Part payment"; });
      if (c.state === "cancelled") { if (c.kept != null) c.kept = Math.max(0, Math.min(c.kept, paidOut(c))); const n = backOf(c); if (sum(c.backTo || [], (x) => x.amount) !== n || (c.backTo || []).some((x) => !S.people.some((p) => p.id === x.from))) c.backTo = n ? fit(c.backTo, n) : []; }
      if (c.each && (c.state === "guess" && c.amount != null || c.state === "agreed" && !c.open)) delete c.each; c.pays = c.pays.filter((p) => p.paid || p.rest || p.amount > 0); void openPays;
    }
    S.people.forEach((p, i) => { p.gifts = own(p.gifts).filter((g) => g.on || whole(g.amount)); if (!i) p.promised = null; }); if (S.aside !== undefined && !whole(S.aside)) delete S.aside;
    /* and Money's own sums do the rest. What they add has the same name every time */
    const had = new Set(S.costs.flatMap((c) => c.pays.map((p) => p.id))); renewed(S); M.CHANGE.guests(S, {});
    for (const c of S.costs) for (const p of c.pays) if (!had.has(p.id)) { let n = 0; while (had.has(`${c.id}-s${n}`)) n++; had.add(p.id = `${c.id}-s${n}`); }
    return same(moneyIn(S), W.money);
  }, renewed = (S) => { if (S.m !== 2) M.renew(S); };

  /* ---------- the room ---------- */
  const room = (W, was) => {
    const R = copy(W.room), known = new Set([...PAIR, ...W.people.households.flatMap((h) => h.people.map((p) => p.id))]), all = (l) => l.flatMap((t) => t.seats.flatMap((id, i) => (id ? [[id, `${t.id} ${i} ${id}`]] : [])));
    /* a table with fewer chairs than before: whoever sat on one that is gone takes a free one there */
    for (const t of R.tables) { const over = t.seats.slice(t.cap).filter((id) => known.has(id)); t.seats = Array.from({ length: t.cap }, (_, i) => (known.has(t.seats[i]) ? t.seats[i] : null)); for (const id of over) { const i = t.seats.indexOf(null); if (i >= 0 && !t.seats.includes(id)) t.seats[i] = id; } }
    const at = newest(all(R.tables), new Set(was ? all(was.room.tables).map((x) => x[1]) : [])); for (const t of R.tables) t.seats = t.seats.map((id, i) => (id && at.get(id) === `${t.id} ${i} ${id}` ? id : null));
    return same(R, W.room);
  };
  return (W, was = null) => {
    let N = W; const one = (k, f) => { const q = f(N, was); if (q !== N[k]) N = { ...N, [k]: q }; };
    one("people", people); one("room", room); let bad = true; try { bad = wrong(settle(N), ["money"]).length > 0; } catch { /* the sums can't even be done */ } if (bad) one("money", money); return N;
  };
})();
