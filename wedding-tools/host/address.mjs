/* ===== the address =====
   The frame knows five words: guests, money, seat, room and print. In a page of its own they stand behind the #, as they do in the demo (byHash). In the app each tool has an address of its own, and Seating's three screens are a view of it (byPath).
   Both give what the tools ask for: `location`, `history` and the title. heard(type, e, tell): the browser's own event about the address, and what the tools are told of it. */

/** A page of its own, for the checks. */
export const byHash = (real = window) => ({ location: real.location, history: real.history, get title() { return real.document.title; }, set title(t) { real.document.title = t; }, heard: (type, e, tell) => tell(type, e) });

/** In the app.   read(): the word that stands in the address now, or "" when it is another page   url(word): its address   titled(title): another title for the page */
export const byPath = ({ read, url, titled }, real = window) => {
  let title = "", at = read(); const word = (v) => String(v).replace(/^#/, "");
  const write = (how, v) => { at = word(v); const to = url(at); if (to !== real.location.pathname + real.location.search) real.history[how](null, "", to); };
  const follow = (tell) => { const is = read(); if (!is || is === at) return; at = is; tell("hashchange"); };
  return {
    location: { get hash() { return "#" + read(); }, set hash(v) { write("pushState", v); }, get search() { return ""; }, get href() { return real.location.href; }, reload: () => real.location.reload() },
    /* without an address it is a step that Back can take without leaving (Seating on a phone) */
    history: { pushState: (_, __, to) => (to ? write("pushState", to) : real.history.pushState(null, "", real.location.href)), replaceState: (_, __, to) => write("replaceState", to), back: () => real.history.back() },
    get title() { return title; }, set title(t) { title = t; titled(t); },
    heard: (type, e, tell) => { if (type !== "popstate") return tell(type, e); if (!read()) return; tell(type, e); follow(tell); }, // Back to another page of the app: they are about to be taken away
    /** The app has changed the address itself, by a link or its search. */
    moved: (tell) => { const is = read(); if (is && is !== at) { tell("popstate"); follow(tell); } },
  };
};
