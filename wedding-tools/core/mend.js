/* === mend ===
   One wedding out of what two people did at the same moment, or out of rows that an older screen wrote.
     take(W, steps, was, told)   the steps on this wedding, whoever changed it in between: settled, and whole. settled and whole it is without mending when nobody did
     upon(W, steps, was)   the steps on a wedding that has moved on since they were made, as if they had been done on this one. Not settled, and any of its quarters is enough. A version that is kept for Undo needs a fourth: the wedding
                       as it is now. It is these four, one after the other:
     meeting(W, steps, was)   the steps, where both have made the same thing: they are about the one that is here then. And a new table gets a name and a place that is still free
     onto(W, steps, was)   the steps as this wedding needs them. Whoever is moved, put back or taken off the list comes as a whole, and somebody else may have typed something about them in the meantime: so only what was changed
                       by whoever moved them goes into the one that is here now. And what is new, but here already, stays as it is
                       was(part, id): what they knew of this one when they did it, or undefined. knownIn(W) says that for a whole wedding, and knownOf(steps, was) are the few of them these steps are about. Under "budget" stands what they did to the budget (budgeted)
     ready(W, steps, was)   this wedding, with a place for what comes: a list that wasn't there until now, for one
     listed(W, steps, was)   the steps, where they take a whole list away: only what they knew of goes from it
     apply(…, elsewhere)   the steps (steps.js)
     nothingLost(old, is, steps, was, told)   nobody got lost by it, and no payment. old: the wedding before the steps, is: with them. told: a list that is given gets what came of it that neither of them pressed, { part, at, text }.
                       That is said to both, in place of whatever they did to the same thing
     mend(W, was)      a wedding put right where two changes don't go together. One that is right comes back as the same object. What somebody typed stays, unless it can't be true any more
                       was: how it stood before the newest changes. Somebody who is in two places now stays in the one that is new: the newest press counts
                       mend.answers(h, today, part)   only what one family has answered, in place. part: it is a copy that is off the list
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
const { onto, meeting, ready, listed, nothingLost, upon, knownIn, knownOf, budgeted, budgetedBy } = (() => {
  const box = (x) => x !== null && typeof x === "object", named = (x) => box(x) && !Array.isArray(x) && typeof x.id === "string", kept = (o, n) => (Object.keys(o).every((k) => n[k] === o[k]) ? o : n);
  /* everything in a quarter that has an id. In the room that can be a table, or somebody whose chair came free: so only in the other two */
  /* whoever is on the list is meant, and not who was taken off it before under the same invitation. Of several times it is the last one, as in elsewhere() */
  const things = once((q) => { const out = new Map(), go = (x) => { if (named(x) && !out.has(x.id)) out.set(x.id, x); if (box(x)) for (const k in x) go(x[k]); }; if (q.households) { go(q.households); go([...(q.off || [])].reverse()); } go(q); return out; }), plain = once((money) => asTyped({ money }).money);
  /* the things of the run sheet are asked for as "run:drinks". In what a page says it knew they stand beside the costs, and some of those have the same names */
  const dayThings = once((run) => new Map(run.list.map((x) => [`run:${x.id}`, { ...x, id: `run:${x.id}` }])));
  const knownIn = (W) => (part, id) => { if (part === "run") return W.run ? dayThings(W.run).get(id) : undefined; const q = part === "people" ? W.people : part === "money" && W.money && plain(W.money); return q ? things(q).get(id) : undefined; };
  /* whatever comes as a whole, and whoever has paid something in it. Each invitation that goes, or that somebody comes onto or leaves: whoever else is on it by then was not known. And each cost: neither was any other payment */
  const knownOf = (steps, was) => {
    const out = new Map(), add = (part, id) => { const x = was(part, id); if (x) out.set(id, x); return x; }, go = (part, v) => { if (!box(v)) return; if (typeof v.from === "string") add(part, v.from); if (!(named(v) && add(part, v.id))) for (const k in v) go(part, v[k]); };
    for (const [path, v] of steps) { if (path[0] === "people" && path[1] === "households" && (path.length === 3 || path.length === 5 && path[3] === "people" || path[3] === "newIn" || path[3] === "invited") || path[0] === "money" && ["costs", "people"].includes(path[1])) add(path[0], path[2]); if (path[0] === "run") { if (path[1] === "list" && typeof path[2] === "string") add("run", `run:${path[2]}`); } else go(path[0], v); } return [...out.values()];
  };
  /* ---------- the same thing, made twice ----------
     Both can make the same thing at the same moment: a usual cost of Money, their own money, or somebody who gives something and has the same name. It has the same id on both pages (bothId, in money/model.js), so it is one thing. A page from before
     gave it one of its own, and so does this one when the id was used already: then it is put with the one that is here. A new table is another one, but not with the name of one that is here, and not in its place */
  const low = (t) => (typeof t === "string" && t.length < 200 ? t.trim().toLowerCase() : ""), usual = (l) => new Map([...l].reverse().filter((c) => c.usual && c.state !== "cancelled").map((c) => [c.usual, c]));
  /* whoever gives something, by their name. Their own money can be called this and that: as known() in money/plain.js */
  const givers = (l, day) => { const by = new Map(); for (const p of l) if (low(p.name) && !by.has(low(p.name))) by.set(low(p.name), p); return { get: (name) => by.get(low(name)) || (low(name) && /\b(savings|accounts?|money)$/i.test(low(name)) && M.ownName({ couple: day?.couple || [] }, name) ? l[0] : null) || null, add: (p) => by.set(low(p.name), p) }; };
  /* what these steps make that is neither here nor was known, and doesn't go again */
  const made = (W, steps, was) => {
    const here = knownIn(W), tables = new Set(W.room?.tables.map((t) => t.id)), last = new Map(); for (const [p, v] of steps) if (p.length === 3) last.set(p.join(" "), v);
    return steps.filter(([p, v]) => p.length === 3 && named(v) && v.id === p[2] && last.get(p.join(" ")) !== undefined && (p[0] === "money" ? !here(p[0], v.id) && !was(p[0], v.id) : p[0] === "room" && p[1] === "tables" && !tables.has(v.id)));
  };
  /* A new table as it can stand here. l: those it must not be like. Is its name or its place taken, it gets one that is free among all of them: the next name, as addTable gives them (seating/room.js), and the clear floor that is nearest. How big a table is, and the
     room before anybody made it bigger, is from there as well */
  const TREES = ["Willow", "Beech", "Cedar", "Holly", "Maple", "Aspen", "Linden", "Pine", "Larch", "Juniper", "Poplar", "Sycamore"], reach = (t) => { if (t.shape === "round") return [92, 92]; const l = (Math.max(2, t.sides === 2 ? Math.ceil(t.cap / 2) : t.cap) * (t.gap || (t.sides === 1 ? 66 : 48)) + 8) / 2 + 12, r = (t.rot || 0) % 180; return !r ? [l, 58] : r % 90 ? [l, l] : [58, l]; };
  const places = (R, guests = []) => {
    let left = 2e7; const w = R.w || 1580, h = R.h || 760, things = [...(R.dance?.on && R.dance.w ? [R.dance] : []), ...(R.house ? [...R.house.pillars, ...R.house.items] : [{ x: w / 2, y: h - 95, w: 140, h: 190 }])].map((q) => [q.x, q.y, q.w / 2, (q.h || q.w) / 2]); // where there is no house, the door is in the middle below
    const over = (t, q) => { const x = Math.abs(t.x - q.x), y = Math.abs(t.y - q.y); if (t.shape === "round" && q.shape === "round") return Math.hypot(x, y) < 150; const [a, b] = reach(t), [c, d] = reach(q); return x < (a + c) * .8 && y < (b + d) * .8; };
    return (t, l, all) => {
      let { name, x, y } = t; if ((TREES.includes(name) || /^Table \d+$/.test(name)) && l.some((q) => low(q.name) === low(name))) { const used = new Set([...all.map((q) => low(q.name)), ...guests]); name = TREES.find((n) => !used.has(low(n))); if (!name) { let n = all.length + 1; while (used.has("table " + n)) n++; name = "Table " + n; } }
      if (l.some((q) => over(t, q))) {
        const [a, b] = reach(t), stand = [...all.map((q) => [q.x, q.y, ...reach(q)]), ...things], from = (v, r) => r + Math.max(0, Math.floor((v - r - 1500) / 20)) * 20; let near = Infinity;
        for (const k of [1, .82]) if (near === Infinity) for (let i = from(t.x, a); i <= Math.min(w - a, t.x + 1500); i += 20) for (let j = from(t.y, b); j <= Math.min(h - b, t.y + 1500); j += 20) { const d = Math.hypot(i - t.x, j - t.y); if (d < near && (left -= stand.length) > 0 && stand.every(([X, Y, A, B]) => Math.abs(X - i) >= (A + a) * k || Math.abs(Y - j) >= (B + b) * k)) { near = d; [x, y] = [Math.round(i), Math.round(j)]; } }
      }
      return name === t.name && x === t.x && y === t.y ? t : { ...t, name, x, y };
    };
  };
  const first1 = (W) => (W.people?.households || []).flatMap((h) => h.people.map((p) => low(p.first)));
  /* the steps, about what is here */
  const meeting = (W, steps, was) => {
    const l = made(W, steps, was); if (!l.length) return steps; const to = new Map(), tables = new Map(), says = !!was("money", "budget"); let same, uses, put, there;
    for (const [[part, list, id], v] of l) if (part === "money") {
      const x = list === "people" ? (same ||= givers(W.money.people, W.day)).get(v.name) : list === "costs" ? (uses ||= usual(W.money.costs)).get(v.usual) : null; if (x && (list === "costs" || says || x === W.money.people[0])) to.set(id, x.id); // a page from before doesn't say how much of the budget is new
    } else if (tables.size < 50) {
      if (!put) { put = places(W.room, first1(W)); const new1 = new Set(l.map(([p]) => p[2])); there = apply({ room: W.room }, steps.filter(([p]) => p[0] === "room" && p[1] === "tables" && !new1.has(p[2]))).room.tables; } there = [...there, put(v, there, there)]; tables.set(id, there.at(-1));
    }
    const as = (id) => to.get(id) ?? id, turn = (v) => (!box(v) ? v : kept(v, Array.isArray(v) ? v.map(turn) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "from" ? as(x) : turn(x)])))); return steps.flatMap(([path, ...v]) => {
      const [part, list, id, ...more] = path; if (part === "room") return [[path, ...(tables.has(id) && !more.length && named(v[0]) ? [tables.get(id)] : v)]]; if (part !== "money" || !to.size) return [[path, ...v]];
      if (id === ">" && Array.isArray(v[0])) return to.has(v[0][0]) ? [] : [[path, v[0].map(as)]]; if (!to.has(id)) return [[path, ...v.map(turn)]];
      return more.length ? [[[part, list, as(id), ...more], ...v.map(turn)]] : list === "costs" ? [[[part, list, as(id)], ...v.map((x) => ({ ...turn(x), id: as(id) }))]] : []; // whoever gives something is there already, and how much stands with the budget
    });
  };
  /* A version that is kept for Undo. A table that only stands in that one isn't like the one that has just come either */
  const beside = (W, steps, now) => {
    const l = W.room ? made(W, steps, () => undefined).map(([, v]) => v) : [], is = new Set(now.room.tables.map((t) => t.id)); if (!l.length || l.length > 50) return W; const put = places(W.room, first1(now)); let { tables } = W.room, n = 0;
    for (const t of tables) if (!is.has(t.id) && n++ < 50) { const q = put(t, l, [...tables.filter((x) => x.id !== t.id), ...l]); if (q !== t) tables = tables.map((x) => (x.id === t.id ? q : x)); } return tables === W.room.tables ? W : { ...W, room: { ...W.room, tables } };
  };
  /* ---------- what is only there once something is in it ----------
     The costs that were taken off the list, whoever is new on an invitation, what the venue was told, its room, a price for each person: a wedding says nothing about them until there is one. So a version that is kept for Undo, or the wedding as the
     other one has left it, can be without it when something comes that belongs in there. And whoever had none before takes the whole of it away with Undo
       ready    makes the place for it: a list is empty to begin with, and what only means something as a whole is as it is now, or as they knew it
       listed   a list that goes as a whole: only those costs that the same steps put back on the list leave it, and only whom that page knew is no longer new. What the other one has put in there stays */
  const PLACES = new Set(["gone", "newIn", "backTo", "told", "house", "head", "each", "headWas", "before", "without"]);
  const ready = (W, steps, was, now) => {
    const place = (x, y, path, i) => {
      if (!box(x) || i > path.length - 2) return x; const k = path[i];
      if (Array.isArray(x)) { const a = typeof k === "string" ? x.findIndex((z) => z?.id === k) : -1; counts(x.length); if (a < 0) return x; const n = place(x[a], Array.isArray(y) ? y.find((z) => z?.id === k) : was(path[0], k), path, i + 1); return n === x[a] ? x : x.map((z, j) => (j === a ? n : z)); }
      if (PLACES.has(k) && (x[k] ?? null) === null) return path[i + 1] === "+" ? { ...x, [k]: [] } : box(y?.[k]) && !Array.isArray(y[k]) ? { ...x, [k]: y[k] } : x;
      const n = Object.hasOwn(x, k) ? place(x[k], y?.[k], path, i + 1) : x[k]; return n === x[k] ? x : { ...x, [k]: n };
    };
    let N = W; for (const [path] of steps) if (path.some((k, i) => i < path.length - 1 && PLACES.has(k))) N = place(N, now, path, 0); return N;
  };
  const listed = (W, steps, was = () => undefined) => {
    let back = null; return steps.flatMap((step) => {
      const [path, v] = step, cost = path.length === 2 && path[0] === "money" && path[1] === "gone"; if (v !== undefined || !cost && !(path.length === 4 && path[0] === "people" && path[1] === "households" && path[3] === "newIn")) return [step];
      const k = cost ? null : was("people", path[2]), l = cost ? W.money?.gone : W.people?.households.find((h) => h.id === path[2])?.newIn; counts(W.people?.households.length || 0); if (!Array.isArray(l) || !cost && !k) return [step];
      const knew = cost ? back ||= new Set(steps.flatMap(([p, x]) => (p[0] === "money" && p[1] === "costs" && p.length === 3 && named(x) ? [p[2]] : []))) : new Set(ids(k)), go = l.filter((x) => knew.has(cost ? x?.c?.id : x)); counts(go.length * l.length / 8); return go.length === l.length ? [step] : go.map((x) => [[...path, "-", 0], x]);
    });
  };
  /* a usual cost that has only just got something: before that it was an empty line on both screens. What was filled in on the page goes onto the one that is here, and nothing goes over it that was left empty */
  const blank = (v, day) => ({ id: v.id, name: v.usual, group: v.group, state: "guess", amount: null, guess: null, head: null, who: v.who && v.who === day?.place ? v.who : null, phone: null, email: null, note: null, pays: [], quotes: [], split: null, usual: v.usual, ...("typed" in v && { typed: v.typed }) });
  /* A thing of the day stands in its list only for as long as something about it isn't usual, so it comes and goes with one press, while the other one may have typed something else about the same thing. So it goes by its fields: what was typed goes into the
     one that is here, only what was known of it leaves with it, and when it isn't here at all the first field brings it back. One of their own that is gone was taken back by whoever made it: then there is nothing to write into. And whoever takes it back takes all of it, whatever the other one knows of it by now: half a thing says nothing */
  const theDay = (W, steps, was) => {
    if (!W.run || !steps.some(([p]) => p[0] === "run" && p[1] === "list")) return steps; const { list } = W.run, about = new Map(), said = new Set(), usual = new Set(Run.USUAL.map((u) => u.id));
    const mine = ([p]) => p[0] === "run" && p[1] === "list" && typeof p[2] === "string" && !/^[>+#=-]$/.test(p[2]); for (const x of steps) if (mine(x)) about.set(x[0][2], [...(about.get(x[0][2]) || []), x]);
    const one = (step) => {
      if (!mine(step)) return [step]; const [[, , id, f, ...deep], v] = step, is = list.find((x) => x.id === id), k = { ...was("run", `run:${id}`), id }; counts(list.length / 2);
      if (f === undefined) return !is || v === undefined && !usual.has(id) ? [step] : diff({ list: [k] }, { list: [v || { id }] }).flatMap(([p, ...x]) => one([["run", ...p], ...x])); if (is && (!deep.length || Object.hasOwn(is, f)) || !is && !usual.has(id)) return [step];
      if (said.has(`${id} ${f}`)) return []; said.add(`${id} ${f}`); const x = apply({ run: { list: [k] } }, about.get(id)).run.list[0]?.[f]; if (x === undefined) return []; if (is || said.has(id)) return [[["run", "list", id, f], x]]; said.add(id); return [[["run", "list", id], { id, [f]: x }]];
    };
    return steps.flatMap(one);
  };
  const onto = (W, l, was = () => undefined, now = W) => {
    const steps = theDay(W, l, was);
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
      if (path[0] === "run") return named(v) && path[1] === "given" && at(path) ? [] : [step]; if (named(v) && path.at(-1) === v.id && !was(path[0], v.id) && at(path)) return path[1] === "costs" && v.usual ? diff({ costs: [blank(v, W.day)] }, { costs: [v] }).map(([p, ...x]) => [["money", ...p], ...x]) : []; const n = carry(path[0], v); return [n === v ? step : [path, n]];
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
    const to = new Map(), from = new Map(), left = new Set(), comes = (l, at) => { counts(10 * l.length); for (const id of l) to.set(id, at); }, goes = (l, at) => { counts(10 * l.length); for (const id of l) { left.add(id + " " + at); if (!from.has(id) && !to.has(id)) from.set(id, at); if (!to.has(id) || to.get(id) === at) to.set(id, NOWHERE); } };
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
    const { to, leaves } = going(steps, was); if (!to.size && !steps.some(([p]) => p[0] === "people" && p[1] === "off")) return () => null; const about = aboutEach(steps); let tries = 1e5, whole = false; // somebody can send nonsense
    const P = W.people, houses = byIds(P.households), later = now === W ? houses : byIds(now.people.households), on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, h]))), off = new Set(P.off.flatMap((x) => ids(x.h))), back = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "off" && p[2] === "-" ? ids(v?.h) : []))), new1 = new Set(steps.flatMap(([p, v]) => (p[0] === "people" && p[1] === "households" && p.length === 3 && named(v) ? [p[2]] : []))); // whole new ones
    const isOff = (id) => off.has(id) && !back.has(id), theirs = (id) => later.get(id), there = (id) => houses.has(id) || new1.has(id), said = new Set(), stays = (id) => typeof to.get(id) === "string" && !there(to.get(id)) && !theirs(to.get(id));
    /* what was typed about somebody who is somewhere else by now, or off the list */
    const typed = (p, at) => { const k = was("people", p.id); return !k ? [] : diff({ x: k }, { x: p }).filter(([[, f]]) => !["plusOf", "pair"].includes(f) && (p.reply || !ANSWER.includes(f))).map(([[, ...on1], ...y]) => [["people", "households", at, "people", p.id, ...on1], ...y]); };
    /* Whoever is new on an invitation that is gone gets one of their own in its place. It hasn't been sent to anybody, and only has what was typed on it now. In a version that is kept it can be missing, and there now: then it is that one, with everybody who came onto it,
       also whoever was off the list in that version, and whoever has gone on to another one since */
    const alone = new Map(), own = (id) => {
      if (there(id)) return null; if (alone.has(id)) return alone.get(id); const mine = about(id), t = theirs(id), k = was("people", id) || knownIn(W)("people", id), comes = (id) => !!t || !isOff(id);
      const l = mine.filter(([p, v]) => p.length === 5 && p[3] === "people" && named(v) && (t || !on.has(v.id)) && comes(v.id)).map(([, v]) => carry("people", v)).filter((p) => p.first || !p.plusOf || comes(p.plusOf)); // a guest without a name is where whoever brings them is
      let h = null; if (l.length && t) h = { ...t, name: auto(t) ? G.householdName(l) : t.name, people: l }; else if (l.length) {
        const { name = "", group = null, invited = "day", care = null, ...x } = k ? apply({ people: { households: [k] } }, mine).people.households[0] : {}, new1 = (f) => (x[f] && x[f] !== k[f] ? x[f] : null);
        h = { id, name: k && name && name !== k.name && name !== G.householdName(x.people) ? name : G.householdName(l) || "Guest", group, invited, sent: null, sentFor: null, again: [], undated: false, care, was: null, answers: 0, came: [], note: null, ours: new1("ours"), email: new1("email"), phone: new1("phone"), address: new1("address"), people: l };
      }
      alone.set(id, h); return h;
    };
    const one = ([path, v]) => {
      const [part, list, id, f, pid] = path; if (part !== "people") return null;
      /* all of them at once, in another order. Whoever is off here and isn't in it was taken off by the other one */
      if (list === "off" && id === undefined && Array.isArray(v)) { if (whole) return []; whole = true; return [...P.off.filter((x) => ids(x.h).every((id) => typeof to.get(id) === "string")).map((x) => [["people", "off", "-", 0], x]), ...v.flatMap((x, i) => { const l = [["people", "off", "+", P.off.length + i, 1], x]; return one(l) || [l]; })]; }
      if (typeof id !== "string") return null;
      if (list === "off" && id === "+") {
        if (!Array.isArray(v?.h?.people) || !v.h.people.every(named)) return null; const x = carry(part, v), l = x.h.people.filter((p) => !isOff(p.id) && (!on.has(p.id) || to.get(p.id) === OFF && (on.get(p.id).id === x.h.id || leaves(p.id, on.get(p.id).id)))); if (l.length === v.h.people.length) return [[path, x]];
        const spot = new Map(ids(v.h).map((id, i) => [id, v.spots?.[i] ?? i])), goes = new Set(ids({ people: l })); return [...(l.length ? [[path, { ...x, h: { ...x.h, people: l }, spots: l.map((p) => spot.get(p.id) ?? 0) }]] : []), ...v.h.people.filter((p) => !goes.has(p.id)).flatMap((p) => typed(p, on.get(p.id)?.id || v.h.id))];
      }
      if (list === "off" && id === "-" && v?.h) { const l = P.off.filter((x) => x.h.id === v.h.id && tries-- > 0), all = (x) => [...ids(x.h)].sort().join(); if (l.some((x) => alike(x, v))) return null; const x = l.findLast((x) => all(x) === all(v)); return x ? [[path, x]] : null; } // something about them has changed since
      if (list !== "households") return null; const h = houses.get(id), n = h ? null : own(id); if (n && (f !== "people" || pid === ">" || holds(n, pid))) { if (said.has(id)) return []; said.add(id); return [[["people", "households", id], n]]; }
      if (path.length === 3 && h && v === undefined) {
        const k = was(part, id), knew = new Set(ids(k)), mine = k ? (id) => knew.has(id) : h.people.some((p) => to.has(p.id)) ? (id) => to.has(id) : () => true, go = h.people.filter((p) => mine(p.id) && !stays(p.id));
        return go.length === h.people.length ? null : go.map((p) => [[...path, "people", p.id]]);
      }
      /* it comes back, or is new, and somebody is on it here already: then everybody else comes onto that one */
      if (path.length === 3 && h && named(v)) {
        const k = was(part, id), on1 = new Set(ids(h)), l = (Array.isArray(v.people) ? v.people : []).filter((p) => named(p) && !(on1.has(p.id) && !was(part, p.id)));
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
    const go = [...to].filter(([id, t]) => t === OFF && on.has(id)).map(([id]) => id); counts(go.length * on.size);
    if (go.length) {
      const S = JSON.parse(JSON.stringify(guestsOf({ ...is, rev: 0, people: P }))), off = new Set(P.off.flatMap((x) => ids(x.h)));
      for (const id of go) if (!off.has(id)) G.CHANGE.removePerson(S, id); else S.households = S.households.map((h) => (holds(h, id) ? without(h, id) : h)).filter((h) => h.people.length); P = peopleIn(S); look();
    }
    for (const [id, t] of to) {
      const h = typeof t === "string" && H.get(t); if (h) counts(h.people.length); if (!h || !holds(h, id)) continue; for (const x of on.get(id)) if (x !== t) leaves(id, x); // the newest place is the one
      /* a yes only counts for what they were asked, and whoever hasn't heard yet has to hear of it. The other one may have changed either of it */
      const k = was("people", t), p = h.people.find((p) => p.id === id); let n = h; if (k && k.invited !== h.invited && p.reply === "yes") n = { ...n, people: n.people.map((x) => (x === p ? { ...x, reply: null, how: null, on: null, before: null } : x)) };
      if (h.sent && k && (!k.sent || had.get(t)?.newIn) && !n.people.find((x) => x.id === id).reply) { const l = new Set(ids(n)); n = { ...n, newIn: [...new Set([...(had.get(t).newIn || []), ...(n.newIn || []), id])].filter((id) => l.has(id)) }; } put(n);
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
       a payment that was put into a line of its own belongs there, with what was changed about it: somebody else does it now, and the first ones keep something (swap, in money/plain.js)
       what comes back of a cost that is off the list goes to those who have paid for it
       a price is one thing: what it is, whether it is for each guest, and whether it is certain come from the one who changed it last
       a price below what has been paid is what has been paid. One for each guest is another thing: it goes with the list, and what stands beside it as amount is from before, and nobody looks at it
       whoever paid is one of those who give something */
  const FACT = ["amount", "paid", "parts", "how"], OVER = ["state", "kept", "refunded", "backTo"], PRICE = ["state", "amount", "head", "each", "about", "open", "headWas"], sum = (l) => l.reduce((n, x) => n + x.amount, 0), paid = (l) => l.filter((p) => p.paid), fixed = (l) => l.filter((p) => p.paid || !p.rest), short = (t) => (t.length > 40 ? t.slice(0, 39).trimEnd() + "…" : t);
  const how = (p) => p.how ?? null, from = (p) => p.parts.map((x) => x.from), sameFact = (p, q) => (!p?.paid && !q?.paid) || !!p?.paid && p.paid === q?.paid && p.amount === q.amount && how(p) === how(q) && alike(p.parts, q.parts), knew = (p, q) => !p?.paid || !!q?.paid && p.amount === q.amount;
  /* one payment, as they knew it (a), as it is here (b) and as it is on the page (c). Was it paid already, and each of them has changed something about it, then both of it counts */
  const fact = (a, b, c) => {
    if (!a?.paid || !b?.paid || !c?.paid) return sameFact(a, c) ? b : c; const amount = a.amount === c.amount ? b.amount : c.amount, parts = alike(from(a), from(c)) ? b.parts : c.parts;
    return { ...b, amount, paid: a.paid === c.paid ? b.paid : c.paid, how: how(a) === how(c) ? how(b) : how(c), parts: parts.length === 1 ? [{ ...parts[0], amount }] : [parts, c.parts, b.parts].find((l) => sum(l) === amount) || parts };
  };
  /* what it costs, as somebody typed it. With no price there is only what has been paid */
  const priced = (c) => (c.open ? null : c.head ?? c.each ?? c.amount ?? null), repriced = (a, b) => ![a, b].some((c) => c.state === "cancelled") && !alike(priced(a), priced(b));
  /* a cost that is off the list, and something of it is kept: so much comes back, from the last payment on, to whoever it was from (cancel, in money/model.js) */
  const returned = (c) => {
    if (c.state !== "cancelled") return c; const all = paid(c.pays), n = sum(all), most = new Map(); for (const p of all) for (const x of p.parts) most.set(x.from, (most.get(x.from) || 0) + x.amount); const l = c.backTo || [], kept1 = Math.min(c.kept ?? n, n);
    if (sum(l) === n - kept1 && kept1 === (c.kept ?? n) && l.every((x) => x.amount <= (most.get(x.from) || 0))) return c; let back = n - kept1; const backTo = []; for (const p of [...all].reverse()) for (const x of p.parts) { const k = Math.min(back, x.amount); if (k > 0) { backTo.push({ from: x.from, amount: k }); back -= k; } } return { ...c, ...(c.kept != null && { kept: kept1 }), backTo };
  };
  /* what isn't in a list comes in where it stands in another one */
  const weave = (l, there, some) => {
    const here = new Set(l.map((x) => x.id)), after = new Map([[null, []]]); let last = null, n = 0; for (const { id } of there) if (here.has(id)) last = id; else if (some.has(id)) { n++; if (!after.has(last)) after.set(last, []); after.get(last).push(some.get(id)); } return n ? [...after.get(null), ...l.flatMap((x) => [x, ...(after.get(x.id) || [])])] : l;
  };
  /* a page from before says nothing about the costs it knew. A payment that it takes off, and that is paid here, was a bill there: nothing else takes off one that is paid, but for one that was only there because it was paid */
  const supposed = (o, l) => { if (l.some(([p]) => p.length === 4 && p[3] === "who")) return o; const off = new Set(l.flatMap(([p, v]) => (p.length === 5 && p[3] === "pays" && v === undefined ? [p[4]] : []))); return { ...o, pays: o.pays.map((p) => (p.paid && !p.typed && off.has(p.id) ? { ...p, paid: null, parts: [], how: null } : p)) }; };
  const payments = (old, is, steps, was, told, now1) => {
    const about = new Map(), one = (id) => { if (!about.has(id)) about.set(id, { l: [], copy: null }); return about.get(id); };
    for (const x of steps) { const [[part, list, id], v] = x; if (part !== "money") continue; if (list === "costs" && typeof id === "string" && id !== ">") one(id).l.push(x); if (list === "gone") for (const g of Array.isArray(v) ? v : [v]) if (named(g?.c)) { const o = one(g.c.id); if (id !== "-") o.copy = g.c; } }
    if (!about.size) return is;
    const { costs: L0, gone: G0 = [] } = old.money, { costs: L1, gone: G1 = [] } = is.money, off = (l) => new Map(l.map((g) => [g.c.id, g.c])), costs0 = byIds(L0), gone0 = off(G0), costs1 = byIds(L1), gone1 = off(G1), now = new Map(), back = new Map(), lines = new Map(L1.flatMap((c) => c.pays.map((p) => [p.id, c.id]))), lone = new Map();
    for (const [id, { l, copy }] of about) {
      const o = costs0.get(id) || gone0.get(id), whole = l.findLast(([p]) => p.length === 3), came = !!whole && whole[1] !== undefined, left = !!whole && !came, k = was("money", id) || (o && l.length && !came ? supposed(o, l) : undefined); if (!o && !k) continue;
      const v = k ? apply({ costs: [k] }, l.map(([p, ...x]) => [p.slice(1), ...x])).costs[0] : whole?.[1], page = v || copy || k; if (!page) continue; const A = byIds(k?.pays || []), B = byIds(o?.pays || []), C = byIds(page.pays);
      const other = (p) => { const at = lines.get(p); return at && at !== id && costs1.has(id) ? at : null; }, facts = new Map([...new Set([...A.keys(), ...B.keys(), ...C.keys()])].flatMap((id) => { const a = A.get(id), at = other(id); if (!at) return [[id, fact(a, B.get(id), C.get(id))]]; const p = costs1.get(at).pays.find((p) => p.id === id); lone.set(id, [at, fact(a, B.get(id) || p, C.get(id) || p)]); return []; })), news = (M) => [...M].some(([id, p]) => !knew(p, A.get(id))), knownOn = !!k && !came && k.state !== "cancelled";
      let c = costs1.get(id); const say = (text) => told?.push({ part: "money", at: id, text: short(c.name) + text }), STAYS = " stays on the list, because something has been paid.";
      if (knownOn && !(v && v.state !== "cancelled") && o && news(B)) {
        if (!costs0.has(id)) { if (!c) continue; } else { c = { ...omit(left ? copy && gone1.get(id) || o : c, OVER), ...pick(o, OVER), pays: o.pays }; if (o.state !== "cancelled") say(STAYS); }
      } else if (knownOn && !(costs0.has(id) && o.state !== "cancelled") && v && news(C)) { c = { ...omit(c || gone1.get(id) || v, OVER), ...pick(v, OVER), pays: v.pays }; if (v.state !== "cancelled") say(STAYS); }
      if (!c) continue; if (k && v && c.state !== "cancelled") {
        if (repriced(k, v)) c = { ...omit(c, PRICE), ...pick(v, PRICE), ...(k.state === v.state && (now1 || c.state === "agreed") && { state: c.state }) };
        else if (v.open && !k.open && o && o.state !== "cancelled" && priced(o) !== null) c = { ...omit(c, PRICE), ...pick(o, PRICE) }; // something was paid for it while it had no price there, and the other one has said what it costs
      }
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
      const o1 = costs1.get(id); c = returned({ ...c, pays: alike(c.pays, pays) ? c.pays : pays }); if (!o1) back.set(id, c); else if (!alike(o1, c)) now.set(id, c);
    }
    for (const [pid, [at, f]] of lone) { const c = now.get(at) || costs1.get(at), p = c.pays.find((p) => p.id === pid); if (!f?.paid || !p) continue; const same = sameFact(p, f), pays = same ? c.pays : c.pays.map((x) => (x === p ? { ...p, ...pick(f, FACT) } : x)), c1 = returned(same ? c : { ...c, pays, ...(c.state === "cancelled" && { amount: c.amount === sum(paid(c.pays)) ? sum(paid(pays)) : Math.max(c.amount ?? 0, sum(paid(pays))) }) }); if (c1 !== c) now.set(at, c1); }
    /* the list, with those that are back on it, each in its place. And whatever is on it isn't among those that were taken off */
    let costs = weave(L1.map((c) => now.get(c.id) || c), L0, back); const on = new Set(costs.map((c) => c.id)); for (const { at, c } of [...G1].sort((a, b) => a.at - b.at)) if (back.has(c.id) && !on.has(c.id)) { on.add(c.id); costs = [...costs]; costs.splice(Math.min(Math.max(0, at), costs.length), 0, back.get(c.id)); } costs = [...costs, ...[...back].filter(([id]) => !on.has(id)).map(([, c]) => c)]; for (const id of back.keys()) on.add(id);
    const last = new Map(G1.map((g, i) => [g.c.id, i])), gone = G1.filter((g, i) => !about.has(g.c.id) || !on.has(g.c.id) && last.get(g.c.id) === i);
    const give = byIds(is.money.people), had = byIds(old.money.people), some = new Map(costs.flatMap((c) => (about.has(c.id) ? c.pays.flatMap((p) => (p.paid ? from(p) : [])) : [])).filter((id) => !give.has(id)).map((id) => { const p = had.get(id), k = p || was("money", id); return [id, p || k && { ...k, promised: null, gifts: [] }]; }).filter(([, p]) => p)), people = weave(is.money.people, old.money.people, some), there = byIds(people);
    return { ...is, money: { ...is.money, costs, ...(is.money.gone && { gone }), people: [...people, ...[...some].filter(([id]) => !there.has(id)).map(([, p]) => p)] } };
  };

  /* ---------- the budget ----------
     What one of them adds to it, or takes out, is added to what stands here now: so when both of them add something, both sums are in it. For that a page says beside its steps what each press made different ("budget", among what it knew of
     things): own, their own money; gives, what one of the others gives in all, and had, what they had paid by then; come, what of it is still to come; names, who they are, and us, the line of the two of them. Is it a sum that somebody typed for all of it (set), then that is the
     last word: for the budget, for their own money, or for one of the others. Whoever is taken off the list gives nothing, and that is typed too. left: what is still to come of it, for somebody who isn't on the list any more. And so is how much of it is here (here). Undo, and what the other one has done, is always only a difference. A page from before says nothing about it, and then the
     last sum counts, as it did
     budgeted(a, b, op, who)   that, for one press. a, b: the money before it and after it. op, who: which press it was, and about whom */
  const paidBy = once((m) => { const out = new Map(), add = (l, k) => { for (const x of l || []) out.set(x.from, (out.get(x.from) || 0) + k * x.amount); }; for (const c of m.costs) { for (const p of paid(c.pays)) add(p.parts, 1); add(c.backTo, -1); } return (id) => out.get(id) || 0; }), givesOf = (m, p) => (p ? Math.max(p.promised || 0, paidBy(m)(p.id)) : 0); // the same as in money/plain.js
  /* what is still to come, as Money shows it: has somebody paid before their money came, then that much of it must be here already (coming, in money/plain.js). Every press about the budget writes it down like that, so only what is different from there is what they did. A payment alone writes nothing down, and what they said stays as it is */
  const shown = once((m) => (m.budget == null ? m : M.renew({ ...m, people: m.people.map((p) => ({ ...p })) }, "shown")));
  const coming = (p) => byIds((p?.gifts || []).filter((g) => !g.on)), both2 = (a, b) => new Set([...a.keys(), ...b.keys()]), sums = (m) => { const all = m.people.slice(1).reduce((n, p) => n + givesOf(m, p), 0), budget = m.budget == null ? all : Math.max(m.budget, all); return { budget, own: budget - all }; };
  const budgeted = (a, b, op = "", who = null) => {
    const said = [a, b].map((m) => byIds(m.people)), open = (p) => (p?.gifts || []).filter((g) => !g.on), A = byIds(shown(a).people), B = byIds(shown(b).people), us = [a, b].map((m) => m.people[0]?.id), was = sums(a), is = sums(b), gives = {}, come = {}, before = {};
    for (const id of both2(A, B)) {
      const p = A.get(id), q = B.get(id), n = us.includes(id) || (p?.promised || 0) === (q?.promised || 0) ? 0 : givesOf(b, q) - givesOf(a, p), G = coming(p), H = coming(q), k = us.includes(id) ? 0 : paidBy(a)(id); if (n) gives[id] = n; if (k && (n || k > (p?.promised || 0))) before[id] = k;
      /* each of them by its id: how much more, on what day, and the day it had before, if that is another one. What two of them said is to come on one day is one amount (level, in money/plain.js), so it can have the other one's id by now: as */
      const day = (g) => g.due ?? null, as = new Map([...H.values()].filter((y) => !G.has(y.id)).flatMap((y) => { const x = [...G.values()].find((x) => !H.has(x.id) && day(x) === day(y)); return x ? [[y.id, x], [x.id, null]] : []; }));
      const l = alike(open(said[0].get(id)), open(said[1].get(id))) ? [] : [...both2(G, H)].filter((g) => as.get(g) !== null).map((g) => { const x = as.get(g) || G.get(g), y = H.get(g), moved = !!x && !!y && day(x) !== day(y); return [g, (y?.amount || 0) - (x?.amount || 0), day(y || x), ...(moved || as.has(g) ? [moved && [day(x)]] : []), ...(as.has(g) ? [x.id] : [])]; }).filter(([, n, , ...more]) => n || more.length); if (l.length) come[id] = l;
    }
    const p = op === "hereIs" && (B.get(who) || b.people[0]), here = p && [p.id, sum(p.gifts.filter((g) => g.on))], names = Object.fromEntries([...new Set([...Object.keys(gives), ...Object.keys(come), ...(p ? [p.id] : [])])].map((id) => [id, (B.get(id) || A.get(id)).name]));
    const one = b.people[0] || a.people[0], some = Object.keys(gives).length > 0, none = b.budget == null && a.budget != null, own = is.own === was.own || !some && (a.budget ?? null) === (b.budget ?? null) ? 0 : is.budget - was.budget - Object.values(gives).reduce((n, x) => n + x, 0);
    const set = op === "setBudget" ? ["budget", none ? null : is.budget] : op === "weGive" ? ["own", is.own] : (op === "gives" || op === "unhelp") && gives[who] ? [who, givesOf(b, B.get(who))] : null, left = set?.[0] === who && set[1] ? [...coming(B.get(who)).values()].map((g) => [g.id, g.amount, g.due ?? null]) : [];
    return { id: "budget", l: own || some || none || set || here || Object.keys(come).length ? [{ ...(one && { us: [one.id, one.name] }), ...(own && { own }), ...(some && { gives }), ...(Object.keys(before).length && { had: before }), ...(Object.keys(come).length && { come }), ...(Object.keys(names).length && { names }), ...(set && { set }), ...(left.length && { left }), ...(here && { here }), ...(none && { none }) }] : [] };
  };
  /* the same for what somebody else has done, as far as the money before it (a) and after it (b) says. typed: the sums that they typed for all of it, as the server hands them on (told.ts): "budget", "own", somebody's id, and "here " with an id for how much of it is
     here. Those are the last word in every version that is kept for Undo as well, and they are as they stand now. The budget and their own money are two words for one thing, and the later one counts */
  const budgetedBy = (a, b, typed = []) => {
    const { id, l } = budgeted(a, b), A = byIds(a.people), B = byIds(b.people), is = sums(b), more = [], own = typed.findLast((x) => x === "budget" || x === "own");
    for (const x of new Set(typed)) {
      const here = x.startsWith("here "), who = here ? x.slice(5) : x, p = B.get(who), q = p || A.get(who); if (!q || x === "budget" || x === "own" || here && !p) continue;
      if (here && l[0]?.gives?.[who] && !p.gifts.some((g) => !g.on)) { const { [who]: _, ...gives } = l[0].gives, { [who]: _1, ...come } = l[0].come || {}; l[0] = { ...l[0], gives, come }; } // more of it is here than they give: so they give that much, and not that much more
      more.push(here ? { here: [who, sum(p.gifts.filter((g) => g.on))], names: { [who]: q.name } } : { set: [who, givesOf(b, p)], names: { [who]: q.name } });
    }
    if (own) more.push(b.budget == null ? { set: ["budget", null], none: true } : { set: [own, is[own]] }); return { id, l: [...l, ...more] };
  };
  /* the presses one after the other. What was done and taken back again is as if it had never been: then a sum that was typed isn't the last word either. Can't it be read, it counts as nothing said */
  const pressed = (l) => {
    const cents = (n) => Number.isInteger(n) && Math.abs(n) < 1e12, all = (x, f) => x === undefined || box(x) && !Array.isArray(x) && Object.values(x).every(f), each = (x, f) => Object.fromEntries(Object.entries(x || {}).map(([id, y]) => [id, f(y)]));
    const sameDays = (x, o) => Object.entries(x.come || {}).every(([id, l]) => l.every((g) => { const q = o.come?.[id]?.find((z) => z[0] === g[0])?.[3]; return !g[3] && !q || Array.isArray(q) && q[0] === g[2]; })); // it is back on the day it had
    const times = (x, k) => ({ own: k * (x.own || 0), gives: each(x.gives, (n) => k * n), come: each(x.come, (l) => Object.fromEntries(l.map(([g, n]) => [g, k * n]))) });
    const fine = (x) => box(x) && (x.own === undefined || cents(x.own)) && all(x.gives, cents) && all(x.had, cents) && all(x.come, (l) => Array.isArray(l) && l.every((g) => Array.isArray(g) && typeof g[0] === "string" && cents(g[1]))) && all(x.names, (t) => typeof t === "string" && t.length < 200) && (x.left === undefined || Array.isArray(x.left) && x.left.length < 500 && x.left.every((g) => Array.isArray(g) && typeof g[0] === "string" && cents(g[1]) && (g[2] === null || G.isDate(g[2])))) && (x.us === undefined || Array.isArray(x.us) && x.us.length === 2 && x.us.every((t) => typeof t === "string")) && [x.set, x.here].every((y) => y === undefined || Array.isArray(y) && typeof y[0] === "string" && (y[1] === null || cents(y[1])));
    if (!Array.isArray(l) || !l.every(fine)) return null; const out = [], size = (x) => Object.values(x.come || {}).reduce((n, l) => n + l.length, Object.keys(x.gives || {}).length); for (const x of l) { const n = size(x), o = out.at(-1); if (o && o.n === n && !x.set && !x.here && sameDays(x, o.x) && alike(times(x, 1), times(o.x, -1))) out.pop(); else out.push({ x, n }); } return out.map((o) => o.x);
  };
  const budget = (old, is, was) => {
    const l = pressed(was("money", "budget")?.l), had = byIds((l?.length ? shown(old.money) : old.money).people), now = byIds(is.money.people), known = (id) => { const k = was("money", id); return named(k) && !had.has(id) ? k : null; }, day = old.day || is.day;
    /* whoever has paid something stays, or comes back, with what they have paid. Their own money stays as much as it was */
    const left = new Map([...had].filter(([id]) => !now.has(id))), back = new Set([...now.keys()].filter((id) => known(id))); if (!l && !left.size && !back.size) return is;
    const by = paidBy(is.money); if (!l && ![...left.keys(), ...back].some(by)) return is;
    const S = { ...is.money, budget: l ? old.money.budget ?? null : is.money.budget ?? null }, fresh = (p) => ({ ...p, promised: null, gifts: [] }), at = (p) => { const o = had.get(p.id); return !l && now.has(p.id) ? { ...p, gifts: p.gifts.map((g) => ({ ...g })) } : l && o ? { ...p, promised: o.promised, gifts: o.gifts.map((g) => ({ ...g })) } : fresh(p); };
    S.people = weave(is.money.people, old.money.people, left).map(at); if (S.budget != null) for (const id of [...back, ...(l ? [] : left.keys())]) S.budget += by(id);
    /* the first line is always their own. In a wedding with nobody in it yet, or in a version of it from before, it can be missing */
    const [first, called] = old.money.people[0] ? [old.money.people[0].id] : l?.find((x) => x.us)?.us || []; let new1 = null; if (first && S.people[0]?.id !== first) S.people = [S.people.find((p) => p.id === first) || (new1 = fresh({ id: first, name: called, for: null })), ...S.people.filter((p) => p.id !== first)];
    const on = byIds(S.people), same = givers(S.people, day), us = S.people[0], paid0 = l ? paidBy(old.money) : by, then = new Map(), had1 = (id) => Math.max(paid0(id), then.get(id) || 0), gives = (p) => Math.max(p.promised || 0, had1(p.id)); let all = 0, least = 0; for (const p of S.people.slice(1)) { all += gives(p); least += had1(p.id); }
    /* whoever isn't here under this id has another one by now, or none: then they are on the list again, when there is something from them */
    const who = (id, name, n) => { if (!on.has(id) && typeof name === "string") { let p = same.get(name); if (!p) { if (!(n > 0 && S.people.length < 500 && G.clean(name, 60))) return; p = fresh({ id, name, for: null }); S.people.push(p); same.add(p); all += gives(p); least += by(id); } on.set(id, p); } return on.get(id); }, give = (p, n) => { if (!p || p === us) return; const was = gives(p); p.promised = n > 0 ? n : null; all += gives(p) - was; };
    /* More is still to come when something of theirs is, and less comes off that first. When it is about what is here (near), it is the nearest of it, and otherwise the last: givesNow, moreCome and lessCome in money/plain.js */
    const gifts = (p) => { counts(p.gifts.length); return p.gifts; }, open = (p) => gifts(p).filter((g) => !g.on && g.amount > 0).sort((a, b) => ((a.due || "9") < (b.due || "9") ? -1 : (a.due || "9") > (b.due || "9") ? 1 : 0)), shift = (p, n, near, id) => { const l = open(p); if (!near) l.reverse(); if (n > 0 && l[0]) l[0].amount += n; else if (n > 0 && id) p.gifts.push({ id, amount: n, due: null, on: null }); else for (const g of l) { const k = Math.min(g.amount, Math.max(0, -n)); g.amount -= k; n += k; } };
    for (const x of l || []) {
      for (const [id, n0] of Object.entries(x.had || {})) { const n = Math.min(n0, by(id)); if (n <= had1(id)) continue; const p = on.get(id), w = p && p !== us ? gives(p) : 0; then.set(id, n); if (p && p !== us) all += gives(p) - w; }
      const [what, n] = x.set || [], [at, here] = x.here || [], many = S.people.length, typed = !x.set || n === null ? null : ["own", "budget"].includes(what) ? us : who(what, x.names?.[what], n), again = S.people.length > many, said = at && S.budget != null ? who(at, x.names?.[at], 0) : null; let own = S.budget == null ? 0 : Math.max(S.budget, all) - all; const was = typed && (typed === us ? own : gives(typed));
      for (const [id, n] of Object.entries(x.gives || {})) if (id !== what && id !== at) { const p = who(id, x.names?.[id], n); if (p) give(p, gives(p) + n); } if (typed) give(typed, n);
      own = Math.max(0, what === "own" ? n : what === "budget" ? (n ?? 0) - all : said === us ? own : own + (x.own || 0)); if (typed) shift(typed, (typed === us ? own : gives(typed)) - was); if (again && x.left) typed.gifts = x.left.map(([id, amount, due]) => ({ id, amount, due, on: null }));
      if (said) { const all1 = said === us ? own : gives(said); if (here > all1) { for (const g of open(said)) g.amount = 0; if (said === us) own = here; else give(said, here); } else shift(said, all1 - sum(open(said)) - here, true, x.come?.[at]?.find(([, n]) => n > 0)?.[0]); }
      for (const [id, l] of Object.entries(x.come || {})) { const p = who(id, x.names?.[id], 0); if (p && p !== typed && p !== said) for (const [g, n, due, moved, as] of l) { const o = gifts(p).find((y) => !y.on && y.id === g) || as && p.gifts.find((y) => !y.on && y.id === as); if (o) { o.amount += n; o.id = g; if (moved) o.due = due ?? null; } else if (n > 0) p.gifts.push({ id: g, amount: n, due: due ?? null, on: null }); } }
      if (x.own || x.gives || x.set || x.none || said) S.budget = x.none && (what === "budget" || !own && all === least) ? null : own + all;
    }
    /* and what has been paid since, out of what they give: only when it is more than that, they give more */
    if (l && S.budget != null) S.budget = Math.max(S.budget, S.people.slice(1).reduce((n, p) => n + Math.max(p.promised || 0, by(p.id)), 0));
    const stay = (p) => (p === new1 ? S.budget != null : !left.has(p.id) || Math.max(gives(p), by(p.id)) > 0), some = S.people.slice(1).filter(stay); S.people = [...(us && (stay(us) || some.length) ? [us] : []), ...some]; for (const p of S.people) p.gifts = p.gifts.filter((g) => g.on || g.amount > 0);
    /* what is here of it follows, as after every press in Money. It keeps the day it had */
    S.today = day.today; M.renew(S, true); for (const p of S.people) { const i = p.gifts.findIndex((g) => g.on), o = (had.get(p.id) || now.get(p.id))?.gifts.find((g) => g.on); if (i >= 0 && o && o.id === p.gifts[i].id && o.amount === p.gifts[i].amount) p.gifts[i] = o; }
    return { ...is, money: { ...is.money, budget: S.budget, people: alike(S.people, is.money.people) ? is.money.people : S.people } };
  };
  /* Somebody who is off the list can have been given another answer at the same moment, and it goes into the copy that is kept of them (elsewhere). No rule looks at that one before it is put back, so it is made whole here */
  const copies = (old, is) => {
    const had = new Set(old.people.off), off = is.people.off.map((x) => { if (had.has(x)) return x; const h = mend.answers(JSON.parse(JSON.stringify(x.h)), is.day.today, true); return alike(h, x.h) ? x : { ...x, h }; });
    return off.every((x, i) => x === is.people.off[i]) ? is : { ...is, people: { ...is.people, off } };
  };
  /* A family is asked for the evening instead: a yes to the whole day is put aside, and it is there again when they are asked for the day after all (moveOver, in guests/changes.js). Whoever pressed that did it with the answers they knew of. With the
     others it comes out as if they had known: a no stays a no, and a yes is put aside, or comes back. So too in a version that is kept for Undo, when it is from before the family was moved */
  const moved = (old, is, steps, was, now) => {
    const l = new Set(steps.flatMap(([p]) => (p[0] === "people" && p[1] === "households" && p.length > 3 && (now || p[3] === "invited") ? [p[2]] : []))); if (!l.size) return is;
    const from = byIds((now || old).people.households), one = (h, id) => h?.people.find((p) => p.id === id), same = (p, q) => ANSWER.every((k) => alike(p?.[k] ?? null, q?.[k] ?? null)), so = (h, to) => { const x = JSON.parse(JSON.stringify(h)); G.CHANGE.move({ households: [x] }, x.id, to); return x; };
    const households = is.people.households.map((h) => {
      const H = l.has(h.id) ? from.get(h.id) : null, k = H && H.invited !== h.invited ? was("people", h.id) : null; if (!k) return h; counts(h.people.length * 4); const A = so(H, h.invited), B = so(k, h.invited);
      const news = new Set(h.people.filter((p) => { const a = one(H, p.id), b = one(k, p.id); return a && !(b && same(a, b) && same(one(A, p.id), one(B, p.id))) && (!p.reply || same(p, a) || same(p, k.was?.said?.[p.id])); }).map((p) => p.id)); if (!news.size) return h;
      const said = Object.fromEntries(h.people.flatMap((p) => { const x = (news.has(p.id) ? A : h).was?.said?.[p.id]; return x ? [[p.id, x]] : []; })), aside = Object.keys(said).length ? { ...(A.was || h.was), said } : null;
      const came = A.came.length === h.came.length ? A.came.map((c, i) => ({ ...c, said: [...c.said.filter((id) => news.has(id)), ...h.came[i].said.filter((id) => !news.has(id))] })) : A.came;
      return { ...h, people: h.people.map((p) => (news.has(p.id) ? { ...p, ...Object.fromEntries(ANSWER.map((k) => [k, one(A, p.id)[k] ?? null])) } : p)), ...(!alike(aside, h.was ?? null) && { was: aside }), ...(!alike(came, h.came) && { came, answers: came.length }) };
    });
    return households.every((h, i) => h === is.people.households[i]) ? is : { ...is, people: { ...is.people, households } };
  };
  const nothingLost = (old, is, steps, was = () => undefined, told = null, now = null) => { let N = is; if (is.people) N = moved(old, copies(old, everybody(old, N, steps, was)), steps, was, now); if (is.money) N = budget(old, payments(old, N, steps, was, told, now), was); return N; };
  /* now: it is a version that is kept for Undo, and what the other one did has been put together with the rest already */
  const upon = (W, steps, was = () => undefined, now, told) => { const R = ready(W, steps, was, now), V = now ? beside(R, steps, now) : R, l = listed(V, now ? steps : meeting(V, steps, was), was); return nothingLost(V, apply(V, onto(V, l, was, now), elsewhere), l, was, told, now); };
  return { onto, meeting, ready, listed, nothingLost, upon, knownIn, knownOf, budgeted, budgetedBy };
})();
const take = (W, steps, was, told) => { const old = asTyped(W), is = upon(old, steps, was, undefined, told); try { const N = settle(is); if (!wrong(N).length) return N; } catch { /* then it needs mending as well */ } return settle(mend(is, old)); };

const mend = (() => {
  const { clean, isDate, partnerOf, householdName } = G, FOODS = ["vegetarian", "vegan", "pescatarian", "halal"], sum = (l, f) => l.reduce((n, x) => n + f(x), 0), words = (t, most) => (typeof t === "string" && clean(t, most)) || null;
  const only = () => { const seen = new Set(); return (k) => !seen.has(k) && !!seen.add(k); };
  /* everybody in one place: in the newest one. places: [[id, place], ...], old: the places from before */
  const newest = (places, old) => { const at = new Map(); for (const [id, k] of places) if (!at.has(id) || !old.has(k)) at.set(id, k); return at; };

  /* ---------- the people ---------- */
  /* When an invitation was sent and what for, what they have answered, and what of it came from their page. part: it is a copy that is off the list. Others of them can still be on it, or in a copy of their own, and what it says about those stays */
  const answers = (h, today, part) => {
    const l = h.people, upTo = (d) => (!isDate(d) ? null : d > today ? today : d), by = new Map(l.map((p) => [p.id, p])), here = (id) => part || by.has(id);
    h.sent = upTo(h.sent); if (h.sent) { h.sentFor ||= h.invited; h.again = h.again.map(upTo).filter((d) => d && d >= h.sent).sort(); } else Object.assign(h, { sentFor: null, again: [], undated: false });
    /* the yes that was put aside when they were invited for something else comes back when they are invited for that again */
    if (h.was) { for (const [id, a] of Object.entries(h.was.said)) if (!here(id) || a.reply !== "yes" || !upTo(a.on)) delete h.was.said[id]; if (h.was.to === h.invited) for (const p of l) if (!p.reply && h.was.said[p.id]) Object.assign(p, h.was.said[p.id]); if (!h.sent || h.was.to !== h.sentFor || h.was.to === h.invited || !Object.keys(h.was.said).length) h.was = null; }
    for (const p of l) if (p.reply) { p.how ||= "told"; p.on = upTo(p.on) || today; const b = p.before; if (b && (b.reply === p.reply || !isDate(b.on))) p.before = null; else if (b && b.on > p.on) b.on = p.on; } else p.how = p.on = p.before = null;
    h.came = h.came.map((c) => ({ ...c, on: upTo(c.on) || today, ...Object.fromEntries(["said", "food", "needs", "named"].map((k) => [k, c[k].filter((id) => here(id) && (k !== "said" || !by.has(id) || by.get(id).how === "link"))])) })).sort((a, b) => (a.on < b.on ? -1 : a.on > b.on ? 1 : 0)); h.answers = h.came.length; return h;
  };
  const people = (W, was) => {
    const P = copy(W.people), today = W.day.today, upTo = (d) => (!isDate(d) ? null : d > today ? today : d), all = (P) => P.households.flatMap((h) => h.people.map((p) => [p.id, h.id + " " + p.id])), at = newest(all(P), new Set(was ? all(was.people).map((x) => x[1]) : []));
    for (const h of P.households) h.people = h.people.filter((p) => at.get(p.id) === h.id + " " + p.id); P.households = P.households.filter((h) => h.people.length);
    for (const h of P.households) {
      const l = h.people, by = (id) => l.find((p) => p.id === id);
      for (const p of l) { p.first = clean(p.first, 60); p.last = clean(p.last, 60); if (!p.first && p.last) { p.first = p.last; p.last = ""; } if (p.plusOf && p.first === "" && p.last) p.last = ""; }
      /* whose guest somebody is */
      for (const p of l) { const x = by(p.plusOf); if (p.plusOf && (!x || x === p || x.plusOf || x.child)) p.plusOf = null; }
      for (const p of l) if (p.plusOf && !p.child && l.find((x) => x.plusOf === p.plusOf && !x.child) !== p) p.plusOf = null;
      for (const p of l) if (!p.first && !p.plusOf) { const x = l.filter((x) => x !== p && x.first && !x.plusOf && !x.child && (p.child || !l.some((y) => y.plusOf === x.id && !y.child))).sort((a, b) => !!a.pair - !!b.pair)[0]; if (x) p.plusOf = x.id; else p.first = p.child ? "Child" : "Guest"; }
      h.name = clean(h.name, 120) || householdName(l); for (const k of ["group", "note", "ours", "email", "phone", "address"]) h[k] = words(h[k], 1000);
      answers(h, today); for (const p of l) { if (!FOODS.includes(p.diet)) p.diet = null; p.allergy = words(p.allergy, 300); p.needs = words(p.needs, 120); p.short = words(p.short, 40); p.ate = !!(p.ate || p.diet || p.allergy); }
    }
    /* who is with whom, and who is kept apart: both ways, and nobody twice */
    const on = new Map(P.households.flatMap((h) => h.people.map((p) => [p.id, { h, p }]))), both = (a, b) => a && b && a.p !== b.p && !a.p.child && !b.p.child && a.p.pair === b.p.id && b.p.pair === a.p.id && partnerOf(a.h, a.p) === b.p.id && partnerOf(b.h, b.p) === a.p.id;
    for (const x of [...on.values()].filter((x) => x.p.pair && !both(x, on.get(x.p.pair)))) x.p.pair = null;
    const new1 = only(); P.apart = P.apart.filter((two) => { const [a, b] = two.map((id) => on.get(id)); return a && b && a.p !== b.p && partnerOf(a.h, a.p) !== b.p.id && new1([...two].sort().join()); });
    /* whoever is on the list isn't off it as well */
    const new2 = only(); for (const id of on.keys()) new2(id);
    P.off = P.off.map((x) => { const l = x.h.people, keep = l.map((p) => new2(p.id)); return { ...x, on: upTo(x.on) || today, h: answers({ ...x.h, name: clean(x.h.name, 120) || householdName(l), people: l.filter((_, i) => keep[i]) }, today, true), spots: l.map((_, i) => x.spots[i] ?? i).filter((_, i) => keep[i]) }; }).filter((x) => x.h.people.length);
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
  return Object.assign((W, was = null) => {
    let N = W; const one = (k, f) => { const q = f(N, was); if (q !== N[k]) N = { ...N, [k]: q }; };
    one("people", people); one("room", room); if (N.run) one("run", (W) => (Run.faults(W.run).length ? Run.mended(W.run) : W.run)); let bad = true; try { bad = wrong(settle(N), ["money"]).length > 0; } catch { /* the sums can't even be done */ } if (bad) one("money", money); return N;
  }, { answers });
})();
