import assert from "node:assert/strict";
import { after } from "node:test";
import { TOOLS_ADDRESS, type SaveResult, type Step, type ToolsAsk, type ToolsFirst } from "@/lib/wedding/tools/door";
import { dice, ids, press } from "../../../../wedding-tools/checks/presses.mjs";
import { flush, TOOLS, window1, type Disk, type Timers, type Window1 } from "../../../../wedding-tools/checks/window.mjs";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { example } from "./example.testkit";
import { answerTools } from "./http";
import { asTyped, diff, wrong } from "./rules";
import { openWith } from "./save";
import type { ToolsDatabase } from "./stored";
import { ONE, asProject, oneByOne, putWedding, seeded, weddingIn } from "./stored.testkit";

/**
 * For tests only: two people and their windows, a network that loses things,
 * and a clock that is only as fast as the test. The windows have the tools'
 * own code in them, and the server is the real one behind its own address, on a
 * database in a file.
 */

const ORIGIN = "https://app.example";
/** A request as a browser makes it from a page of the app. */
export const asPage = (body: unknown, more: Record<string, string> = {}) =>
  new Request(ORIGIN + TOOLS_ADDRESS, { method: "POST", headers: { "content-type": "application/json", origin: ORIGIN, ...more }, body: typeof body === "string" ? body : JSON.stringify(body) });

export type Weather = Readonly<{ /** Of a hundred requests so many never arrive, */ lost: number; /** so many arrive and their answer doesn't, */ mute: number; /** so many arrive twice, */ twice: number; /** and so many take up to half a minute. */ slow: number }>;
export const CALM: Weather = { lost: 0, mute: 0, twice: 0, slow: 0 };
export const STORM: Weather = { lost: 12, mute: 12, twice: 12, slow: 8 };
/** What the server says instead of an answer: it is broken, or somebody has to sign in first, and the browser only sees that it was sent elsewhere. */
export type Instead = "broken" | "sign in" | null;
const other = (says: NonNullable<Instead>): Response => (says === "broken" ? new Response(null, { status: 503 }) : ({ type: "opaqueredirect", ok: false, status: 0 } as Response));
/** One request of a page: when it went out, whether it goes on without the page, and what it asked. */
export type Asked = Readonly<{ at: number; page: number; keepalive: boolean; ask: ToolsAsk; size: number }>;

type Browser = Map<string, string>;
export type Page = Omit<Window1, "disk"> & { readonly who: string; /** What its browser keeps, for all of its windows. */ readonly disk: Browser; readonly alive: boolean; readonly theirs: { readonly at: number; readonly D: readonly Step[] }[]; /** What was said beside Undo by the page itself, such as "Not saved yet". */ readonly told: string[]; /** What was said there of others, in the tool that was up: the whole line, where it leads, and what it was about. */ readonly heard: Heard[]; first: ToolsFirst; /** The window is closed. With `crash` nothing in it hears of that. */ close(crash?: boolean): void };
/** `last`: it is what Undo would take back. */
export type Heard = Readonly<{ at: number; in: string; op: string | undefined; line: string; to: Readonly<{ part: string; id: string }> | null; last: boolean; touched: readonly string[] }>;
type Event = { at: number; n: number; f: () => unknown };

export function world(db: ToolsDatabase, project: string, now: number, seed: number) {
  const R = dice(seed), queue: Event[] = [], pages = new Set<Page>(), log: string[] = [], nos: string[] = [], asked: Asked[] = [];
  let instead: () => Instead = () => null;
  let time = 0, count = 0, weather = CALM, opened = 0, saves = 0, offline = false, lag = 0;
  const clock = () => now * 1000 + Math.round(time);
  const at = (ms: number, f: () => unknown): Event => { const e = { at: time + ms, n: count++, f }; queue.push(e); return e; };
  const copy = <T>(x: T): T => (x === undefined ? x : (JSON.parse(JSON.stringify(x)) as T));
  const chance = (percent: number) => R() * 100 < percent;

  /** What a request goes through: there, the server, and back. */
  const trip = (who: () => boolean, serve: () => Promise<Response>) => new Promise<Response>((resolve, reject) => {
    const back = (f: () => void, ms: number) => at(ms, () => { if (who()) f(); });
    const there = chance(weather.slow) ? 30_000 * R() : 40 + 200 * R();
    if (offline || chance(weather.lost)) { back(() => reject(new TypeError("Failed to fetch")), offline ? 5 : there); return; }
    at(there, async () => {
      const said = await serve();
      if (chance(weather.twice)) at(6000 * R(), async () => { await serve(); });
      if (chance(weather.mute)) { if (chance(50)) back(() => reject(new TypeError("Failed to fetch")), 4000 * R()); return; }
      back(() => resolve(said), chance(weather.slow) ? 30_000 * R() : 40 + 200 * R());
    });
  });

  /**
   * What a browser keeps, as one of its windows sees it. What it writes is there
   * for it at once, and for the others a little later (`lag`), when they are told
   * as well. Until then they read what they knew. Of two that write in the same
   * moment, the one whose word comes in last is the one that stays.
   */
  type View = Disk & { readonly it: Browser; readonly waits: Map<string, number>; hears(key: string, value: string | null): void };
  const views = new Map<Browser, Set<View>>();
  const view = (disk: Browser, hears: View["hears"]): View => {
    const it: Browser = new Map(disk), waits = new Map<string, number>();
    const on = (m: Browser, key: string, value: string | null) => { if (value === null) m.delete(key); else m.set(key, value); };
    const write = (key: string, value: string | null) => {
      if ((it.get(key) ?? null) === value) return;
      if (value !== null && key === "signal-wedding-1") marked(value);
      on(it, key, value);
      waits.set(key, (waits.get(key) ?? 0) + 1);
      at(lag, () => {
        on(disk, key, value);
        at(lag, () => { for (const o of views.get(disk)!) { if (o === v) waits.set(key, waits.get(key)! - 1); else { if (!o.waits.get(key)) on(o.it, key, value); o.hears(key, value); } } });
      });
    };
    const v: View = { it, waits, hears, get: (key) => it.get(key), set(key, value) { write(key, value); return it; }, delete: (key) => { const there = it.has(key); write(key, null); return there; } };
    if (!views.has(disk)) views.set(disk, new Set());
    views.get(disk)!.add(v);
    return v;
  };
  /** A number stands for the same press for good, whichever window has it. */
  const marks = new Map<string, string>();
  const marked = (text: string) => {
    const { net } = JSON.parse(text) as { net?: { out: readonly { page: string; nr: number; steps: readonly Step[] }[] } };
    for (const { page, nr, steps } of net?.out ?? []) {
      const key = `${page} ${nr}`, is = JSON.stringify(steps);
      if ((marks.get(key) ?? is) !== is) nos.push(`${Math.round(time)} two presses are number ${key}`);
      marks.set(key, is);
    }
  };

  let spy: ((who: string, body: string, said: unknown) => void) | null = null;
  const answered = async (request: Request, server: Parameters<typeof answerTools>[1]) => {
    const said = await answerTools(request.clone() as Request, server);
    spy?.(await server.who(), await request.text(), await said.clone().json());
    return said;
  };
  const open = async (who: string, disk: Browser = new Map(), first: ToolsFirst | null = null): Promise<Page> => {
    let alive = true;
    const mine = new Set<Event>(), here = () => alive;
    const timers: Timers = {
      set: (f, ms = 0) => { const e = at(ms, () => { mine.delete(e); if (alive) f(); }); mine.add(e); return e; },
      clear: (e) => { const i = queue.indexOf(e as Event); if (i >= 0) queue.splice(i, 1); mine.delete(e as Event); },
      now: clock,
    };
    const seconds = () => Math.floor(clock() / 1000);
    const f = first ?? copy(await openWith(db, who, project, seconds()))!;
    const mine1 = opened;
    const fetch = (async (_at: unknown, { body, keepalive }: { body: string; keepalive: boolean }) => (asked.push({ at: time, page: mine1, keepalive, ask: JSON.parse(body) as ToolsAsk, size: body.length }), trip(here, async () => {
      const says = instead();
      if (says) return other(says);
      const said = await answered(asPage(body), { database: db, who: async () => who, demo: false, now: seconds() });
      if (!(JSON.parse(body) as ToolsAsk).steps) return said;
      saves++;
      const r = await said.clone().json() as SaveResult;
      if (!r.ok && r.why !== "part") nos.push(`${Math.round(time)} ${who} ${r.why}: ${body.slice(0, 1500)}`);
      return said;
    }))) as typeof globalThis.fetch;
    const theirs: { at: number; D: readonly Step[] }[] = [], told: string[] = [];
    const sees = view(disk, (key, newValue) => { if (alive) w.tell("storage", { key, newValue }); });
    const w = window1({ disk: sees, door: { first: f, at: TOOLS_ADDRESS, project }, fetch, timers, crypto: ids(seed * 1000 + opened++) });
    const core = w.CORE.core as unknown as { met: (is: unknown, D: readonly Step[], ...more: unknown[]) => void };
    const met = core.met;
    core.met = (is, D, ...more) => { theirs.push({ at: time, D }); met(is, D, ...more); };
    (w.CORE.core as unknown as { on(f: (why: { kind: string; text: string | null }) => void): void }).on((why) => { if (why.kind === "say" && why.text) told.push(why.text); });
    const heard: Heard[] = [], { heard: hears } = w.CORE as unknown as { heard(tool: string, why: object): { last: boolean; line: { text: string; to: Heard["to"] }[] } | null };
    for (const tool of TOOLS) (w.of[tool] as { on(f: (S: unknown, why: { kind: string; op?: string; touched: string[] }) => void): void }).on((_S, why) => {
      const h = w.up === tool && why.kind === "other" ? hears(tool, why) : null;
      if (h) heard.push({ at: time, in: tool, op: why.op, line: h.line.map((x) => x.text).join(" "), to: h.line[0]!.to, last: h.last, touched: why.touched });
    });
    const page: Page = Object.assign(Object.create(w, Object.getOwnPropertyDescriptors({ who, disk, theirs, told, heard, first: f, get alive() { return alive; } })) as Page, {
      close: (crash = false) => { if (!crash) w.tell("pagehide"); alive = false; pages.delete(page); views.get(disk)!.delete(sees); for (const e of mine) { const i = queue.indexOf(e); if (i >= 0) queue.splice(i, 1); } },
    });
    pages.add(page);
    w.start(null);
    return page;
  };

  /** So much time goes by, and whatever is due in it happens. */
  const run = async (ms: number) => {
    const end = time + ms;
    await flush();
    for (;;) {
      queue.sort((a, b) => a.at - b.at || a.n - b.n);
      const e = queue[0];
      if (!e || e.at > end) break;
      queue.shift();
      time = Math.max(time, e.at);
      await e.f();
      await flush();
    }
    time = end;
  };

  /** One press by chance in one of the three tools. */
  const presses = async (p: Page, tool = TOOLS[Math.floor(R() * 3)]!): Promise<string | null> => {
    p.wake(tool);
    const said = press(p, R, tool);
    await flush();
    if (said !== null) log.push(`${Math.round(time)} ${p.who} ${tool}: ${said}`);
    return said;
  };
  return { R, chance, run, open, presses, log, asked, set spy(f: typeof spy) { spy = f; }, set instead(f: () => Instead) { instead = f; }, /** every save the server didn't want */ nos, pages, get time() { return time; }, get saves() { return saves; }, set weather(w: Weather) { weather = w; }, /** So many milliseconds until another window of the same browser hears of something, and twice. */ set lag(ms: number) { lag = ms; }, set offline(v: boolean) { offline = v; for (const p of pages) p.nav.onLine = !v; if (!v) for (const p of pages) p.tell("online"); } };
}

/** One of the example weddings in a database of its own, and the world around it. */
export async function start(seed: number, name: Parameters<typeof example>[0] = "mara") {
  const { db: file, client, cleanup } = await seeded();
  after(cleanup);
  const db = oneByOne(file, client);
  const sample = example(name);
  const now = Date.parse(`${sample.day.today}T12:00:00Z`) / 1000;
  await asProject(db, ONE, sample);
  await putWedding(db, ONE, sample, now);
  const w = world(db, ONE, now, seed);
  const is = () => weddingIn(db, ONE, "mara", Math.floor(now + w.time / 1000));
  return { db, now, sample, w, is, families: sample.people.households.map((h) => h.id) };
}
/** The couple's own note about a family. */
export const noteOf = (W: Wedding, family: string) => W.people.households.find((h) => h.id === family)?.ours ?? null;
export const write = (p: Page, family: string, ours: string | null) => {
  p.wake("guests");
  assert.ok(p.G.Store.change("editHousehold", family, { ours }), `${ours}: nothing has changed`);
};
/** A wedding without what each keeps for themselves: whether every name is shown, and what Seating only remembers. */
export const bare = (W: Wedding) => {
  const { day, people, money, room } = asTyped(W);
  const { offer: _o, mine: _m, did: _d, queue: _q, every: _e, ...tables } = room as unknown as Record<string, unknown>;
  return { day, people, money, room: tables };
};
/** All of them have the same wedding, it is whole, nobody waits for anything, and the server wanted every save. */
export const same = (l: readonly (readonly [string, Wedding])[], pages: readonly Page[], nos: readonly string[], at: string) => {
  for (const [who, W] of l.slice(1)) assert.deepEqual(diff(bare(l[0]![1]), bare(W)).slice(0, 5), [], `${at}: ${l[0]![0]} and ${who}`);
  for (const p of pages) assert.deepEqual([wrong(p.CORE.core.W), p.said, p.CORE.core.late], [[], [], false], at);
  assert.deepEqual(nos, [], at);
};
