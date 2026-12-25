import "server-only";

import type { SaveMark, Step } from "@/lib/wedding/tools/door";
import type { Household, Person, Wedding } from "@/lib/wedding/tools/wedding";
import { isKnown, type Sent } from "./check";
import { alike, type Known } from "./rules";
import type { Stored } from "./stored";
import { didOf, type Did } from "./told";

/**
 * What a page says about a save beside the steps themselves (`SaveMark` in
 * `door.ts`): which presses it is, how it knew what it changed, and when
 * somebody pressed what. All of it is only for the case that the save comes late, or
 * twice, or after somebody else's. It can't do more than the steps can, and
 * what comes out of both is checked like any other wedding.
 */

const isMap = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0 && (x as number) < 1e9;

/** An answer that was given for somebody on the page: when, on the server's clock, and what stood there before. */
type Pressed = Readonly<{ at: number | null; was: Pick<Person, "reply" | "how" | "on"> }>;
export type PageSays = Readonly<{ from: number; nr: number; after: readonly [page: string, nr: number] | null; known: Known; pressed: ReadonlyMap<string, Pressed>; did: readonly Did[]; /** The sums that were typed for all of it (`Did`). */ typed: readonly string[]; /** What their run sheet is now, as a short sum. Null from a page that has none. */ run: string | null }>;

/** What the presses did to the budget stands beside them (`budgeted` in mend.js). `set` and `here` are the sums that were typed. The last ones, each of them once. */
function typedIn(budget: unknown): string[] {
  const l = isMap(budget) && Array.isArray(budget.l) ? budget.l.filter(isMap) : [];
  const all = l.flatMap(({ set, here }) => [Array.isArray(set) && set[0], Array.isArray(here) && `here ${here[0]}`]).filter((x): x is string => typeof x === "string" && /^(here )?[\w:~-]{1,80}$/.test(x));
  return all.filter((x, i) => all.lastIndexOf(x) === i).slice(-8);
}

/** Read out of what a page sent. Whatever isn't there, or makes no sense, is left out. */
export function pageSays(steps: unknown, now: number): PageSays {
  const more = ((steps as readonly [SaveMark, ...Step[]] | null)?.[0]?.[1] as SaveMark[1] | undefined)?.[2] as unknown;
  const { nr: last, from, after, was, said, did, run, now: sent } = isMap(more) ? more : {};
  const nr = isCount(last) ? last : 1;
  const things = new Map((Array.isArray(was) ? was : []).filter(isMap).filter((x) => x.id === "budget" || isKnown(x)).map((x) => [x.id, x]));
  // Whoever is on one of these invitations was known with it.
  const inside = (x: unknown): void => {
    if (isMap(x) && !things.has(x.id)) things.set(x.id, x);
    if (x !== null && typeof x === "object") Object.values(x).forEach(inside);
  };
  inside([...things.values()]);
  // Their clock can be wrong, but not in how long ago something was.
  const at = (when: unknown) => (typeof when === "number" && typeof sent === "number" ? now - Math.max(0, Math.round((sent - when) / 1000)) : null);
  const pressed = Object.entries(isMap(said) ? said : {}).filter((x): x is [string, unknown[]] => Array.isArray(x[1]))
    .map(([id, [when, reply, how, on]]) => [id, { at: at(when), was: { reply, how, on } as Pressed["was"] }] as const);
  return {
    from: isCount(from) && from < nr ? from : nr, nr, after: Array.isArray(after) && typeof after[0] === "string" && isCount(after[1]) ? [short(after[0]), after[1]] : null,
    known: (_part, id) => things.get(id), pressed: new Map(pressed), did: didOf(did), typed: typedIn(things.get("budget")),
    run: typeof run === "string" && run.length <= 40 ? run : null,
  };
}

/* ---------- the same press again ---------- */

/** So much of a page's id is enough to tell a few hundred of them apart. */
const short = (page: string): string => page.slice(0, 13);
/** So many pages are remembered, those that saved something last. The column has room for 8,000 letters, and one takes at most forty. */
const PAGES = 150;
type Last = readonly [page: string, nr: number, rev: number];
const isLast = (x: unknown): x is Last => Array.isArray(x) && typeof x[0] === "string" && isCount(x[1]) && Number.isInteger(x[2]);

/**
 * The last press of each open page that has been saved, kept beside the wedding.
 *
 * A page counts what is pressed in it, and a press has its number for good. They
 * come in that order: the next ones are only sent once the page knows that the
 * ones before are here. So whatever has a number up to the last one has been here.
 * It can come again because its answer was lost, or because another window of the
 * same browser sends it too: they all have what isn't saved yet.
 */
export function lastSaves(text: string | null | undefined) {
  let list: Last[] = [];
  try {
    const found: unknown = JSON.parse(text ?? "[]");
    if (Array.isArray(found)) list = found.filter(isLast);
  } catch {
    // Then nobody knows, and a press that comes twice goes onto the wedding as it is now.
  }
  return {
    /** The last press of a page that is here, and the revision that came of it. */
    of(page: string): Readonly<{ nr: number; rev: number }> | null {
      const last = list.find(([p]) => p === short(page));
      return last ? { nr: last[1], rev: last[2] } : null;
    },
    /** The last press of each page, for a page that wants to know what is in a wedding. */
    all: (): Record<string, number> => Object.fromEntries(list.map(([page, nr]) => [page, nr])),
    with: (page: string, nr: number, rev: number): string => JSON.stringify([...list.filter(([p]) => p !== short(page)), [short(page), nr, rev]].slice(-PAGES)),
  };
}

/* ---------- the newest answer ---------- */

/**
 * An answer that was pressed on a train, and only comes in now. When that person
 * has been answered for since, by themselves or by the other one of the two, the
 * newest answer counts, and not the one that happens to arrive last.
 *
 * That is so in every save. A page that was offline first takes in the newest
 * wedding, puts what was pressed on top of it, and sends that as if nobody had
 * done anything in between.
 *
 * What the page knew already is no news: whoever pressed had seen it. What it
 * didn't know is never lost without a trace, it stands as the answer before.
 * `stayed` gets the families in which an answer that was pressed didn't count.
 */
export function newestAnswers({ rows, context }: Stored, W: Wedding, pressed: PageSays["pressed"], stayed: Set<string> = new Set()): (is: Wedding) => Wedding {
  if (!pressed.size) return (is) => is;
  // Whoever is on the list is meant, before a copy of them that was taken off it.
  const stored = new Map([...W.people.off.map((x) => x.h), ...W.people.households].flatMap((h) => h.people.map((p) => [p.id, { p, h }] as const)));
  const replied = new Map(rows.households.map((r) => [r.id, r.repliedAt]));
  // Never earlier than that answer. Both can be later, when something else about them was changed.
  const written = new Map(rows.guests.map((r) => [r.id, Math.min(r.updatedAt, replied.get(r.householdId) ?? r.updatedAt)]));
  const newest = (p: Person, invited: string): Person => {
    const press = pressed.get(p.id);
    const is = stored.get(p.id);
    const o = is?.p;
    if (!press || !o?.reply || !o.on || alike({ reply: o.reply, how: o.how, on: o.on }, press.was)) return p;
    // Asked for something else now, so an answer to the old invitation is none to the new one.
    // Only a page from the release before still asks that here, the others have it settled already (`moved` in mend.js). Whoever can't come at all can't in the evening either.
    if (!p.reply && invited !== is!.h.invited) return o.reply === "no" ? { ...p, reply: o.reply, how: o.how, on: o.on, before: o.before } : p;
    const on = press.at === null ? p.on ?? o.on : context.dayOf(press.at);
    const later = o.on === on ? press.at !== null && written.get(p.id)! > press.at : o.on > on;
    if (later || !p.reply || p.reply === o.reply) return { ...p, reply: o.reply, how: o.how, on: o.on, before: o.before };
    return { ...p, before: { reply: o.reply, on: o.on } };
  };
  const family = (h: Household): Household => {
    const people = h.people.map((p) => newest(p, h.invited));
    if (people.every((p, i) => p === h.people[i])) return h;
    const other = (k: "reply" | "how") => people.filter((p, i) => p[k] !== h.people[i]![k]).map((p) => stored.get(p.id)!);
    for (const x of other("reply")) if (x.h.id !== h.id || x.h.invited === h.invited) stayed.add(h.id).add(x.h.id);
    const aside = h.was && people.some((p, i) => p.reply && !h.people[i]!.reply && h.was!.said[p.id]) ? Object.fromEntries(Object.entries(h.was.said).filter(([id]) => !people.some((p) => p.id === id && p.reply))) : null;
    // The page has taken it out of what came from their page. It is in there again.
    const kept = new Set(other("how").map((x) => x.p.id));
    const was = other("how").find((x) => x.h.id === h.id)?.h.came;
    const came = !was ? h.came : was.length !== h.came.length ? was : h.came.map((c, i) => ({ ...c, said: [...was[i]!.said.filter((id) => kept.has(id) || c.said.includes(id)), ...c.said.filter((id) => !was[i]!.said.includes(id))] }));
    return { ...h, people, came, answers: came.length, ...(aside && { was: Object.keys(aside).length ? { ...h.was!, said: aside } : null }) };
  };
  return (is) => {
    const { households: on, off } = is.people;
    const now = { households: on.map(family), off: off.map((x) => { const h = family(x.h); return h === x.h ? x : { ...x, h }; }) };
    return now.households.every((h, i) => h === on[i]) && now.off.every((x, i) => x === off[i]) ? is : { ...is, people: { ...is.people, ...now } };
  };
}
