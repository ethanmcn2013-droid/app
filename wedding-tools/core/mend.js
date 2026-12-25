/* === mend ===
   One wedding out of what two people did at the same moment, or out of rows that an older screen wrote.
     take(W, steps, was, told)   the steps on this wedding, whoever changed it in between: settled, and whole. settled and whole it is without mending when nobody did
     upon(W, steps, was)   the steps on a wedding that has moved on since they were made, as if they had been done on this one. Not settled, and any of its quarters is enough. A version that is kept for Undo needs a fourth: the wedding
                       as it is now. It is these three, one after the other:
     onto(W, steps, was)   the steps as this wedding needs them. Whoever is moved, put back or taken off the list comes as a whole, and somebody else may have typed something about them in the meantime: so only what was changed
                       by whoever moved them goes into the one that is here now. And what is new, but here already, stays as it is
                       was(part, id): what they knew of this one when they did it, or undefined. knownIn(W) says that for a whole wedding, and knownOf(steps, was) are the few of them these steps are about
     apply(…, elsewhere)   the steps (steps.js)
     nothingLost(old, is, steps, was, told)   nobody got lost by it, and no payment. old: the wedding before the steps, is: with them. told: a list that is given gets what came of it that neither of them pressed, { part, at, text }.
                       That is said to both, in place of whatever they did to the same thing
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
const { onto, nothingLost, upon, knownIn, knownOf } = (() => {
  const box = (x) => x !== null && typeof x === "object", named = (x) => box(x) && !Array.isArray(x) && typeof x.id === "string", kept = (o, n) => (Object.keys(o).every((k) => n[k] === o[k]) ? o : n);
  /* everything in a quarter that has an id. In the room that can be a table, or somebody whose chair came free: so only in the other two */
  /* whoever is on the list is meant, and not who was taken off it before under the same invitation. Of several times it is the last one, as in elsewhere() */
  const things = once((q) => { const out = new Map(), go = (x) => { if (named(x) && !out.has(x.id)) out.set(x.id, x); if (box(x)) for (const k in x) go(x[k]); }; if (q.households) { go(q.households); go([...(q.off || [])].reverse()); } go(q); return out; }), plain = once((money) => asTyped({ money }).money);
  const knownIn = (W) => (part, id) => { const q = part === "people" ? W.people : part === "money" && W.money && plain(W.money); return q ? things(q).get(id) : undefined; };
  /* whatever comes as a whole, and whoever has paid something in it. Each invitation that goes, or that somebody comes onto or leaves: whoever else is on it by then was not known. And each cost: neither was any other payment */
  const knownOf = (steps, was) => {
    const out = new Map(), add = (part, id) => { const x = was(part, id); if (x) out.set(id, x); return x; }, go = (part, v) => { if (!box(v)) return; if (typeof v.from === "string") add(part, v.from); if (!(named(v) && add(part, v.id))) for (const k in v) go(part, v[k]); };
    for (const [path, v] of steps) { if (path[0] === "people" && path[1] === "households" && (path.length === 3 || path.length === 5 && path[3] === "people") || path[0] === "money" && path[1] === "costs") add(path[0], path[2]); go(path[0], v); } return [...out.values()];
  };
  const onto = (W, steps, was = () => undefined, now = W) => {
    const here = knownIn(W), at = (path) => path.reduce((x, k) => (Array.isArray(x) ? x.find((y) => y?.id === k) : x?.[k]), W);
    const carry = (part, v) => {
      if (!box(v)) return v; if (Array.isArray(v)) return kept(v, v.map((x) => carry(part, x))); const old = named(v) && was(part, v.id), is = old && here(part, v.id);
      return is ? (alike(is, old) ? v : apply({ x: is }, diff({ x: old }, { x: v })).x) : kept(v, Object.fromEntries(Object.entries(v).map(([k, x]) => [k, carry(part, x)])));
    };
    const invited = W.people ? invitations(W, steps, was, carry, now) : () => null;
    return steps.flatMap((step) => {
      const l = invited(step); if (l) return l; const [path, v] = step; if (!box(v)) return [step];
      /* the first thing they took off the list of costs. The other one can have done the same */
      if (path.length === 2 && path[1] === "gone" && Array.isArray(v) && W.money.gone?.length) return v.map((g, i) => [["money", "gone", "+", W.money.gone.length + i, 1], carry("money", g)]);
      if (named(v) && path.at(-1) === v.id && !was(path[0], v.id) && at(path)) return []; const n = carry(path[0], v); return [n === v ? step : [path, n]];
    });
  };

  /* ---------- who is on which invitation ----------
     Both can change that at the same time, and a step only knows an invitation by its id: the other one may have emptied it by then, taken it off the list, or written somebody on it. So everybody ends up where they would have, had it been
     pressed on this wedding:
       an invitation only goes with those who were known to be on it. Whoever has come since stays on it
       nobody can come onto one that is gone: whoever was to stays where they are, and somebody new has one of their own
       whoever is taken off the list is off it, also when they have just been moved. And once, when both of them do it
       what an invitation says goes along with the last one who leaves it, also a note that has only just come */
  const OFF = 1, NOWHERE = 0, ANSWER = ["reply", "how", "on", "before"], REACH = ["email", "phone", "address", "group"], ids = (h) => (Array.isArray(h?.people) ? h.people.map((p) => p?.id) : []), holds = (h, id) => h.people.some((p) => p.id === id), without = (h, id) => ({ ...h, people: h.people.filter((p) => p.id !== id) }), auto = (h) => h.name === G.householdName(h.people);
  /* to: where everybody is in the end whom the steps put somewhere else: on an invitation (its id), OFF the list, or NOWHERE. Somebody who goes from a place and comes to another is only at the second, whichever of the two is said first
     leaves(id, at): the steps take them from there. When it isn't said who was known on an invitation that goes, that is everybody on it */
  const going = (steps, was) => {
    const to = new Map(), from = new Map(), left = new Set(), comes = (l, at) => { for (const id of l) to.set(id, at); }, goes = (l, at) => { for (const id of l) { left.add(id + " " + at); if (!from.has(id) && !to.has(id)) from.set(id, at); if (!to.has(id) || to.get(id) === at) to.set(id, NOWHERE); } };
    for (const [[part, list, id, f, pid, ...deep], v] of steps) {
      if (part !== "people") continue; if (list === "off") { if (id === "+") comes(ids(v?.h), OFF); if (id === "-") goes(ids(v?.h), OFF); } if (list !== "households" || typeof id !== "string") continue;
      if (f === undefined && v === undefined && !was("people", id)) left.add(id); if (f === undefined) v === undefined ? goes(ids(was("people", id)), id) : comes(ids(v), id); else if (f === "people" && typeof pid === "string" && !deep.length) v === undefined ? goes([pid], id) : named(v) && comes([pid], id);
    }
    for (const [id, at] of from) if (to.get(id) === at) to.delete(id); return { to, leaves: (id, at) => left.has(id + " " + at) || left.has(at) };
  };
  /* the steps about each invitation */
  const aboutEach = (steps) => { const out = new Map(); for (const x of steps) if (x[0][0] === "people" && x[0][1] === "households") out.has(x[0][2]) ? out.get(x[0][2]).push(x) : out.set(x[0][2], [x]); return (id) => out.get(id) || []; };
  const byIds = (l) => new Map(l.map((h) => [h.id, h]));
  const invitations = (W, steps, was, carry, now) => {
    const { to, leaves } = going(steps, was); if (!to.size && !steps.some(([p]) => p[0] === "people" && p[1] === "off")) return () => null; const about = aboutEach(steps); let tries = 1e5; // somebody can send nonsense
    const P = W.people, houses = byIds(P.households), later = now === W ? houses : byIds(now.people.households), on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, h]))), off = new Set(P.off.flatMap((x) => ids(x.h))), back = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "off" && p[2] === "-" ? ids(v?.h) : []))), new1 = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "households" && p.length === 3 && named(v) ? [p[2]] : []))); // whole new ones
    const isOff = (id) => off.has(id) && !back.has(id), theirs = (id) => later.get(id), there = (id) => houses.has(id) || new1.has(id), said = new Set(), stays = (id) => typeof to.get(id) === "string" && !there(to.get(id)) && !theirs(to.get(id));
    /* what was typed about somebody who is somewhere else by now, or off the list */
    const typed = (p, at) => { const k = was("people", p.id); return !k ? [] : diff({ x: k }, { x: p }).filter(([[, f]]) => !["plusOf", "pair"].includes(f) && (p.reply || !ANSWER.includes(f))).map(([[, ...on1], ...y]) => [["people", "households", at, "people", p.id, ...on1], ...y]); };
    /* Whoever is new on an invitation that is gone gets one of their own in its place. It hasn't been sent to anybody, and only has what was typed on it now. In a version that is kept it can be missing, and there now: then it is that one, with everybody who came onto it */
    const alone = new Map(), own = (id) => {
      if (there(id)) return null; if (alone.has(id)) return alone.get(id); const mine = about(id), t = theirs(id), k = was("people", id) || knownIn(W)("people", id);
      const l = mine.filter(([p, v]) => p.length === 5 && p[3] === "people" && named(v) && (t || !on.has(v.id)) && !isOff(v.id)).map(([, v]) => carry("people", v)).filter((p) => p.first || !p.plusOf || !isOff(p.plusOf)); // a guest without a name is where whoever brings them is
      let h = null; if (l.length && t) h = { ...t, name: auto(t) ? G.householdName(l) : t.name, people: l }; else if (l.length) {
        const { name = "", group = null, invited = "day", care = null, ...x } = k ? apply({ people: { households: [k] } }, mine).people.households[0] : {}, new1 = (f) => (x[f] && x[f] !== k[f] ? x[f] : null);
        h = { id, name: k && name && name !== k.name && name !== G.householdName(x.people) ? name : G.householdName(l) || "Guest", group, invited, sent: null, sentFor: null, again: [], undated: false, care, was: null, answers: 0, came: [], note: null, ours: new1("ours"), email: new1("email"), phone: new1("phone"), address: new1("address"), people: l };
      }
      alone.set(id, h); return h;
    };
    const one = ([path, v]) => {
      const [part, list, id, f, pid] = path; if (part !== "people") return null;
      /* all of them at once, in another order. Whoever is off here and isn't in it was taken off by the other one */
      if (list === "off" && id === undefined && Array.isArray(v)) return [...P.off.filter((x) => ids(x.h).every((id) => typeof to.get(id) === "string")).map((x) => [["people", "off", "-", 0], x]), ...v.flatMap((x, i) => { const l = [["people", "off", "+", P.off.length + i, 1], x]; return one(l) || [l]; })];
      if (typeof id !== "string") return null;
      if (list === "off" && id === "+") {
        if (!Array.isArray(v?.h?.people) || !v.h.people.every(named)) return null; const x = carry(part, v), l = x.h.people.filter((p) => !isOff(p.id) && (!on.has(p.id) || to.get(p.id) === OFF && (on.get(p.id).id === x.h.id || leaves(p.id, on.get(p.id).id)))); if (l.length === v.h.people.length) return [[path, x]];
        const spot = new Map(ids(v.h).map((id, i) => [id, v.spots?.[i] ?? i])); return [...(l.length ? [[path, { ...x, h: { ...x.h, people: l }, spots: l.map((p) => spot.get(p.id) ?? 0) }]] : []), ...v.h.people.filter((p) => !holds({ people: l }, p.id)).flatMap((p) => typed(p, on.get(p.id)?.id || v.h.id))];
      }
      if (list === "off" && id === "-" && v?.h) { const l = P.off.filter((x) => x.h.id === v.h.id && tries-- > 0), all = (x) => [...ids(x.h)].sort().join(); if (l.some((x) => alike(x, v))) return null; const x = l.findLast((x) => all(x) === all(v)); return x ? [[path, x]] : null; } // something about them has changed since
      if (list !== "households") return null; const h = houses.get(id), n = h ? null : own(id); if (n && (f !== "people" || pid === ">" || holds(n, pid))) { if (said.has(id)) return []; said.add(id); return [[["people", "households", id], n]]; }
      if (path.length === 3 && h && v === undefined) {
        const k = was(part, id), mine = k ? (id) => ids(k).includes(id) : h.people.some((p) => to.has(p.id)) ? (id) => to.has(id) : () => true, go = h.people.filter((p) => mine(p.id) && !stays(p.id));
        return go.length === h.people.length ? null : go.map((p) => [[...path, "people", p.id]]);
      }
      /* it comes back, or is new, and somebody is on it here already: then everybody else comes onto that one */
      if (path.length === 3 && h && named(v)) {
        const k = was(part, id), l = (Array.isArray(v.people) ? v.people : []).filter((p) => named(p) && !(holds(h, p.id) && !was(part, p.id)));
        return [...(k ? diff({ x: omit(k, ["people"]) }, { x: omit(v, ["people"]) }).map(([[, ...on1], ...y]) => [[...path, ...on1], ...y]) : []), ...l.map((p) => [[...path, "people", p.id], carry(part, p)])];
      }
      if (path.length !== 5 || f !== "people") return null; if (v === undefined) return stays(pid) || !h && to.get(pid) === OFF ? [] : null; if (!named(v) || h || new1.has(id)) return null;
      return on.has(pid) || isOff(pid) ? typed(v, on.get(pid)?.id || id) : null; // they stay where they are
    };
    return one;
  };
  const everybody = (old, is, steps, was) => {
    const { to } = going(steps, was); if (!to.size) return is; const about = aboutEach(steps), had = byIds(old.people.households), came = byIds(is.people.households); let P = is.people, H, on;
    const look = () => { H = byIds(P.households); on = new Map(); for (const h of P.households) for (const p of h.people) on.has(p.id) ? on.get(p.id).push(h.id) : on.set(p.id, [h.id]); }; look();
    const at = (id) => H.get(on.get(id)?.[0]), put = (h) => H.set(h.id, h), leaves = (id, h) => { put(without(H.get(h), id)); on.set(id, on.get(id).filter((x) => x !== h)); }, comes = (h, p) => { put({ ...h, people: [...h.people, p] }); on.set(p.id, [...(on.get(p.id) || []), h.id]); };
    /* off the list, wherever they are by now. Guests' own change does it, so that all that hangs on it comes out as always */
    const go = [...to].filter(([id, t]) => t === OFF && on.has(id)).map(([id]) => id); if (go.length * on.size > 2e7) throw new RangeError("that is too much for one save");
    if (go.length) {
      const S = JSON.parse(JSON.stringify(guestsOf({ ...is, rev: 0, people: P }))), off = new Set(P.off.flatMap((x) => ids(x.h)));
      for (const id of go) if (!off.has(id)) G.CHANGE.removePerson(S, id); else S.households = S.households.map((h) => (holds(h, id) ? without(h, id) : h)).filter((h) => h.people.length); P = peopleIn(S); look();
    }
    for (const [id, t] of to) {
      const h = typeof t === "string" && H.get(t); if (!h || !holds(h, id)) continue; for (const x of on.get(id)) if (x !== t) leaves(id, x); // the newest place is the one
      /* a yes only counts for what they were asked, and whoever hasn't heard yet has to hear of it. The other one may have changed either of it */
      const k = was("people", t), p = h.people.find((p) => p.id === id); let n = h; if (k && k.invited !== h.invited && p.reply === "yes") n = { ...n, people: n.people.map((x) => (x === p ? { ...x, reply: null, how: null, on: null, before: null } : x)) };
      if (h.sent && k && (!k.sent || had.get(t)?.newIn) && !n.people.find((x) => x.id === id).reply) n = { ...n, newIn: [...new Set([...(had.get(t).newIn || []), ...(n.newIn || []), id])].filter((id) => holds(n, id)) }; put(n);
    }
    /* a guest without a name goes with whoever brings them */
    const alone = [...H.values()].flatMap((h) => h.people.filter((p) => !p.first && p.plusOf && !holds(h, p.plusOf)).map((p) => [h.id, p])), off = new Map(alone.length ? P.off.flatMap((x, i) => ids(x.h).map((id) => [id, i])) : []);
    for (const [hid, p] of alone) {
      const t = at(p.plusOf), i = off.get(p.plusOf), here = H.get(hid); if (t && (p.child || !G.partnerOf(t, t.people.find((y) => y.id === p.plusOf)))) { leaves(p.id, hid); comes(t, p); }
      else if (!t && i !== undefined && !here.people.some((y) => y.first && !y.plusOf && !y.child && (p.child || !G.partnerOf(here, y)))) { leaves(p.id, hid); P = { ...P, off: P.off.map((y, j) => (j === i ? { ...y, h: { ...y.h, people: [...y.h.people, p] }, spots: [...y.spots, y.h.people.length] } : y)) }; }
    }
    /* what an invitation said that nobody is on any more */
    for (const o of old.people.households) {
      if (H.get(o.id)?.people.length) continue; const k = about(o.id).some(([p, v]) => p.length === 3 && v === undefined) ? was("people", o.id) : {}, last = o.people.findLast((p) => typeof to.get(p.id) === "string" && at(p.id)), t = last && at(last.id); if (!t || !k) continue;
      const new2 = (f) => o[f] && o[f] !== k[f], ours = [new2("ours") && o.ours, new2("note") && `${G.called(t, last)} wrote: ${o.note}`].filter(Boolean); put({ ...t, ...Object.fromEntries(REACH.filter((f) => !t[f] && new2(f)).map((f) => [f, o[f]])), ...(ours.length && { ours: G.clean([t.ours, ...ours].filter(Boolean).join(" "), 1000) }) });
    }
    /* An invitation named after its people goes on being named after them, and one that either of the two has named keeps that name */
    const called = (h) => {
      const o = had.get(h.id); if (h === o) return h; const say = (name) => (name && name !== h.name ? { ...h, name } : h); if (!o) { const x = came.get(h.id); return x && auto(x) ? say(G.householdName(h.people)) : h; }
      const mine = about(h.id), n = mine.findLast(([p]) => p[3] === "name" && p.length === 4)?.[1], k = was("people", h.id), page = n !== undefined && k ? apply({ people: { households: [k] } }, mine).people.households[0] : null; if (n !== undefined && !(page && n === G.householdName(page.people))) return h;
      return auto(o) || n !== undefined && o.name === k.name ? say(G.householdName(h.people)) : n === undefined ? h : say(o.name);
    };
    return { ...is, people: { ...P, households: [...H.values()].filter((h) => h.people.length).map(called), off: P.off.filter((x) => x.h.people.length) } };
  };

  /* ---------- what has been paid ----------
     That is a fact, whatever the other one did to that cost at the same moment: how much, on what day, and whose money. What it costs and what is still to pay follow from it:
       a payment is as the page has it when it was changed there, and otherwise as it is here
       a cost is on the list when one of them has paid for it, and the other one didn't know that when they took it off
       a price below what has been paid is what has been paid. One for each guest is another thing: it goes with the list, and what stands beside it as amount is from before, and nobody looks at it
       whoever paid is one of those who give something */
  const FACT = ["amount", "paid", "parts", "how"], OVER = ["state", "kept", "refunded", "backTo"], sum = (l) => l.reduce((n, x) => n + x.amount, 0), paid = (l) => l.filter((p) => p.paid), fixed = (l) => l.filter((p) => p.paid || !p.rest), short = (t) => (t.length > 40 ? t.slice(0, 39).trimEnd() + "…" : t);
  const how = (p) => p.how ?? null, from = (p) => p.parts.map((x) => x.from), sameFact = (p, q) => (!p?.paid && !q?.paid) || !!p?.paid && p.paid === q?.paid && p.amount === q.amount && how(p) === how(q) && alike(p.parts, q.parts), knew = (p, q) => !p?.paid || !!q?.paid && p.amount === q.amount;
  /* one payment, as they knew it (a), as it is here (b) and as it is on the page (c). Was it paid already, and each of them has changed something about it, then both of it counts */
  const fact = (a, b, c) => {
    if (!a?.paid || !b?.paid || !c?.paid) return sameFact(a, c) ? b : c; const amount = a.amount === c.amount ? b.amount : c.amount, parts = alike(from(a), from(c)) ? b.parts : c.parts;
    return { ...b, amount, paid: a.paid === c.paid ? b.paid : c.paid, how: how(a) === how(c) ? how(b) : how(c), parts: parts.length === 1 ? [{ ...parts[0], amount }] : [parts, c.parts, b.parts].find((l) => sum(l) === amount) || parts };
  };
  /* what isn't in a list comes in where it stands in another one */
  const weave = (l, there, some) => {
    const here = new Set(l.map((x) => x.id)), after = new Map([[null, []]]); let last = null, n = 0; for (const { id } of there) if (here.has(id)) last = id; else if (some.has(id)) { n++; if (!after.has(last)) after.set(last, []); after.get(last).push(some.get(id)); } return n ? [...after.get(null), ...l.flatMap((x) => [x, ...(after.get(x.id) || [])])] : l;
  };
  /* a page from before says nothing about the costs it knew. A payment that it takes off, and that is paid here, was a bill there: nothing else takes off one that is paid, but for one that was only there because it was paid */
  const supposed = (o, l) => { const off = new Set(l.flatMap(([p, v]) => (p.length === 5 && p[3] === "pays" && v === undefined ? [p[4]] : []))); return { ...o, pays: o.pays.map((p) => (p.paid && !p.typed && off.has(p.id) ? { ...p, paid: null, parts: [], how: null } : p)) }; };
  const payments = (old, is, steps, was, told) => {
    const about = new Map(), one = (id) => { if (!about.has(id)) about.set(id, { l: [], copy: null }); return about.get(id); };
    for (const x of steps) { const [[part, list, id], v] = x; if (part !== "money") continue; if (list === "costs" && typeof id === "string" && id !== ">") one(id).l.push(x); if (list === "gone") for (const g of Array.isArray(v) ? v : [v]) if (named(g?.c)) { const o = one(g.c.id); if (id !== "-") o.copy = g.c; } }
    if (!about.size) return is;
    const { costs: L0, gone: G0 = [] } = old.money, { costs: L1, gone: G1 = [] } = is.money, off = (l) => new Map(l.map((g) => [g.c.id, g.c])), costs0 = byIds(L0), gone0 = off(G0), costs1 = byIds(L1), gone1 = off(G1), now = new Map(), back = new Map();
    for (const [id, { l, copy }] of about) {
      const o = costs0.get(id) || gone0.get(id), whole = l.findLast(([p]) => p.length === 3), came = !!whole && whole[1] !== undefined, left = !!whole && !came, k = was("money", id) || (o && l.length && !came ? supposed(o, l) : undefined); if (!o && !k) continue;
      const v = k ? apply({ costs: [k] }, l.map(([p, ...x]) => [p.slice(1), ...x])).costs[0] : whole?.[1], page = v || copy || k; if (!page) continue; const A = byIds(k?.pays || []), B = byIds(o?.pays || []), C = byIds(page.pays);
      const facts = new Map([...new Set([...A.keys(), ...B.keys(), ...C.keys()])].map((id) => [id, fact(A.get(id), B.get(id), C.get(id))])), news = (M) => [...M].some(([id, p]) => !knew(p, A.get(id))), knownOn = !!k && !came && k.state !== "cancelled";
      let c = costs1.get(id); const say = (text) => told?.push({ part: "money", at: id, text: short(c.name) + text }), STAYS = " stays on the list, because something has been paid.";
      if (knownOn && !(v && v.state !== "cancelled") && o && news(B)) {
        if (!costs0.has(id)) { if (!c) continue; } else { c = { ...omit(left ? copy && gone1.get(id) || o : c, OVER), ...pick(o, OVER), pays: o.pays }; if (o.state !== "cancelled") say(STAYS); }
      } else if (knownOn && !(costs0.has(id) && o.state !== "cancelled") && v && news(C)) { c = { ...omit(c || gone1.get(id) || v, OVER), ...pick(v, OVER), pays: v.pays }; if (v.state !== "cancelled") say(STAYS); }
      if (!c) continue;
      /* each payment as it is, and those that are missing */
      const here = new Set(c.pays.map((p) => p.id)), some = new Map([...facts].filter(([id, p]) => p?.paid && !here.has(id)));
      let pays = c.pays.map((p) => { const f = facts.get(p.id); return f?.paid ? (sameFact(p, f) && !p.rest ? p : { ...p, ...pick(f, FACT), rest: false }) : p.paid ? { ...p, paid: null, parts: [], how: null } : p; }); if (some.size) pays = weave(weave(pays, page.pays, some), o?.pays || [], some);
      /* and what it costs with them */
      const n = sum(paid(pays)); if (n && c.state === "guess") c = { ...c, state: "agreed", [c.amount == null && !c.head ? "open" : "about"]: true };
      if (c.state === "agreed" && c.open) { pays = fixed(pays); c = pays.length ? { ...c, amount: sum(pays) } : { ...omit(c, ["open", "about"]), state: "guess", amount: null, guess: null }; }
      else if (c.state === "agreed" && !c.head && c.amount != null) {
        if (n > c.amount) { say(": more has been paid than the price, so that is the price now."); c = { ...c, amount: n }; }
        if (sum(fixed(pays)) >= c.amount) pays = fixed(pays); if (c.about && n >= c.amount) c = omit(c, ["about"]);
      }
      const o1 = costs1.get(id); c = { ...c, pays: alike(c.pays, pays) ? c.pays : pays }; if (!o1) back.set(id, c); else if (!alike(o1, c)) now.set(id, c);
    }
    /* the list, with those that are back on it, each in its place. And whatever is on it isn't among those that were taken off */
    let costs = weave(L1.map((c) => now.get(c.id) || c), L0, back); const on = new Set(costs.map((c) => c.id)); for (const { at, c } of [...G1].sort((a, b) => a.at - b.at)) if (back.has(c.id) && !on.has(c.id)) { on.add(c.id); costs = [...costs]; costs.splice(Math.min(Math.max(0, at), costs.length), 0, back.get(c.id)); } costs = [...costs, ...[...back].filter(([id]) => !on.has(id)).map(([, c]) => c)]; for (const id of back.keys()) on.add(id);
    const last = new Map(G1.map((g, i) => [g.c.id, i])), gone = G1.filter((g, i) => !about.has(g.c.id) || !on.has(g.c.id) && last.get(g.c.id) === i);
    const give = byIds(is.money.people), had = byIds(old.money.people), some = new Map(costs.flatMap((c) => (about.has(c.id) ? c.pays.flatMap((p) => (p.paid ? from(p) : [])) : [])).filter((id) => !give.has(id)).map((id) => { const p = had.get(id), k = p || was("money", id); return [id, p || k && { ...k, promised: null, gifts: [] }]; }).filter(([, p]) => p)), people = weave(is.money.people, old.money.people, some), there = byIds(people);
    return { ...is, money: { ...is.money, costs, ...(is.money.gone && { gone }), people: [...people, ...[...some].filter(([id]) => !there.has(id)).map(([, p]) => p)] } };
  };
  const nothingLost = (old, is, steps, was = () => undefined, told = null) => { let N = is; if (is.people) N = everybody(old, N, steps, was); if (is.money) N = payments(old, N, steps, was, told); return N; };
  const upon = (W, steps, was, now, told) => nothingLost(W, apply(W, onto(W, steps, was, now), elsewhere), steps, was, told);
  return { onto, nothingLost, upon, knownIn, knownOf };
})();
const take = (W, steps, was, told) => { const old = asTyped(W), is = upon(old, steps, was, undefined, told); try { const N = settle(is); if (!wrong(N).length) return N; } catch { /* then it needs mending as well */ } return settle(mend(is, old)); };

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
