import assert from "node:assert/strict";
import test from "node:test";
import { byPath } from "./address.mjs";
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
const PAGES = { guests: "/w/guests", money: "/w/money", seat: "/w/seating", room: "/w/seating?view=room" };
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
