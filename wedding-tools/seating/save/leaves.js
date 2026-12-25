/* the save the date in leaves: a fine ring, and round its foot the leaves and flowers of the sign. In it stands the day.
   The wreath is a painting like the sign's four, and made out of them: PAINTED.w, 116 mm square with the ring 30 mm from its middle. Its flowers lie at the lower left, so beside it, on a card that lies, there is room for the names */
const SAVE_LEAVES = (kit, D, w, h) => {
  const { paper, PT, SOFT, inFigures, inRoom, putLines, wideOf, overLines } = kit, { min, max } = Math, wide = w > h, k = wide ? 1.03 : 1.06, side = 116 * k, cx = wide ? 51 : w / 2, cy = wide ? 49 : D.day || D.place ? 60.5 : 70;
  return inFigures(() => {
    const pg = paper(w, h), { day, names, line, place } = D, say = (s, x, y, z, f, q) => pg.text(s, x, y, z * PT, f, { at: "m", ...q }), soft = { c: SOFT }, x = wide ? 114 : w / 2, W = wide ? 54 : 88, z = 12.5 * PT, most = (l, z, W, f = "p") => min(z, W / max(...l.map((q) => wideOf(q, 1, f))));
    pg.art("w", cx - side / 2, cy - side / 2, side, side, { over: true }); pg.grow = { x: cx, y: cy, from: 136, to: 180 };
    /* the names, in the ring if there is no day */
    const set = (l, z, W, H) => names ? { l, z: most(l, z, W) } : inRoom(line, "p", W, H, z), [a, b] = names || []; let n = { l: [line], z: most([line], (wide ? 30 : 33) * PT, W) }; if (!day) n = set([a, "&", b], 32 * PT, 40, 38); else if (n.z < 22 * PT) n = set([a, "& " + b], 26 * PT, W, 24);
    /* a long place has its town on a line of its own */
    const [, p, t] = place.match(/(.*), (.+)/) || [], cut = (s, n) => overLines(s, n, "r"), l = !place ? [] : [[place], p && [p, t], p && [...cut(p, 2) || [], t], cut(place, 2), cut(place, 3)].find((l) => l && most(l, z, W, "r") === z) || inRoom(place, "r", W, 16, z).l;
    const high = (1.1 * n.l.length - .48) * n.z, tall = (day ? high : -9) + (l.length ? 4.4 + 5.3 * l.length : 0), y = (wide ? h / 2 + .6 : 121.5) - tall / 2, foot = y + (day ? high : -6.7);
    say("SAVE THE DATE", x, wide ? y - 13.5 : 14.5, 11.5, "s", { ...soft, ls: .28 }); putLines(pg, n, day ? x : cx, day ? foot : cy + high / 2 - 1.2, { at: "m" }); l.forEach((q, i) => say(q, x, foot + 9.7 + i * 5.3, z / PT, "r")); say("Invitation to follow", x, wide ? y + tall + 16 : 139.5, 12, "i", soft);
    if (day) { const m = `${day.month} ${day.year}`; say(day.week, cx, cy - 16.4, 15, "i", soft); say(day.n, cx, cy + 9.8, 104, "r"); say(m, cx, cy + 18.4, most([m], 14, 34 / PT, "r"), "r"); }
    return [pg];
  })()[0];
};
