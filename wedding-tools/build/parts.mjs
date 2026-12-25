// The parts of each tool in the order they stand in, as in the finished demo. The parts of one tool share one scope: a name at the top of one part is known in every other.
// `light`: the light look, and `phone`: a phone or a tablet held upright. Both stand last among the sheets. ../frame/phone is what Guests and Money have in common there, and ../frame/bar the line at the foot of a phone that all three have.

export const TOOLS = {
  guests: { title: "Guests", js: ["model", "names", "changes", "weddings", "say", "store", "mine", "words", "light", "motion", "save", "kit", "qr", "out", "reply", "diary", "list", "card", "day", "add", "aloud", "rest", "ring", "../frame/phone", "phone", "start"], css: ["base", "kit", "list", "day", "ring", "reply", "../frame/bar", "../frame/phone", "phone", "light"], begin: "START();",
    hook: "window.__t = { Store, Mine, UI, ACT, TYPE, Move, land, draw, facts, faults, CHANGE, message, find, readList };", scenes: ["scenes"] },
  money: { title: "Money", js: ["model", "plain", "weddings", "store", "light", "motion", "cheer", "save", "kit", "aloud", "pop", "pdf", "sheets", "print", "view", "../frame/phone", "phone", "closer"], css: ["base", "kit", "pop", "view", "../frame/bar", "../frame/phone", "phone", "light"], begin: "START();",
    hook: "window.__t = { Store, UI, ACT, TYPE, Move, land, draw, facts, toPay, rowOf, givers, costsOf, faults, clone, readCost, readMoney, readPrice, CHANGE, WEDDINGS, SCENES };\nwindow.__plans = [Store.S]; Store.on((S) => { window.__plans.unshift(S); window.__plans.length = Math.min(4, window.__plans.length); });" },
  // mouse: a finger leaves no hover behind it, so a rule for the pointer only counts where there is one
  seating: { title: "Seating", js: ["model-one", "store-one", "light", "stage", "people", "seat", "room", "venue", "print", "pdf", "main"], css: ["shell", "../frame/bar", "stage", "seat", "room", "print", "venue", "light"], mouse: true, begin: "",
    after: "document.fonts?.ready.then(() => drawView());", hook: "window.__t = { S: Object.defineProperties(S, { hhDone: { get: () => S.hhTotal - new Set(S.queue.map((h) => HH[h].whole || h)).size }, hhTotal: { get: () => 1 + D.S.people.households.filter((h) => h.people.some((p) => P[p.id])).length } }), T, P, HH, LAYOUTS, hist: history, snap, counts, placed, offerTable, offerSeats, onSign, hits, reach, clash, taken, free, get vw() { return vw; }, get busy() { return busy; }, undo, get RW() { return RW; }, get RH() { return RH; }, get pose() { return pose; }, save, drawHead, select, clashAt };" },
  // Home stands alone in its frame, on a page of the app of its own (only: "home", frame/frame.js). It draws with Money's drawings
  home: { title: "Home", js: ["model", "draw", "stage", "panel", "foot", "acts", "start"], css: ["page", "stage", "panel"], drawings: "../money/art", begin: "START();",
    hook: "window.__t = { get UI() { return UI; }, ACTS, HomeModel, Stage, Panel, Foot, Head, draw };", scenes: ["samples"] },
};
/** The wedding under all three, with Guests' and Money's rules in it. `lends`: the parts of them that the two tools take from there, instead of bringing them once more. Nothing in those may ask for the page (build/build.test.mjs). `stays`: a line in one of them that does, so it stays with the tool */
export const CORE = {
  first: ["couple"], // what Guests' and Money's rules speak of already, so it stands before them
  guests: { js: ["model", "names", "changes", "weddings"], lends: ["model", "names", "changes", "weddings"], gives: "VERSION, WEDDINGS, CHANGE, faults, facts, houseBy, personBy, cameIn, called, typed, list, shortName, nameOf, find, fold, brief, partnerOf, householdName, clean, isDate" },
  money: { js: ["model", "plain", "weddings"], lends: ["model", "plain", "weddings"], stays: { plain: /^const \$ = .*$/m }, gives: "WEDDINGS, CHANGE, faults, facts, priceOf, costOf, paidOut, openPays, payAmount, keptOf, backOf, ownName, fmt, duePays, renew" },
  js: ["wedding", "weddings", "steps", "mend", "store", "net", "ways", "followed", "doors", "line", "venue"],
  gives: "guests, money, seating, last, newFor, since, line, heard, shut, waiting, beyond, sits, elsewhere: seek, door: way, on, get W() { return Core.W; }, get name() { return Core.name; }, get saved() { return Core.saved; }, heads: () => heads(Core.W), weddings: MENU, core: Core, Couple, clean: G.clean, guestsOf, moneyOf",
};
