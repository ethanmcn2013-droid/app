/**
 * One wedding as the tools hold it, field by field. `README.md` beside this
 * says where each of them is kept. The rules (what follows from a change, what
 * may never be) are the tools' own: `wedding-tools/`, and on the server
 * `src/server/wedding/tools/engine.js`, which is made out of them.
 *
 * Money is whole cents. A date is "2027-06-12". Nothing here is ever changed
 * in place.
 */
import type { WeddingDoc } from "./door";

export type InvitedTo = "day" | "evening";
export type Reply = "yes" | "no";
export type Diet = "vegetarian" | "vegan" | "pescatarian" | "halal";
/** By their place in `day.couple`. */
export type CouplePlaceNo = 0 | 1;

export type WeddingDayPart = {
  /** Both names, or two empty ones while the wedding's name doesn't say them. */
  couple: [string, string];
  /** What the wedding is called, when that isn't two names. */
  called: string | null;
  /** The owner's first name, while nobody has named the wedding. */
  host: string | null;
  day: string | null;
  place: string; where: string; at: string; eveningAt: string;
  replyBy: string | null; finalBy: string | null;
  seats: number | null; meals: boolean;
  today: string; cur: string;
};

export type Before = { reply: Reply; on: string };
export type Answered = { reply: Reply; how: "link" | "told"; on: string; before: Before | null };
export type Person = {
  id: string; first: string; last: string; child: boolean; plusOf: string | null; pair: string | null;
  reply: Reply | null; how: "link" | "told" | null; on: string | null; before: Before | null;
  diet: Diet | null; allergy: string | null; ate: boolean; needs: string | null; short: string | null;
};
export type Came = { on: string; said: string[]; food: string[]; needs: string[]; named: string[]; note: boolean };
export type PutAside = { to: InvitedTo; said: Record<string, Answered>; came: Came[] };
export type Household = {
  id: string; name: string; group: string | null; invited: InvitedTo; sent: string | null; sentFor: InvitedTo | null; again: string[]; undated: boolean;
  care: CouplePlaceNo | null; was: PutAside | null; answers: number; came: Came[]; note: string | null; ours: string | null;
  email: string | null; phone: string | null; address: string | null; people: Person[]; newIn?: string[];
  /** The last day one of the couple asked them what they eat. */
  fed?: string;
};
export type Eats = { diet: Diet | null; allergy: string | null };
export type Told = { on: string; adults: number; children: number; evening: number; final: boolean; ids: string[]; food: Record<string, string>; us: [string, string]; no?: number;
  /** By how many it is another number than the count: they know of two more who aren't on the list. */
  plus?: number };
export type OffTheList = {
  on: string; at: number; all: boolean; h: Household; spots: number[]; who: string; apart: [string, string][];
  told: { key: string; ids: string[]; food: Record<string, string> } | null;
  /** Whom they had brought, of those who stayed. */
  theirs?: string[];
};
export type PeoplePart = {
  asking: boolean; looked: string | null; told: Told | null; apart: [string, string][]; off: OffTheList[]; us: [Eats, Eats];
  ids: { h: number; p: number }; households: Household[];
};

export type Share = { from: string; amount: number };
export type Pay = {
  id: string; label: string; amount: number; due: string | null; paid: string | null; parts: Share[]; rest: boolean;
  /** `typed`: it is only there because it was paid. `off`: the bill with what was left of this one. `asked`: what it asked, when something else was paid. `gave`: what of it went to another bill. */
  how?: string | null; typed?: boolean; off?: string; asked?: number; gave?: { to: string; n: number };
};
export type Quote = { id: string; who: string; amount: number; note: string | null };
export type Cost = {
  id: string; name: string; group: string; state: "guess" | "agreed" | "aside" | "cancelled"; amount: number | null; guess: number | null;
  head: { adult: number; child: number } | null; who: string | null; phone: string | null; email: string | null; note: string | null;
  pays: Pay[]; quotes: Quote[]; split: null;
  about?: boolean; open?: boolean; each?: { adult: number; child: number }; usual?: string; kept?: number | null; refunded?: string | null;
  backTo?: Share[]; typed?: number; headWas?: { adult: number; child: number };
};
export type Gift = { id: string; amount: number; due: string | null; on: string | null; whole?: boolean };
export type Giver = { id: string; name: string; promised: number | null; for: null; gifts: Gift[] };
export type MoneyPart = {
  budget: number | null; guests: { about?: number }; later: string[]; people: Giver[]; costs: Cost[]; m: 2;
  usual?: boolean; aside?: number; gone?: { at: number; c: Cost }[]; typed?: Record<string, Cost>;
};

export type Table = {
  id: string; name: string; cap: number; shape: "round" | "long"; sides: 1 | 2; rot: number; x: number; y: number; seats: (string | null)[];
  /** In the venue's own room: the number the venue has for it, which of the venue's tables it is, and how far apart its chairs are. */
  no?: number; of?: string; gap?: number;
};
export type Fixture = { x: number; y: number; w: number; wall: "n" | "e" | "s" | "w" };
/** The room of the venue the couple have chosen, as it was drawn when they chose it. */
export type House = {
  id: string; version: number; name: string; venue: string; can: boolean; k: number; side: boolean;
  doors: Fixture[]; windows: Fixture[]; pillars: Fixture[]; fires: Fixture[]; items: { kind: "dance" | "band" | "bar" | "cake"; x: number; y: number; w: number; h: number }[];
};
export type RoomPart = {
  tables: Table[]; queue: string[]; offer: Record<string, string>; mine: Record<string, boolean>; did: string[];
  dance: { on: boolean; x?: number; y?: number; w?: number; h?: number }; layout: string | null; print: { nr: boolean }; every: boolean; w: number; h: number;
  freed: { id: string; at: string; i: number }[]; house?: House;
  /** They want none of the venue's rooms. */
  passed?: true;
};

/** What isn't usual about one thing of the day, or a thing of their own. A field that isn't there is as usual. */
export type RunThing = {
  /** One of the usual things by its name, "flowers", or one of theirs, "wr-…". */
  id: string;
  /** Whole minutes after midnight of the wedding day, or how many from what it hangs on: "ceremony-60", "evening+30". */
  at?: number | string;
  /** In minutes. 0: a moment. */
  long?: number;
  what?: string; where?: string; who?: string[]; note?: string; gone?: true;
};
/** Who has the sheet. Their link is not in here: the server keeps it (`run-links.ts`). */
export type RunGiven = { id: string; name: string; on: string };
/** The day itself, by whoever holds the sheet. `done`: the minute each thing was ticked off. `late`: what was planned for `from` or later is `by` minutes later. `who`: the id of whoever said so on their page, for as long as they have the sheet. */
export type RunLive = { on: string | null; done: Record<string, number>; late: { from: number; by: number; who?: string } | null };
export type RunPart = {
  list: RunThing[]; given: RunGiven[]; live: RunLive;
  /** What the couple keep off the page that goes with a link: who sits where, who can't eat what. Always a list, and empty when nothing is, so each of the two can keep something off at the same moment. */
  without: ("tables" | "food")[];
};

export type Wedding = { rev: number; day: WeddingDayPart; people: PeoplePart; money: MoneyPart; room: RoomPart; run: RunPart };

/** A wedding as the door carries it. */
export const docOf = ({ day, people, money, room, run }: Wedding): WeddingDoc => ({ day, people, money, room, run });
