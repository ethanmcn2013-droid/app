/* === steps ===
   What was changed, as a list of steps: small enough to send, and good on a wedding that somebody else has changed in the meantime.
     diff(was, is)      the steps from one to the other
     apply(W, steps, lost)    a new wedding with them. What a step is about isn't there any more: it is left out, or done where lost(W, path) says it is now. apply(was, diff(was, is)) is `is`, always
     alike(a, b)        the same, whatever order their keys are in
     digest(x)          a short sum of all of it, whatever order the keys are in. Two that are alike have the same one
   A step is [path, value], and [path] when what stands there is gone. A path goes from the wedding inwards: ["people", "households", "wh-1", "people", "wg-4", "reply"].
   Things with an id go by it, wherever they stand in their list. A new one comes in at the end, and [...list, ">"], [id, after] puts it behind another one (null: first).
   A list of the same length whose things have no id goes by place: chairs, the couple. [...list, "=", place, was], value: only when `was` still stands there, so nobody gets up for somebody who had left that chair already.
   Of any other list it says what came in and what went:
     [...list, "+", place, nth], value     it comes in there. nth: so many of the same are in it then, so nothing comes in twice        [...list, "-", left], value     it goes, until so many of the same are left
     [...list, "#"], length                for a list that says the same more than once, the chairs of a table: it is so long now, and what is new in it follows by place
   It knows no names of fields, and never writes into what it was given: what hasn't changed is the same object as before.
   LONG is as long as any list may be (src/server/wedding/tools/check.ts), and MOST is all that one call may do, counted in things of the lists it goes through. The largest wedding there can be, sent in one go, comes to 15 million */
const { diff, apply, alike, digest } = (() => {
  const LONG = 5000, MOST = 2e7;
  const box = (x) => x !== null && typeof x === "object", map = (x) => box(x) && !Array.isArray(x), keys = (o) => Object.keys(o).filter((k) => o[k] !== undefined);
  const alike = (a, b) => {
    if (a === b) return true; if (!box(a) || !box(b) || Array.isArray(a) !== Array.isArray(b)) return false;
    if (Array.isArray(a)) return a.length === b.length && a.every((x, i) => alike(x, b[i])); const k = keys(a); return k.length === keys(b).length && k.every((x) => b[x] !== undefined && alike(a[x], b[x]));
  };
  const byId = (l) => l.every((x) => map(x) && typeof x.id === "string") && new Set(l.map((x) => x.id)).size === l.length;
  const idsIn = (x, out = []) => { if (Array.isArray(x)) for (const y of x) idsIn(y, out); else if (box(x)) { if (typeof x.id === "string") out.push(x.id); for (const k in x) idsIn(x[k], out); } return out; };
  const count = (l, v) => l.reduce((n, x) => n + alike(x, v), 0);
  /* the longest run of things that already stand in the right order: all the others are moved */
  const stay = (l) => { const at = [], from = []; l.forEach((n, i) => { let a = 0, z = at.length; while (a < z) { const m = (a + z) >> 1; if (l[at[m]] < n) a = m + 1; else z = m; } from[i] = a ? at[a - 1] : -1; at[a] = i; }); const out = new Set(); for (let i = at.at(-1) ?? -1; i >= 0; i = from[i]) out.add(l[i]); return out; };
  const lists = (was, is, at, out) => {
    if (byId(was) && byId(is)) {
      const old = new Map(was.map((x) => [x.id, x])), now = new Set(is.map((x) => x.id)); for (const x of was) if (!now.has(x.id)) out.push([[...at, x.id]]);
      for (const x of is) if (old.has(x.id)) walk(old.get(x.id), x, [...at, x.id], out); else out.push([[...at, x.id], x]);
      const have = [...was.filter((x) => now.has(x.id)), ...is.filter((x) => !old.has(x.id))].map((x) => x.id), to = new Map(is.map((x, i) => [x.id, i])), fine = stay(have.map((id) => to.get(id)));
      is.forEach((x, i) => { if (!fine.has(i)) out.push([[...at, ">"], [x.id, is[i - 1]?.id ?? null]]); }); return;
    }
    const plain = (l) => !l.some(box);
    if (was.length === is.length) {
      if (plain(was) && plain(is)) { is.forEach((x, i) => { if (x !== was[i]) out.push([x === null && typeof was[i] === "string" ? [...at, "=", i, was[i]] : [...at, i], x]); }); return; }
      /* the same thing, and something about it is new: then only that. Something else in its place: then the one went and the other came */
      if (is.every((x, i) => alike(x, was[i]) || map(x) && map(was[i]) && idsIn(x).sort().join() === idsIn(was[i]).sort().join())) { is.forEach((x, i) => walk(was[i], x, [...at, i], out)); return; }
    } else if (plain(was) && plain(is) && [was, is].some((l) => new Set(l).size < l.length)) { out.push([[...at, "#"], is.length]); is.forEach((x, i) => { if (x !== (i < was.length ? was[i] : null)) out.push([[...at, i], x]); }); return; }
    const steps = [], seen = []; for (const x of was) if (!count(seen, x)) { seen.push(x); const n = count(is, x); if (n < count(was, x)) steps.push([[...at, "-", n], x]); }
    is.forEach((x, i) => { const n = count(is.slice(0, i + 1), x); if (n > count(was, x)) steps.push([[...at, "+", i, n], x]); });
    const fits = (steps) => alike(steps.reduce((l, [path, v]) => inList(l, path.slice(at.length), v), was), is) && !!out.push(...steps); if (fits(steps)) return;
    /* they stand in another order now: what was moved goes, and comes in where it stands. Only a list that says the same more than once comes as a whole */
    const to = was.map((x) => is.findIndex((y) => alike(x, y))), kept = to.filter((n) => n >= 0), fine = stay(kept); if (new Set(kept).size < kept.length || !fits([...was.flatMap((x, i) => (fine.has(to[i]) ? [] : [[[...at, "-", 0], x]])), ...is.flatMap((x, i) => (fine.has(i) ? [] : [[[...at, "+", i, count(is.slice(0, i + 1), x)], x]]))])) out.push([at, is]);
  };
  const walk = (was, is, at, out) => {
    if (was === is) return; if (Array.isArray(was) && Array.isArray(is)) { lists(was, is, at, out); return; } if (!map(was) || !map(is)) { if (!alike(was, is)) out.push([at, is]); return; }
    for (const k of keys(was)) if (is[k] === undefined) out.push([[...at, k]]); for (const k of keys(is)) if (was[k] === undefined) out.push([[...at, k], is[k]]); else walk(was[k], is[k], [...at, k], out);
  };
  const inList = (l, [how, a, b], v) => {
    if (how === ">") { if (!Array.isArray(v)) return l; const [id, after] = v, x = l.find((x) => x?.id === id), i = l.findIndex((x) => x?.id === after); if (!x || id === after || after !== null && i < 0) return l; const rest = l.filter((y) => y !== x); rest.splice(after === null ? 0 : rest.findIndex((y) => y?.id === after) + 1, 0, x); return rest; }
    if (how === "+") { if (count(l, v) >= (b ?? 1)) return l; const n = [...l]; n.splice(Math.max(0, Math.min(Number.isInteger(a) ? a : l.length, l.length)), 0, v); return n; }
    if (how === "-") { let n = count(l, v) - (Number.isInteger(a) ? a : 0); if (n <= 0) return l; return l.filter((x) => !(n > 0 && alike(x, v) && n--)); }
    if (how === "=") return Number.isInteger(a) && a >= 0 && a < l.length && l[a] === b ? l.map((x, i) => (i === a ? v : x)) : l;
    if (how === "#") return Number.isInteger(v) && v >= 0 && v <= LONG ? Array.from({ length: v }, (_, i) => (i < l.length ? l[i] : null)) : l;
    return null;
  };
  const apply = (W, steps, lost = null) => {
    let work = 0; const mine = new Set(), own = (x) => { if (mine.has(x)) return x; const n = Array.isArray(x) ? [...x] : { ...x }; mine.add(n); return n; }, root = own(W);
    const one = (path, step, again) => {
      const way = []; let x = root, i = 0; // where it is now. Nothing is touched until all of it was found
      for (; i < path.length - 1; i++) { const k = path[i]; if (Array.isArray(x)) { if (typeof k === "string" && /^[-+=]$/.test(k)) break; const n = typeof k === "number" ? k : x.findIndex((y) => y?.id === k); if (!(n >= 0 && n < x.length)) { x = undefined; break; } way.push(n); x = x[n]; } else { if (!map(x) || !Object.hasOwn(x, k)) { x = undefined; break; } way.push(k); x = x[k]; } if (!box(x)) { x = undefined; break; } }
      const k = path[i], gone = step[1] === undefined; if (k === "__proto__") return; if (x === undefined || k === undefined) { const other = again && lost?.(root, path); if (other) one(other, step, false); return; }
      let to = null; if (Array.isArray(x)) {
        if (typeof k === "number") { if (!(k >= 0 && k < x.length) || gone) return; } else { to = inList(x, path.slice(i), step[1]); if ((work += Math.max(x.length, to ? to.length : 0)) > MOST) throw new RangeError("that is too much for one save"); if (to === x) return; if (!to) { const n = x.findIndex((y) => y?.id === k); if (gone ? n < 0 : !map(step[1]) || step[1].id !== k) return; to = gone ? x.filter((_, j) => j !== n) : n < 0 ? [...x, step[1]] : x.map((y, j) => (j === n ? step[1] : y)); } }
      } else if (gone && !Object.hasOwn(x, k)) return;
      let at = root; for (const [j, k] of way.entries()) at = at[k] = to && j === way.length - 1 ? to : own(at[k]); if (to) { mine.add(to); return; } if (gone) delete at[k]; else at[k] = step[1];
    };
    for (const step of steps) one(step[0], step, true); return root;
  };
  const digest = (x) => {
    let n = 0x811c9dc5; const add = (t) => { for (let i = 0; i < t.length; i++) n = Math.imul(n ^ t.charCodeAt(i), 0x01000193) >>> 0; };
    const go = (x) => { if (Array.isArray(x)) { add("["); x.forEach(go); add("]"); } else if (box(x)) { add("{"); for (const k of keys(x).sort()) { add(k + ":"); go(x[k]); } add("}"); } else add(JSON.stringify(x ?? null) + ","); }; go(x); return n.toString(36);
  };
  return { diff: (was, is) => { const out = []; walk(was, is, [], out); return out; }, apply, alike, digest };
})();
