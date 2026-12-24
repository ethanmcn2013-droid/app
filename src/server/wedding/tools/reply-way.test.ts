import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { makeReply, type GuestPerson, type GuestPlan, type GuestSay } from "@wedding-tools/made/reply";
import * as build from "../../../../wedding-tools/reply/build.mjs";
import { isOver, readSay } from "./reply";

/**
 * The way of an answer, from the press to the couple's plan: the phone's own
 * code (wedding-tools/reply/way.js) with a window made of nothing, a network
 * that loses things, and the server's check and rules at the other end.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --test src/server/wedding/tools/reply-way.test.ts
 */

type Facts = Record<string, string>;
type Body = Readonly<{ say: GuestSay; seen: Record<string, string[]> }>;
type Phone = {
  Store: { S: unknown; change: (op: "send", id: string, x: GuestSay) => void };
  Post: { begin: (w: GuestPlan) => boolean; go: (now?: boolean) => void; fresh: () => void; keep: () => void };
  UI: { reply: string; g: Record<string, unknown> };
  FRESH_G: () => Record<string, unknown>; HID: string; factsOf: (S: unknown) => Facts; guestEl: (S: unknown) => string;
};
/** "ok"; "lost": it never gets there; "late": it gets there, and the answer to it gets lost; "limit": the server has had enough. */
type Way = "ok" | "lost" | "late" | "limit" | "down";

const code = new Function(
  "window", "document", "localStorage", "navigator", "location", "fetch", "addEventListener", "screen", "setTimeout",
  `let drawn = true; const still = () => true, morph = (e, html) => { screen.html = html; }, draw = () => morph(null, guestEl(Store.S)), focusOn = () => {}, field = () => null;\n${build.logic()}\nreturn { Store, Post, UI, FRESH_G, HID, factsOf, guestEl };`,
);
const person = (id: string, first: string, more: Partial<GuestPerson> = {}): GuestPerson =>
  ({ id, first, last: "", child: false, plusOf: null, reply: null, diet: null, allergy: null, ate: false, needs: null, ...more });
const PLAN: GuestPlan = {
  couple: ["Mara", "Finn"], called: null, host: null, day: "2027-06-19", place: "The Orchard", where: "County Wicklow", at: "2 o'clock", eveningAt: "8 o'clock",
  replyBy: "2027-05-01", today: "2027-03-01", late: false, invited: "day", note: null, people: [person("p1", "Aoife"), person("p2", "Rob")],
};
const facts = (w: GuestPlan): Facts => Object.fromEntries([["w", w.note ?? ""], ...w.people.flatMap((p) => [[`a:${p.id}`, p.reply ?? ""], [`d:${p.id}`, p.diet ?? ""], [`l:${p.id}`, p.allergy ?? ""], [`x:${p.id}`, p.needs ?? ""], ...(p.plusOf ? [[`n:${p.id}`, [p.first, p.last].filter(Boolean).join(" ")]] : [])])]) as Facts;

beforeEach(() => mock.timers.enable({ apis: ["setTimeout", "Date"], now: 1_800_000_000_000 }));
afterEach(() => mock.timers.reset());
const flush = async () => { for (let i = 0; i < 4; i += 1) await new Promise((done) => setImmediate(done)); };
const wait = async (ms: number, step = 100) => { for (let t = 0; t < ms; t += step) { mock.timers.tick(Math.min(step, ms - t)); await flush(); } };

/** One wedding's server with one family in it. `open()` is a phone that opens the link, `store` what that phone keeps. */
function wedding(start: GuestPlan = PLAN) {
  const server = { plan: start, gone: false, way: "ok" as Way | (() => Way), there: () => 0, back: () => 0, log: [] as Body[], wrote: null as ((was: Facts, is: Facts, by: string) => void) | null, told: null as ((by: string, is: Facts) => void) | null };
  const answer = (body: Body | null, by: string): [number, unknown] => {
    if (server.gone) return [404, { ok: false, why: "gone" }];
    if (!body) return [200, { ok: true, plan: server.plan }];
    if (isOver(server.plan)) return [409, { ok: false, why: "over", plan: server.plan }];
    const read = readSay(body, server.plan.people);
    if (!read) return [409, { ok: false, why: "invalid", plan: server.plan }];
    const sent = makeReply().send(server.plan, read.say, read.seen);
    server.wrote?.(facts(server.plan), facts(sent.w), by);
    server.plan = sent.w;
    return [200, { ok: true, plan: sent.w, kept: sent.kept, changed: sent.changed }];
  };
  const open = (store = new Map<string, string>(), by = "a") => {
    const heard: Record<string, ((e: object) => void)[]> = {}, on = (name: string, f: (e: object) => void) => void (heard[name] ??= []).push(f);
    const line = { text: "" }, classes = new Set<string>();
    /** What has come here from the server, and what has gone out from here: only that can be written over from here. */
    const known: Record<string, Set<string>> = {}, life = { open: true, sent: 0 }, know = (f: Facts) => { for (const t in f) (known[t] ??= new Set()).add(f[t]!); };
    const net = { get innerHTML() { return line.text; }, set innerHTML(t: string) { line.text = t; if (t.startsWith("Somebody else")) server.told?.(by, P.factsOf(P.Store.S)); }, set textContent(t: string) { line.text = t; } };
    const document = {
      documentElement: { classList: { toggle: (name: string, yes: boolean) => (yes ? classes.add(name) : classes.delete(name)) } }, visibilityState: "visible", addEventListener: on, activeElement: null,
      querySelector: (q: string) => (q === "#net" ? { querySelector: () => net } : { focus() {} }), querySelectorAll: () => [],
    };
    const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { if (life.open) store.set(k, v); }, removeItem: (k: string) => { if (life.open) store.delete(k); } };
    const fetch = (_: string, { body }: { body?: string }) => new Promise((yes, no) => {
      const way = typeof server.way === "function" ? server.way() : server.way, input = body ? (JSON.parse(body) as Body) : null, here = (f: () => void) => { if (life.open) f(); };
      if (input) { life.sent += 1; know(P.factsOf(P.Store.S)); }
      if (way === "lost") return void setTimeout(() => here(() => no(new Error("lost"))), server.back());
      setTimeout(() => {
        if (input) server.log.push(input);
        const [status, json] = way === "limit" ? [429, { ok: false, why: "limit" }] : way === "down" ? [503, { ok: false, why: "unavailable" }] : answer(input, by), text = JSON.stringify(json);
        setTimeout(() => here(() => {
          if (way === "late") return no(new Error("late"));
          const said = JSON.parse(text) as { plan?: GuestPlan };
          if (said.plan) know(facts(said.plan));
          yes({ status, json: async () => said });
        }), server.back());
      }, server.there());
    });
    const screen = { html: "" }, later = (f: () => void, ms: number) => setTimeout(() => { if (life.open) f(); }, ms), P = code({ __reply: { key: "reply-x" } }, document, localStorage, { onLine: true }, { pathname: "/reply/x" }, fetch, on, screen, later) as Phone;
    P.UI.reply = P.HID; know(facts(server.plan));
    if (P.Post.begin(JSON.parse(JSON.stringify(server.plan)) as GuestPlan)) screen.html = P.guestEl(P.Store.S);
    P.Post.go();
    return {
      ...P, store, known, life, screen, says: () => (classes.has("says") ? line.text : ""), facts: () => P.factsOf(P.Store.S),
      say: (x: GuestSay) => { P.Store.change("send", P.HID, x); screen.html = P.guestEl(P.Store.S); },
      hide: () => { document.visibilityState = "hidden"; heard.visibilitychange?.forEach((f) => f({})); }, show: () => { document.visibilityState = "visible"; heard.visibilitychange?.forEach((f) => f({})); },
      online: () => heard.online?.forEach((f) => f({})), close: () => { heard.pagehide?.forEach((f) => f({})); life.open = false; },
    };
  };
  return { server, open };
}

test("a press is on the phone before it is on its way, and gone from it when it has arrived", async () => {
  const { server, open } = wedding(), a = open();
  server.way = "lost";
  a.say({ answers: { p1: "yes", p2: "yes" } });
  assert.match([...a.store.values()].join(), /"answers":\{"p1":"yes","p2":"yes"\}/);
  await wait(100);
  assert.equal(server.plan.people[0]!.reply, null); assert.match(a.says(), /^Not sent yet\. Your answer is kept on this phone/);
  server.way = "ok"; a.online(); await wait(100);
  assert.deepEqual(server.plan.people.map((p) => p.reply), ["yes", "yes"]);
  assert.equal(a.says(), "Sent. <bdi>Mara</bdi> and <bdi>Finn</bdi> have your answer."); assert.equal(a.store.size, 0);
  await wait(7000); assert.equal(a.says(), "");
});

test("without signal it tries again by itself, and says nothing at all when it is quick", async () => {
  const { server, open } = wedding(), a = open();
  a.say({ answers: { p1: "yes" } }); await wait(200); assert.equal(a.says(), ""); assert.equal(server.log.length, 1);
  server.way = "lost"; a.say({ answers: { p2: "no" } }); await wait(60_000); assert.match(a.says(), /Not sent yet/);
  const tries = a.life.sent; assert.ok(tries >= 5 && tries <= 9, `${tries} tries in a minute`);
  server.way = "ok"; await wait(61_000); assert.equal(server.plan.people[1]!.reply, "no"); assert.equal(a.store.size, 0);
});

test("the page is closed in the middle, and the next visit has it and sends it", async () => {
  const { server, open } = wedding(), a = open();
  server.way = "lost"; a.say({ answers: { p1: "yes", p2: "no" }, note: "See you there" }); await wait(300); a.close();
  assert.equal(server.plan.people[0]!.reply, null);
  server.way = "ok"; const b = open(a.store); assert.match(b.screen.html, /<bdi>Aoife<\/bdi> is coming/); assert.deepEqual(b.facts()["a:p1"], "yes");
  await wait(200); assert.deepEqual(server.plan.people.map((p) => p.reply), ["yes", "no"]); assert.equal(server.plan.note, "See you there"); assert.equal(b.store.size, 0);
});

test("closed right after the press, while another one is on its way: both arrive", async () => {
  const { server, open } = wedding(), a = open();
  server.there = () => 400; a.say({ answers: { p1: "yes", p2: "yes" } }); await wait(100); a.say({ diets: { p1: "vegan" } }); a.close();
  await wait(1000); assert.deepEqual(server.plan.people.map((p) => [p.reply, p.diet]), [["yes", "vegan"], ["yes", null]]);
});

test("sent twice changes nothing, and the first of two that comes last doesn't win", async () => {
  const { server, open } = wedding(), a = open();
  server.way = "late"; a.say({ answers: { p1: "yes" } }); await wait(100); assert.equal(server.plan.people[0]!.reply, "yes");
  server.way = "ok"; await wait(3000); assert.equal(server.log.length, 2); assert.equal(a.store.size, 0);
  // the same two answers in the other order, as they can come from a page that was closed in between
  const first: Body = { say: { answers: { p2: "yes" } }, seen: { "a:p2": ["", "yes"] } }, second: Body = { say: { answers: { p2: "no" } }, seen: { "a:p2": ["", "yes", "no"] } };
  const after = (...l: Body[]) => l.reduce((w, b) => { const r = readSay(b, w.people)!; return makeReply().send(w, r.say, r.seen).w; }, server.plan).people[1]!.reply;
  assert.equal(after(first, second), "no"); assert.equal(after(second, first), "no"); assert.equal(after(second, first, second, first), "no");
});

test("two phones in one family: whoever comes later sees what the other one said, and neither wipes the other's answer", async () => {
  const { server, open } = wedding(), a = open(), b = open(new Map(), "b");
  a.say({ answers: { p1: "yes", p2: "yes" } }); await wait(100);
  // the other one still has the empty page on the screen, and says something else
  b.say({ answers: { p1: "no", p2: "no" } }); await wait(100);
  assert.deepEqual(server.plan.people.map((p) => p.reply), ["yes", "yes"], "the first answer stands");
  assert.match(b.says(), /^Somebody else in your family has answered/); assert.match(b.screen.html, /<bdi>Aoife<\/bdi> and <bdi>Rob<\/bdi> are coming/); assert.equal(b.store.size, 0);
  // now they have seen it, so what they say counts
  b.say({ answers: { p2: "no" } }); await wait(700); assert.deepEqual(server.plan.people.map((p) => p.reply), ["yes", "no"]);
  // different questions at the same time don't get in each other's way
  a.say({ diets: { p1: "vegan" } }); b.say({ note: "From Rob" }); await wait(700);
  assert.equal(server.plan.people[0]!.diet, "vegan"); assert.equal(server.plan.note, "From Rob"); assert.equal(server.plan.people[1]!.reply, "no");
  // and the first phone shows all of it as soon as somebody looks at it again
  a.hide(); await wait(20_000); a.show(); await wait(100); assert.deepEqual(a.facts(), facts(server.plan));
});

test("whoever is brought gets a name once, and a page that didn't know it doesn't say that somebody else has answered", async () => {
  const { server, open } = wedding({ ...PLAN, people: [person("p1", "Theo"), person("p2", "", { plusOf: "p1" })] }), a = open();
  a.say({ answers: { p1: "yes", p2: "yes" } }); await wait(100); a.say({ names: { p2: "Máire Ní Bhriain" } }); await wait(700);
  assert.deepEqual([server.plan.people[1]!.first, server.plan.people[1]!.last], ["Máire", "Ní Bhriain"]); assert.equal(a.says(), "");
  // today's rows forget whose guest somebody with a name is. That is nothing that anybody said
  server.plan = { ...server.plan, people: server.plan.people.map((p) => ({ ...p, plusOf: null })) }; a.hide(); await wait(20_000); a.show(); await wait(100); assert.equal(a.says(), "");
});

test("the couple take somebody off the list: what is about the others still arrives", async () => {
  const { server, open } = wedding(), a = open(); server.way = "lost"; a.say({ answers: { p1: "yes", p2: "yes" } }); await wait(100);
  server.plan = { ...server.plan, people: [server.plan.people[0]!] }; server.way = "ok"; a.online(); await wait(3000);
  assert.deepEqual(server.plan.people.map((p) => p.reply), ["yes"]); assert.equal(a.store.size, 0); assert.doesNotMatch(a.screen.html, /Rob/);
});

test("a link that was turned off, the day that has been, and a server that has had enough", async () => {
  const one = wedding(), a = one.open(); one.server.gone = true; a.say({ answers: { p1: "yes" } }); await wait(100);
  assert.match(a.screen.html, /isn't in use any more/); assert.match(a.screen.html, /didn't get through/); assert.doesNotMatch(a.screen.html, /Mara|Aoife/); assert.equal(a.store.size, 0); await wait(120_000); assert.equal(a.life.sent, 1);
  const two = wedding(), b = two.open(); two.server.plan = { ...PLAN, today: "2027-06-20" }; b.say({ answers: { p1: "yes" } }); await wait(100); assert.match(b.screen.html, /Thank you/); await wait(120_000); assert.equal(b.life.sent, 1);
  const three = wedding(), c = three.open(); three.server.way = "limit"; c.say({ answers: { p1: "yes" } }); await wait(100); assert.match(c.says(), /in a few minutes/); await wait(50_000); assert.equal(c.life.sent, 1, "not again before a minute is over");
  three.server.way = "ok"; await wait(11_000); assert.equal(three.server.plan.people[0]!.reply, "yes"); assert.match(c.says(), /^Sent\./);
});

test("whoever changes their mind forty times stays inside the server's limit, and the last word arrives", async () => {
  const { server, open } = wedding(), a = open(), t0 = Date.now();
  for (let i = 0; i < 40; i += 1) { a.say({ answers: { p1: i % 2 ? "yes" : "no" } }); await wait(1500); }
  assert.ok(a.life.sent <= 15, `${a.life.sent} times in a minute`); await wait(6e5 - (Date.now() - t0)); assert.ok(a.life.sent < 20, `${a.life.sent} times in ten minutes`);
  assert.equal(server.plan.people[0]!.reply, "yes"); assert.equal(a.store.size, 0);
});

test("what is typed and not sent is still there after the page was closed, for an hour", async () => {
  const { open } = wedding({ ...PLAN, people: [person("p1", "Aoife", { reply: "yes", ate: true })] }), a = open();
  a.UI.g.open = "words"; a.UI.g.typed = { gt: "A song by" }; a.Post.keep(); a.close();
  const b = open(new Map(a.store)); assert.match(b.screen.html, />A song by<\/textarea>/); b.close();
  await wait(37e5, 1e5); const c = open(new Map(a.store)); assert.doesNotMatch(c.screen.html, /A song by/);
});

/* ---------- weddings with bad luck ---------- */

const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

test("two pages with the same link on one phone: only the one they are at sends, and the other never brings back what they said before", async () => {
  const { server, open } = wedding(), store = new Map<string, string>(), a = open(store);
  server.way = "lost"; a.say({ answers: { p1: "yes" } }); await wait(700); a.say({ answers: { p1: "no" } }); await wait(700); a.hide();
  const b = open(store); assert.match(b.screen.html, /<bdi>Aoife<\/bdi> can't come/); b.say({ answers: { p1: "yes" } });
  server.way = "ok"; await wait(3000); assert.equal(server.plan.people[0]!.reply, "yes"); a.online(); await wait(120_000); assert.equal(server.plan.people[0]!.reply, "yes", "what they had said before came back"); assert.equal(store.size, 0);
  b.hide(); a.show(); await wait(500); assert.deepEqual(a.facts(), facts(server.plan)); assert.equal(a.says(), "", "that was nobody else");
  // the page they were at is closed, and the other one is still there: it sends what waits
  server.way = "lost"; b.show(); b.say({ note: "See you" }); await wait(300); b.close(); server.way = "ok"; a.hide(); a.show(); await wait(500); assert.equal(server.plan.note, "See you"); assert.equal(store.size, 0);
});

test("whatever the network does and whenever the page is closed, no answer is lost and nobody's is written over unseen", async () => {
  // Three of these found something once. Two thousand of them held on the day this was written
  for (const seed of [96, 968, 1122, ...Array.from({ length: 57 }, (_, i) => i + 1)]) {
    // one phone, two phones, and phones on which the link is open twice
    const roll = dice(seed), pick = <T>(l: readonly T[]): T => l[Math.floor(roll() * l.length)]!, both = seed % 3 > 0, twice = seed % 3 === 2, bad = 0.2 + 0.6 * roll();
    const { server, open } = wedding({ ...PLAN, people: [person("p1", "Aoife"), person("p2", "Rob"), person("p3", "", { plusOf: "p1" })] });
    server.way = () => (roll() > bad ? "ok" : pick(["lost", "late", "late", "limit", "down"] as const)); server.there = () => Math.floor(roll() * 800); server.back = () => Math.floor(roll() * 5000);
    type Page = ReturnType<typeof open>;
    const names = both ? ["a", "b"] : ["a"], stores = new Map(names.map((n) => [n, new Map<string, string>()])), on = new Map(names.map((n) => [n, open(stores.get(n), n)])), old = new Map<string, Page[]>(names.map((n) => [n, []])), closed = new Map<string, Page[]>(names.map((n) => [n, []])), last = new Map<string, Map<string, string>>(), by = new Map<string, string>();
    const knew = (n: string, t: string, v: string) => [on.get(n)!, ...old.get(n)!, ...closed.get(n)!].some((p) => p.known[t]?.has(v));
    server.wrote = (was, is, n) => { for (const t in is) if (was[t] !== is[t]) { const who = by.get(t); if (who && who !== n && was[t]) assert.ok(knew(n, t, was[t]!), `wedding ${seed}: ${n} wrote over ${t} "${was[t]}" of ${who} and had never seen it`); by.set(t, n); } };
    // Where somebody else's answer stands, the page says so and shows it. With one phone and one page there is nobody else
    server.told = (n, is) => { assert.ok(both, `wedding ${seed}: there is only one phone, and it says that somebody else has answered`); for (const [t, l] of last) if (l.get(n) !== is[t]) l.delete(n); };
    for (let i = 0; i < 14; i += 1) {
      const n = pick(names), id = pick(["p1", "p2", "p3"]), word = `${n}${i}`;
      const x: GuestSay = pick([() => ({ answers: { [id]: pick(["yes", "no"] as const) } }), () => ({ answers: { p1: "yes", p2: "yes", p3: "yes" } as const }), () => ({ diets: { [id]: pick(["vegan", "halal", null] as const) } }), () => ({ allergies: { [id]: word } }), () => ({ note: word }), () => ({ names: { p3: word } })])();
      on.get(n)!.say(x);
      const is = on.get(n)!.facts(), about = ([["answers", "a"], ["diets", "d"], ["allergies", "l"], ["names", "n"]] as const).flatMap(([k, c]) => Object.keys(x[k] ?? {}).map((who) => `${c}:${who}`)).concat("note" in x ? ["w"] : []);
      for (const t of about) { if (!last.has(t)) last.set(t, new Map()); last.get(t)!.set(n, is[t]!); }
      await wait(pick([50, 300, 900, 2500, 9000]), 50);
      const m = pick(names), dieOr = roll();
      // closed and opened again, or the link pressed once more in the message, while the first page stays where it was
      if (dieOr < 0.2) { on.get(m)!.close(); closed.get(m)!.push(on.get(m)!); await wait(1000 + Math.floor(roll() * 3000), 100); on.set(m, open(stores.get(m), m)); }
      else if (twice && dieOr < 0.35) { on.get(m)!.hide(); old.get(m)!.push(on.get(m)!); await wait(1000 + Math.floor(roll() * 3000), 100); on.set(m, open(stores.get(m), m)); }
      else if (dieOr < 0.45 && old.get(m)!.length) { const back = old.get(m)!.shift()!; on.get(m)!.hide(); old.get(m)!.push(on.get(m)!); on.set(m, back); await wait(1000, 100); back.show(); await wait(6000, 100); }
      else if (dieOr < 0.55) { on.get(m)!.hide(); await wait(500, 100); on.get(m)!.show(); }
    }
    server.way = "ok"; server.there = () => 0; server.back = () => 0; await wait(700_000, 5000);
    for (const n of names) { assert.equal(stores.get(n)!.size, 0, `wedding ${seed}: ${n} still has something waiting: ${[...stores.get(n)!.values()].join()}`); for (const p of [...old.get(n)!, on.get(n)!]) { p.hide(); await wait(16_000, 4000); p.show(); await wait(100); assert.deepEqual(p.facts(), facts(server.plan), `wedding ${seed}: ${n} shows something else than the couple have`); } }
    for (const [t, l] of last) if (l.size) assert.ok([...l.values()].includes(facts(server.plan)[t]!), `wedding ${seed}: ${t} is "${facts(server.plan)[t]}", and the last words were ${JSON.stringify([...l])}`);
  }
});
