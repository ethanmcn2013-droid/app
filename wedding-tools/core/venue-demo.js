/* === venue, in the demo ===
   A venue in memory, for the weddings called "venue" and "venue-new", and only while nobody else has said who the venue is. The app leaves this file out: there Core.venue.set() is told by the server.
   It answers after a moment. Twenty seconds after a room is taken it changes it, and when that is answered it asks for the number.
     Core.venue.play.do("change" | "ask" | "newer" | "gone" | "silent" | "slow" | "back")   the same at once, for a check or whoever shows it.   play.pace(0)   nothing by itself */
/* the usual wedding and the first evening, at a house that draws its own rooms: ?w=venue and ?w=venue-new. They are not in the menu */
const atHouse = (W) => JSON.parse(JSON.stringify(W).replaceAll("The Orchard", "Ballyhale House").replaceAll("County Wicklow", "County Kilkenny")); Object.assign(ALL, { venue: () => atHouse(ALL.mara()), "venue-new": () => atHouse(ALL.empty()) });
Venue.demo((v) => {
  const T1 = (id, shape, seats, x, y, no, rot = 0, name) => ({ id, shape, seats, x, y, rot, no, ...(name && { name }) }), item = (kind, x, y, w, h) => ({ id: kind, kind, x, y, w, h }), fix = (kind, x, y, w, wall) => ({ kind, x, y, w, ...(wall && { wall }) });
  const orangery = (v) => ({ id: "orangery", version: v, name: "The Orangery", note: "Glass on two sides, and it opens to the garden.", on: v > 1 ? "2026-07-16" : "2026-05-11", canMove: true,
    room: { w: 24, h: 14.6, fixtures: [fix("door", 12, 14.6, 1.8, "s"), fix("door", 24, 12.4, 1.2, "e"), fix("window", 4, 14.6, 4, "s"), fix("window", 19.5, 14.6, 4, "s"), fix("window", 0, 3.6, 3, "w"), fix("window", 0, 10.4, 3, "w"), fix("fire", 24, 7.6, 1.8, "e")] },
    plan: { tables: [T1("a", "top", 8, 12, 1.75, 1), ...[[2.6, 4.2], [5.9, 4.2], [18.1, v > 2 ? 4.8 : 4.2], [21.2, 4.2], [2.6, 7.7], [5.9, 7.7], [18.1, 7.7], [21.2, 7.7], [2.6, 11.2], [5.9, 11.2], [18.1, 11.2], [21.2, 11.2]].map(([x, y], i) => T1("r" + (i + 1), "round", v > 1 && i === 4 ? 8 : 10, x, y, i + 2)), ...(v > 1 ? [T1("r13", "round", 10, 9.2, 12.2, 14), T1("r14", "round", 10, 14.8, 12.2, 15)] : [])],
      items: [item("band", 12, 4.4, 4, 1.7), item("dance", 12, v > 1 ? 7.9 : 8.7, 5, 5), item("bar", 21, 1.2, 4.4, .8), item("cake", 6.9, 1.6, .9, .9)] } });
  const barn = (v) => ({ id: "barn", version: v, name: "The Long Barn", note: "Long tables under the old beams.", on: v > 1 ? "2026-07-16" : "2026-05-11", canMove: true,
    room: { w: 26, h: 12.8, fixtures: [fix("door", 13, 12.8, 2.4, "s"), fix("door", 0, 6.4, 1.2, "w"), ...[4, 9.5, 16.5, 22].map((x) => fix("window", x, 0, 1.4, "n")), fix("pillar", 8.6, 6.4, .3), fix("pillar", 17.4, 6.4, .3)] },
    plan: { tables: [T1("a", "top", 8, 13, 1.75, 1), ...[[3.3, 3.7, 60], [6.5, 3.7, 60], [19.5, 3.7, 120], [22.7, 3.7, 120], [3.3, 9.1, 60], [6.5, 9.1, 60], [19.5, 9.1, 120], [22.7, 9.1, 120]].map(([x, y, r], i) => T1("l" + (i + 1), "long", v > 1 && i === 6 ? 12 : 14, x, y, i + 2, r)), ...(v > 1 ? [T1("l9", "long", 14, 13, 10.6, 10, 0)] : [])],
      items: [v > 1 ? item("dance", 13, 6, 6, 4.4) : item("dance", 13, 7.2, 6, 5), item("bar", 25.3, 6.4, .8, 3.4), item("cake", 8.3, 1.5, .9, .9)] } });
  const library = (v) => ({ id: "library", version: v, name: "The Library", note: "For the family, round one fire. The tables stay as they are.", on: v > 1 ? "2026-07-16" : "2026-06-02", canMove: false,
    room: { w: 11, h: 8, fixtures: [fix("fire", 5.5, 0, 2, "n"), fix("door", 9.6, 8, 1.4, "s"), fix("window", 0, 4, 3, "w"), fix("window", 11, 3.6, 2.4, "e")] },
    plan: { tables: [T1("a", "long", 14, 5.5, 2.5, 1), T1("b", "round", 8, 2.6, 5.9, 2), T1("c", "round", v > 1 ? 10 : 8, v > 1 ? 6.6 : 7, 5.9, 3)], items: v > 1 ? [item("cake", 10.2, 5.6, .8, .8)] : [] } });
  const ROOM = { orangery, barn, library }, NAME = "Ballyhale House", JUST1 = `${NAME} has just changed this room again.`, mode = { pace: 1, silent: false, slow: false }; let of = null, timer = 0, made = {}, version = {};
  const the = (id, v = version[id] || 1) => (made[id + v] ||= ROOM[id](v)), later = (ms, f) => { clearTimeout(timer); if (mode.pace) timer = setTimeout(f, ms * mode.pace); }, put = (more) => { v.is = { ...v.is, ...more }; v.news(); };
  const reply = (value) => new Promise((ok) => { if (!mode.silent) setTimeout(() => ok(value), mode.slow ? 2500 : 350); }), newer = (r) => (version[r.id] || 1) > r.version;
  const change = () => { const c = v.is?.chosen; if (!c) return; version[c.id] = Math.min((version[c.id] || 1) + 1, c.id === "orangery" ? 3 : 2); const r = the(c.id); if (r.version > c.version) put({ changed: r, choices: v.is.choices.map((o) => (o.id === r.id ? r : o)) }); }, asks = () => v.is && put({ asked: Core.W.day.today });
  const own = {
    choose: async (r) => { if (!v.is.choices.some((c) => c.id === r.id)) return reply({ ok: false, message: `${NAME} doesn't offer this room any more.`, venue: v.is }); if (newer(r)) return reply({ ok: false, message: JUST1, venue: { ...v.is, choices: v.is.choices.map((c) => the(c.id)) } }); const ok = await reply({ ok: true, value: the(r.id) }); later(20e3, change); return ok; },
    answer: async (yes, r) => { if (newer(r)) return reply({ ok: false, message: JUST1, venue: { ...v.is, changed: the(r.id) } }); const ok = await reply({ ok: true, value: yes ? the(r.id) : "kept" }); later(12e3, asks); return ok; }, send: async (n) => reply({ ok: true, value: { n, on: Core.W.day.today } }),
  };
  const DO = { change, ask: asks, newer: () => { const c = v.is?.changed || v.is?.chosen || v.is?.choices[0]; if (c) version[c.id] = (version[c.id] || 1) + 1; }, gone: () => put({ choices: [], changed: null }), silent: () => { mode.silent = true; }, slow: () => { mode.slow = true; }, back: () => { mode.silent = mode.slow = false; } };
  /* it begins with whatever the plan says: whoever opens the page again has the room they took */
  const begin = () => {
    const on = !!Core.W && /^venue/.test(Core.name || ""); if ((on ? Core.name : null) === of) return; clearTimeout(timer); of = on ? Core.name : null; made = {}; version = {}; Object.assign(mode, { silent: false, slow: false }); v.door = on ? own : null; if (!on) { v.is = null; return; }
    const h = Core.W.room.house, t = Core.W.people.told; if (h && ROOM[h.id]) version[h.id] = h.version; v.is = { venue: NAME, choices: ["orangery", "barn", "library"].map((id) => the(id)), chosen: h && ROOM[h.id] ? the(h.id) : null, sent: t?.final ? { n: t.adults + t.children, on: t.on } : null };
  };
  Core.on((why) => { if (why.load || why.kind === "load") of = null; }); // begun again, or another one: the house begins again too
  return { begin, get on() { return !!of && !v.known; }, wait: 4e3, do: (what) => { v.now(); DO[what]?.(); }, pace: (n) => { mode.pace = n; clearTimeout(timer); }, rooms: ROOM };
});
