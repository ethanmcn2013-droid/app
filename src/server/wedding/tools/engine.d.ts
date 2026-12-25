/**
 * The tools' own rules on the server. `engine.js` beside this is made by
 * `node wedding-tools/engine.mjs` out of the parts in `wedding-tools/`, and is
 * in Git, so typecheck, tests and the build need nothing made first.
 *
 * Only `rules.ts` calls it: these functions want a wedding with a day.
 */
import type { Step } from "@/lib/wedding/tools/door";
import type { RunPress, RunSheet } from "@/lib/wedding/tools/run-sheet";
import type { Cost, Giver, MoneyPart, Pay, PeoplePart, Person, Household, RoomPart, RunPart, Wedding, WeddingDayPart } from "@/lib/wedding/tools/wedding";

export type Quarter = "day" | "people" | "money" | "room" | "run";
export type GuestsPlan = Omit<WeddingDayPart, "cur"> & PeoplePart & { v: number; rev: number };
export type MoneyPlan = MoneyPart & Pick<WeddingDayPart, "cur" | "couple" | "place" | "today" | "day"> & { guests: { about?: number; adults: number; children: number; adultsWaiting: number; childrenWaiting: number } };
type Said = string | true | null;

export const PARTS: readonly Quarter[];
export const DAY: readonly string[];
export const PAIR: readonly [string, string];
export function guestsOf(W: Wedding): GuestsPlan;
export function moneyOf(W: Wedding): MoneyPlan;
export function peopleIn(S: GuestsPlan): PeoplePart;
export function dayIn(S: GuestsPlan, cur: string): WeddingDayPart;
export function moneyIn(S: MoneyPlan, typed?: Record<string, Cost>): MoneyPart;
export function heads(W: Wedding): { adults: number; children: number; adultsWaiting: number; childrenWaiting: number };
/** What follows from a change: chairs from answers, bills from the count. The same object when nothing does. */
export function settle(W: Wedding): Wedding;
/** What may never be, in words. Empty: the wedding is whole. */
export function wrong(W: Wedding, parts?: readonly Quarter[]): string[];
/** A room nobody has laid out yet. */
export function roomOf(tables?: number): RoomPart;
export function diff(was: object, is: object): Step[];
export function apply<T extends object>(W: T, steps: readonly Step[], lost?: ((W: T, path: Step[0]) => Step[0] | null) | null): T;
export function alike(a: unknown, b: unknown): boolean;
/** A short sum of all of it, whatever order the keys are in. */
export function digest(x: unknown): string;
/** `f()`, with a limit on how much is gone through and compared in it. More than that throws a RangeError. */
export function within<T>(most: number, f: () => T): T;
export function asTyped(W: Wedding): Wedding;
/** Where a step goes whose place somebody else has taken off the list, or null. */
export function elsewhere(W: Wedding, path: Step[0]): Step[0] | null;
/** How a page knew the thing with this id before it changed it, or undefined. */
export type Known = (part: string, id: string) => object | undefined;
/** The steps for a wedding that has moved on: what comes as a whole takes along what was typed in it since. */
export function onto(W: Wedding, steps: readonly Step[], was?: Known): Step[];
/** The same steps, when both have made the same thing at the same moment: then it is one, and the steps are about the one that is here. */
export function meeting(W: Wedding, steps: readonly Step[], was: Known): Step[];
export function ready(W: Wedding, steps: readonly Step[], was: Known): Wedding;
export function listed(W: Wedding, steps: readonly Step[], was: Known): Step[];
/** What came of a merge that neither of the two pressed. Both are told, in place of whatever they did to the same thing. */
export type Told = Readonly<{ part: "guests" | "money"; at: string; text: string }>;
/** Nobody got lost by these steps, and no payment. `old`: the wedding before them, `is`: with them. `told` gets what both have to hear of. */
export function nothingLost(old: Wedding, is: Wedding, steps: readonly Step[], was?: Known, told?: Told[] | null): Wedding;
export function knownIn(W: Wedding): Known;
/** What a page says it knew of the things its steps are about. */
export function knownOf(steps: readonly Step[], was: Known): object[];
export function take(W: Wedding, steps: readonly Step[], was?: Known, told?: Told[] | null): Wedding;
export function mend(W: Wedding, was?: Wedding | null): Wedding;

export const G: {
  VERSION: number;
  CHANGE: Record<string, (S: GuestsPlan, ...a: unknown[]) => Said>;
  faults(S: GuestsPlan): string[];
  houseBy(S: GuestsPlan, id: string): Household | null;
  personBy(S: GuestsPlan, id: string): { h: Household; p: Person } | null;
  cameIn(was: Household, is: Household): string;
  partnerOf(h: Household, p: Person): string | null;
  householdName(people: readonly Person[]): string;
  /** One line, no invisible marks, at most so many letters. */
  clean(text: unknown, most?: number): string;
  isDate(text: unknown): boolean;
};
export const M: {
  CHANGE: Record<string, (S: MoneyPlan, ...a: unknown[]) => Said>;
  faults(S: MoneyPlan, quick?: boolean): string[];
  /** The price as it stands, and what a cost takes out of the budget. */
  priceOf(S: MoneyPlan, c: Cost): number;
  costOf(S: MoneyPlan, c: Cost): number;
  paidOut(c: Cost): number;
  payAmount(S: MoneyPlan, c: Cost, p: Pay): number;
  /** What one of them gives: what they said, and never less than they have paid. */
  givesOf(S: MoneyPlan, p: Giver): number;
  /** "79 days to go", "Tomorrow", "Married". Empty before there is a day. */
  toGo(S: Pick<WeddingDayPart, "today" | "day">): string;
  /** "Joint account", "Ourselves": a name that can only be the couple's own money. Never "Our parents" or "Dad's savings". */
  ownName(S: Readonly<{ couple: readonly [string, string] }>, name: string): boolean;
};
/** The wedding day, hour by hour (wedding-tools/run). */
export const Run: {
  /** What is wrong with it, field by field, in words. */
  faults(run: RunPart): string[];
  /** All that the page behind a link gets. Null for somebody it was never given to. */
  sheet(W: Wedding, id: string): RunSheet | null;
  /** The wedding with what somebody pressed on the day: only `run.live` is another one. `who`: whose page it was. Null: that can't be. */
  onDay(W: Wedding, press: RunPress, who?: string | null): Wedding | null;
  /** What came of it, in one sentence. Null: nothing one would tell. */
  said(was: Wedding, is: Wedding): string | null;
};
/** How the tools speak of the day and the place (wedding-tools/core/couple.js). */
export const Couple: {
  /** Beside the name of each tool: "The Orchard, 79 days to go", "Married at The Orchard". `go` is what `M.toGo` says. */
  head(D: Pick<WeddingDayPart, "place" | "day">, go: string): string;
  /** A long name: it gets shorter where there is no room, and the days behind it stay. */
  far(place: string): boolean;
};
