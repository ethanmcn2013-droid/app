import { TOOLS_ADDRESS, type SaveResult, type Step, type ToolsAsk, type ToolsFirst } from "@/lib/wedding/tools/door";
import { dice, ids, press } from "../../../../wedding-tools/checks/presses.mjs";
import { flush, TOOLS, window1, type Timers, type Window1 } from "../../../../wedding-tools/checks/window.mjs";
import { answerTools } from "./http";
import { openWith } from "./save";
import type { ToolsDatabase } from "./stored";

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

export type Page = Window1 & { readonly who: string; readonly alive: boolean; readonly theirs: { readonly at: number; readonly D: readonly Step[] }[]; first: ToolsFirst; /** The window is closed. With `crash` nothing in it hears of that. */ close(crash?: boolean): void };
type Event = { at: number; n: number; f: () => unknown };

export function world(db: ToolsDatabase, project: string, now: number, seed: number) {
  const R = dice(seed), queue: Event[] = [], pages = new Set<Page>(), log: string[] = [], nos: string[] = [];
  let time = 0, count = 0, weather = CALM, opened = 0, saves = 0, offline = false;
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

  /** Another window of the same browser hears of what one of them has written down. */
  const texts = new Map<Map<string, string>, string | undefined>();
  const hear = (from: Page | null) => {
    for (const [disk, old] of texts) {
      const text = disk.get("signal-wedding-1");
      if (text === old) continue;
      texts.set(disk, text);
      for (const p of pages) if (p.disk === disk && p !== from) p.tell("storage", { key: "signal-wedding-1", newValue: text });
      hear(null);
    }
  };

  const open = async (who: string, disk: Map<string, string> = new Map(), first: ToolsFirst | null = null): Promise<Page> => {
    let alive = true;
    const mine = new Set<Event>(), here = () => alive;
    const timers: Timers = {
      set: (f, ms = 0) => { const e = at(ms, () => { mine.delete(e); if (alive) f(); }); mine.add(e); return e; },
      clear: (e) => { const i = queue.indexOf(e as Event); if (i >= 0) queue.splice(i, 1); mine.delete(e as Event); },
    };
    const f = first ?? copy(await openWith(db, who, project, now))!;
    const fetch = (async (_at: unknown, { body }: { body: string }) => trip(here, async () => {
      const said = await answerTools(asPage(body), { database: db, who: async () => who, demo: false, now });
      if (!(JSON.parse(body) as ToolsAsk).steps) return said;
      saves++;
      const r = await said.clone().json() as SaveResult;
      if (!r.ok) nos.push(`${Math.round(time)} ${who} ${r.why}: ${body.slice(0, 1500)}`);
      return said;
    })) as typeof globalThis.fetch;
    const theirs: { at: number; D: readonly Step[] }[] = [];
    const w = window1({ disk, door: { first: f, at: TOOLS_ADDRESS, project }, fetch, timers, crypto: ids(seed * 1000 + opened++) });
    const core = w.CORE.core as unknown as { met: (is: unknown, D: readonly Step[], tells: unknown) => void };
    const met = core.met;
    core.met = (is, D, tells) => { theirs.push({ at: time, D }); met(is, D, tells); };
    const page: Page = Object.assign(Object.create(w, Object.getOwnPropertyDescriptors({ who, theirs, first: f, get alive() { return alive; } })) as Page, {
      close: (crash = false) => { if (!crash) w.tell("pagehide"); hear(page); alive = false; pages.delete(page); for (const e of mine) { const i = queue.indexOf(e); if (i >= 0) queue.splice(i, 1); } },
    });
    texts.set(disk, disk.get("signal-wedding-1"));
    pages.add(page);
    w.start(null);
    hear(page);
    return page;
  };

  /** So much time goes by, and whatever is due in it happens. */
  const run = async (ms: number) => {
    const end = time + ms;
    for (;;) {
      queue.sort((a, b) => a.at - b.at || a.n - b.n);
      const e = queue[0];
      if (!e || e.at > end) break;
      queue.shift();
      time = Math.max(time, e.at);
      await e.f();
      await flush();
      hear(null);
    }
    time = end;
  };

  /** One press by chance in one of the three tools. */
  const presses = async (p: Page, tool = TOOLS[Math.floor(R() * 3)]!): Promise<string | null> => {
    p.wake(tool);
    const said = press(p, R, tool);
    await flush();
    hear(p);
    if (said !== null) log.push(`${Math.round(time)} ${p.who} ${tool}: ${said}`);
    return said;
  };
  return { R, chance, run, open, presses, hear, log, /** every save the server didn't want */ nos, pages, get time() { return time; }, get saves() { return saves; }, set weather(w: Weather) { weather = w; }, set offline(v: boolean) { offline = v; for (const p of pages) p.nav.onLine = !v; if (!v) for (const p of pages) p.tell("online"); } };
}
