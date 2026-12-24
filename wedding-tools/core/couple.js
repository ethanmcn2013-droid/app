/* === couple ===
   Who marries, and when. In the app a couple starts with none of it: no names, no day, no place. Some don't know the day for months, and some call it "The Murphy wedding" for good. How the three tools speak of the two of them,
   of the wedding and of the day is here, once, for every wedding there is. STATES.md lists the sentences.
   D is anything with { couple, called, host, day } in it. At most one of the first three is known:
     couple   ["Mara", "Finn"], or ["", ""]      called   "The Murphy wedding", when that isn't two names      host   "Orla", who opened it, for as long as nobody has named the wedding
   What it gives is plain text as they typed it, never made safe for a page: whoever puts it on one does that.
     known(D)       both names are there.      names(D): "Mara and Finn", or ""
     title(D)       over a paper for the venue or for themselves, and the name of a file: "Mara and Finn", "The Murphy wedding", "Orla's wedding", "Our wedding"
     ours(D)        over what guests read in print. One name of the two is none there: "Mara and Finn", "The Murphy wedding", "Our wedding"
     sign(D, i)     under a message to a guest. i: who of the two looks after them, null for both. Each signs only for themselves: Core.me is who is looking (0, 1, or null when that isn't known), and to the other one's guests both names go. "" when nobody can sign it: then there is no line for it
     seats(D)       the two of them on their chairs, and wherever each has a name: ["Mara", "Finn"], ["Orla", "Orla's partner"], ["One of you", "One of you"].      apart(D): these two are not the same words
     you(D)         both of them, said to them: "Mara and Finn", "You two".      one(D, i): one of them inside a sentence: "Mara", "Orla", "Orla's partner", "one of you"
     guest(D)       to somebody who is invited, over their page and in their calendar: "Mara and Finn", "The Murphy wedding", "Orla's wedding", "The wedding".      them(D): "Mara and Finn", "Orla", "the couple"
     named(D)       the names we know, two, one or none: to see that a word is one of them
     group(D, g)    what they call a group of guests, inside a sentence: "neighbours", and "Mara's family" or "GAA friends" as they wrote it
     letters(D)     on the button for their account: "MF", "O", "".      face(D): the same as a drawing for the round button, 30 by 30, and a person where there are no letters
     head(D, go)    beside the name of each tool, when there is a day: "The Orchard, 79 days to go", "79 days to go", "Married at The Orchard". go: what the tool says of the days. "" without a day, and then undated() stands there
     undated(place) where "The Orchard, 79 days to go" stands, when there is no day. place: safe for a page already. A link to where the date is set, when the app says where that is (Core.ways.date)
     headEl(D, go, esc)   head() on the page itself. esc: makes words safe for one. go is safe already: the figure in it may be a part of its own. far(place): a long name, and that is a part of its own there (.far1), so that it can get shorter and the days stay.      placeEl(place, esc): the same for undated() */
const Couple = (() => {
  const is = (t) => typeof t === "string" && t.trim() !== "", own = (n) => n + (/s$/i.test(n) ? "'" : "'s"), first = (n) => [...n.trim()][0].toUpperCase(), far = (t) => is(t) && [...t].length > 24;
  const known = (D) => D.couple?.length === 2 && D.couple.every(is), names = (D) => (known(D) ? `${D.couple[0]} and ${D.couple[1]}` : ""), seats = (D) => (known(D) ? [...D.couple] : is(D.host) ? [D.host, `${own(D.host)} partner`] : ["One of you", "One of you"]);
  const ours = (D) => names(D) || (is(D.called) ? D.called : "Our wedding"), named = (D) => (known(D) ? [...D.couple] : is(D.host) ? [D.host] : []);
  return {
    known, names, seats, ours, apart: (D) => known(D) || is(D.host), title: (D) => (!known(D) && !is(D.called) && is(D.host) ? `${own(D.host)} wedding` : ours(D)),
    sign: (D, i = null) => { const me = Core.me ?? null; if (me !== null && i !== me) i = null; return known(D) ? (i === null ? names(D) : D.couple[i]) : is(D.host) && i !== 1 && me !== 1 ? D.host : ""; },
    you: (D) => names(D) || "You two", one: (D, i) => (known(D) || is(D.host) ? seats(D)[i] : "one of you"),
    guest: (D) => names(D) || (is(D.called) ? D.called : is(D.host) ? `${own(D.host)} wedding` : "The wedding"), them: (D) => names(D) || (is(D.host) ? D.host : "the couple"), named,
    group: (D, g) => (!g ? "" : named(D).some((n) => g.startsWith(n)) || /^\S+['’]s\s/.test(g) || /\p{Lu}/u.test(g.slice(1)) ? g : g[0].toLowerCase() + g.slice(1)),
    letters: (D) => (known(D) ? D.couple.map(first).join("") : is(D.host) ? first(D.host) : ""),
    face: (D) => { const l = Couple.letters(D).replace(/&/g, "&amp;").replace(/</g, "&lt;"); return l ? `<text x="15" y="19.6" text-anchor="middle">${l}</text>` : `<path style="fill: var(--on-fg)" d="M15 7.4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9ZM6.4 23.3c1.2-3.3 4.6-5.1 8.6-5.1s7.4 1.8 8.6 5.1A12 12 0 0 1 15 27a12 12 0 0 1-8.6-3.7Z"/>`; },
    head: (D, go) => (!D.day ? "" : !is(D.place) ? go : go === "Married" ? `Married at ${D.place}` : `${D.place}, ${go[0].toLowerCase()}${go.slice(1)}`),
    undated: (place = "") => { const to = Core.ways.date; return to ? `${place ? place + "\u2002 " : ""}<a class="way" href="${String(to).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}">Set the date</a>` : place ? `${place}, no date yet` : "No date yet"; },
    far, placeEl: (t, esc) => (!is(t) ? "" : far(t) ? `<span class="far1">${esc(t)}</span>` : esc(t)),
    headEl: (D, go, esc) => { if (!D.day || !is(D.place)) return D.day ? go : ""; const at = esc(D.place), low = `${go[0].toLowerCase()}${go.slice(1)}`; return go === "Married" ? (far(D.place) ? `<b class="far1">Married at ${at}</b>` : `Married at ${at}`) : far(D.place) ? `<span class="far1">${at},</span>\u00a0${low}` : `${at}, ${low}`; },
  };
})();
