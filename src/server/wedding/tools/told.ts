import "server-only";

import type { ToolsDid } from "@/lib/wedding/tools/door";
import type { RowContext } from "./rows";
import { digest } from "./rules";

/**
 * What was done last in a wedding, and by whom, so that the other one of the
 * two is told: "Finn: Fiona can't come."
 *
 * The sentence is the one that stands beside Undo on the page it was done on.
 * It is only ever shown as text. Who did it is the person who is signed in,
 * never something the page says. The last thirty stand beside the wedding, in
 * `more` of `wedding_settings`: they are in the couple's export and go with
 * the wedding.
 */

const PARTS = ["guests", "money", "seating", "run"] as const;
/** So many are kept, so many come with one save, and so many letters each can have. */
const KEPT = 30;
const EACH = 5;
const LETTERS = 160;

/**
 * `both`: nobody pressed it, it came of two changes at once. So both of them are told, and no name stands before it.
 * `typed`: the sums that were typed for all of it in this save, in the order they were typed: "budget", "own", the id of somebody who gives something, and "here " with an id for how much of it is here.
 */
export type Did = Readonly<{ part: ToolsDid["part"]; text: string; at: string | null; n?: number; both?: true; typed?: readonly string[] }>;
/** `who`: a short sum of the account's id. It says which of the people in the wedding it was, and nothing about anybody who has left it. Somebody with a link to the run sheet has no account, so there it is LINK and their first name. */
export type Done = readonly [rev: number, who: string, when: number, part: Did["part"], text: string, at: string | null, n?: number, typed?: readonly string[]];

const isMap = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
/** Signs nobody sees: they could break the line, or turn the words behind them around. */
const UNSEEN = /[\p{Cc}\p{Cf}\p{Cs}\p{Co}\u2028\u2029]+/gu;
const lineOf = (text: string): string => [...text.replace(UNSEEN, " ").replace(/\s+/g, " ").trim()].slice(0, LETTERS).join("");
const isPart = (x: unknown): x is Did["part"] => (PARTS as readonly unknown[]).includes(x);
const some = (n: unknown): { n?: number } => (Number.isInteger(n) && (n as number) > 1 && (n as number) < 1e5 ? { n: n as number } : {});
const idOf = (x: unknown): string | null => (typeof x === "string" && /^[\w:~-]{1,80}$/.test(x) ? x : null);

/** The sentences of a save. One that makes no sense is left out: it is never a reason to lose what was pressed. */
export function didOf(sent: unknown): Did[] {
  return (Array.isArray(sent) ? sent : []).slice(-EACH).flatMap((x: unknown) => {
    if (!isMap(x) || !isPart(x.part) || typeof x.text !== "string") return [];
    const text = lineOf(x.text.slice(0, 4 * LETTERS));
    return text ? [{ part: x.part, text, at: idOf(x.at), ...some(x.n), ...(x.both === true && { both: true as const }) }] : [];
  });
}

const isDone = (x: unknown): x is Done => Array.isArray(x) && Number.isInteger(x[0]) && typeof x[1] === "string" && typeof x[2] === "number" && isPart(x[3]) && typeof x[4] === "string";

/** `more` of the settings in two: what the wedding is made of, and what was done last. */
export function apart(more: string | null): Readonly<{ more: string | null; done: readonly Done[] }> {
  if (!more?.includes('"did":')) return { more, done: [] };
  try {
    const { did, ...rest } = JSON.parse(more) as Record<string, unknown>;
    return { more: Object.keys(rest).length ? JSON.stringify(rest) : null, done: Array.isArray(did) ? did.filter(isDone) : [] };
  } catch {
    return { more, done: [] };
  }
}

/** And both together again. */
export function together(more: string | null, done: readonly Done[]): string | null {
  if (!done.length) return more;
  return JSON.stringify({ ...(more ? (JSON.parse(more) as object) : {}), did: done.slice(-KEPT) });
}

const plain = (name: string | null): string => (name ?? "").trim().split(/\s+/)[0]!.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase();
/** Dan is Daniel. Mary may be Mara's mother. */
const alike = (a: string, b: string): boolean => [[a, b], [b, a]].some(([x, y]) => x!.length > 2 && y!.startsWith(x!));

/**
 * Which of the couple an account is, by its first name, and null when that
 * isn't sure: a mother, a friend and the other half all join a wedding the
 * same way.
 */
export function placeOf({ couple, accounts }: Pick<RowContext, "couple" | "accounts">, id: string): 0 | 1 | null {
  if (!couple.names) return null;
  const names = couple.names.map(plain);
  const theirs = accounts.map((a) => ({ id: a.id, name: plain(a.name) }));
  const one = ([0, 1] as const).filter((i) => {
    const same = theirs.filter((a) => a.name === names[i]);
    const found = same.length ? same : theirs.filter((a) => alike(a.name, names[i]!));
    return found.length === 1 && found[0]!.id === id;
  });
  return one.length === 1 && names[0] !== names[1] ? one[0]! : null;
}

const who = (id: string): string => digest(id);
/** No short sum begins with it. */
const LINK = "=";
const firstOf = (name: string | null): string => (name ?? "").trim().split(/\s+/)[0]!;

/** What one save did, to stand beside the wedding. */
export const doneBy = (id: string, rev: number, now: number, did: readonly Did[]): Done[] => did.map(({ part, text, at, n, both, typed }): Done => {
  const by = both ? "" : who(id);
  if (typed?.length) return [rev, by, now, part, text, at, n ?? 1, typed];
  return n ? [rev, by, now, part, text, at, n] : [rev, by, now, part, text, at];
});

/** The same for what somebody pressed on the page that the run sheet's link opens. `name`: as the couple gave it to them. */
export const doneByLink = (name: string, ...what: [rev: number, now: number, did: readonly Did[]]): Done[] => doneBy("", ...what).map(([rev, , ...rest]): Done => [rev, LINK + firstOf(name), ...rest]);

/** The first name of whoever did it, and null when they have left the wedding, or never said it. */
export function whoDid(them: string, context: Pick<RowContext, "couple" | "accounts">): string | null {
  if (them.startsWith(LINK)) return them.slice(LINK.length) || null;
  const account = context.accounts.find((a) => who(a.id) === them);
  if (!account) return null;
  const place = placeOf(context, account.id);
  return firstOf(place === null ? account.name : context.couple.names![place]) || null;
}

/**
 * What the others have done since a revision, for one of them. Nobody is told of
 * what they did themselves on their phone. What came of two changes at once says
 * all there is to say about that thing: one of the two can be undone by it.
 */
export function toldTo(id: string, since: number, done: readonly Done[], context: Pick<RowContext, "couple" | "accounts">): ToolsDid[] {
  const me = who(id);
  const last = new Map(done.flatMap(([, them, , part, , at], i) => (them === "" ? [[`${part} ${at}`, i] as const] : [])));
  return done.filter(([rev, them, , part, , at], i) => rev > since && them !== me && !(i < (last.get(`${part} ${at}`) ?? -1))).map(([rev, them, , part, text, at, n, typed]) => ({ rev, name: whoDid(them, context), part, text, at: at ?? null, ...some(n), ...(Array.isArray(typed) && { typed }) }));
}
