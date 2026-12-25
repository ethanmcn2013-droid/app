/* ===== names: telling them apart, finding them, and reading what somebody types =====
     fold(text)              for comparing: no accents, no capitals, no marks. "padraig" is Pádraig, "obrien" is O'Brien. Other alphabets stay as they are
     shortName(S, person)    what goes on a place card
     find(S, words, most)    people and households, best first: [{ hid, pid, name, home, why, hit }]
     nameOf(text)            one person: { first, last }
     readNames(text)         everybody in one line: [{ first, last, child, guest, diet, allergy, needs }]
     readList(text, S)       a pasted list, one household a line. Nothing is saved by it: addList() does that, with the rows they want
   Only these can be seen by the other parts. The rest is this file's own business. */
const { fold, shortName, find, nameOf, readNames, readList } = (() => {
const LETTER = { ł: "l", ø: "o", đ: "d", ð: "d", þ: "th", ß: "ss", æ: "ae", œ: "oe", ı: "i" }, folded = new Map();
const foldNow = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[łøđðþßæœı]/g, (c) => LETTER[c]).replace(/['\u2018\u2019\u02bc\u00b4`".]/g, "").replace(/[-\u2010-\u2015_/\s]+/g, " ").trim().normalize("NFC");
/* the names of a big wedding are compared a hundred thousand times for one sheet of place cards, so what was folded once is kept */
const fold = (t) => { t = String(t ?? ""); let f = folded.get(t); if (f === undefined) { if (folded.size > 5000) folded.clear(); f = foldNow(t); if (t.length < 200) folded.set(t, f); } return f; };
const tight = (t) => t.replace(/ /g, ""), full = (p) => [p.first, p.last].filter(Boolean).join(" "), hasWord = (t) => /\p{L}/u.test(t);

/* ---------- a place card ----------
   Two names are too close when only an accent is different, or one letter in a name of 5 or more: Pádraic and Pádraig, Finn and Fionn */
const close = (x, y) => {
  let a = fold(x), b = fold(y); if (a === b) return true; if (a.length > b.length) [a, b] = [b, a]; if (b.length < 5 || b.length - a.length > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(a.length === b.length ? i + 1 : i) === b.slice(i + 1);
};
/* The first name. When somebody else at dinner, or one of the couple, has one that is too close, the first letter of the surname comes after it, and all of
   the surname when that is not enough. What the couple chose themselves always wins */
const shortName = (S, p) => {
  const { h } = personBy(S, p.id); if (p.short || !p.first || !p.last || TITLE.test(p.first)) return p.short || called(h, p);
  const near = [], letter = (x) => fold([...x.last][0] || ""); for (const x of S.households) if (x.invited === "day") for (const q of x.people) if (q.id !== p.id && q.first && q.reply !== "no" && close(q.first, p.first)) near.push(q);
  if (!near.length && !Couple.named(S).some((n) => close(n, p.first))) return p.first; return near.some((x) => letter(x) === letter(p)) ? inFull(h, p) : `${p.first} ${[...p.last][0]}`;
};

/* ---------- finding somebody ----------
   Best first: a first name that starts with it, then a surname, then a household that is called that, then anywhere at all. Two words can be a first name and a surname.
     pid: the person, or null when it is the household.  home: what their household is called.  hit: the words that it was found in, as they are written
     why: "first", "last", "both", "in" (in the middle of a name), "guest", "short", "diet", "allergy", "needs", and for a household "name", "group", "email", "phone", "address", "note", "ours" */
const find = (S, words, most = 8) => {
  const q = fold(words), t = tight(q), two = q.split(" "), digits = /^[\d\s+()-]{3,}$/.test(String(words)) ? String(words).replace(/\D/g, "") : "", out = []; if (!t) return out;
  const starts = (s) => tight(s).startsWith(t) || (" " + s).includes(" " + q), any = (s) => t.length > 1 && tight(s).includes(t), said = (x) => !!x && (starts(fold(x)) || any(fold(x)));
  const cut = (a, b) => two.some((_, i) => i && tight(a).startsWith(two.slice(0, i).join("")) && (tight(b).startsWith(two.slice(i).join("")) || (" " + b).includes(" " + two.slice(i).join(" "))));
  const person = (h, p) => {
    if (!p.first) return said(called(h, p)) ? [3, "guest", called(h, p)] : null; const f = fold(p.first), l = fold(p.last);
    if (tight(f).startsWith(t)) return [f === q ? 0 : .1, "first", p.first]; if (starts(f)) return [.2, "first", p.first]; if (cut(f, l) || two.length > 1 && tight(f + l).startsWith(t)) return [0, "both", full(p)]; if (cut(l, f)) return [1, "both", full(p)];
    if (l && starts(l)) return [l === q ? 1 : 1.1, "last", p.last]; if (any(f + l)) return [3, "in", full(p)]; const k = ["short", "diet", "allergy", "needs"].find((k) => said(p[k])); return k ? [4, k, p[k]] : null;
  };
  const home = (h) => {
    if (starts(fold(h.name))) return [2, "name", h.name]; if (any(fold(h.name))) return [3, "name", h.name]; if (digits && h.phone?.replace(/\D/g, "").includes(digits)) return [4, "phone", h.phone];
    const k = ["group", "email", "address", "note", "ours"].find((k) => said(h[k])); return k ? [4, k, h[k]] : null;
  };
  for (const h of S.households) {
    const n = out.length; for (const p of h.people) { const m = person(h, p); if (m) out.push({ at: m[0], hid: h.id, pid: p.id, name: inFull(h, p), home: h.name, why: m[1], hit: m[2] }); }
    if (out.length === n) { const m = home(h); if (m) out.push({ at: m[0], hid: h.id, pid: null, name: h.name, home: h.name, why: m[1], hit: m[2] }); } // the household itself is only said when nobody in it was found
  }
  return out.sort((a, b) => a.at - b.at).slice(0, most).map(({ at, ...x }) => x);
};

/* ---------- one name ---------- */
const LITTLE = "Ó|Ní|Nic|Mac|Mc|Uí|Ui|O|Giolla|de|del|della|la|le|van|von|den|der|ten|ter|da|das|dos|du|di|al|el|bin|ibn"; // these belong to the surname that comes after them
const SPLIT_AT = new RegExp(`^(.+?)\\s+((?:(?:${LITTLE})\\s+)*\\S+)$`, "iu"), FATHER = /^(fr|father|sr|sister|br|brother|rev|canon|aunt|aunty|auntie|uncle|nan|nana|nanny|gran|granny|granda|grandad|granddad|grandma|grandpa)\.?$/i, SMALL = new RegExp(` (${LITTLE.split("|").filter((x) => /^[a-z]/.test(x)).join("|")})(?= )`, "gi");
/* a name that was typed all in small letters gets its capitals. Anything else stays the way they wrote it */
const shouted = (t) => t.length > 3 && t === t.toUpperCase() ? t.toLowerCase() : t; // TOM DALY. TJ stays TJ
const capitals = (t0, t = shouted(t0)) => t !== t.toLowerCase() ? t : t.replace(/(^|[\s'\u2019-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\bMc(\p{Ll})/gu, (_, b) => "Mc" + b.toUpperCase()).replace(SMALL, (m) => m.toLowerCase());
const nameOf = (words) => {
  let t = capitals(clean(String(words ?? "").replace(/^[\s.,:;*_~|?!-]+|[\s,:;*_~|?!-]+$/g, ""), 200)), after = ""; t = t.replace(/\s+(jnr|jr|snr|junior|senior|iii?)\.?$/i, (m) => { after = m; return ""; });
  const w = t.split(" "); if (w.length > 2 && TITLE.test(w[0]) && !FATHER.test(w[0])) t = w.slice(1).join(" "); if (w.length === 2 && FATHER.test(w[0])) return { first: clean(t), last: "" }; // Fr Brendan and Aunt Bríd: that is what they are called
  const m = SPLIT_AT.exec(t); return m ? { first: clean(m[1]), last: clean(m[2] + after) } : { first: clean(t + after), last: "" };
};
const someone = (x) => ({ first: "", last: "", child: false, guest: false, diet: null, allergy: null, needs: null, ...x });

/* ---------- the words that are not names ---------- */
const COUNTS = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"], numberIn = (w) => !w ? 0 : /^an?$/.test(w) ? 1 : Math.max(0, COUNTS.indexOf(w)) || +w || 0;
const N = `\\d{1,2}|an?|${COUNTS.slice(1).join("|")}`, WHOSE = "(?:(?:the|their|his|her|our|my|all|and|with) )*";
const KIDS = new RegExp(`^${WHOSE}(?:(${N}) )?(?:(?:small|young|little|wee) )*(kids?|child(?:ren)?|bab(?:y|ies)|infants?|toddlers?|newborns?|sons?|daughters?|boys?|girls?|twins|triplets|little ones?)(?: (.+))?$`), ONE_KID = /^(?:kid|child|baby|infant|toddler|newborn|son|daughter|boy|girl)$/;
const GUESTS = new RegExp(`^${WHOSE}(?:(${N}) )?(?:\\+ ?1|guests?|plus ones?|partner|wife|husband|boyfriend|girlfriend|fiancee?|spouse|date|other half|friends?|others?|adults?|people|more|tb[ac])(?: name)?(?: tb[ac])?$`);
const EATS = { vegetarian: "v veg veggie vegetarian", vegan: "vegan", pescatarian: "pescatarian pescetarian pesc", halal: "halal" }, DIET_OF = Object.assign(Object.create(null), Object.fromEntries(Object.entries(EATS).flatMap(([k, v]) => v.split(" ").map((w) => [w, k])))); // nothing else in it: "constructor" is no food
const FOOD = /^(?:no )?((?:tree )?nuts?|peanuts?|shellfish|fish|seafood|prawns?|eggs?|milk|dairy|lactose|gluten|wheat|soya?|sesame|celery|mustard|kiwi|strawberr(?:y|ies)|mushrooms?|tomato(?:es)?)(?: free)?$/;
const HELP = /wheel ?chair|walking (?:frame|stick|aid)|zimmer|crutch|high ?chair|booster|no (?:stairs|steps)|ground floor|hearing|near the|mobility|blind|deaf/;
const EVENING_IS = /^(?:the )?(?:evening|eve|afters?|night)(?: (?:only|guests?|list|people|invites?|do))*$/, DAY_IS = /^(?:the )?(?:(?:full|all|whole) )?(?:day|ceremony|dinner|day and evening)(?: (?:only|guests?|list|people|invites?))*$/;
const GROUP_IS = /^(?:\S+(?:'s|s') )?(?:(?:old|close|other|school|college|uni|work|football|club|childhood) )*(?:family|friends|neighbou?rs|colleagues|workmates|relatives|relations|cousins|side|work)$/i, isGroup = (t) => GROUP_IS.test(t.replace(/[\u2018\u2019]/g, "'")) && !/^the\s/i.test(t);
const FAMILY = /^(?:the\s+)?(\S.*?)\s+(?:family|household|clan)(?:\s+(?:of|x)?\s*\d+)?$/i, STREET = /^\d+\w?\s.*\b(?:street|st|road|rd|avenue|ave|lane|row|drive|park|court|close|terrace|crescent|place|view|heights|way|square|grove|green|estate)\b/i;
/* what a few words say about somebody, or null when they say nothing we know. age: a bare number, and only the rest of the line can tell what it means */
const about1 = (words) => {
  const t = clean(words, 120), q = fold(t).replace(/^(?:(?:is|eats|has(?: an?)?|only) )+/, "").replace(/ (?:meal|option|food|diet|please)$/, ""), bare = q.replace(/\b(?:allerg(?:y|ies|ic)|intoleran(?:t|ce))\b(?: to)?/g, " ").replace(/\s+/g, " ").trim(); let m;
  if (!q) return {}; if (DIET_OF[q]) return { diet: DIET_OF[q] }; if (/^(?:coeliac|celiac)(?: disease)?$/.test(bare)) return { allergy: "coeliac" }; if (q === "gf" || q === "df") return { allergy: q === "gf" ? "gluten" : "dairy" };
  if ((m = FOOD.exec(bare))) return { allergy: m[1].replace(/^((?:tree )?nut|peanut|prawn|egg|mushroom)$/, "$1s") }; if (/allerg|intoleran|anaphyla|epi ?pen|coeliac|celiac/.test(q)) return { allergy: t };
  if (HELP.test(q)) return { needs: cap(t) }; if (EVENING_IS.test(q)) return { invited: "evening" }; if (DAY_IS.test(q)) return { invited: "day" };
  if ((m = /^(aged? )?(\d{1,2})( ?(?:yrs?|years?|yo|y|months?|mths?|mo|m))?(?: old)?$/.exec(q))) return m[1] || m[3] ? { child: +m[2] < 18 || /m/.test(m[3] || "") } : { age: +m[2] };
  if (ONE_KID.test(q)) return { child: true }; if ((m = /^\+ ?(\d)$/.exec(q))) return { guests: +m[1] }; if ((m = GUESTS.exec(q))) return { guests: numberIn(m[1]) || 1 }; return null;
};

/* ---------- one line ----------
   ask: what only they can say. "names" who is meant, "first" what Mr or Mrs Murphy is called, "kids" how many children */
const BETWEEN = /\s*(?:[,;&+|/]|\s(?:and|agus|with|plus)\s)\s*/i, INNER = /\s*(?:[,;&+/]|\sand\s)\s*/i, DASH = /\s+[-\u2013\u2014]+\s+/;
const aboutAll = (words) => { const one = about1(words); if (one) return [one]; const all = words.split(INNER).filter((b) => b.trim()).map(about1); return all.length && all.every(Boolean) ? all : null; }; // "veg, nut allergy" says two things
const namesOne = (b) => hasWord(b) && !about1(b) && !KIDS.test(fold(b)) && !GUESTS.test(fold(b)), areNames = (words) => hasWord(words) && !words.split(INNER).some((b) => about1(b) || KIDS.test(fold(b)));
/* what a group is called, and what comes after it. After a dash there have to be two of them, because "The Rowing Club - Cork" names nobody */
const AFTER = /^\s*(.*?\b(?:family|household|clan)|the\s+\S+)\s*(?::|\s[-\u2013\u2014]+\s)\s*(\S.*)$/i, AFTER_MORE = /^\s*(the\s[^,;:&+|/]+?)\s*(?::\s*(?=\S)|\s[-\u2013\u2014]+\s+(?=.*(?:[,;&+|/]|\sand\s)))(\S.*)$/i;
/* "The Dalys", "The Lynches", "The Mac Mahons". The neighbours are nobody's surname */
const SURNAME = new RegExp(`^the\\s+((?:(?:${LITTLE})\\s+)*\\S+?)(?:(?<=ch|sh|s|x|z)es|(?<!s)s)$`, "i"), PEOPLE = "friends|neighbou?rs|colleagues|workmates|relatives|relations|cousins|aunts|uncles|sisters|brothers|parents|grandparents|girls|boys|lads|lasses|ladies|bridesmaids|groomsmen|ushers|flatmates|housemates|classmates|teammates|musicians|others", NO_SURNAME = new RegExp(`^the (?:${PEOPLE})$`, "i");
/* "Work: Tom Daly, Ann Byrne", "Evening: Ger Mackey + guest": before the colon stands where they belong, as it does on a line of its own. Any other word there could be somebody, and stays as they wrote it */
const PLACE = new RegExp(`(?:^|\\s)(?:${PEOPLE}|side|work|office|club|team|gang|crew|band|choir|school|college|uni|university|party)$`, "i");
const placeOf = (body) => { const m = /^([^,;:|&+@/()[\]{}]{2,60}):\s+(\S.*)$/.exec(body), q = m && fold(m[1]); return m && !/^the\s/i.test(m[1]) && (EVENING_IS.test(q) || DAY_IS.test(q) || isGroup(m[1]) || PLACE.test(m[1])) && m[2].split(INNER).some(namesOne) ? { of: m[1] + ":", body: m[2] } : null; };
const readLine = (line) => {
  const inside = [], row = { people: [], title: "", ours: [], ask: null, invited: null, address: null }, P = row.people, hole = (x) => { inside.push(x); return ` \ue000${inside.length - 1}\ue001 `; }; let kids = false, size = 0;
  const s = (" " + String(line).replace(/[\ue000\ue001]/g, " ").replace(/\p{Extended_Pictographic}|\ufe0f/gu, " ").replace(/\bn\/a\b/gi, " ").replace(/\bplus[\s-]+(?:ones?|1)\b/gi, "+ guest") + " ").replace(/[([{]([^()[\]{}]*)[)\]}]?/g, (_, x) => hole(x))
    .replace(/\baged?\s+\d[\d\s,&]*(?:and\s+\d+)?\s*(?:yrs?|years?|months?)?(?:\s+old)?(?=\W|$)/gi, hole).replace(/\s[x\u00d7]\s?(\d)\s*$/i, (_, n) => { size = +n; return " "; }); // brackets are taken out first, because a comma in them divides nobody
  const holes = (t) => ({ t: clean(t.replace(/\ue000\d+\ue001/g, " "), 5000), in: [...t.matchAll(/\ue000(\d+)\ue001/g)].map((m) => inside[+m[1]]).filter((x) => x.trim()) });
  /* "+1" and "guest" are somebody with no name yet, unless the name stands right behind it: "+1 (Sarah Daly)" */
  const more = (n) => { if (n > 0) P.push(someone({ guest: true })); if (n > 1) row.ask = "names"; }, bring = (n, extra) => { const who = extra.filter(areNames); if (who.length) P.push(...who.flatMap((x) => x.split(INNER)).filter(hasWord).map((x) => someone(nameOf(x)))); else more(n); return extra.filter((x) => !who.includes(x)); }, children = (n) => { for (let i = 0; i < Math.min(n, 12); i++) P.push(someone({ child: true })); };
  /* what stands in brackets or after a dash is about the one before it. What says nothing we know goes to the couple's own note, so nothing they typed is lost */
  const tell = (words, x) => {
    const all = aboutAll(words); if (!all || !x && all.some((e) => e.diet || e.allergy || e.needs)) { if (hasWord(words)) row.ours.push(clean(words, 200)); return; }
    for (const e of all) { if (e.invited) row.invited = e.invited; if (e.guests && x) more(e.guests); if (!x) continue; if (e.diet) x.diet = e.diet; for (const k of ["allergy", "needs"]) if (e[k]) x[k] = [x[k], e[k]].filter(Boolean).join(", "); if (e.child) x.child = true; if (e.age) x.age = e.age; }
  };
  /* "The Lynch family", "The Lynches", "The football club". They name nobody, unless the names come after it: "The Rowing Club: Ray Colgan, Tim Hale (coeliac)".
     What comes after it and names nobody is about all of them: "The Dalys - evening only" */
  const after = AFTER.exec(s) || AFTER_MORE.exec(s), whole = holes(after ? after[1] : s), title = clean(whole.t.replace(/[\s:,-]+$/, ""), 120), theirs = after ? after[2].replace(/\ue000(\d+)\ue001/g, (_, i) => `(${inside[+i]})`) : "", named = !!after && after[2].split(INNER).some((b) => namesOne(holes(b).t));
  if ((FAMILY.test(title) || /^the\s/i.test(title)) && (!BETWEEN.test(title) || named && !FAMILY.test(title))) {
    const last = isGroup(title) || NO_SURNAME.test(title) ? "" : FAMILY.exec(title)?.[1].replace(/^the\s+/i, "") || SURNAME.exec(title)?.[1] || "", names = named ? theirs : after ? "" : whole.in.filter(areNames).join(", ");
    row.title = cap(title.replace(/\s+(?:of|x)?\s*\d+$/i, "")); for (const x of whole.in) if (after || !areNames(x)) tell(x, null); if (after && !named) tell(theirs, null);
    if (names) { const r = readLine(names); P.push(...r.people.map((p) => p.first && !p.last ? { ...p, last: capitals(last) } : p)); row.ask = r.ask; row.ours.push(...r.ours); row.invited = r.invited || row.invited; row.address = r.address; } if (!P.length) row.ask = "names"; return row;
  }
  const parts = s.split(BETWEEN);
  for (let i = 0; i < parts.length; i++) {
    const { t: said, in: extra } = holes(parts[i]), [head, ...tail] = said.split(DASH), q = fold(head), last = P.at(-1); let m; const rest = (x, from = [...extra, ...tail]) => { for (const w of from) tell(w, x); };
    if (!head) { rest(last); continue; } if (STREET.test(head)) { row.address = clean(parts.slice(i).map((x) => holes(x).t).filter(Boolean).join(", "), 200); break; }
    if (/^\d{1,2}$/.test(q)) { const left = last ? bring(+q, extra) : extra; rest(P.at(-1), [...left, ...tail]); continue; } if (!hasWord(head)) continue; // "+1", "+2"
    if (last && /^(?:(?:the|their|his|her) )?(?:family|fam|co)$/.test(q)) { children(1); row.ask ||= "kids"; rest(P.at(-1)); continue; } // "John and Mary and family"
    if (FAMILY.test(head) || /^the\s/i.test(head) && !KIDS.test(q) && !GUESTS.test(q)) { row.title ||= last ? "" : cap(head); row.ask = "names"; rest(last); continue; }
    if (last && GUESTS.test(q)) { const left = bring(numberIn(GUESTS.exec(q)[1]) || 1, extra); rest(P.at(-1), [...left, ...tail]); continue; }
    if ((m = KIDS.exec(q)) && (last || m[1]) && !(m[3] && ONE_KID.test(m[2]))) {
      const n = numberIn(m[1]) || { twins: 2, triplets: 3 }[m[2]] || (ONE_KID.test(m[2]) ? 1 : 0), named = extra.filter(areNames), own = m[3] ? head.replace(/^.*?\b(?:kids|children|babies|infants|toddlers|newborns|sons|daughters|boys|girls|twins|triplets|ones?)\b\s*:?\s*/i, "") : "";
      const who = [own, ...named].flatMap((x) => x.split(INNER)).filter(hasWord).map((x) => someone({ ...nameOf(x), child: true })); P.push(...who); children(who.length ? n - who.length : n || 1); if (!n && !who.length) row.ask ||= "kids"; if (own) kids = true;
      rest(P.at(-1), [...extra.filter((x) => !named.includes(x) && hasWord(x)), ...tail]); continue;
    }
    if (last && aboutAll(head)) { tell(head, last); rest(last); continue; } // "Jack Moran, vegetarian"
    /* Mr and Mrs John Murphy: he is John, and what she is called only they know */
    const next = /^(?:mr|dr|prof)\.?$/i.test(head) && parts[i + 1] ? holes(parts[i + 1]).t.split(" ") : []; if (next.length > 2 && TITLE.test(next[0])) { const n = nameOf(next.slice(1).join(" ")); P.push(someone(n), someone({ first: capitals(next[0]), last: n.last })); row.ask ||= "first"; i++; rest(P.at(-1), holes(parts[i]).in); continue; }
    const small = /^(kid|child|son|daughter|boy|girl|baby|infant|toddler|newborn)\s+(\S.*)$/i.exec(head), baby = small && /^baby$/i.test(small[1]), person = someone(baby && !/\s/.test(small[2]) ? { first: capitals(head) } : nameOf(small && !baby ? small[2] : head)); person.child = kids || !!small; if (!person.first) continue;
    P.push(person); if (TITLE.test(person.first)) row.ask ||= "first"; for (const x of tail) if (/^\p{Lu}\S*\s\p{Lu}\S*$/u.test(x) && !isGroup(x) && !aboutAll(x)) P.push(someone(nameOf(x))); else tell(x, person); rest(person, extra);
  }
  if (size > P.length && P.length) more(size - P.length);
  /* One surname at the end is for everybody before it who has none, and for the children when all the grown-ups have the same one */
  for (let i = P.length - 1, last = ""; i >= 0; i--) if (P[i].first) { if (P[i].last) last = P[i].last; else if (!P[i].child) P[i].last = last; }
  /* "(6)" after one of several is how old they are. After somebody on their own it is how many are coming */
  for (const x of [...P]) if (x.age) { const n = x.age; delete x.age; if (P.length > 1) x.child ||= n < 18; else if (n > 1) more(n - 1); }
  const grown = P.filter((x) => x.first && !x.child), one = grown.length && grown.every((x) => x.last === grown[0].last) ? grown[0].last : ""; for (const x of P) if (x.first && x.child && !x.last) x.last = one;
  if (!P.some((x) => x.first)) { P.length = 0; row.ask = "names"; } else if (!grown.length && P.some((x) => !x.first)) row.ask = "names"; return row; // nobody is there to bring them
};
const readNames = (words) => readLine(clean(words, 2000)).people;

/* ---------- a whole list ---------- */
const MAIL = /<?\s*(?:mailto:)?([^\s<>(),;:"|]+@[^\s<>(),;:"|]+\.[^\s<>(),;:"|]+)\s*>?/gi, PHONE = /(?:\+|\(\+?)?\d[\d\s().-]{5,}\d(?!\w)/g, LABEL = /\b(?:e-?mail|tel|telephone|phone|mobile|mob|cell|contact)\s*[:.]\s*/gi;
const BULLET = /^\s*(?:(?:\d{1,3}\s*[.)]|[-*\u2022\u2013\u2014\u00b7\u25aa\u25e6\u2023\u25cf\u25a0]|\[[ xX]?\]|[\u2610-\u2612\u2713\u2714])\s*)+(?=\S)/;
const HEADS = {
  first: /^(?:first|first ?names?|given names?|forenames?)$/, last: /^(?:last|last ?names?|surnames?|family names?|second names?)$/, name: /^(?:names?|guests?|guest (?:names?|list)|full names?|households?|who|invitees?)$/, email: /^(?:e ?mails?|e ?mail address(?:es)?)$/,
  phone: /^(?:phones?|mobiles?|tel|telephone|cell|contact|number|(?:phone|mobile|contact|telephone) (?:number|no))$/, group: /^(?:groups?|side|category|relation|relationship|list|from)$/, evening: /^(?:evening|evening only|evening guests?|afters|day or evening|day evening|invited(?: to| for)?|invitation|type)$/,
  children: /^(?:children|kids|child|(?:no|number|#)(?: of)? (?:children|kids))$/, plus: /^(?:plus ?ones?|plus 1|\+ ?1|partner|bringing (?:a )?guest)$/, food: /^(?:diets?|dietary(?: requirements?| needs)?|food|meals?|menu|allerg(?:y|ies))$/, address: /^(?:address|(?:postal|home) address)$/, ours: /^(?:notes?|comments?|remarks?)$/, needs: /^(?:needs|access|accessibility)$/,
};
const headOf = (cell) => { const q = fold(cell).replace(/[:?*]/g, "").trim(); return Object.keys(HEADS).find((k) => HEADS[k].test(q)) || null; };
const cellsOf = (line, by) => {
  if (by === "\t") return line.split("\t").map((c) => clean(c.trim().replace(/^"([\s\S]*)"$/, "$1").replace(/""/g, "\""), 300));
  const out = [""]; let q = false; for (const c of line) if (c === "\"") q = !q; else if (c === by && !q) out.push(""); else out[out.length - 1] += c; return out.map((c) => clean(c, 300));
};
const YES = /^(?:y|yes|x|true|1|\u2713|\u2714)$/, NO = /^(?:n|no|false|0|none|)$/;
/* email addresses and phone numbers, and the line without them */
const reach = (line) => {
  const mails = [], phones = []; let t = line.replace(MAIL, (_, m) => { mails.push(m); return " "; }).replace(PHONE, (m) => { if (m.replace(/\D/g, "").length < 7 || /^\d{4}-\d\d-\d\d$/.test(m)) return m; phones.push(clean(m, 40)); return " "; });
  if (mails.length || phones.length) t = t.replace(LABEL, " ").replace(/[\s,;:|<>-]+$/, " "); return { t, email: clean(mails.join(", "), 120) || null, phone: clean(phones.join(", "), 40) || null };
};
/* a line that says what comes after it: "Evening:", "Mara's family:", "Neighbours" */
const heading = (line, after) => {
  const ends = /:\s*$/.test(line), t = clean(line.replace(BULLET, "").replace(/:\s*$/, "").replace(/\s*\(\d+\)\s*$/, "")), q = fold(t); if (!t || t.length > 60 || /@/.test(t)) return null;
  if (EVENING_IS.test(q)) return { group: null, invited: "evening" }; if (DAY_IS.test(q)) return { group: null, invited: "day" }; if (!ends && !isGroup(t)) return null;
  const bits = t.split(/\s*[()\u2013\u2014:]\s*|\s-\s/).filter(Boolean), eve = (b) => EVENING_IS.test(fold(b)), rest = bits.filter((b) => !eve(b) && !DAY_IS.test(fold(b))).join(", ");
  return { group: rest || null, invited: bits.some(eve) || after === "evening" ? "evening" : "day" }; // a group that comes right after "Evening:" is a group of evening guests
};
/* one row of a spreadsheet. Without headings it goes by what each cell looks like, and a number that nobody explains has to be asked about */
const readCells = (cells, heads) => {
  const c = {}, add = (k, v) => { c[k] = c[k] ? c[k] + ", " + v : v; }; let unsure = false;
  if (heads) heads.forEach((k, i) => { if (k && cells[i]) add(k, cells[i]); });
  else for (const v of cells.filter(Boolean)) {
    const r = reach(v), e = about1(v), q = fold(v);
    if (r.email) add("email", r.email); else if (r.phone) add("phone", r.phone); else if (/^\d+$/.test(v)) { if (c.name && +v && +v < 13) { add("children", v); unsure = true; } } // the number before the name only counts the rows
    else if (e?.invited) c.evening = e.invited; else if (YES.test(q) || NO.test(q)) continue; else if (!c.name) c.name = v; else if (e?.diet || e?.allergy) add("food", v); else if (e?.needs) add("needs", v);
    else if (!c.last && !c.group && !isGroup(v) && !/\b(?:family|friends?|work|college|school|club)\b/i.test(v) && v.split(" ").length < 4 && !readLine(c.name).people.some((p) => p.last)) c.last = v; else if (!c.group) c.group = v; else add("ours", v);
  }
  const name = c.first || c.name || "", firsts = name.split(BETWEEN), lasts = (c.last || "").split(BETWEEN), row = readLine(!name ? "" : firsts.length > 1 && firsts.length === lasts.length ? firsts.map((f, i) => `${f} ${lasts[i]}`).join(", ") : [name, c.last].filter(Boolean).join(" ")), P = row.people, named = P.filter((p) => p.first);
  if (!name && c.last) row.title = c.last;
  if (c.plus && named.length && !NO.test(fold(c.plus))) P.push(someone(YES.test(fold(c.plus)) || GUESTS.test(fold(c.plus)) ? { guest: true } : nameOf(c.plus)));
  if (c.children && named.length && !NO.test(fold(c.children))) {
    const q = fold(c.children), n = numberIn(/^(\d+)/.exec(q)?.[1] || q), last = named.every((p) => p.last === named[0].last) ? named[0].last : "", yes = YES.test(q) && q !== "1";
    P.push(...n || yes ? Array.from({ length: Math.min(n || 1, 12) }, () => someone({ child: true })) : c.children.split(INNER).filter(hasWord).map((x) => { const k = nameOf(x); return someone({ ...k, last: k.last || last, child: true }); })); if (unsure || yes) row.ask ||= "kids";
  }
  /* what somebody eats is only certain when there is one person in the row */
  for (const k of ["food", "needs"]) if (c[k] && !NO.test(fold(c[k]))) {
    if (named.length !== 1) { row.ours.push(c[k]); continue; } const x = named[0]; if (k === "needs") { x.needs = cap(c[k]); continue; }
    for (const b of c[k].split(INNER).filter(hasWord)) { const e = about1(b); if (e?.diet) x.diet = e.diet; else x.allergy = [x.allergy, e?.allergy || b].filter(Boolean).join(", "); }
  }
  if (c.ours) row.ours.push(c.ours); const eve = fold(c.evening), r = reach([c.email, c.phone].filter(Boolean).join(" "));
  return { ...row, address: c.address || row.address, group: c.group || null, invited: !eve ? row.invited : /\bday\b|full|all|both/.test(eve) || NO.test(eve) ? "day" : /^e|after/.test(eve) || YES.test(eve) ? "evening" : "day", email: r.email, phone: r.phone || clean(c.phone, 40) || null };
};
/* "Shane Daly, Fiona Hayes" typed on its own, or three of them on a line: full names with nothing between them but a comma, and no two with the same surname. They live apart, so each gets an invitation.
   In a list with a line for each invitation two of them on one line belong together.
   "Tom, Mary and Ella Daly", "Tom Daly and Fiona Hayes" and "Ger Mullins, Karen Mullins" stay together */
const apart = (body) => {
  const bits = body.split(/\s*[,;]\s*/).filter((b) => b.trim()); if (bits.length < 2 || !bits.every(areNames)) return null;
  const last = bits.map((b) => { const r = readLine(b), n = r.people.filter((p) => p.first && !p.child); return r.ask || r.title || !n.length || isGroup(b) || !n.every((p) => p.last) ? null : n.map((p) => fold(p.last)); });
  return last.every(Boolean) && new Set(last.flatMap((l) => [...new Set(l)])).size === last.reduce((n, l) => n + new Set(l).size, 0) ? bits : null;
};
/* rows: { typed, people, name, group, invited, email, phone, address, ours, ask, twice, same }
     typed: the line as it stands.  name: what the household will be called.  ours: what we could not place, for the couple's own note.  ask: null, "names", "first" or "kids"
     twice: somebody in it is on the list already, or was in a line before this one, and same says who. It is never merged and never left out: the screen asks */
const readList = (words, S = null) => {
  const lines = String(words ?? "").slice(0, 4e5).split(/\r\n|[\r\n\u2028\u2029]/).filter((l) => hasWord(l) || l.replace(/\D/g, "").length > 6), rows = [], seen = new Map(), know = (k, v) => { if (k && !seen.has(k)) seen.set(k, v); }; let mode = { group: null, invited: "day" }, heads = null, fresh = "";
  const top = lines[0] || "", by = lines.some((l) => l.split("\t").filter((c) => c.trim()).length > 1) ? "\t" : [",", ";"].find((c) => cellsOf(top, c).filter(headOf).length > 1) || null, tops = by && cellsOf(top, by), known = by ? tops.map(headOf) : [];
  if (known.filter(Boolean).length > 1 || known.some(Boolean) && tops.every((c, i) => !c || known[i])) heads = known; if (heads || headOf(top) === "name") lines.shift();
  const add = (typed, r, at = mode) => rows.push({ typed: clean(typed, 300), people: r.people, name: clean(r.title, 120) || (r.people.length ? householdName(r.people) : ""), group: r.group || at.group, invited: r.invited || at.invited, email: r.email || null, phone: r.phone || null, address: r.address || null, ours: clean((r.ours || []).join(". "), 300) || null, ask: r.people.length ? r.ask : "names", twice: false, same: [] });
  for (const line of lines) {
    const cells = by ? cellsOf(line, by) : [line], only = cells.filter(Boolean), next = only.length === 1 && heading(only[0], fresh); if (next) { mode = next; fresh = next.invited === "evening" && !next.group ? "evening" : ""; continue; } fresh = "";
    if (by && (only.length > 1 || heads)) { add(only.join(", "), readCells(cells, heads)); continue; }
    /* a line with nothing but a number or an address belongs to whoever stands above it */
    const { t, email, phone } = reach(only[0] || line), whole = t.replace(BULLET, ""), place = placeOf(whole), body = place ? place.body : whole, on = place && heading(place.of, ""), at = on ? { group: on.group || mode.group, invited: on.group && on.invited === "day" ? mode.invited : on.invited } : mode, above = rows.at(-1); if (!hasWord(body) && above && (email || phone) && (!email || !above.email) && (!phone || !above.phone)) { above.email ||= email; above.phone ||= phone; continue; }
    const two = !email && !phone && apart(body); if (two && (two.length > 2 || lines.length < 2)) { for (const bit of two) add(bit, readLine(bit), at); continue; }
    const r = readLine(body); if (r.people.length <= 8) { add(line, { ...r, email, phone }, at); continue; } for (const bit of body.split(/\s*[,;|]\s*/)) if (hasWord(bit)) add(bit, readLine(bit), at); // nobody invites nine people on one card: this is a list on one line
  }
  if (S) for (const h of S.households) { know(fold(h.name), h.name); for (const p of h.people) if (p.first) know(fold(full(p)), full(p)); }
  for (const r of rows) { if (!r.name) r.name = r.typed; const who = r.people.filter((p) => p.first).map(full), keys = who.length ? who : [r.name]; r.same = [...new Set(keys.filter((n) => seen.has(fold(n))))]; r.twice = r.same.length > 0; for (const n of keys) know(fold(n), n); }
  return rows;
};
return { fold, shortName, find, nameOf, readNames, readList };
})();
