import { useSyncExternalStore } from "react";
import { can, type Action, type Person, type VenueState } from "@/lib/venue-console/types";
import { setLive } from "./live";
import { firstSeal } from "./marks";

/** What the console believes right now: the server's last word, with everything done since laid over it. */
export type State = VenueState;
let state: State;
let changes = 0;
const subs = new Set<() => void>();
const hear = (f: () => void) => {
  subs.add(f);
  return () => subs.delete(f);
};
export const get = () => state;
/** Goes up with every change, so a copy asked for before one is never laid over it. */
export const changed = () => changes;
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) {
  state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
  changes++;
  subs.forEach((f) => f());
}
export const useStore = () => useSyncExternalStore(hear, get);
export function setAll(next: State) {
  setLive(next);
  state = next;
  changes++;
  subs.forEach((f) => f());
}

export const me = (s: State): Person => s.people.find((p) => p.id === s.me) ?? s.people[0]!;
export const may = (a: Action) => can(me(state).role, a);
/** Whether plans can be given at all just now, whoever is asking. */
export const giving = (s: State) => may("give") && s.may.give;
/** The seal on every envelope, which is the venue's initial until it has chosen one. */
export const sealOf = (s: State) => s.sealLive ?? firstSeal(s.venue.name);
export const left = (s: State) => Math.max(0, s.allowance - s.given);

type Row = { id: string } & Record<string, unknown>;
const rows = (v: unknown): v is Row[] => Array.isArray(v) && v.every((x) => x && typeof x === "object" && "id" in x);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Take one action back out of the state as it stands now, leaving whatever has been done since. */
export function reverse(was: State, then: State, now: State): Partial<State> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(then) as (keyof State)[]) {
    const a: unknown = was[k],
      b: unknown = then[k],
      c: unknown = now[k];
    if (same(a, b)) continue;
    if (typeof a === "number" && typeof b === "number" && typeof c === "number") {
      out[k] = c + a - b;
      continue;
    }
    if (!rows(a) || !rows(b) || !rows(c)) {
      out[k] = a;
      continue;
    }
    const list = c
      .filter((x) => a.some((y) => y.id === x.id) || !b.some((y) => y.id === x.id))
      .map((x) => {
        const old = a.find((y) => y.id === x.id),
          next = b.find((y) => y.id === x.id);
        if (!old || !next) return x;
        const back = { ...x };
        for (const f of new Set([...Object.keys(old), ...Object.keys(next)]))
          if (!same(old[f], next[f])) back[f] = old[f];
        return back;
      });
    a.forEach((x, n) => {
      if (!b.some((y) => y.id === x.id) && !list.some((y) => y.id === x.id))
        list.splice(Math.min(n, list.length), 0, x);
    });
    out[k] = list;
  }
  return out as Partial<State>;
}
