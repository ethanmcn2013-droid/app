import { useSyncExternalStore } from "react";
import { can, seed, TODAY, type Action, type Person, type State } from "./data";
import { uid } from "./room";

const KEY = "venue-console-v2";
const load = (): State => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null; if (s?.v === 3) return s; } catch { /* private window */ } return seed(); };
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

/** Do something to the record, write who did it, and offer to put it back. */
export function act(patch: (s: State) => Partial<State>, log: string | null, text?: string) {
  const before = state;
  set((s) => ({ ...patch(s), log: log ? [{ id: uid(), who: s.me, what: log, on: TODAY }, ...s.log] : s.log }));
  if (text) say(text, () => { state = { ...before, light: state.light, me: state.me }; emit(); });
}

const hsubs = new Set<() => void>();
export const go = (route: string) => { if (location.hash.slice(1) === route) return; location.hash = route; };
addEventListener("hashchange", () => { hsubs.forEach((f) => f()); scrollTo(0, 0); });
export const useRoute = () => useSyncExternalStore((f) => { hsubs.add(f); return () => hsubs.delete(f); }, () => location.hash.slice(1));
