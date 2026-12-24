import { dice, ids, press } from "../../../../wedding-tools/checks/presses.mjs";
import { flush, TOOLS, window1, type Window1 } from "../../../../wedding-tools/checks/window.mjs";
import type { Wedding } from "@/lib/wedding/tools/wedding";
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
  people: { ...W.people, ids: null }, money: W.money, room: W.room,
});

/** Walks through the samples and hands over every wedding on the way, with what was pressed. */
export async function walk(walks: number, presses: number, seed: number, see: (W: Wedding, at: string, first: boolean, w: Window1) => void): Promise<number> {
  let n = 0;
  for (let k = 0; k < walks; k++) {
    const name = SAMPLES[k % SAMPLES.length]!;
    const R = dice(seed + k);
    const w = window1({ crypto: ids(seed + k) }).start(name);
    see(w.W, `${name} ${k}: as it opens`, true, w);
    for (let i = 0; i < (name === "big" ? presses / 4 : presses); i++) {
      const tool = TOOLS[Math.floor(R() * 3)]!;
      w.wake(tool);
      const said = press(w, R, tool);
      await flush();
      if (said === null) continue;
      n++;
      see(w.W, `${name} ${k}/${i} ${tool}: ${said}`, false, w);
    }
  }
  return n;
}
