/* ===== hours, and what somebody types =====
   Every hour in the run sheet is a whole number of minutes after midnight of the wedding day. The night after belongs to it: 1500 is 1 o'clock that night, and LAST is 6 in the morning.
     clock(m)            "8:30", "2:00", "1:00".      clock(m, true): "8:30 am"      spoken(m): inside a sentence, "2 o'clock", "3:15", "noon", "midnight".      spoken(m, true): with the half of the day, "10 at night", "8 in the evening", "9 in the morning"
     hourOf(text, when)  the hour in a field that is only for one: "2 o'clock", "14:00", "half two", "quarter to 1", "2.30pm", "2", "1.30 for 2". when: "day" or "evening", for an hour that doesn't say which half of the day it is, or the minute it stood at until now: then the nearer one. null: there is none in it
     spanOf(text)        { from, to } out of a supplier's note, "13:00 to 21:00, two photographers." or "8 hours from 1pm". null: it says none
     readLine(W, text)   one line in their own words: { id, at, other, sure, long, what, who }.
                         at: null when it says no hour: ask "What time?", the words are in what.  other: the same hour in the other half of the day, null when the words say which.  sure: false when it could just as well be the other one: ask "Morning or evening?", at is the likelier of the two
                         id: the usual thing it is about, "speeches", or null for one of their own. who: ids from the guest list, with a comma before them or without
     personOf(W, text, most)   whom these words mean, the likeliest first: [{ id, name }]. most: for a field with the guest list behind it. Then a beginning is enough, and there are never more than so many */
const { clock, spoken, hourOf, spanOf, readLine, personOf, LAST } = (() => {
const LAST = 1800, NOON = 720, NIGHT = 1440, H = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 }, PAST = { five: 5, ten: 10, quarter: 15, "a quarter": 15, twenty: 20, "twenty five": 25, "twenty-five": 25, half: 30, 5: 5, 10: 10, 15: 15, 20: 20, 25: 25 };
const clock = (m, half = false) => { const h = Math.floor(m / 60) % 24; return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")}${half ? (h < 12 ? " am" : " pm") : ""}`; };
const spoken = (m, half = false) => (half && m !== NOON && m !== NIGHT ? `${m % 60 ? clock(m) : Math.floor(m / 60) % 12 || 12} ${m >= 1260 || m < 240 ? "at night" : m >= 1080 ? "in the evening" : m >= NOON ? "in the afternoon" : "in the morning"}` : m % 60 ? clock(m) : m === NOON ? "noon" : m === NIGHT ? "midnight" : `${Math.floor(m / 60) % 12 || 12} o'clock`);

/* ---------- finding the hours in some words ----------
   Each is { i, end, h, m, half, sure }. half: "am" or "pm", when it says so. sure: nobody would take it for anything else. A bare 6 can be six of something, so it only counts where an hour would stand */
const NR = `\\d{1,2}|${Object.keys(H).join("|")}`, HALF = "(?:\\s?([ap])\\.?\\s?m\\b\\.?)?", FREE = "(?<![\\w€£$.,:/])", OVER = "(?![\\w€%/]|[.,:]\\d)", BEFORE = /(?:^|[\s,;:(])(?:at|by|from|around|about|until|till|before|after|between|for|@|~)\s*$/;
const past = (m) => { const n = PAST[m[1]], to = /to|before/.test(m[2]), h = H[m[3]] || +m[3]; return { h: to ? (h === 1 ? 12 : h - 1) : h, m: to ? 60 - n : n, half: m[4] }; };
const FORMS = [
  [new RegExp(`${FREE}(a quarter|quarter|half|five|ten|twenty[ -]five|twenty)(?: minutes?)?[ -](past|after|to|before)[ -](${NR})${HALF}(?!\\w)`, "g"), past],
  /* in figures. 10 to 5 is from ten until five, and "at 10 to 5" isn't */
  [new RegExp(`${FREE}(5|10|15|20|25)(?: minutes?)? (past|after) (${NR})${HALF}(?!\\w)`, "g"), past], [new RegExp(`(?:(?<=\\b(?:at|by|around|about) )(5|10)|${FREE}(?:(20|25)|(5|10|15|20|25) minutes?)) (to|before) (1[0-2]|[1-9]|${Object.keys(H).join("|")})${HALF}(?!\\w)`, "g"), (m) => past([m[0], m[1] || m[2] || m[3], m[4], m[5], m[6]])],
  [new RegExp(`${FREE}half[ -](${NR})${HALF}(?!\\w)`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 30, half: m[2] })],
  [new RegExp(`${FREE}(\\d{1,2})[:.h](\\d{2})${HALF}${OVER}`, "g"), (m) => ({ h: +m[1], m: +m[2], half: m[3], zero: m[1][0] === "0" })],
  [new RegExp(`${FREE}(${NR})\\s?([ap])\\.?\\s?m\\b\\.?`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 0, half: m[2] })],
  [new RegExp(`${FREE}(${NR})\\s?o'? ?clock`, "g"), (m) => ({ h: H[m[1]] || +m[1], m: 0 })],
  [new RegExp(`${FREE}([01]\\d|2[0-3])([0-5]\\d) ?h(?:rs?|ours)?(?!\\w)`, "g"), (m) => ({ h: +m[1], m: +m[2], zero: m[1][0] === "0" })],
  [/(?<!\w)(?:12 ?)?(noon|mid-?day|midnight)(?!\w)/g, (m) => ({ h: 12, m: 0, half: m[1] === "midnight" ? "a" : "p" })],
  [new RegExp(`${FREE}(${NR})(?:-?ish\\b)?(?!\\s?(?:minutes?|mins?|hours?|hrs?|%|x)\\b)${OVER}`, "g"), (m, t) => { const said = BEFORE.test(t.slice(0, m.index)) || /ish$/.test(m[0]); return H[m[1]] && !said ? { h: H[m[1]], m: 0, word: true } : { h: H[m[1]] || +m[1], m: 0, bare: !said }; }],
];
const scan = (text) => {
  const t = text.toLowerCase().replace(/[\u2018\u2019\u02bc`]/g, "'"), out = [];
  for (const [re, f] of FORMS) for (const m of t.matchAll(re)) {
    const i = m.index, x = f(m, t); let end = i + m[0].length; if (x.h > 24 || x.m > 59 || out.some((o) => i < o.end && end > o.i)) continue;
    const how = /^,? ?(?:in the (morning|afternoon|evening)|(at night|tonight))/.exec(t.slice(end)); if (how && !x.half) { x.half = how[1] === "morning" || how[2] && (x.h === 12 || x.h < 5) ? "a" : "p"; end += how[0].length; }
    if (x.h > 12) x.half = null; out.push({ i, end, h: x.h, m: x.m, half: x.half || null, zero: !!x.zero, bare: !!x.bare, word: !!x.word });
  }
  return out.sort((a, b) => a.i - b.i);
};
/* the hours it can be, the likeliest first. 1 to 4 in the night are the night after the wedding. near: whichever is nearest to that.  when: "day", "evening" */
const minutes = (x, { when = "day", near = null } = {}) => {
  const m = (x.h % 12) * 60 + x.m, night = m < 300 ? m + NIGHT : m; if (x.h > 12) return [x.h * 60 + x.m]; if (x.h === 0) return [NIGHT + x.m]; if (x.half) return [x.half === "p" ? m + NOON : night]; if (x.zero) return [night];
  const both = [night, m + NOON]; if (near !== null) return both.sort((a, b) => Math.abs(a - near) - Math.abs(b - near)); return when === "evening" ? (x.h === 12 ? [night, m + NOON] : [m + NOON, night]) : m < 480 ? [m + NOON, night] : both;
};
const JOIN = /^\s*(?:-|\u2013|\u2014|to|until|till?|and)\s*$/, spans = (text, l) => l.flatMap((a, i) => { const b = l[i + 1], between = b && text.slice(a.end, b.i).toLowerCase(); return b && JOIN.test(between) && (!/and/.test(between) || /between\s*$/i.test(text.slice(0, a.i))) ? [[a, b]] : []; });
const later = (a, b) => minutes(b).concat(minutes(b).map((m) => m + NIGHT)).filter((m) => m > a && m <= LAST).sort((x, y) => x - y)[0] ?? null;

const hourOf = (text, as = "day") => {
  if (typeof text !== "string" || !text.trim()) return null; const how = typeof as === "number" ? { near: as } : { when: as }, t = text.trim(), four = /^([01]\d|2[0-3])([0-5]\d)$/.exec(t); if (four) return +four[1] * 60 + +four[2];
  const to = /^(\d{1,2}) to (\d{1,2})$/i.exec(t); if (to && [5, 10, 20, 25].includes(+to[1]) && +to[2] < 13) return minutes({ h: +to[2] === 1 ? 12 : to[2] - 1, m: 60 - to[1] }, how)[0]; // 5 to 2, in a field for one hour
  const l = scan(t), a = l.find((x) => !x.word) || l[0], b = l[l.indexOf(a) + 1]; if (!a) return null; if (b && /^\s*for\s*$/i.test(t.slice(a.end, b.i))) return minutes(b, how)[0]; // 1.30 for 2: they come at half past one, and it begins at two
  return minutes(a, how)[0];
};
const spanOf = (text) => {
  if (typeof text !== "string") return null; const l = scan(text), first = (a) => /(?:^|[.,;:(]|from|between|there|hours|booked|works?|working)\s*$/i.test(text.slice(0, a.i)), last = (b) => /^\s*(?:$|[.,;:)]|and |with |incl)/i.test(text.slice(b.end));
  for (const [a, b] of spans(text, l)) { if ((a.bare || a.word) && (b.bare || b.word) && !(first(a) && last(b))) continue; const from = minutes(a)[0], to = later(from, b); if (to) return { from, to }; }
  const long = /(\d{1,2}(?:[.,]5)?) ?(?:hours?|hrs?)\b/i.exec(text), a = long && l.find((x) => !x.bare && !x.word); if (!a) return null; const from = minutes(a)[0]; return { from, to: Math.min(LAST, from + parseFloat(long[1].replace(",", ".")) * 60) };
};

/* ---------- who is meant ---------- */
const personOf = (W, words, most = 0) => {
  const q = G.fold(words), out = []; if (!q) return out; Couple.named(W.day).forEach((n, i) => { if (G.fold(n) === q || most && G.fold(n).startsWith(q)) out.push({ at: G.fold(n) === q ? 0 : 5, id: PAIR[i], name: n }); });
  for (const h of W.people.households) for (const p of h.people) { if (!p.first || p.reply === "no") continue; const full = `${p.first} ${p.last}`.trim(), at = [full, p.short].some((n) => n && G.fold(n) === q) ? 0 : G.fold(p.first) === q ? 1 + p.child * 2 + (h.invited === "day" ? 0 : 1) + (p.reply ? 0 : .5) : most && (` ${G.fold(full)}`).includes(` ${q}`) ? 6 + p.child * 2 : -1; if (at >= 0) out.push({ at, id: p.id, name: full }); }
  return out.sort((a, b) => a.at - b.at).slice(0, most || 1e4).map(({ id, name }) => ({ id, name }));
};
/* Rob, or Declan, Liam and Finn. null: one of them isn't on the list, so it is something else they have written */
const people = (W, words) => { const l = words.split(/\s*(?:,|&|\+|\band\b)\s*/i).filter(Boolean).map((n) => personOf(W, n)[0]?.id); return l.length && l.length < 7 && l.every(Boolean) ? [...new Set(l)] : null; };

/* ---------- which half of the day ----------
   Nobody writes am or pm. A usual thing is where it always is. For one of their own the words tell on which side of the ceremony it is. With nothing to go by it is after it, because that is where most of what they add is, and then it isn't sure */
const MORNING = /\b(morning|breakfast|brunch)\b/i, EVENING = /\b(evening|tonight|night)\b/i, DAWN = /\b(morning|breakfast|hair\w*|make-?up|wak\w+|get(?:s|ting)? up|shower\w*|alarm)\b/i, RIDE = /\b(bus(?:es)?|coach(?:es)?|taxis?|cabs?|minibus|shuttle|train)\b/i, HOME = /\b(home|last|clos\w+|carriages?|out by)\b/i, COMES = /\b(arriv\w*|comes?|set(?:s|ting)? ?up|sound ?check|load\w*|deliver\w*)\b/i;
const BEFORE_IT = /\b(hair\w*|make-?up|wak\w+|alarm|get(?:s|ting)? (?:up|ready|dressed)|shower\w*|steam\w*|iron\w*|flowers?|florist|bouquets?(?! toss)|buttonholes?|corsages?|rings|deliver\w*|set(?:s|ting)? ?up|decorat\w*|rehears\w*|first look|to the (?:church|ceremony|venue)|(?:collect|pick|fetch|bring|drop)\w*\b.*\b(?:cake|dress|suits?|balloons?|keys?|hire|order|decorations?|signs?))\b/i;
const AFTER_IT = /\b(danc\w*|dj|band|bar|disco|(?<!bridal |wedding )party|pizzas?|chips|burgers?|buffet|sparklers?|fireworks?|lanterns?|bonfire|toss|garter|home|back to|carriages?|bed(?:time)?|clos\w+|last (?:song|dance|orders?|bus|train|drinks?|call|round)|late (?:bar|food|bus)|cocktails?|dessert|cheese\w*|photo ?booth|music (?:stops?|off|ends?))\b/i;
const sideOf = (t) => { for (const [a, b] of [[MORNING, EVENING], [BEFORE_IT, AFTER_IT]]) if (a.test(t) !== b.test(t)) return a.test(t) ? -1 : 1; return 0; };
const halfOf = (W, x, t, id) => {
  const l = minutes(x); if (l.length < 2) return { at: l[0], other: null, sure: true };
  const D = dayOf(W), u = id ? D.usual[id] : null, side = u !== null ? (u < D.at ? -1 : 1) : sideOf(t), m = (x.h % 12) * 60 + x.m, pm = m + NOON, dawn = side < 0 && m >= 240 && DAWN.test(t), am = m < 300 && !dawn ? m + NIGHT : m, as = (at, sure) => ({ at, other: at === pm ? am : pm, sure }), on = [am, pm].filter((v) => (side < 0 ? v < D.at : v > D.at));
  if (u !== null) { if (am >= NIGHT && u < 1200) return as(pm, true); const near = Math.abs(am - u) < Math.abs(pm - u) ? am : pm; return Math.abs(near - u) <= 240 || on.length === 1 && on[0] === near ? as(near, true) : as(on.length === 1 && on[0] >= 420 ? on[0] : near, false); }
  /* nobody does anything between three and seven, unless they are up with the hairdresser or it is the end of the night. And nothing arrives or opens after midnight */
  const ends = HOME.test(t), may = am < 420 ? dawn : am < NIGHT || !COMES.test(t) && !/\bopens?\b/i.test(t) && (ends || am < NIGHT + 180 && (side > 0 || RIDE.test(t))); if (!may) return as(pm, true);
  /* the band can come to set up in the morning, and so does whoever else arrives */
  if (side && on.length === 1 && !(side > 0 && COMES.test(t))) return as(on[0], true); return as(am < NIGHT && (side < 0 || !side && COMES.test(t)) || side > 0 && on.includes(am) && (ends || m < 180) ? am : pm, false);
};

/* "Cake at 7" is the cutting of it, and "Cake at 10" the one that arrives: whichever it is nearer to */
const thingOf = (W, x, t, what) => { /* its very name is what stands in the list today: "Mara gets dressed", "On to The Orchard", or what they have called it themselves */ const q = G.fold(what), id = usualBy(what) || (q && dayOf(W).list.find((x) => !x.own && G.fold(x.what) === q)?.id) || null; if (id !== "cake" || !x || !/^(?:the |wedding )*cake$/i.test(what)) return id; const D = dayOf(W), at = (id) => halfOf(W, x, t, id).at, off = (id) => Math.abs(at(id) - D.usual[id]); return at(id) > D.at || off("cut") < off(id) ? "cut" : id; };

/* ---------- one line ---------- */
const LONG = /[,(]?\s*(?:for |takes? |about )*(half an hour|(?:an|one) hour and a half|an? hour|(\d{1,3}(?:[.,]5)?) ?(minutes?|mins?|hours?|hrs?))\)?(?![\w-])/i, big = (t) => t && t[0].toUpperCase() + t.slice(1), tidy = (t) => G.clean(t.replace(/\u0002/g, " ").replace(/\(\s*\)/g, " ").replace(/\s+([,;:.])/g, "$1").replace(/^[\s,;:.\u2013\u2014-]+|[\s,;:\u2013\u2014-]+$/g, ""), 120);
/* Who looks after it. In brackets, behind a comma, a colon, a dash or the hour, or after "by": Granny's lift at 1, Rob. Or in front of the hour or a colon: Rob: Granny's lift. Or it is the last word and nothing holds it to the one before: 1pm Granny's lift Rob.
   Or they do it themselves, Rob collects Granny, and then the words stay as they are. But when that only says who, behind the thing itself, it goes: Granny needs a lift, and Rob takes her. Gives [the words that are left, who] */
const DOES = "(?:to|will|can|is|has|does|goes|collects|picks|brings|drives|meets|takes|gets|sets|puts|fetches|drops|calls|rings|reads|sings|plays|gives|hands|minds|wakes|lights|opens|locks|pays|checks|leaves|helps|holds|carries|makes|starts|says|speaks|walks|comes|looks|keeps|moves|shows|tells|cuts|arrives)\\b";
const CUT = /[,:;(\u0002]|\s[\u2013\u2014-]\s|\sby\s/gi, NAME = "\\p{Lu}[\\p{L}'\u2019-]*(?: \\p{Lu}[\\p{L}'\u2019-]*)?", THEY = new RegExp(`(?:^|[,;:\u0002]\\s*|\\s[\u2013\u2014-]\\s)(?:(${NAME}) ${DOES}|(${NAME}(?:(?:,| and| &) ${NAME})+) \\p{Ll})`, "gu"), NUMBERED = /\b(?:table|room|car|bus|number|no|group|part|course|reading|song|chapter)\.?\s*$/i;
const ONLY = new RegExp(`^(.*?[\\p{L}\\p{N}][^,;:\u0002]*?)(?:\\s*[,;:\u0002.]|\\s[\u2013\u2014-]\\s)[\\s\u0002,;.]*(?:(?:and|so|but)\\s+)?(${NAME}(?:(?:,| and| &) ${NAME})*)(?:['\u2019](?:ll|s))?\\s+(?:(?:will|can|is|are|has|to|going)\\s+)*\\p{Ll}+(?:\\s+(?:her|him|it|them|that|this|those|care|of|after|for|there|over|up|out|along|too|with|then|by car|in (?:his|her|their|the) (?:car|van)))*[\\s\u0002.]*$`, "u"), GO = /\s(?:first|last)\b/i;
const HELD = /(?:^|[\s(])(?:to|for|with|and|&|from|of|by|the|a|an|in|on|at|up|off|or|than|like|about|after|before|his|her|their|our|my|is|are|meets?|calls?|rings?|tells?|asks?|gets?|collects?|brings?|helps?|dress|wakes?|finds?|thanks?|gives?|sees?|minds?|feeds?|drives?|nana|nan|gran|granny|grandma|grandda|granda|grandad|grandpa|aunt|auntie|aunty|uncle|cousin|mam|mum|mom|dad|baby|little|father|fr|mr|mrs|ms|miss|dr)\.?$|['\u2019]s$/i;
const whoIn = (W, t) => {
  const only = (s) => people(W, s.replace(/\u0002/g, " ").replace(/^[\s,:;(\u2013\u2014-]+(?:by\s+)?/i, "").replace(/[)\s.,;:]+$/, "").replace(/\s+/g, " ")), cuts = [...t.matchAll(CUT)];
  for (const c of cuts) if (tidy(t.slice(0, c.index))) { const l = only(t.slice(c.index + (c[0].trim().toLowerCase() === "by" ? c[0].length : 1))); if (l) return [t.slice(0, c.index), l]; }
  const c = cuts[0], rest = c && t.slice(c.index + c[0].length), first = c && tidy(rest) && (/[:\u0002]/.test(c[0]) || /^\s*\p{Ll}/u.test(rest)) && only(t.slice(0, c.index)); if (first) return [rest, first];
  const w = tidy(t).split(" "); for (const n of [2, 1]) if (w.length > n && /^\p{Lu}/u.test(w.at(-n)) && (!HELD.test(w[w.length - n - 1]) || w.length === n + 1 && /^rings$/i.test(w[0]))) { const l = only(w.slice(-n).join(" ")); if (l) return [w.slice(0, -n).join(" "), l]; }
  const o = ONLY.exec(t), by = o && !GO.test(o[0]) && people(W, o[2]); if (by) return [o[1] + (/^[^\u0002]*$/.test(o[1]) && t.includes("\u0002") ? "\u0002" : ""), by];
  for (const m of t.matchAll(THEY)) { const l = people(W, m[1] || m[2]); if (l) return [t, l]; } return [t, []];
};
const readLine = (W, text) => {
  let t = G.clean(text, 200), long = null, who = []; if (!t) return null; const had = t, l = scan(t), ends = (x) => !t.slice(0, x.i).trim() || !t.slice(x.end).trim() || !NUMBERED.test(t.slice(0, x.i)) && !!people(W, t.slice(x.end).replace(/^[\s,]+/, ""));
  const two = spans(t, l).find(([a, b]) => !a.bare && !a.word || !b.bare && !b.word || /^(?:from|between)?\s*$/i.test(t.slice(0, a.i)) || BEFORE.test(t.slice(0, a.i).toLowerCase())), a = two?.[0] || l.find((x) => !x.bare && !x.word) || l.findLast((x) => !x.word && ends(x));
  if (a) t = `${t.slice(0, a.i).replace(/(?:(?:^|\s)(?:at|by|from|around|about|until|till|between|@|~))+\s*$/i, " ")}\u0002${t.slice(two ? two[1].end : a.end).replace(/^\s*(?:sharp|exactly|or so|onwards?)\b/i, "")}`;
  const n = LONG.exec(t); if (n && a && !two) { long = /half an/i.test(n[1]) ? 30 : /and a half/i.test(n[1]) ? 90 : n[2] ? Math.round(parseFloat(n[2].replace(",", ".")) * (/^h/i.test(n[3]) ? 60 : 1)) : 60; t = t.replace(n[0], " "); }
  [t, who] = whoIn(W, t); const what = big(tidy(t)), id = thingOf(W, a, had, what), hour = a ? halfOf(W, a, had, id) : { at: null, other: null, sure: false }; if (!what && !who.length && !a) return null;
  if (two) { const end = later(hour.at, two[1]); if (end) long = end - hour.at; } return { id, ...hour, long: long && Math.min(long, 1440), what: !id && what && /^midnight \p{L}/iu.test(had) ? `Midnight ${what[0].toLowerCase()}${what.slice(1)}` : what, who };
};
return { clock, spoken, hourOf, spanOf, readLine, personOf, LAST };
})();
