// The parts of each tool in the order they stand in, as in the finished demo. The parts of one tool share one scope: a name at the top of one part is known in every other.
// `light` and `phone` come at the end of a tool's sheets, and `phone` before `start` in Guests and before `view` in Money, once they exist.

export const TOOLS = {
  guests: { title: "Guests", js: ["model", "names", "changes", "weddings", "say", "store", "mine", "words", "motion", "save", "kit", "qr", "out", "reply", "diary", "list", "card", "add", "rest", "ring", "start"], css: ["base", "kit", "list", "ring", "reply"], begin: "START();",
    hook: "window.__t = { Store, Mine, UI, ACT, TYPE, Move, land, draw, facts, faults, CHANGE, message, find, readList };", scenes: ["scenes"] },
  money: { title: "Money", js: ["model", "plain", "weddings", "store", "motion", "cheer", "save", "kit", "pop", "pdf", "sheets", "print", "view"], css: ["base", "kit", "pop", "view"], begin: "START();",
    hook: "window.__t = { Store, UI, ACT, TYPE, Move, land, draw, facts, toPay, rowOf, givers, costsOf, faults, clone, readCost, readMoney, readPrice, CHANGE, WEDDINGS, SCENES };\nwindow.__plans = [Store.S]; Store.on((S) => { window.__plans.unshift(S); window.__plans.length = Math.min(4, window.__plans.length); });" },
  // mouse: a finger leaves no hover behind it, so a rule for the pointer only counts where there is one
  seating: { title: "Seating", js: ["model-one", "store-one", "leaves", "stage", "people", "seat", "room", "print", "pdf", "main"], css: ["shell", "stage", "seat", "room", "print"], mouse: true, begin: "",
    after: "document.fonts?.ready.then(() => drawView());", hook: "window.__t = { S: Object.defineProperties(S, { hhDone: { get: () => S.hhTotal - new Set(S.queue.map((h) => HH[h].whole || h)).size }, hhTotal: { get: () => 1 + D.S.people.households.filter((h) => h.people.some((p) => P[p.id])).length } }), T, P, HH, LAYOUTS, hist: history, snap, counts, placed, offerTable, offerSeats, onSign, hits, reach, clash, taken, free, get vw() { return vw; }, get busy() { return busy; }, undo, get RW() { return RW; }, get RH() { return RH; }, get pose() { return pose; }, save, drawHead, select, clashAt };" },
};
/** The wedding under all three, with Guests' and Money's rules in it. `lends`: the parts of them that the two tools take from there, instead of bringing them once more. Nothing in those may ask for the page (build/build.test.mjs). `stays`: a line in one of them that does, so it stays with the tool */
export const CORE = {
  guests: { js: ["model", "names", "changes", "weddings"], lends: ["model", "names", "changes", "weddings"], gives: "VERSION, WEDDINGS, CHANGE, faults, facts, houseBy, personBy, cameIn, called, typed, list, shortName, nameOf, find, fold, brief, partnerOf, householdName, clean, isDate" },
  money: { js: ["model", "plain", "weddings"], lends: ["model", "plain", "weddings"], stays: { plain: /^const \$ = .*$/m }, gives: "WEDDINGS, CHANGE, faults, facts, priceOf, costOf, paidOut, openPays, payAmount, keptOf, backOf, ownName, fmt, duePays, renew" },
  js: ["wedding", "weddings", "steps", "mend", "store", "net", "live", "followed", "doors", "line"],
  gives: "guests, money, seating, last, newFor, since, line, heard, waiting, beyond, sits, elsewhere: seek, door: way, on, live, get W() { return Core.W; }, get name() { return Core.name; }, get saved() { return Core.saved; }, heads: () => heads(Core.W), weddings: MENU, core: Core",
};
