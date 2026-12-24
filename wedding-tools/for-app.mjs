// What the app needs to be different in the tools' own sources, until somebody writes it into them for good.
//   forApp("guests/model.js", text)   the text of that file as the app has it
// Both builds go through it: build.mjs for the screens and engine.mjs for the server, so the rules are the same on both sides.
// Each is [file, what stands there, what the app has, why, how often it stands there (once)]. One that isn't found that often is an error and never a silence:
// then the file has changed, and this line has to change with it or go. done: it stands in the file already, so there is nothing left to do.
const UUID = `const uuid = () => { const c = globalThis.crypto; if (c.randomUUID) return c.randomUUID(); const b = c.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join(""); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join("-"); };`;
export const SWAPS = [
  /* ids: long, never the same twice, made here. The samples keep their short ones ("p12"), so both forms are right */
  ["guests/model.js", `const newId = (S, k) => k + ++S.ids[k];`, `${UUID}\nconst OURS = { h: /^(h\\d+|wh-[\\w-]{1,64})$/, p: /^(p\\d+|wg-[\\w-]{1,64})$/ };\nconst newId = (S, k) => (k === "h" ? "wh-" : "wg-") + uuid();`, "two people add somebody at the same time"],
  ["guests/model.js", "must(new RegExp(`^${k}\\\\d+$`).test(id) && +id.slice(1) <= S.ids[k], ", "must(OURS[k].test(id), ", "the form of an id, and no number to stay below"],
  ["guests/model.js", `const ok = /^p\\d+$/.test(p.id) && !seen.has(p.id)`, `const ok = OURS.p.test(p.id) && !seen.has(p.id)`, "the same for whoever is off the list"],
  ["guests/weddings.js", `newId(S, "h")`, `"h" + ++S.ids.h`, "the samples keep theirs: the chairs in core/weddings.js go by them"],
  ["guests/weddings.js", `newId(S, "p")`, `"p" + ++S.ids.p`, "the same"],
  ["guests/card.js", `id > "us"`, `/^us\\d$/.test(id)`, "one of the couple is us0 or us1, and wg- comes after us in the alphabet", 4],
  ["guests/card.js", `id < "us"`, `!/^us\\d$/.test(id)`, "the same, the other way round", 2],
  ["guests/changes.js", `Object.keys(all).sort((a, b) => a.slice(1) - b.slice(1))`, `Object.keys(all).sort()`, "ids are no numbers"],
  ["money/model.js", `const newId = (k) => k + (++uidN).toString(36) + Math.floor(Math.random() * 1e9).toString(36);`, `${UUID}\nconst newId = (k) => ({ c: "wc-", p: "wp-", q: "wq-", w: "ws-", g: "gi-" })[k] + uuid();`, "ids as the rows have them"],
  ["seating/room.js", `let k = 1; while (T("n" + k)) k++;`, `const k = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(16)).join("-");`, "a table that two people add at the same time is two tables"],
  ["seating/room.js", `id: "n" + k,`, `id: "wt-" + k,`, "the same"],
  /* lengths: nothing that is in the rows already may be too long for a rule here, and nobody's allergy is cut short */
  ["guests/model.js", `for (const [k, most] of [["allergy", 120], ["needs", 120], ["short", 40]]) must(`, `for (const [k, most] of [["allergy", 300], ["needs", 120], ["short", 40]]) must(`, "an allergy can have 300 letters in the rows"],
  ["guests/model.js", `must(wordsOr(h[k], 600), `, `must(wordsOr(h[k], 1000), `, "a note 1000"],
  ["guests/model.js", `w && tidy(w, 200)`, `w && tidy(w, 400)`, "what the venue was told has the allergy in it"],
  ["guests/changes.js", `p.allergy = text(allergies[p.id], 120)`, `p.allergy = text(allergies[p.id], 300)`, "as many as the page a guest opens lets them write"],
  ["guests/changes.js", `if (note !== undefined && text(note, 300) !== h.note) { h.note = text(note, 300);`, `if (note !== undefined && text(note, 500) !== h.note) { h.note = text(note, 500);`, "the same"],
  ["guests/changes.js", `for (const [k, most] of [["allergy", 120], ["needs", 120], ["short", 40]]) if (k in patch)`, `for (const [k, most] of [["allergy", 300], ["needs", 120], ["short", 40]]) if (k in patch)`, "a word added to a long one takes nothing off its end"],
  ["guests/changes.js", `most = { group: 60, email: 120, phone: 40, address: 200, ours: 600 }`, `most = { group: 60, email: 254, phone: 40, address: 500, ours: 1000 }`, "the same"],
  ["guests/model.js", `must(wordsOr(S[k], 60)`, `must(!S[k] || wordsOr(S[k], 80)`, "a venue, a town and a time have 80 letters in the settings, and are empty while nobody has said", 1, /wordsOr\(S\[k\], 80\)/],
  ["guests/changes.js", `text(patch[k], 60)`, `text(patch[k], 80) || ""`, "the same", 1, /text\(patch\[k\], 80\)/],
  ["guests/changes.js", `is.seats > 0 && is.seats < 1e5`, `is.seats > 0 && is.seats <= 2000`, "as many as the rows can say"],
  /* the day: what the wedding is called, and who asks, while it has no two names. They belong to the day, and never to the people */
  ["core/wedding.js", `"finalBy", "seats", "meals"], PAIR`, `"finalBy", "seats", "meals", "called", "host"], PAIR`, "they would end up among the people", 1, /DAY = \[[^\]]*"called"/],
  ["core/doors.js", `if (i >= 0) S.couple[i] = v; else {`, `if (i >= 0) { if (typeof DOOR !== "undefined" && DOOR) return null; S.couple[i] = v; } else {`, "in the app the couple are who the wedding's own name says: nothing in the tools changes them, and the server refuses it", 1, /Couple\.known\(S\)\) return null; S\.couple/],
  ["core/doors.js", `{ if (Core.ways.name || !Couple.known(S)) return null; S.couple[i] = v;`, `{ if (typeof DOOR !== "undefined" && DOOR || Core.ways.name || !Couple.known(S)) return null; S.couple[i] = v;`, "the same, where that file knows a wedding without names", 1, /DOOR\) return null; S\.couple/],
  /* what core/net.js has to say stands beside Undo, in the tool that is up. It is no change, so nobody counts it as one */
  ["core/doors.js", `Core.on((why) => { turn(why.before);`, `Core.on((why) => { if (why.kind === "say") return; turn(why.before);`, "a few words are nothing that a tool has missed"],
  ["core/doors.js", `  Core.on((why) => {\n    const other = why.load ?`, `  Core.on((why) => {\n    if (why.kind === "say") { if (!T.document.hidden && (why.text || part === "guests")) tell({ kind: "other", op: "net", text: why.text, from: null }); return; } // without words: a family has its link now\n    const other = why.load ?`, "they go to the tool that is up"],
  ["core/line.js", `  if (why.kind === "load") return null; //`, `  if (why.op === "net") return why.text ? { last: false, line: [{ text: why.text, to: null }] } : null;\n  if (why.kind === "load") return null; //`, "and stand there for a while, without Undo"],
  ["core/line.js", `if (k?.h === h && k.W === W) return k.l;`, `if (k?.h === h && k.W === W && k.late === Core.late) return k.l;`, "for as long as something isn't saved, the last thing they did says so"],
  ["core/line.js", `  known.set(part, { h, W, l }); return l;`, `  if (Core.late) l.push({ text: "Not saved yet.", to: null }); known.set(part, { h, W, l, late: Core.late }); return l;`, "the same"],
  /* a project can hold another currency than euro and pound, from before a couple could choose only those two */
  ["money/model.js", `const SIGN = { EUR: "€", GBP: "£" };`, `const SIGN = { EUR: "€", GBP: "£", USD: "US$", AUD: "A$", CAD: "CA$", NZD: "NZ$", CHF: "CHF", SEK: "SEK" };`, `it said "undefined450"`, 1, /\bSEK: "SEK/],
  ["core/doors.js", `const SUM = "[€£][\\\\d,.]*\\\\d"`, `const SUM = "(?:[€£]|US\\\\$|A\\\\$|CA\\\\$|NZ\\\\$|CHF|SEK)[\\\\d,.]*\\\\d"`, "an amount never shows outside of Money, in any currency", 1, /CHF\|SEK/],
];
export const forApp = (file, text) => {
  let t = text.replace(/\r\n/g, "\n");
  for (const [f, from, to, why, times = 1, done] of SWAPS) {
    if (f !== file || done?.test(t)) continue;
    const n = t.split(from).length - 1; if (n !== times) throw new Error(`wedding-tools/for-app.mjs looks for this ${times} times in ${file} and finds it ${n} times (${why}): ${from.slice(0, 100)}`);
    t = t.split(from).join(to);
  }
  return t;
};
