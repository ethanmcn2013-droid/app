import assert from "node:assert/strict";
import test from "node:test";
import { thing } from "../checks/window.mjs";
import makeWhole from "../frame/frame.js";
import { byPath } from "./address.mjs";
import { openTools } from "./open.mjs";
import { inMemory, keptUnder } from "./store.mjs";

/** A browser's history with the app's router over it, which keeps its own beside what it is given. */
const browser = (first) => {
  const stack = [{ state: { __NA: true }, url: first }]; let i = 0;
  const put = (state) => ({ ...state, __NA: true });
  return {
    stack, get at() { return i; },
    location: { get pathname() { return stack[i].url.split("?")[0]; }, get search() { return stack[i].url.includes("?") ? `?${stack[i].url.split("?")[1]}` : ""; }, get href() { return stack[i].url; } },
    history: { get state() { return stack[i].state; }, get length() { return stack.length; }, pushState: (s, _, url) => { stack.splice(i += 1, stack.length, { state: put(s), url }); }, replaceState: (s, _, url) => { stack[i] = { state: put(s), url }; }, go: (n) => { i += n; }, back: () => { i -= 1; } },
  };
};
const PAGES = { guests: "/w/guests", money: "/w/money", seat: "/w/seating", room: "/w/seating?view=room", run: "/w/run-sheet" };
const open = (first) => { const real = browser(first), titles = []; return { real, titles, address: byPath({ read: () => Object.keys(PAGES).find((k) => PAGES[k] === real.location.href) || "", url: (word) => PAGES[word], titled: (t) => titles.push(t) }, real) }; };

test("a tool's word is an address of the app, and one step in the history", () => {
  const { real, address, titles } = open(PAGES.guests);
  address.history.replaceState(null, "", "#guests");
  assert.equal(real.stack.length, 1, "the address it has already is not written again");
  address.location.hash = "money"; assert.equal(real.location.href, PAGES.money); assert.equal(address.location.hash, "#money");
  address.location.hash = "room"; address.history.replaceState(null, "", "#seat"); assert.deepEqual(real.stack.map((s) => s.url), [PAGES.guests, PAGES.money, PAGES.seat]);
  address.title = "Seating"; assert.deepEqual(titles, ["Seating"]); assert.equal(address.title, "Seating");
});

test("Back tells the tools which screen it is, and is silent when it leads out of them", () => {
  const { real, address } = open(PAGES.guests), told = [], tell = (type) => told.push(type);
  address.location.hash = "money"; real.history.back(); address.heard("popstate", {}, tell); assert.deepEqual(told, ["popstate", "hashchange"]);
  real.history.pushState(null, "", "/w/settings"); address.heard("popstate", {}, tell); address.moved(tell); assert.equal(told.length, 2);
});

test("a page that lies over the list is a step of its own, with what the tool keeps in it", () => {
  const { real, address } = open(PAGES.guests);
  address.history.pushState({ over: 1 }, ""); address.history.pushState({ over: 2 }, "");
  assert.equal(address.history.state.over, 2); assert.equal(real.history.state.__NA, true); assert.equal(real.location.href, PAGES.guests);
  address.history.go(-2); assert.equal(address.history.state.over, undefined); address.history.go(1);
  address.history.replaceState(null, "", "#guests"); assert.equal(address.history.state.over, undefined, "the same address, and nothing lies over it any more");
});

test("what is kept in this browser is kept for one wedding, and the demo keeps nothing", () => {
  const disk = new Map(), real = { getItem: (k) => disk.get(k) ?? null, setItem: (k, v) => disk.set(k, String(v)), removeItem: (k) => disk.delete(k) };
  const [a, b] = ["one", "two"].map((name) => keptUnder(name, real)); a.setItem("part", "money");
  assert.equal(a.getItem("part"), "money"); assert.equal(b.getItem("part"), null); assert.equal([...disk.keys()].every((k) => k.includes("one")), true);
  const none = inMemory(); none.setItem("part", "seat"); assert.equal(none.getItem("part"), "seat"); assert.equal(disk.size, 1);
});

/** The frame in a window without a browser. `press` and `back` are over when what they lead to has been done. A tool that isn't in `here` is on its way until `comes`. */
const framed = (here) => {
  const stack = ["#guests"], hears = {}, soon = [], asked = {}; let i = 0;
  const L = { get hash() { return stack[i]; }, set hash(word) { stack.splice(i += 1, stack.length, `#${word}`); }, get href() { return `/${stack[i]}`; } };
  const W = { performance, localStorage: { getItem: () => null, setItem() {} }, history: { replaceState() {} }, CSS: { escape: String }, addEventListener: (type, f) => { (hears[type] ||= []).push(f); }, clearTimeout() {}, setTimeout: (f, ms) => { if (!ms) soon.push(f); } };
  const whole = makeWhole(W, thing(), L, { fetch: (name) => new Promise((ok) => { asked[name] = ok; }) }), add = (name) => whole.add(name, { css: "" }, () => {}), over = async () => { for (const f of soon.splice(0)) f(); await new Promise((ok) => { setImmediate(ok); }); };
  here.forEach(add); whole.start();
  return { whole, stack, press: (label) => { whole.open(label); return over(); }, back: () => { i -= 1; for (const f of hears.popstate) f({ type: "popstate", stopImmediatePropagation() {} }); return over(); }, comes: (name) => { add(name); asked[name](); return over(); } };
};

test("Run sheet is the fourth place, with a word of its own in the address", async () => {
  const { whole, stack, press, back } = framed(["guests", "money", "seating", "run"]); await press("Run sheet"); assert.equal(whole.up, "run"); assert.deepEqual(stack, ["#guests", "#run"]); await press("Seating"); await back(); assert.equal(whole.up, "run"); await back(); assert.equal(whole.up, "guests");
  const { real, address } = open(PAGES.guests); address.location.hash = "run"; assert.equal(real.location.href, "/w/run-sheet"); assert.equal(address.location.hash, "#run");
});

test("a tool that is still on its way comes when it is there", async () => {
  const { whole, stack, press, comes } = framed(["guests", "money"]);
  await press("Seating"); assert.equal(whole.up, "guests"); await comes("seating"); assert.equal(whole.up, "seating"); assert.deepEqual(stack, ["#guests", "#seat"]);
});

test("after Back it doesn't come any more, and the way forward is still there", async () => {
  const { whole, stack, press, back, comes } = framed(["guests", "money"]);
  await press("Money"); await press("Seating"); assert.equal(whole.up, "money"); await back(); assert.equal(whole.up, "guests");
  await comes("seating"); assert.equal(whole.up, "guests"); assert.deepEqual(stack, ["#guests", "#money"]);
});

/** The tools with nothing in them but what the couple's venue has told them. `saved`: whether the server has kept a change of the wedding. */
const toldBy = (venue, saved = false) => {
  globalThis.MutationObserver ??= class { observe() {} disconnect() {} };
  const said = {}, core = { on() {}, venue: { set: (v, door) => Object.assign(said, { venue: v, door }) }, net: { left: async () => saved } };
  const tools = openTools({ host: thing(), made: { makeWhole: () => ({ tools: {}, add() {}, start() {} }), makeCore: () => ({ core, on() {} }), frameCss: "" }, parts: [], fetch() {}, address: { history: {}, location: {} }, store: inMemory(), side: () => 240, venue });
  return { tools, said };
};

test("the app's pages are old once the venue has been told something, and not before its answer is there", async () => {
  let yes; const door = { answer: () => new Promise((ok) => { yes = ok; }) }, asks = { changed: { id: "barn", version: 2 } };
  assert.equal(await toldBy({ venue: asks, door }).tools.shut(), false, "nothing was said"); assert.equal(await toldBy(null, true).tools.shut(), true, "the wedding was changed");
  for (const later of [false, true]) {
    const { tools, said } = toldBy(later ? null : { venue: asks, door }); if (later) tools.venue({ venue: asks, door });
    const answer = said.door.answer(false, asks.changed), old = tools.shut(); let is = null; old.then((v) => { is = v; });
    await new Promise((ok) => { setImmediate(ok); }); assert.equal(is, null); yes({ ok: true, value: "kept" });
    assert.deepEqual(await answer, { ok: true, value: "kept" }); assert.equal(await old, true);
  }
});
