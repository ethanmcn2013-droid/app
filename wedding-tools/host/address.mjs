/* ===== the address =====
   The frame knows five words: guests, money, seat, room and print. In a page of its own they stand behind the # as they do in the demo (byHash). In the app each tool has an address of its own, and Seating's three screens are a view of it (byPath). */

/** A page of its own, for the checks. */
export const byHash = (real = window) => ({ location: real.location, history: real.history, get title() { return real.document.title; }, set title(t) { real.document.title = t; } });
