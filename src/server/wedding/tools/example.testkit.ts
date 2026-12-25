import { randomUUID } from "node:crypto";
import type { Cost, Household, Pay, PutAside, Share, Table, Wedding } from "@/lib/wedding/tools/wedding";
import { window1 } from "../../../../wedding-tools/checks/window.mjs";
import type { SAMPLES } from "./walk.testkit";

/**
 * For tests and for a script, never for the app: one of the demo's weddings,
 * with new ids for everything in it, so that it can stand beside any other in
 * the same tables, and moved to the day it is wanted on. Invented people.
 */

type Kind = "wh" | "wg" | "wc" | "wp" | "wq" | "ws" | "gi" | "wt";

/** `now`: which new id each old one has. Keep it to rename many weddings that follow one another the same way. An id that is new already stays. */
export function withNewIds(W: Wedding, now = new Map<string, string>()): Wedding {
  const give = (kind: Kind, old: string): void => { if (!now.has(old) && !/^[a-z]{2}-[0-9a-f]{8}-/.test(old)) now.set(old, `${kind}-${randomUUID()}`); };
  const out = W.people.off.map((x) => x.h);
  for (const h of [...W.people.households, ...out]) { give("wh", h.id); for (const p of h.people) give("wg", p.id); }
  const costs = [...W.money.costs, ...(W.money.gone ?? []).map((g) => g.c), ...Object.values(W.money.typed ?? {})];
  for (const giver of W.money.people) { give("ws", giver.id); for (const g of giver.gifts) if (g.id !== `${giver.id}-here`) give("gi", g.id); }
  for (const c of costs) { give("wc", c.id); for (const p of c.pays) if (!p.id.startsWith(`${c.id}-s`)) give("wp", p.id); for (const q of c.quotes) give("wq", q.id); }
  for (const t of W.room.tables) give("wt", t.id);

  /** An id, or two with a colon between them, or one with something behind it: a gift that is here, or a payment the rules made for a cost. */
  const to = (old: string): string => {
    const [tail] = /-(here|s\d+)$/.exec(old) ?? [""];
    return now.get(old) ?? (old.startsWith("couple:") ? old : old.includes(":") ? old.split(":").map(to).join(":") : tail ? to(old.slice(0, -tail.length)) + tail : old);
  };
  const all = (l: readonly string[]): string[] => l.map(to);
  const keys = <T>(o: Readonly<Record<string, T>>, f: (v: T) => T = (v) => v): Record<string, T> => Object.fromEntries(Object.entries(o).map(([k, v]) => [to(k), f(v)]));
  const came = (l: Household["came"]) => l.map((c) => ({ ...c, said: all(c.said), food: all(c.food), needs: all(c.needs), named: all(c.named) }));
  const aside = (x: PutAside): PutAside => ({ ...x, said: keys(x.said), came: came(x.came) });
  const house = (h: Household): Household => ({
    ...h, id: to(h.id), came: came(h.came), was: h.was && aside(h.was), ...(h.newIn && { newIn: all(h.newIn) }),
    people: h.people.map((p) => ({ ...p, id: to(p.id), plusOf: p.plusOf && to(p.plusOf), pair: p.pair && to(p.pair) })),
  });
  const shares = (l: readonly Share[]): Share[] => l.map((x) => ({ ...x, from: to(x.from) }));
  const pay = (p: Pay): Pay => ({ ...p, id: to(p.id), parts: shares(p.parts), ...(p.off && { off: to(p.off) }), ...(p.gave && { gave: { ...p.gave, to: to(p.gave.to) } }) });
  const cost = (c: Cost): Cost => ({ ...c, id: to(c.id), pays: c.pays.map(pay), quotes: c.quotes.map((q) => ({ ...q, id: to(q.id) })), ...(c.backTo && { backTo: shares(c.backTo) }) });
  const table = (t: Table): Table => ({ ...t, id: to(t.id), seats: t.seats.map((x) => x && to(x)) });
  const { people: P, money: M, room: R, run: N } = W;
  return {
    ...W,
    // What is on the run sheet keeps its name, or has a new id already. Who looks after it, and who has it, are guests.
    ...(N && { run: { ...N, list: N.list.map((x) => ({ ...x, ...(x.who && { who: all(x.who) }) })), given: N.given.map((g) => ({ ...g, id: to(g.id) })) } }),
    people: {
      ...P, households: P.households.map(house), apart: P.apart.map(([a, b]) => [to(a), to(b)]), told: P.told && { ...P.told, ids: all(P.told.ids), food: keys(P.told.food) },
      off: P.off.map((x) => ({ ...x, h: house(x.h), apart: x.apart.map(([a, b]) => [to(a), to(b)]), told: x.told && { ...x.told, ids: all(x.told.ids), food: keys(x.told.food) }, ...(x.theirs && { theirs: all(x.theirs) }) })),
    },
    money: {
      ...M, later: all(M.later), costs: M.costs.map(cost), people: M.people.map((p) => ({ ...p, id: to(p.id), gifts: p.gifts.map((g) => ({ ...g, id: to(g.id) })) })),
      ...(M.gone && { gone: M.gone.map((g) => ({ ...g, c: cost(g.c) })) }), ...(M.typed && { typed: keys(M.typed, cost) }),
    },
    room: { ...R, tables: R.tables.map(table), queue: all(R.queue), did: all(R.did), offer: keys(R.offer, to), mine: keys(R.mine), freed: R.freed.map((x) => ({ ...x, id: to(x.id), at: to(x.at) })) },
  };
}

/** The same wedding as if today were that day: every date in it moves along. */
export function onDay(W: Wedding, today: string): Wedding {
  const by = Date.parse(today) - Date.parse(W.day.today);
  const moved = (x: unknown): unknown => {
    if (typeof x === "string") return /^\d{4}-\d{2}-\d{2}$/.test(x) ? new Date(Date.parse(x) + by).toISOString().slice(0, 10) : x;
    if (Array.isArray(x)) return x.map(moved);
    if (x === null || typeof x !== "object") return x;
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "at" && typeof v === "number" ? v + by : moved(v)]));
  };
  return moved(W) as Wedding;
}

/** `name`: one of the demo's seven. */
export function example(name: (typeof SAMPLES)[number], today: string | null = null): Wedding {
  const W = window1({}).start(name).W as Wedding;
  return withNewIds(today ? onDay(W, today) : W);
}
