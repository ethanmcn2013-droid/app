import "server-only";

import type { Step } from "@/lib/wedding/tools/door";
import type { RunPress, RunSheet } from "@/lib/wedding/tools/run-sheet";
import type { Wedding, WeddingDayPart } from "@/lib/wedding/tools/wedding";
import * as engine from "./engine";
import type { Quarter } from "./engine";

/**
 * The tools' own rules for any wedding, also one with no date, no names and no
 * venue. The rules want a day to count to, so for them such a wedding has one a
 * year from now. Nobody ever sees it: what comes back has its own day again.
 */

export const { alike, apply, asTyped, diff, digest, heads, listed, meeting, nothingLost, onto, ready, roomOf, within, G, M, PAIR, PARTS, Run } = engine;
export type { Known, MoneyPlan, Quarter, Told } from "./engine";

/**
 * All that one save may compare, field by field. The largest wedding there can
 * be, sent in one go, comes to a fraction of it. What somebody wrote by hand to
 * keep the server busy is refused after a second or two.
 */
export const MOST = 2e7;

const YEAR = 366;
export const addDays = (iso: string, days: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 864e5).toISOString().slice(0, 10);
export const isDay = (value: unknown): value is string => G.isDate(value);

const forRules = new WeakMap<WeddingDayPart, WeddingDayPart>();
function ruled(day: WeddingDayPart): WeddingDayPart {
  let own = forRules.get(day);
  if (!own) {
    // They walk every day until the wedding. One in the year 9999 would never end.
    const near = isDay(day.day) && day.day <= addDays(day.today, 12 * YEAR) ? day.day : addDays(day.today, YEAR);
    const words = (text: string | null) => (text ? G.clean(text, 80) || null : null) as string;
    own = { ...day, day: near, place: words(day.place), where: words(day.where), at: words(day.at), eveningAt: words(day.eveningAt) };
    forRules.set(day, own);
  }
  return own;
}

/** `f` on this wedding with a day the rules can use, and its own day back on what comes out. */
function withDay(W: Wedding, f: (W: Wedding) => Wedding): Wedding {
  const own = { ...W, day: ruled(W.day) };
  const out = f(own);
  if (out === own) return W;
  return { ...out, day: out.day === own.day ? W.day : out.day };
}

/** The money with today's count in it, for a sum. */
export const moneyFor = (W: Wedding): engine.MoneyPlan => engine.moneyOf({ ...W, day: ruled(W.day) });
/** What follows from a change: chairs from answers, bills from the count. */
export const settle = (W: Wedding): Wedding => withDay(W, engine.settle);
/** What may never be, in words. Empty: it is whole. */
export const wrong = (W: Wedding, parts?: readonly Quarter[]): string[] => engine.wrong({ ...W, day: ruled(W.day) }, parts);
/** A wedding put right where it isn't whole, and settled. One that is comes back as it was. */
export const mended = (W: Wedding, was: Wedding | null = null): Wedding =>
  withDay(W, (own) => engine.settle(engine.mend(own, was && { ...was, day: ruled(was.day) })));
/** The steps on this wedding as it was typed, and nothing else done to it yet. What a step is about may be off the list by now: then it is changed there. */
export const stepped = (W: Wedding, steps: readonly Step[]): Wedding => engine.apply(asTyped(W), steps, engine.elsewhere);
/** The steps on this wedding, whoever changed it in between: settled, and whole. */
export const taken = (W: Wedding, steps: readonly Step[]): Wedding => withDay(W, (own) => engine.take(own, steps));
/** A change by its own name, as the tools make it, for example `send`. Null when there was nothing to do. */
export function changed(W: Wedding, op: string, ...a: unknown[]): Wedding | null {
  let said: unknown = null;
  const out = withDay(W, (own) => {
    const S = JSON.parse(JSON.stringify(engine.guestsOf(own))) as engine.GuestsPlan;
    said = G.CHANGE[op]!(S, ...a);
    return said === null ? own : engine.settle({ ...own, people: engine.peopleIn(S) });
  });
  return said === null ? null : out;
}
/** The run sheet for somebody who was given it, or null. With the wedding's own day, also when there is none yet. */
export function sheetOf(W: Wedding, id: string): RunSheet | null {
  const sheet = Run.sheet({ ...W, day: ruled(W.day) }, id);
  return sheet && { ...sheet, day: W.day.day };
}
/** The wedding with what somebody pressed on the day, and the sentence for it when there is something to tell. `who`: whose page it was. Null when it can't be. */
export function pressed(W: Wedding, press: RunPress, who: string): Readonly<{ W: Wedding; said: string | null }> | null {
  let said: string | null | undefined;
  const is = withDay(W, (own) => {
    const { on, late } = own.run.live;
    // Two who say the same are not late twice, and it stays with the one who said it first.
    if ("late" in press && press.late && on === own.day.day && late?.from === press.late.from && late.by === press.late.by) { said = null; return own; }
    const out = Run.onDay(own, press, who);
    if (out) said = Run.said(own, out);
    return out ?? own;
  });
  return said === undefined ? null : { W: is, said };
}
