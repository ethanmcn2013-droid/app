import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { can, seed, TODAY, type Action, type Person, type State } from "./data";
import { uid } from "./room";

const KEY = "venue-console-v2";
const load = (): State => { try { const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as State | null; if (s?.v === 8) return s; } catch { /* private window */ } return seed(); };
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
/** Do something, write down who did it, and offer to take it back. Anything sent to a couple is held until the offer to undo has gone. */
export function act(patch: (s: State) => Partial<State>, log: string | null, text?: string) {
  const was = state;
  set((s) => ({ ...patch(s), log: log ? [{ id: uid(), who: s.me, what: log, on: TODAY }, ...s.log] : s.log }));
  const then = state;
  if (text) say(text, () => { set((now) => ({ ...reverse(was, then, now), log: log ? [{ id: uid(), who: now.me, what: `undid: ${log}`, on: TODAY }, ...now.log] : now.log })); });
}
export const plain = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

const hsubs = new Set<() => void>(); const heard = () => { hsubs.forEach((f) => f()); };
type Trip = { finished: Promise<void>; ready: Promise<void>; skipTransition(): void }; let trip: Trip | null = null; const skip = () => { trip?.skipTransition(); landed?.(); };
let landed: (() => void) | null = null;
/** Where a drawing really sits on the screen, without the empty space round it. */
const drawnAt = (e: SVGSVGElement) => { const m = e.getScreenCTM(), v = e.viewBox.baseVal; return m && { k: m.a, x: m.e + v.x * m.a, y: m.f + v.y * m.a, w: v.width * m.a, h: v.height * m.a }; };
/** Only the drawing travels. The one it left and the one it is going to are never seen at the same time. */
async function fly(route: string, carry: string) {
  landed?.(); const find = () => [...document.querySelectorAll<SVGSVGElement>(`svg[data-carry="${CSS.escape(carry)}"]`)].find((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; });
  const from = find(), a = from && drawnAt(from); const copy = from?.cloneNode(true) as SVGSVGElement | undefined; const root = document.documentElement;
  if (copy && a) { copy.removeAttribute("data-carry"); copy.setAttribute("aria-hidden", "true"); copy.setAttribute("class", "plan flying"); copy.style.cssText = `left:${a.x}px;top:${a.y}px;width:${a.w}px;height:${a.h}px`; document.body.append(copy); root.dataset.trip = "carry"; }
  await new Promise<void>((ok) => { addEventListener("hashchange", () => ok(), { once: true }); location.hash = route; });
  if (!copy || !a) return; const to = find(), b = to && drawnAt(to);
  if (!to || !b) { copy.remove(); delete root.dataset.trip; return; }
  to.style.visibility = "hidden"; const move = copy.animate([{ transform: "none" }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(${b.k / a.k})` }], { duration: 560, easing: "cubic-bezier(.77,0,.175,1)", fill: "forwards" });
  let over = false; landed = () => { if (over) return; over = true; landed = null; to.style.visibility = ""; copy.remove(); delete root.dataset.trip; }; move.finished.then(() => landed && !over && landed(), () => {});
}
/**
 * Change page. With `carry`, the plan that was pressed travels to where it is
 * shown next, so a room is never closed in one place and opened in another.
 */
export const go = (route: string, carry?: string, first?: () => void) => {
  const was = location.hash.slice(1); if (was === route) { first?.(); if (route === "give") dispatchEvent(new Event("give-again")); return; }
  const start = (document as Document & { startViewTransition?: (f: () => Promise<void>) => Trip }).startViewTransition;
  if (carry && carry !== "seal" && document.documentElement.classList.contains("anim") && !document.hidden && !(was.startsWith("couples") && route.startsWith("couples"))) { first?.(); fly(route, carry); return; }
  const same = was.split("-")[0] === route.split("-")[0] && /^(couples|team)/.test(route);
  if (!start || same || !document.documentElement.classList.contains("anim") || document.hidden) { first?.(); location.hash = route; return; }
  const find = () => (carry ? [...document.querySelectorAll<HTMLElement>(`[data-carry="${CSS.escape(carry)}"]`)].find((e) => { const b = e.getBoundingClientRect(); return b.width && b.bottom > 0 && b.top < innerHeight; }) : undefined);
  skip(); const from = find(); if (from) from.style.viewTransitionName = "room"; document.documentElement.dataset.trip = from ? (carry === "seal" ? "seal" : "carry") : "fade"; let to: HTMLElement | undefined;
  const t = start.call(document, async () => { if (first) flushSync(first); await new Promise<void>((ok) => { addEventListener("hashchange", () => ok(), { once: true }); location.hash = route; }); if (from) from.style.viewTransitionName = ""; to = from && find(); if (to) to.style.viewTransitionName = "room"; });
  trip = t; t.ready.catch(() => {}); t.finished.catch(() => {}).finally(() => { if (to) to.style.viewTransitionName = ""; if (trip === t) { trip = null; delete document.documentElement.dataset.trip; } });
};
// While a page is changing, the browser gives every press to the page itself. The press is passed on to what is really under it.
let missed = false;
addEventListener("pointerdown", (e) => { missed = !!trip && e.target === document.documentElement; skip(); }, true); addEventListener("keydown", skip, true);
addEventListener("click", (e) => { if (!missed || e.target !== document.documentElement) return; missed = false; (document.elementFromPoint(e.clientX, e.clientY)?.closest("button,a") as HTMLElement | null)?.click(); }, true);
addEventListener("hashchange", () => { flushSync(heard); scrollTo(0, 0); });
export const useRoute = () => useSyncExternalStore((f) => { hsubs.add(f); return () => hsubs.delete(f); }, () => location.hash.slice(1));
