// One window of a browser without the browser: the core, and the real code of the tools on top of it, as the app has them (for-app.mjs). For the tests of what is saved.
//   const w = window1().start("mara");  w.G.Store.change("reply", "p39", "no");  w.wake("seating");  w.X.counts()
// CORE, G, M, X and Y are the core, Guests, Money, Seating and Run sheet. W: the wedding. up, wake(tool): as in the frame each has its own document and its own ears, and only one of them is awake.
// said: what it complained about. net: what core/net.js needs of a page. raw(W): a wedding as text, without what Seating only remembers
import { part } from "../engine.mjs"; import { CORE as WHOLE, TOOLS as BUILT } from "../build/parts.mjs";
const upTo = (tool, last) => BUILT[tool].js.slice(0, BUILT[tool].js.indexOf(last) + 1); // of a tool only what doesn't need a page
const read = (dir, l) => l.map((n) => part(`${dir}/${n}.js`)).join("\n");
/* A page element is a thing that is there and does nothing */
export const thing = () => { const f = function () {}; return new Proxy(f, { has: () => true, apply: () => thing(), set: (t, k, v) => { t[k] = v; return true; }, get: (t, k) => {
  if (Object.hasOwn(t, k) && !["name", "length", "prototype", "arguments", "caller"].includes(k)) return t[k]; if (k === Symbol.toPrimitive) return (h) => (h === "number" ? 0 : ""); if (k === Symbol.iterator) return function* () {}; if (k === "then") return undefined;
  if (["length", "offsetWidth", "clientWidth", "clientHeight", "offsetHeight", "scrollTop"].includes(k)) return 0; if (["matches", "contains", "closest", "querySelector"].includes(k)) return () => null; if (["querySelectorAll", "getAnimations"].includes(k)) return () => []; if (["children", "childNodes"].includes(k)) return [];
  if (k === "getBoundingClientRect") return () => ({ x: 0, y: 0, width: 0, height: 0, left: 0, top: 0, right: 0, bottom: 0 }); if (k === "getContext") return () => { const c = thing(); c.measureText = (s) => ({ width: String(s).length * 7 }); return c; }; if (k === "getAttribute") return () => ""; return thing(); } }); };
const PRESS = "keep, commitKeep, unseat, seatFirst, later, split, another, untry, tryAt, seatHere, moveTo, bringThem, fillChair, setCap, setShape, setLayout, turnTable, add, addFor, removeTable, moveOut, toggleDance, setPersonName, setTableName, answered, setNeeds";
export const TOOLS = ["guests", "money", "seating", "run"], PAIR = ["couple:0", "couple:1"], flush = () => new Promise((ok) => setImmediate(ok));
/* as in build/parts.mjs, and all of the core's own names to look at */
const CORE_JS = `const CORE = (() => {
"use strict";
${read("core", WHOLE.first)}
const G = (() => {\n${read("guests", ["model", "names", "changes", "weddings"])}\nreturn { VERSION, WEDDINGS, CHANGE, faults, facts, houseBy, personBy, cameIn, called, typed, list, shortName, nameOf, find, fold, brief, isWedding, partnerOf, householdName, clean, isDate };\n})();
const M = (() => {\n${read("money", ["model", "plain", "weddings"])}\nreturn { WEDDINGS, CHANGE, faults, facts, priceOf, costOf, paidOut, openPays, payAmount, keptOf, backOf, ownName, fmt, duePays, renew };\n})();
const Run = (() => {\n${read("run", WHOLE.run.js)}\nreturn { ${WHOLE.run.gives} };\n})();
${read("core", WHOLE.js)}
return { guests, money, seating, run, Run, last, newFor, since, line, heard, shut, waiting, beyond, on, get W() { return Core.W; }, get name() { return Core.name; }, heads: () => heads(Core.W), core: Core, Couple, clean: G.clean, show: { settle, heads, wrong, text, guestsOf, moneyOf, seats, bills, chairs, PARTS, diff, apply, alike, asTyped, take, mend, roomOf } };
})();`;
const NAMES = ["localStorage", "addEventListener", "document", "window", "location", "console", "ears", "innerWidth", "innerHeight", "matchMedia", "requestAnimationFrame", "cancelAnimationFrame", "getComputedStyle", "CSS", "visualViewport", "navigator", "setTimeout", "clearTimeout", "removeEventListener", "MutationObserver", "crypto", "fetch", "DOOR", "Date"];
const make = new Function(...NAMES, `"use strict";\n${CORE_JS}
const G = ((addEventListener, document) => {\n${read("guests", upTo("guests", "store"))}\nreturn { Store, CHANGE, faults, facts, WEDDINGS };\n})(ears.guests.on, ears.guests.doc);
const M = ((addEventListener, document) => {\n${read("money", upTo("money", "store"))}\nreturn { Store, CHANGE, faults, facts, rowOf, WEDDINGS };\n})(ears.money.on, ears.money.doc);
const X = ((addEventListener, document) => {\n${read("seating", upTo("seating", "venue")).replace("const picture = (", 'const picture = () => "", picture0 = (')}
const drawAll = () => {}, drawView = drawAll, go = (v) => { S.view = v; }, drawHead = () => 0, minded = () => 0, pointAt = () => 0, landed = () => 0, held = null, NEXT = { line: () => [], heard: (why) => CORE.heard?.("seating", why) ?? null, find: () => [], to: () => 0 }; pose.V = { up: false, kx: 1, ky: 1, ox: 0, oy: 0, w: RW, h: RH }; pose.s = 1; pose.at = { get: (id) => T(id) && { x: T(id).x, y: T(id).y, s: 1, turns: 0, lab: {} } }; wireStage();
return { S, P, HH, GROUP, COUPLE, D, T, history, future, sit, snap, save, remember, undo, redo, undoIn, startAgain, counts, offerTable, upTable, firstUp, passedBy, penText, choicesFor, clashAt, ${PRESS} };\n})(ears.seating.on, ears.seating.doc);
const Y = ((addEventListener, document) => {\nconst { CHANGE, faults } = CORE.Run;\nreturn { Store: CORE.run({ CHANGE, faults, document, listen: addEventListener }) };\n})(ears.run.on, ears.run.doc);
return { CORE, G, M, X, Y };`);
let SEEN;
/** A window. disk: what is kept in this browser. door: where the server is, or null, and fetch: the way there. timers: { set, clear, now }, for a test that has its own clock. crypto: for ids that are the same every time. */
export const window1 = ({ disk = new Map(), said = [], door = null, fetch = null, timers = null, crypto = globalThis.crypto } = {}) => {
  const ear = (hidden) => { const l = {}, on = function (k, f) { if (this && this !== globalThis && !("addEventListener" in this)) throw new TypeError("Illegal invocation"); (l[k] ||= []).push(f); }; return { l, on, doc: { hidden, addEventListener: on, removeEventListener: () => 0, createElement: thing, createElementNS: thing, getElementById: () => null, documentElement: thing(), body: thing(), activeElement: null, querySelector: (q) => (/^[#.][\w-]+$/.test(q) && !/sheet|hero/i.test(q) ? thing() : null), querySelectorAll: () => [], getAnimations: () => [], fonts: { ready: Promise.resolve(), addEventListener: () => 0 } } }; };
  const nav = { userAgent: "", onLine: true }, page = ear(false), ears = Object.fromEntries(TOOLS.map((t) => [t, ear(true)])), store = { getItem: (k) => disk.get(k) ?? null, removeItem: (k) => disk.delete(k), setItem: (k, v) => void disk.set(k, String(v)) }, { set, clear, now } = timers || { set: () => 0, clear: () => 0 }, Clock = now ? class extends Date { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } : Date;
  const w = make(store, page.on, page.doc, { addEventListener: page.on, removeEventListener: () => 0, setTimeout: set, clearTimeout: clear, history: thing(), location: { hash: "" } }, { search: "", hash: "" }, { ...console, error: (...a) => said.push(a.map((x) => (typeof x === "string" ? x : JSON.stringify(x))).join(" ").slice(0, 600)) }, ears, 1920, 1080, (q) => ({ matches: /reduced-motion/.test(q), addEventListener: () => 0 }), () => 0, () => 0, thing, { escape: (s) => s }, null, nav, set, clear, () => 0, class { observe() {} }, crypto, fetch, door, Clock);
  const of = { guests: w.G.Store, money: w.M.Store, seating: w.X.D, run: w.Y.Store }; let up = null; SEEN = w.CORE.show;
  const o = { ...w, disk, said, of, page, nav, get W() { return w.CORE.W; }, get up() { return up; }, wake: (t) => { if (t === up) return; if (up) ears[up].doc.hidden = true; up = t; ears[t].doc.hidden = false; for (const k of ["hashchange", "pageshow"]) for (const f of ears[t].l[k] || []) f({}); }, tell: (k, e = {}) => { for (const f of page.l[k] || []) f(e); } };
  /* the first one that is up opens the wedding, the others find it open */
  o.start = (name, first = "guests") => { o.wake(first); of[first].start(name); for (const t of TOOLS) if (t !== first) of[t].start(name); w.X.sit(); w.X.save(); return o; };
  o.away = (h, again) => { o.wake(h.part); if (h.part === "seating") again ? w.X.redo() : w.X.undo(); else again ? of[h.part].redo() : of[h.part].undo(); }; w.CORE.on({ away: o.away }); return o;
};
/** A wedding as text, without the order in which they are to be seated and what Seating only remembers. */
export const raw = (W) => ["day", "people", "money", "room", "run"].map((k) => JSON.stringify(k === "room" ? { ...W.room, offer: 0, mine: 0, every: 0, did: 0, queue: SEEN.seats(W).queue.sort() } : W[k])).join("\n");
