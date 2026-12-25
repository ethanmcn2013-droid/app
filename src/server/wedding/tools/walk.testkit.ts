import { dice, ids, press } from "../../../../wedding-tools/checks/presses.mjs";
import { flush, TOOLS, window1, type Window1 } from "../../../../wedding-tools/checks/window.mjs";
import { TOOLS_ADDRESS } from "@/lib/wedding/tools/door";
import { docOf, type Wedding } from "@/lib/wedding/tools/wedding";
import type { RowContext } from "./rows";

/** For tests only: the demo's seven weddings, and random presses on them with the tools' own code. Invented people. */
export const SAMPLES = ["mara", "empty", "building", "big", "unusual", "late", "changed"] as const;

export const isoDay = (seconds: number): string => new Date(seconds * 1000).toISOString().slice(0, 10);
export const contextOf = (W: Wedding, more: Partial<RowContext> = {}): RowContext => ({
  workspaceId: "p-0000000000000000000041", today: W.day.today, dayOf: isoDay, day: W.day.day, couple: { names: W.day.couple, called: null, host: null }, cur: W.day.cur,
  accounts: [{ id: "mara", name: "Mara Byrne" }, { id: "finn", name: "Finn Doyle" }], ...more,
});

/** What the app doesn't keep, or keeps in its own words: the samples' counters for ids, and "" where nothing has been said. */
export const bare = (W: Wedding) => ({
  day: { ...W.day, called: W.day.called ?? null, host: W.day.host ?? null, place: W.day.place ?? "", where: W.day.where ?? "", at: W.day.at ?? "", eveningAt: W.day.eveningAt ?? "" },
  people: { ...W.people, ids: null }, money: W.money, room: W.room, run: W.run,
});

type See = (W: Wedding, at: string, first: boolean, w: Window1) => void;

async function pressing(w: Window1, name: string, presses: number, seed: number, see: See): Promise<number> {
  const R = dice(seed);
  let n = 0;
  see(w.W, `${name}: as it opens`, true, w);
  for (let i = 0; i < presses; i++) {
    const tool = TOOLS[Math.floor(R() * TOOLS.length)]!;
    w.wake(tool);
    const said = press(w, R, tool);
    await flush();
    if (said === null) continue;
    n++;
    see(w.W, `${name}/${i} ${tool}: ${said}`, false, w);
  }
  return n;
}

/** Walks through the samples and hands over every wedding on the way, with what was pressed. */
export async function walk(walks: number, presses: number, seed: number, see: See): Promise<number> {
  let n = 0;
  for (let k = 0; k < walks; k++) {
    const name = SAMPLES[k % SAMPLES.length]!;
    n += await pressing(window1({ crypto: ids(seed + k) }).start(name), `${name} ${k}`, name === "big" ? presses / 4 : presses, seed + k, see);
  }
  return n;
}

/** The same in one wedding, opened as the app opens it. Nothing that is sent from there gets an answer. */
export function walkIn(W: Wedding, name: string, presses: number, seed: number, see: See): Promise<number> {
  const first = { W: docOf(W), rev: 1, has: {}, day: "", name: "Mara & Finn", me: null, links: {}, can: { edit: true } as const };
  const door = { first, at: TOOLS_ADDRESS, project: "p-0000000000000000000041" };
  return pressing(window1({ crypto: ids(seed), door, fetch: () => new Promise(() => {}) }).start(null), name, presses, seed, see);
}
