import { useSyncExternalStore } from "react";
import { can, seed, TODAY, type Action, type Person, type State } from "./data";
import { uid } from "./room";

const KEY = "venue-console-v2";
const load = (): State => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null; if (s?.v === 5) return s; } catch { /* private window */ } return seed(); };
let state = load();
const subs = new Set<() => void>();
const emit = () => { subs.forEach((f) => f()); try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window */ } };
export const get = () => state;
export function set(patch: Partial<State> | ((s: State) => Partial<State>)) { state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) }; emit(); }
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, get);
export const me = (s: State): Person => s.people.find((p) => p.id === s.me) ?? s.people[0]!;
export const may = (a: Action) => can(me(state).role, a);
export const reset = () => { const { signedIn, light } = state; state = { ...seed(), signedIn, light }; emit(); };

export type Toast = { id: number; text: string; undo?: () => void };
let toast: Toast | null = null; let timer = 0; const tsubs = new Set<() => void>();
export const useToast = () => useSyncExternalStore((f) => { tsubs.add(f); return () => tsubs.delete(f); }, () => toast);
export function say(text: string, undo?: () => void) { toast = { id: Date.now(), text, undo }; tsubs.forEach((f) => f()); clearTimeout(timer); timer = window.setTimeout(hush, 6500); }
export function hush() { toast = null; tsubs.forEach((f) => f()); }

type Row = { id: string } & Record<string, unknown>;
const rows = (v: unknown): v is Row[] => Array.isArray(v) && v.every((x) => x && typeof x === "object" && "id" in x);
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
/** Take one action back out of the record as it stands now, leaving whatever has been done since. */
export function reverse(was: State, then: State, now: State): Partial<State> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(then) as (keyof State)[]) {
    const a: unknown = was[k], b: unknown = then[k], c: unknown = now[k];
    if (same(a, b) || k === "me" || k === "light" || k === "log" || k === "signedIn") continue;
    if (!rows(a) || !rows(b) || !rows(c)) { out[k] = a; continue; }
    const list = c.filter((x) => a.some((y) => y.id === x.id) || !b.some((y) => y.id === x.id)).map((x) => {
      const old = a.find((y) => y.id === x.id), next = b.find((y) => y.id === x.id); if (!old || !next) return x;
      const back = { ...x }; for (const f of new Set([...Object.keys(old), ...Object.keys(next)])) if (!same(old[f], next[f])) back[f] = old[f]; return back;
    });
    a.forEach((x, n) => { if (!b.some((y) => y.id === x.id) && !list.some((y) => y.id === x.id)) list.splice(Math.min(n, list.length), 0, x); });
    out[k] = list;
  }
  return out as Partial<State>;
}
/** Do something, write down who did it, and offer to take it back. `sent` is for anything that has left the building. */
export function act(patch: (s: State) => Partial<State>, log: string | null, text?: string, sent = false) {
  const was = state;
  set((s) => ({ ...patch(s), log: log ? [{ id: uid(), who: s.me, what: log, on: TODAY }, ...s.log] : s.log }));
  const then = state;
  if (text) say(text, sent ? undefined : () => { set((now) => ({ ...reverse(was, then, now), log: log ? [{ id: uid(), who: now.me, what: `undid: ${log}`, on: TODAY }, ...now.log] : now.log })); });
}
export const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const hsubs = new Set<() => void>();
export const go = (route: string) => { if (location.hash.slice(1) === route) return; location.hash = route; };
addEventListener("hashchange", () => { hsubs.forEach((f) => f()); scrollTo(0, 0); });
export const useRoute = () => useSyncExternalStore((f) => { hsubs.add(f); return () => hsubs.delete(f); }, () => location.hash.slice(1));
