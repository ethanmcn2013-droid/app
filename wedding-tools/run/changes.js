/* ===== every change of the run sheet =====
   Each takes a wedding whose run and day are copies of its own, changes them, and gives back the sentence to show. null: nothing changed, or it is not there any more. m is always a minute of the day (words.js).
     the day     hour("ceremony" | "evening", m)  for all the tools: it stands in the details of the day, and what hangs on it goes along
                 move(id, m, after)  after: what comes after it goes along, up to the next hour that others were told      long(id, minutes, after)      usual(id)  its time is as usual again
                 these([ids], by)  only these, all by as many minutes
     things      add(line, id)  line: what readLine() made of some words, or the same with where and note. A usual thing is moved or comes back, and is never there twice.  id: from newOwn(), or none      out(id)      back(id)
     words       say(id, words)  "" for a usual one: as usual      place(id, words)      note(id, words)      who(id, [ids])
     sharing     give(id, on, name)  id: a guest, or one of the couple. name: for somebody who isn't on the list, with an id from newOwn()      take(id)      along("tables" | "food", true | false)  whether that goes along to who has it
     on the day  done(id, m | null)      late({ from, by } | null)
   said(was, is)        the sentence for what came from the page of whoever has it. null: nothing one would tell
   move(S, "ceremony", m, "alone")   only the ceremony, or the evening, gets another hour. Without "alone" all that hangs on it goes along
   movedWith(was, is)   how many things have another time, when another tool changed the hour
   lasts(n)             "30 minutes", "an hour and 30 minutes" */
const { CHANGE, said, movedWith, newOwn, lasts } = (() => {
const FIELDS = ["id", "at", "long", "what", "where", "who", "note", "gone"], minute = (m) => Number.isInteger(m) && m >= 0 && m <= LAST, onItsOwn = (id) => id === "ceremony" || id === "evening";
/* the day as it is now. S is written into, so it is worked out anew each time */
const now = (S) => dayOf({ ...S }), kept = (S, id) => S.run.list.find((x) => x.id === id), inDay = (D, id) => D.list.find((x) => x.id === id), anywhere = (D, id) => inDay(D, id) || D.out.find((x) => x.id === id);
/* changes what is kept of one thing. undefined: as usual again. With nothing left to say about it, it leaves the list */
const set = (S, id, patch) => {
  const l = S.run.list, i = l.findIndex((x) => x.id === id); if (i < 0 && l.length >= 200) return false; const x = { ...(i < 0 ? { id } : l[i]), ...patch }, next = Object.fromEntries(FIELDS.filter((k) => x[k] !== undefined).map((k) => [k, x[k]]));
  if (Object.keys(next).length < 2) { if (i >= 0) l.splice(i, 1); } else if (i < 0) l.push(next); else l[i] = next; return true;
};
/* the time of one of them. Nothing when it comes out where it usually is, and stands there without a word from anybody */
const at = (S, D, id, m) => ({ at: D.usual[id] === m && D.stands.includes(id) ? undefined : hang(S, id, m) });
const shift = (S, D, ids, by) => ids.filter((id) => { const m = inDay(D, id).plan + by; return minute(m) && set(S, id, at(S, D, id, m)); }).length, along = (n) => (n ? `, and ${many(n)} after that moved with it` : "");
const many = (n) => (n === 1 ? "one thing" : `${n} things`), names = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
const lasts = (n) => { const h = Math.floor(n / 60), m = n % 60; return [h && (h === 1 ? "an hour" : `${h} hours`), m && (m === 1 ? "a minute" : `${m} minutes`)].filter(Boolean).join(" and ") || "no time at all"; };
const firstOf = (S, id) => { const i = PAIR.indexOf(id), o = i < 0 && G.personBy(S.people, id); return i >= 0 ? Couple.seats(S.day)[i] : o ? G.called(o.h, o.p) : ""; };
/* how an hour goes into the details of the day: the way they write it there, and always so that it is read as this one again */
const hourWords = (m, when, was) => { const day = `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`, half = m % 60 ? clock(m, true) : clock(m, true).replace(":00", ""); return [/^(1[3-9]|2[0-3])[:.]\d\d$/.test((was || "").trim()) && day, spoken(m), half, day].find((t) => t && hourOf(t, when) === m) || null; };
const newOwn = () => { const c = globalThis.crypto; if (c.randomUUID) return `wr-${c.randomUUID()}`; const b = c.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return `wr-${[h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-")}`; };
const movedWith = (was, is) => { const old = new Map(dayOf(was).list.map((x) => [x.id, x.plan])); return dayOf(is).list.filter((x) => !onItsOwn(x.id) && old.has(x.id) && old.get(x.id) !== x.plan).length; };

const CHANGE = {
  hour: (S, which, m, alone = false) => {
    if (!onItsOwn(which) || !minute(m)) return null; const [key, when] = which === "ceremony" ? ["at", "day"] : ["eveningAt", "evening"], words = hourWords(m, when, S.day[key]); if (!words || hourOf(S.day[key], when) === m) return null;
    const was = { ...S, day: { ...S.day } }, D = now(S); S.day[key] = words; if (alone) for (const x of D.list) if (!onItsOwn(x.id)) { const N = now({ ...S }), y = inDay(N, x.id); if (y && y.plan !== x.plan) set(S, x.id, at(S, N, x.id, x.plan)); } const n = alone ? 0 : movedWith(was, { ...S }); return `${which === "ceremony" ? "The ceremony is" : "The evening guests come"} at ${spoken(m)} now${n ? `, so ${many(n)} moved with ${which === "ceremony" ? "it" : "them"}` : alone ? ", and everything else stays" : ""}.`;
  },
  move: (S, id, m, after = false) => {
    if (onItsOwn(id)) return CHANGE.hour(S, id, m, after === "alone"); const D = now(S), x = inDay(D, id), by = x && minute(m) ? m - x.plan : 0; if (!by || !set(S, id, at(S, D, id, m))) return null;
    return `${isAt(x, m)} now${along(after ? shift(S, D, behind(D, id), by) : 0)}.`;
  },
  /* these ones and nobody else, all by as much: "The family photos and the drinks are 30 minutes later now." */
  these: (S, ids, by) => { const D = now(S), l = [].concat(ids).filter((id) => inDay(D, id) && !onItsOwn(id)); return Number.isInteger(by) && by && l.length && shift(S, D, l, by) ? `${((t) => t[0].toUpperCase() + t.slice(1))(names(l.map((id) => inDay(D, id).the)))} ${l.length > 1 || isMany(inDay(D, l[0])) ? "are" : "is"} ${lasts(Math.abs(by))} ${by > 0 ? "later" : "earlier"} now.` : null; },
  long: (S, id, minutes, after = false) => {
    const D = now(S), x = inDay(D, id); if (!x || !Number.isInteger(minutes) || minutes < 0 || minutes > 1440 || minutes === x.long || !set(S, id, { long: minutes === USUAL.find((u) => u.id === id)?.long ? undefined : minutes })) return null;
    return `${x.what}: ${lasts(minutes)} now${along(after ? shift(S, D, behind(D, id), minutes - x.long) : 0)}.`;
  },
  usual: (S, id) => { const D = now(S); if (!inDay(D, id) || !D.stands.includes(id) || kept(S, id)?.at === undefined) return null; set(S, id, { at: undefined }); return `${isAt(inDay(now(S), id))} again, as usual.`; },
  add: (S, line, id = newOwn()) => {
    if (!line) return null; const D = now(S), more = { ...(line.long != null && { long: line.long }), ...(line.who?.length && { who: line.who.slice(0, 12) }) };
    if (line.id) { // one of the usual ones: it is there and moves, or it comes back
      const was = JSON.stringify([S.run.list, S.day]), there = !!inDay(D, line.id); if (!set(S, line.id, { gone: undefined, ...more })) return null; const say = line.at == null ? null : onItsOwn(line.id) ? CHANGE.hour(S, line.id, line.at) : void set(S, line.id, at(S, D, line.id, line.at));
      const x = inDay(now(S), line.id); return !x || JSON.stringify([S.run.list, S.day]) === was ? null : say || `${isAt(x)}${there ? " now" : ""}.`;
    }
    const what = G.clean(line.what, 120), where = G.clean(line.where, 120), note = G.clean(line.note, 500); if (!what || !minute(line.at) || anywhere(D, id)) return null;
    return set(S, id, { at: hang(S, id, line.at), what, ...more, ...(where && { where }), ...(note && { note }) }) ? `${isAt(inDay(now(S), id))}.` : null;
  },
  out: (S, id) => { const x = inDay(now(S), id); return x && set(S, id, { gone: true }) ? `You took out ${x.the}.` : null; },
  back: (S, id) => { if (!now(S).out.some((x) => x.id === id)) return null; set(S, id, { gone: undefined }); return `${isAt(inDay(now(S), id))} again.`; },
  say: (S, id, words) => {
    const x = anywhere(now(S), id), t = G.clean(words, 120), usual = x && !x.own && anywhere(now({ ...S, run: { ...S.run, list: S.run.list.map((y) => (y.id === id ? { ...y, what: undefined } : y)) } }), id).what; if (!x || x.own && !t || (t || usual) === x.what) return null;
    return set(S, id, { what: !t || t === usual ? undefined : t }) ? `${x.what}: it says ${t || usual} now.` : null;
  },
  place: (S, id, words) => { const x = anywhere(now(S), id), t = G.clean(words, 120); return !x || t === (kept(S, id)?.where || "") || !set(S, id, { where: t || undefined }) ? null : t ? `${x.what}: ${t} now.` : `${x.what}: it doesn't say where any more.`; },
  note: (S, id, words) => { const x = anywhere(now(S), id), t = G.clean(words, 500); return !x || t === x.note || !set(S, id, { note: t || undefined }) ? null : t ? `You ${x.note ? "changed the" : "wrote a"} note for ${x.the}.` : `The note for ${x.the} is gone.`; },
  who: (S, id, ids) => {
    const x = anywhere(now(S), id), l = [...new Set(ids || [])].filter((k) => firstOf(S, k)).slice(0, 12), had = kept(S, id)?.who || []; if (!x || l.length === had.length && l.every((k, i) => k === had[i]) || !set(S, id, { who: l.length ? l : undefined })) return null;
    return l.length ? `${names(l.map((k) => firstOf(S, k)))} look${l.length > 1 ? "" : "s"} after ${x.the} now.` : `Nobody looks after ${x.the} now.`;
  },
  give: (S, id, on, name = "") => { const n = G.clean(name, 120) || nameOfId(S, id), l = S.run.given; if (!n || !G.isDate(on) || l.length >= 12 || l.some((g) => g.id === id)) return null; l.push({ id, name: n, on }); return `${firstOf(S, id) || n} has the run sheet now.`; },
  take: (S, id) => { const i = S.run.given.findIndex((g) => g.id === id); if (i < 0) return null; const [g] = S.run.given.splice(i, 1); return `${firstOf(S, id) || g.name} doesn't have the run sheet any more.`; },
  along: (S, what, goes) => {
    if (what !== "tables" && what !== "food") return null; const not = S.run.without || [], l = ["tables", "food"].filter((k) => (k === what ? !goes : not.includes(k))); if (l.length === not.length) return null; S.run.without = l; return `${what === "tables" ? "Who sits where" : "What people can't eat or need"} ${goes ? "goes along again" : "doesn't go along now"}.`;
  },
  done: (S, id, m) => onIt(S, { done: [id, m] }), late: (S, late) => onIt(S, { late }),
};
const onIt = (S, ask) => { const was = { ...S }, is = onDay(was, ask), say = is && said(was, is); if (say) S.run.live = is.run.live; return say || null; };
const said = (was, is) => {
  const a = liveOn(was), b = liveOn(is), D = dayOf(is), only = (x, y) => D.list.filter((t) => x.done[t.id] !== undefined && y.done[t.id] === undefined), on = only(b, a), off = only(a, b);
  const who = b.late?.who && firstOf(is, b.late.who); // whoever pressed it on their phone
  if (JSON.stringify(a.late) !== JSON.stringify(b.late)) return b.late ? `${who ? `${who} says everything` : "Everything"} from ${spoken(b.late.from)} on is ${lasts(b.late.by)} later.` : "Everything is at its own time again.";
  return on.length > 1 ? `${on.length} things are ticked off.` : on.length ? `${on[0].what}: ticked off at ${clock(b.done[on[0].id])}.` : off.length ? `${off[0].what}: not ticked off any more.` : null;
};
return { CHANGE, said, movedWith, newOwn, lasts };
})();
