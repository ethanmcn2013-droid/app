import "server-only";

import type { SaveMark, Step } from "@/lib/wedding/tools/door";
import type { Person, Wedding } from "@/lib/wedding/tools/wedding";
import type { Sent } from "./check";
import { alike, digest, type Known } from "./rules";
import type { Stored } from "./stored";

/**
 * What a page says about a save beside the steps themselves (`SaveMark` in
 * `door.ts`): which save it is, how it knew what it changed, and when somebody
 * pressed what. All of it is only for the case that the save comes late, or
 * twice, or after somebody else's. It can't do more than the steps can, and
 * what comes out of both is checked like any other wedding.
 */

const isMap = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const isCount = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0 && (x as number) < 1e9;

/** An answer that was given for somebody on the page: when, on the server's clock, and what stood there before. */
type Pressed = Readonly<{ at: number | null; was: Pick<Person, "reply" | "how" | "on"> }>;
export type PageSays = Readonly<{ nr: number; known: Known; pressed: ReadonlyMap<string, Pressed> }>;

/** Read out of what a page sent. Whatever isn't there, or makes no sense, is left out. */
export function pageSays(steps: unknown, now: number): PageSays {
  const more = ((steps as readonly [SaveMark, ...Step[]] | null)?.[0]?.[1] as SaveMark[1] | undefined)?.[2] as unknown;
  const { nr, was, said, now: sent } = isMap(more) ? more : {};
  const things = new Map((Array.isArray(was) ? was : []).filter(isMap).map((x) => [x.id, x]));
  // Their clock can be wrong, but not in how long ago something was.
  const at = (when: unknown) => (typeof when === "number" && typeof sent === "number" ? now - Math.max(0, Math.round((sent - when) / 1000)) : null);
  const pressed = Object.entries(isMap(said) ? said : {}).filter((x): x is [string, unknown[]] => Array.isArray(x[1]))
    .map(([id, [when, reply, how, on]]) => [id, { at: at(when), was: { reply, how, on } as Pressed["was"] }] as const);
  return { nr: isCount(nr) ? nr : 1, known: (_part, id) => things.get(id), pressed: new Map(pressed) };
}

/* ---------- the same save again ---------- */

/** One save: which page it is from, which of that page's saves, and a short sum of its steps. */
type Save = Readonly<{ page: string; nr: number; sum: string }>;
export const saveOf = (sent: Sent, { nr }: PageSays): Save | null => (sent.mark === null ? null : { page: sent.mark.slice(0, 13), nr, sum: digest(sent.steps) });

/** So many pages are remembered, those that saved something last. The column has room for 8,000 letters, and one takes at most fifty. */
const PAGES = 150;
type Last = readonly [page: string, nr: number, sum: string, rev: number];
const isLast = (x: unknown): x is Last => Array.isArray(x) && typeof x[0] === "string" && isCount(x[1]) && typeof x[2] === "string" && Number.isInteger(x[3]);

/**
 * The last save of each open page, kept beside the wedding. A page counts its
 * saves, and sends the next one only once it has heard about the last. So one
 * whose number was here already is the same again.
 *
 * Only when the last number comes with other steps it is another save: a window
 * that was opened out of what a first one had kept in the browser sends it for
 * that one, and the first one may still be there and have gone on.
 */
export function lastSaves(text: string | null | undefined) {
  let list: Last[] = [];
  try {
    const found: unknown = JSON.parse(text ?? "[]");
    if (Array.isArray(found)) list = found.filter(isLast);
  } catch {
    // Then nobody knows, and a save that comes twice goes onto the wedding as it is now.
  }
  return {
    has({ page, nr, sum }: Save): Readonly<{ rev: number }> | null {
      const last = list.find(([p]) => p === page);
      if (!last || nr > last[1] || (nr === last[1] && sum !== last[2])) return null;
      return { rev: nr === last[1] ? last[3] : -1 };
    },
    with: ({ page, nr, sum }: Save, rev: number): string => JSON.stringify([...list.filter(([p]) => p !== page), [page, nr, sum, rev]].slice(-PAGES)),
  };
}

/* ---------- the newest answer ---------- */

/**
 * An answer that was pressed on a train, and only comes in now. When that person
 * has been answered for since, by themselves or by the other one of the two, the
 * newest answer counts, and not the one that happens to arrive last.
 *
 * What the page knew already is no news: whoever pressed had seen it. What it
 * didn't know is never lost without a trace, it stands as the answer before.
 */
export function newestAnswers({ rows, context }: Stored, W: Wedding, pressed: PageSays["pressed"]): (is: Wedding) => Wedding {
  if (!pressed.size) return (is) => is;
  const stored = new Map(W.people.households.flatMap((h) => h.people.map((p) => [p.id, { p, invited: h.invited }] as const)));
  const replied = new Map(rows.households.map((r) => [r.id, r.repliedAt]));
  // Never earlier than that answer. Both can be later, when something else about them was changed.
  const written = new Map(rows.guests.map((r) => [r.id, Math.min(r.updatedAt, replied.get(r.householdId) ?? r.updatedAt)]));
  const newest = (p: Person, invited: string): Person => {
    const press = pressed.get(p.id);
    const is = stored.get(p.id);
    const o = is?.p;
    if (!press || !o?.reply || !o.on || alike({ reply: o.reply, how: o.how, on: o.on }, press.was)) return p;
    // Asked for something else now, so an answer to the old invitation is none to the new one.
    if (!p.reply && invited !== is!.invited) return p;
    const on = press.at === null ? p.on ?? o.on : context.dayOf(press.at);
    const later = o.on === on ? press.at !== null && written.get(p.id)! > press.at : o.on > on;
    if (later || !p.reply || p.reply === o.reply) return { ...p, reply: o.reply, how: o.how, on: o.on, before: o.before };
    return { ...p, before: { reply: o.reply, on: o.on } };
  };
  return (is) => ({ ...is, people: { ...is.people, households: is.people.households.map((h) => (h.people.some((p) => pressed.has(p.id)) ? { ...h, people: h.people.map((p) => newest(p, h.invited)) } : h)) } });
}
