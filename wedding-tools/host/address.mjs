/* ===== the address =====
   The frame knows six words: guests, money, seat, room, print and run. In a page of its own they stand behind the #, as they do in the demo (byHash). In the app each tool has an address of its own, and Seating's three screens are a view of it (byPath).
   Both give what the tools ask for: `location`, `history` and the title. heard(type, e, tell): the browser's own event about the address, and what the tools are told of it. */

/** A page of its own, for the checks. */
export const byHash = (real = window) => ({ location: real.location, history: real.history, get title() { return real.document.title; }, set title(t) { real.document.title = t; }, heard: (type, e, tell) => tell(type, e) });

/** In the app.   read(): the word that stands in the address now, or "" when it is another page   url(word): its address   titled(title): another title for the page */
export const byPath = ({ read, url, titled }, real = window) => {
  let title = "", at = read(); const word = (v) => String(v).replace(/^#/, "");
  /* a tool keeps with a step how many pages lie over each other there, on a phone. The app's router puts its own beside it, under names that begin with __ */
  const kept = (state) => JSON.stringify(Object.entries(state || {}).filter(([k]) => !k.startsWith("__")));
  const write = (how, v, state = null) => { at = word(v); const to = url(at), here = real.location.pathname + real.location.search; if (to !== here || how === "replaceState" && kept(state) !== kept(real.history.state)) real.history[how](state, "", to); };
  const follow = (tell) => { const is = read(); if (!is || is === at) return; at = is; tell("hashchange"); };
  return {
    location: { get hash() { return "#" + read(); }, set hash(v) { write("pushState", v); }, get search() { return ""; }, get href() { return real.location.href; }, reload: () => real.location.reload() },
    /* without an address it is a step that Back can take without leaving: a page that lies over the list, on a phone */
    history: {
      get state() { return real.history.state; }, get length() { return real.history.length; }, back: () => real.history.back(), go: (n) => real.history.go(n),
      pushState: (state, _, to) => (to ? write("pushState", to, state) : real.history.pushState(state, "", real.location.href)), replaceState: (state, _, to) => (to ? write("replaceState", to, state) : real.history.replaceState(state, "", real.location.href)),
    },
    get title() { return title; }, set title(t) { title = t; titled(t); },
    heard: (type, e, tell) => { if (type !== "popstate") return tell(type, e); if (!read()) return; tell(type, e); follow(tell); }, // Back to another page of the app: they are about to be taken away
    /** The app has changed the address itself, by a link or its search. */
    moved: (tell) => { const is = read(); if (is && is !== at) { tell("popstate"); follow(tell); } },
  };
};
