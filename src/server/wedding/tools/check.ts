import "server-only";

import type { Step } from "@/lib/wedding/tools/door";
import type { Cost, Household, RunLive, RunThing, Wedding } from "@/lib/wedding/tools/wedding";
import { isDay, PAIR } from "./rules";

/**
 * What may come in from a page, and what a wedding has to look like before it
 * is kept. Written by hand, field by field, beside `wedding.ts`:
 *
 *   stepsOf(given)        the steps a page sent, as plain data and nothing else, or null
 *   faults(W)             every field that has another shape, is too long or too large, or that nobody knows
 *   remembered(W, was)    the wedding without the ids that only remember something which isn't there any more
 *   strangers(W, was)     every id that isn't from this wedding
 *
 * Whether the fields agree with each other is another question, and the tools'
 * own rules answer that one (`wrong` in `rules.ts`). They can only be asked
 * about something that has the right shape: a table with a billion chairs would
 * keep them busy for good.
 *
 * Nothing here changes what somebody typed. The limits are far above what any
 * wedding has, and never below what the screens from before allow.
 */

/* ---------- a few words to say it with ---------- */

type Check = (x: unknown, at: string, bad: string[]) => void;
type Fields = Readonly<Record<string, Check>>;

/** After so many it says no more: somebody sent nonsense. */
const ENOUGH = 50;
const isMap = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const must = (ok: (x: unknown) => boolean, words: string): Check => (x, at, bad) => { if (!ok(x) && bad.length < ENOUGH) bad.push(`${at} is not ${words}`); };

/** Counted by the sign, as where the tools cut what is typed: a flower is one, though `length` says two. */
const fits = (x: string, most: number): boolean => x.length <= most || (x.length <= 2 * most && [...x].length <= most);
const text = (most: number, least = 0) => must((x) => typeof x === "string" && x.length >= least && fits(x, most), `a text of ${least} to ${most} letters`);
const whole = (least: number, most: number) => must((x) => Number.isInteger(x) && (x as number) >= least && (x as number) <= most, `a whole number from ${least} to ${most}`);
const number = (least: number, most: number) => must((x) => typeof x === "number" && x >= least && x <= most, `a number from ${least} to ${most}`);
const one = (...of: unknown[]) => must((x) => of.includes(x), `one of ${of.join(", ")}`);
const yes = one(true, false);
const day = must(isDay, "a day");
const none = (check: Check): Check => (x, at, bad) => { if (x !== null) check(x, at, bad); };
const id = must((x) => typeof x === "string" && /^[\w-]{1,120}$/.test(x), "an id");
/** Whoever waits for a chair: a household, or one of its people. */
const waits = must((x) => typeof x === "string" && /^[\w-]{1,120}(:[\w-]{1,120})?$/.test(x), "an id, or two");
const seat = must((x) => typeof x === "string" && (PAIR.includes(x) || /^[\w-]{1,120}$/.test(x)), "somebody who can sit");

const list = (check: Check, most: number, least = 0): Check => (x, at, bad) => {
  if (!Array.isArray(x) || x.length < least || x.length > most) { must(() => false, `a list of ${least} to ${most}`)(x, at, bad); return; }
  x.forEach((y, i) => check(y, `${at}.${isMap(y) && typeof y.id === "string" ? y.id : i}`, bad));
};
const two = (check: Check): Check => list(check, 2, 2);
/** Something for each id. */
const each = (key: Check, check: Check, most: number): Check => (x, at, bad) => {
  if (!isMap(x) || Object.keys(x).length > most) { must(() => false, `at most ${most} things by their ids`)(x, at, bad); return; }
  for (const [k, y] of Object.entries(x)) { key(k, `${at}.${k}`, bad); check(y, `${at}.${k}`, bad); }
};
/** Exactly these fields. `maybe` are those that needn't be there. */
const thing = (fields: Fields, maybe: Fields = {}): Check => (x, at, bad) => {
  if (!isMap(x)) { must(() => false, "a thing with fields")(x, at, bad); return; }
  for (const k in fields) fields[k]!(x[k], `${at}.${k}`, bad);
  for (const k of Object.keys(x)) if (!Object.hasOwn(fields, k) && x[k] !== undefined) (Object.hasOwn(maybe, k) ? maybe[k]! : must(() => false, "a field anybody knows"))(x[k], `${at}.${k}`, bad);
};

/* ---------- the day ---------- */

const words = (most: number) => none(text(most, 1));
const DAY = {
  couple: two(text(200)), called: words(300), host: words(200), day: none(day),
  place: text(80), where: text(80), at: text(80), eveningAt: text(80), replyBy: none(day), finalBy: none(day),
  seats: none(whole(1, 2000)), meals: yes, today: day, cur: text(3, 3),
};
/** Those a person can set. The others come from the project, and no page writes them. */
const OPEN_DAY = ["place", "where", "at", "eveningAt", "replyBy", "finalBy", "seats", "meals"];
/** Nothing in one of these is an empty text, however a page says it. */
const DAY_WORDS = ["place", "where", "at", "eveningAt"];

/* ---------- the people ---------- */

const PEOPLE = 60;
const invited = one("day", "evening");
const diet = none(one("vegetarian", "vegan", "pescatarian", "halal"));
const ids = list(id, PEOPLE * 10);
const came = list(thing({ on: day, said: ids, food: ids, needs: ids, named: ids, note: yes }), 5000);
const person = thing({
  id, first: text(60), last: text(60), child: yes, plusOf: none(id), pair: none(id),
  reply: none(one("yes", "no")), how: none(one("link", "told")), on: none(day), before: none(thing({ reply: one("yes", "no"), on: day })),
  diet, allergy: words(300), ate: yes, needs: words(120), short: words(40),
});
const household = thing({
  id, name: text(120, 1), group: words(1000), invited, sent: none(day), sentFor: none(invited), again: list(day, 500), undated: yes,
  care: one(null, 0, 1),
  was: none(thing({ to: invited, said: each(id, thing({ reply: one("yes", "no"), how: one("link", "told"), on: day, before: none(thing({ reply: one("yes", "no"), on: day })) }), PEOPLE), came })),
  answers: whole(0, 5000), came, note: words(1000), ours: words(1000), email: words(1000), phone: words(1000), address: words(1000),
  people: list(person, PEOPLE, 1),
}, { newIn: ids, fed: day });
const pairs = list(two(id), 2000);
const count = whole(0, 10_000);
const PEOPLE_PART = {
  asking: yes, looked: none(day), us: two(thing({ diet, allergy: words(300) })), apart: pairs, households: list(household, 2000),
  // Not in use: every id is made in the browser, and is unlike any other.
  ids: thing({ h: one(0), p: one(0) }),
  told: none(thing({ on: day, adults: count, children: count, evening: count, final: yes, ids: list(id, 5000), food: each(id, text(1000), 5000), us: two(text(1000)) }, { no: count, plus: whole(-10_000, 10_000) })),
  off: list(thing({
    on: day, at: whole(-1, 5000), all: yes, h: household, spots: list(whole(-1, 1000), PEOPLE), who: text(10_000), apart: pairs,
    told: none(thing({ key: text(200), ids: list(id, PEOPLE), food: each(id, text(1000), PEOPLE) })),
  }, { theirs: ids }), 5000),
};

/* ---------- the money ---------- */

/** Money is whole cents, at most a hundred million euro. */
const cents = whole(0, 10_000_000_000);
const price = thing({ adult: cents, child: cents });
const shares = list(thing({ from: id, amount: cents }), 200);
const LINE = 1000;
const NOTE = 20_000;
const payment = thing({
  id, label: text(LINE), amount: cents, due: none(day), paid: none(day), parts: shares, rest: yes,
}, { how: none(text(LINE)), typed: yes, off: id, asked: cents, gave: thing({ to: id, n: cents }) });
const quote = thing({ id, who: text(LINE), amount: cents, note: none(text(NOTE)) });
const cost = thing({
  id, name: text(LINE, 1), group: text(LINE), state: one("guess", "agreed", "aside", "cancelled"), amount: none(cents), guess: none(cents), head: none(price),
  who: words(LINE), phone: words(LINE), email: words(LINE), note: words(NOTE), split: one(null),
  pays: list(payment, 500), quotes: list(quote, 200),
}, { about: yes, open: yes, each: price, usual: text(LINE), kept: none(cents), refunded: none(day), backTo: shares, typed: cents, headWas: price });
const gift = thing({ id, amount: cents, due: none(day), on: none(day) }, { whole: yes });
const giver = thing({ id, name: text(LINE, 1), promised: none(cents), for: one(null), gifts: list(gift, 500) });
const MONEY_PART = {
  budget: none(cents), guests: thing({}, { about: count }), later: list(text(400), 5000), m: one(2), costs: list(cost, 1000),
  people: list(giver, 200),
};
const MONEY_MORE = { usual: yes, aside: cents, gone: list(thing({ at: whole(-1, 5000), c: cost }), 2000) };

/* ---------- the room ---------- */

const place = number(-20_000, 20_000);
const size = number(0, 20_000);
const fixtures = list(thing({ x: place, y: place, w: size, wall: one("n", "e", "s", "w") }), 100);
const ROOM_PART = {
  tables: list(thing({
    id, name: text(120), cap: whole(1, 60), shape: one("round", "long"), sides: one(1, 2), rot: number(-3600, 3600), x: place, y: place, seats: list(none(seat), 60, 1),
  }, { no: whole(0, 1_000_000), of: text(200, 1), gap: number(0, 1000) }), 200),
  queue: list(waits, 5000), did: list(waits, 5000), offer: each(waits, id, 5000), mine: each(waits, yes, 5000),
  dance: thing({ on: yes }, { x: place, y: place, w: size, h: size }), layout: words(60), print: thing({ nr: yes }), every: yes, w: size, h: size,
  freed: list(thing({ id: seat, at: id, i: whole(0, 60) }), 5000),
};
const ROOM_MORE = {
  passed: one(true),
  // Drawn by the venue, and kept as it was when the couple chose it.
  house: thing({
    id: text(200, 1), version: number(0, 1e15), name: text(200), venue: text(200), can: yes, k: number(0, 1000), side: yes,
    doors: fixtures, windows: fixtures, pillars: fixtures, fires: fixtures,
    items: list(thing({ kind: one("dance", "band", "bar", "cake"), x: place, y: place, w: size, h: size }), 100),
  }),
};

/* ---------- the run sheet ---------- */

/** The day has the night after it, until 6 in the morning. */
const NIGHT = 1800;
const minute = whole(0, NIGHT);
const hour = must((x) => (typeof x === "string" ? /^(ceremony|evening)[+-]\d{1,4}$/.test(x) && Number(x.replace(/^\D+/, "")) <= NIGHT : Number.isInteger(x) && (x as number) >= 0 && (x as number) <= NIGHT), "an hour of that day");
/** In their own words, and in one line. The page tidies what is pasted, and this is never stricter than that. */
const line = (most: number) => must((x) => typeof x === "string" && x.trim() !== "" && fits(x, most) && !/[\n\r\u2028\u2029]/.test(x), `a line of 1 to ${most} letters`);
const short = must((x) => typeof x === "string" && /^[\w-]{1,80}$/.test(x), "a short id");
const somebody = must((x) => typeof x === "string" && (PAIR.includes(x) || /^[\w-]{1,80}$/.test(x)), "somebody");
/** Nothing in the list is there twice. */
const once = (check: Check): Check => (x, at, bad) => {
  check(x, at, bad);
  if (Array.isArray(x) && new Set(x.map((y: unknown) => (isMap(y) ? y.id : y))).size < x.length) must(() => false, "a list with each of them once")(x, at, bad);
};
const about: Fields = { long: whole(0, 1440), what: line(120), where: line(120), who: once(list(somebody, 12, 1)), note: line(500), gone: one(true) };
const usual = thing({ id: short }, { ...about, at: hour });
/** The hour of these two stands in the day, for all tools. */
const told = thing({ id: short }, about);
/** One of their own says what it is, and when. */
const theirs = thing({ id: short, what: line(120), at: hour }, about);
const runThing: Check = (x, at, bad) => (isMap(x) && (x.id === "ceremony" || x.id === "evening") ? told : isMap(x) && typeof x.id === "string" && x.id.startsWith("wr-") ? theirs : usual)(x, at, bad);
const RUN = thing({
  list: once(list(runThing, 200)), given: once(list(thing({ id: somebody, name: line(120), on: day }), 12)),
  live: thing({ on: none(day), done: each(short, minute, 200), late: none(thing({ from: minute, by: whole(1, 240) }, { who: somebody })) }),
}, { without: once(list(one("tables", "food"), 2)) });

/** `typed` is only there once the count has been over the bills, never in what a page sends. */
const typed = { typed: each(id, cost, 1000) };
const parts = { day: thing(DAY), people: thing(PEOPLE_PART), room: thing(ROOM_PART, ROOM_MORE) };
/** A wedding without a run sheet is one in which nobody has touched it yet. */
const maybe = { rev: () => {}, run: RUN };
const asSent = thing({ ...parts, money: thing(MONEY_PART, MONEY_MORE) }, maybe);
const asKept = thing({ ...parts, money: thing(MONEY_PART, { ...MONEY_MORE, ...typed }) }, maybe);

/** Every field that isn't as it has to be, by its path. `sent`: before the rules have been over it. */
export function faults(W: Wedding, sent = false): string[] {
  const bad: string[] = [];
  (sent ? asSent : asKept)(W, "", bad);
  return bad.map((x) => x.slice(1));
}

/** Everything that has an id and can be known to a page, by a field that only this one has. */
const KINDS: readonly (readonly [field: string, Check])[] = [["people", household], ["pays", cost], ["gifts", giver], ["first", person], ["label", payment], ["who", quote], ["amount", gift]];

/**
 * Can this stand in a wedding? A page says what it knew of the things it
 * changes, and that is looked at again for every step. So it is as small as they are.
 */
export function isKnown(x: Readonly<Record<string, unknown>>): boolean {
  const bad: string[] = [];
  // A thing of the day is asked for as "run:flowers", because a cost can have the same name for its id.
  if (typeof x.id === "string" && x.id.startsWith("run:")) { runThing({ ...x, id: x.id.slice(4) }, "", bad); return !bad.length; }
  const kind = KINDS.find(([field]) => Object.hasOwn(x, field));
  kind?.[1](x, "", bad);
  return kind !== undefined && !bad.length;
}

/* ---------- whose ids they are ---------- */

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
/** A new id, made in the browser. */
const NEW = Object.fromEntries(["wh", "wg", "wc", "wp", "wq", "ws", "gi", "wr"].map((k) => [k, new RegExp(`^${k}-${UUID}$`)])) as Record<string, RegExp>;

type See = (id: string, at: string, kind?: string, made?: boolean) => void;
/** Shows every id in a wedding: `kind` for the thing itself, none where somebody else is meant. */
function walk(W: Wedding, see: See): void {
  const all = (l: readonly string[], at: string) => { for (const x of l) see(x, at); };
  const waiting = (l: readonly string[], at: string) => { for (const x of l) all(x.split(":"), at); };
  const house = (h: Household, at: string) => {
    see(h.id, at, "wh");
    const news = [...h.came, ...(h.was?.came ?? [])];
    for (const c of news) for (const k of ["said", "food", "needs", "named"] as const) all(c[k], `${at}.came`);
    all([...(h.newIn ?? []), ...Object.keys(h.was?.said ?? {})], `${at}.newIn`);
    for (const p of h.people) { see(p.id, `${at}.people`, "wg"); all([p.plusOf, p.pair].filter((x) => x !== null), `${at}.people.${p.id}`); }
  };
  const spent = (c: Cost, at: string) => {
    see(c.id, at, "wc");
    all((c.backTo ?? []).map((x) => x.from), `${at}.backTo`);
    for (const p of c.pays) { see(p.id, `${at}.pays`, "wp", p.id.startsWith(`${c.id}-s`)); all([...p.parts.map((x) => x.from), p.off, p.gave?.to].filter((x) => x !== undefined), `${at}.pays.${p.id}`); }
    for (const q of c.quotes) see(q.id, `${at}.quotes`, "wq");
  };
  const { people: P, money: M, room: R, run } = W;
  for (const h of P.households) house(h, "people.households");
  all(P.apart.flat(), "people.apart");
  if (P.told) all([...P.told.ids, ...Object.keys(P.told.food)], "people.told");
  for (const x of P.off) { house(x.h, "people.off"); all([...x.apart.flat(), ...(x.theirs ?? []), ...(x.told ? [...x.told.ids, ...Object.keys(x.told.food)] : [])], "people.off"); }
  for (const g of M.people) { see(g.id, "money.people", "ws"); for (const x of g.gifts) see(x.id, "money.people.gifts", "gi", x.id === `${g.id}-here`); }
  for (const c of [...M.costs, ...Object.values(M.typed ?? {}), ...(M.gone ?? []).map((x) => x.c)]) spent(c, "money.costs");
  for (const t of R.tables) { see(t.id, "room.tables", "wt", true); all(t.seats.filter((x) => x !== null && !PAIR.includes(x)) as string[], "room.tables.seats"); }
  waiting([...R.queue, ...R.did, ...Object.keys(R.offer), ...Object.keys(R.mine)], "room.queue");
  all([...Object.values(R.offer), ...R.freed.flatMap((x) => [x.at, ...(PAIR.includes(x.id) ? [] : [x.id])])], "room.freed");
  // A usual thing of the day has its name for its id, and a newer page may know more of those than this server does.
  for (const x of run?.list ?? []) { see(x.id, "run.list", "wr", !x.id.startsWith("wr-")); all((x.who ?? []).filter((id) => !PAIR.includes(id)), "run.list.who"); }
  for (const x of run?.given ?? []) if (x.id.startsWith("wr-")) see(x.id, "run.given", "wr"); else if (!PAIR.includes(x.id)) see(x.id, "run.given");
}

/** Every id there is: all that the wedding had, and the things that are new in it. */
function idsIn(W: Wedding, was: Wedding): Set<string> {
  const known = new Set<string>(PAIR);
  walk(was, (x) => known.add(x));
  walk(W, (x, _at, kind, made) => { if (kind && (made || NEW[kind]?.test(x))) known.add(x); });
  return known;
}

const sift = <T>(list: readonly T[], ok: (x: T) => boolean): T[] => (list.every(ok) ? (list as T[]) : list.filter(ok));
const siftBy = <T>(map: Record<string, T>, ok: (key: string, x: T) => boolean): Record<string, T> => (Object.entries(map).every(([k, x]) => ok(k, x)) ? map : Object.fromEntries(Object.entries(map).filter(([k, x]) => ok(k, x))));

/**
 * Some ids only remember something: the table Seating offered last, which
 * payment another one was taken off, whose chair came free, who was to look
 * after something on the day. Between two saves
 * a table can come and go again, and then one of these means nothing the
 * server has ever seen. Nothing hangs on it, so it is let go of, and no save
 * is refused for it. An id of another wedding goes the same way.
 */
export function remembered(W: Wedding, was: Wedding): Wedding {
  const known = idsIn(W, was);
  const here = (id: string) => known.has(id);
  const waiting = (key: string) => key.split(":").every(here);
  const same = <T extends object>(x: T, y: T): T => ((Object.keys(y) as (keyof T)[]).every((k) => x[k] === y[k]) ? x : y);
  const each = <T>(list: readonly T[], f: (x: T) => T): T[] => { const out = list.map(f); return out.every((x, i) => x === list[i]) ? (list as T[]) : out; };

  const house = (h: Household): Household => (h.newIn ? same(h, { ...h, newIn: sift(h.newIn, here) }) : h);
  const cost = (c: Cost): Cost => same(c, {
    ...c,
    pays: each(c.pays, (p) => {
      if ((!p.off || here(p.off)) && (!p.gave || here(p.gave.to))) return p;
      const { off, gave, ...rest } = p;
      return { ...rest, ...(off && here(off) && { off }), ...(gave && here(gave.to) && { gave }) };
    }),
  });
  /** Somebody who looked after it is nobody here any more. When that was all there was to say about it, it is as usual again. */
  const todo = (x: RunThing): RunThing | null => {
    const { who, ...rest } = x, left = who && sift(who, here);
    return left === who ? x : left?.length ? { ...rest, who: left } : Object.keys(rest).length > 1 ? rest : null;
  };
  const { people: P, money: M, room: R, run: N } = W;
  const people = same(P, {
    ...P,
    households: each(P.households, house),
    off: each(P.off, (x) => same(x, {
      ...x, h: house(x.h), apart: sift(x.apart, (two) => two.every(here)), ...(x.theirs && { theirs: sift(x.theirs, here) }),
      told: x.told && same(x.told, { ...x.told, ids: sift(x.told.ids, here), food: siftBy(x.told.food, here) }),
    })),
  });
  const money = same(M, { ...M, costs: each(M.costs, cost), ...(M.gone && { gone: each(M.gone, (x) => same(x, { ...x, c: cost(x.c) })) }) });
  const room = same(R, { ...R, queue: sift(R.queue, waiting), did: sift(R.did, waiting), offer: siftBy(R.offer, (k, table) => waiting(k) && here(table)), mine: siftBy(R.mine, waiting), freed: sift(R.freed, (x) => here(x.id) && here(x.at)) });
  /** Whoever said that it is late is only named while they have the sheet. */
  const late = (l: RunLive["late"]): RunLive["late"] => (l?.who && !N.given.some((g) => g.id === l.who) ? { from: l.from, by: l.by } : l);
  const run = N && same(N, { ...N, list: each(N.list as (RunThing | null)[], (x) => x && todo(x)).filter((x) => x !== null), live: same(N.live, { ...N.live, late: late(N.live.late) }) });
  return same(W, { ...W, people, money, room, ...(run && { run }) });
}

/**
 * Every id that is neither in the wedding as it was nor made for something new
 * in it. `things`: only the things themselves, and not who else is meant by an
 * id. After two people's changes have been brought together, one can mean
 * somebody the other has let go of, and that does no harm.
 */
export function strangers(W: Wedding, was: Wedding, things = false): string[] {
  const known = idsIn(W, was);
  const bad = new Set<string>();
  walk(W, (x, at, kind) => { if (!known.has(x) && (kind || !things)) bad.add(kind ? `${at}: ${x} is not an id of this wedding` : `${at}: nobody here is ${x}`); });
  return [...bad];
}

/* ---------- what a page sends ---------- */

/** So many steps at once, and so many things in them. A list of a thousand guests that was pasted in one go is far below. */
const STEPS = 20_000;
const THINGS = 500_000;
const DEEP = 16;

/** A copy that is JSON and nothing else: what comes into an action can also be a file, a date or a promise. Null when it isn't. */
function plain(x: unknown, left: { n: number }, deep = 0): unknown {
  if (--left.n < 0 || deep > DEEP) return undefined;
  // Half of a letter that takes two can't be kept as text. A field that cuts at so many letters can leave one.
  if (typeof x === "string") return x.toWellFormed();
  if (x === null || typeof x === "boolean" || (typeof x === "number" && Number.isFinite(x))) return x;
  if (typeof x !== "object") return undefined;
  if (Array.isArray(x)) {
    const out = x.map((y) => plain(y, left, deep + 1));
    return out.includes(undefined) || Object.keys(x).length !== x.length ? undefined : out;
  }
  const kind: unknown = Object.getPrototypeOf(x);
  if (kind !== Object.prototype && kind !== null) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, y] of Object.entries(x)) {
    if (y === undefined) continue;
    const copy = plain(y, left, deep + 1);
    if (copy === undefined || k === "__proto__") return undefined;
    out[k] = copy;
  }
  return out;
}

const isPath = (path: unknown): path is (string | number)[] => {
  if (!Array.isArray(path) || path.length < 2 || path.length > 14 || !path.every((k) => (typeof k === "string" ? k.length <= 300 && k !== "__proto__" : Number.isInteger(k)))) return false;
  const [part, field] = path;
  return part === "day" ? path.length === 2 && OPEN_DAY.includes(field as string) : part === "people" || part === "room" || part === "run" || (part === "money" && field !== "typed");
};

export type Sent = Readonly<{
  steps: readonly Step[];
  /** Which save this is. The same one can come twice, when its answer was lost on the way. */
  mark: string | null;
  /** What the page says the wedding is now, as a short sum. */
  sum: string | null;
}>;

/** What a page sent, or null when it isn't a list of steps. The first one may be `[["mark"], [mark, sum]]`. */
export function stepsOf(given: unknown): Sent | null {
  if (!Array.isArray(given) || given.length > STEPS) return null;
  const left = { n: THINGS };
  const steps: Step[] = [];
  let mark: string | null = null;
  let sum: string | null = null;
  for (const [i, step] of given.entries()) {
    if (!Array.isArray(step) || step.length < 1 || step.length > 2) return null;
    const path = plain(step[0], left);
    if (i === 0 && Array.isArray(path) && path.length === 1 && path[0] === "mark") {
      const said = plain(step[1], left);
      if (!Array.isArray(said) || typeof said[0] !== "string" || !new RegExp(`^${UUID}$`).test(said[0])) return null;
      mark = said[0];
      sum = typeof said[1] === "string" && said[1].length <= 40 ? said[1] : null;
      continue;
    }
    if (!isPath(path)) return null;
    if ((step[1] ?? null) === null && path[0] === "day" && DAY_WORDS.includes(path[1] as string)) { steps.push([path, ""]); continue; }
    if (step[1] === undefined) { steps.push([path]); continue; }
    const value = plain(step[1], left);
    if (value === undefined) return null;
    steps.push([path, value]);
  }
  return { steps, mark, sum };
}
