import "server-only";

import { daysBetween } from "@/lib/projects/project-console";
import { venueConsoleOn } from "@/lib/venue-console/flags";
import type { Cost, Household, Pay, Person, Wedding } from "@/lib/wedding/tools/wedding";
import { readLinkedPlan } from "@/server/venue-console/plans";
import { toWedding } from "./tools/rows";
import { G, M, moneyFor, PAIR, type MoneyPlan } from "./tools/rules";
import { readStored } from "./tools/stored";

/**
 * What Guests, Money and Seating say about a wedding, for every other page.
 *
 * A couple who read 12 on Home and 10 in Guests trust neither. So nothing
 * outside the tools counts guests or adds up payments by itself: it asks here,
 * and here the tools' own rules are asked. `figures.test.ts` holds the answers
 * against what the three tools have on their screens.
 *
 * It takes a wedding and never its rows. Rows can be behind: a bill that goes
 * by the guest list is worked out when the wedding is opened (`toWedding`).
 */

/**
 * A venue that is linked to the wedding, and the number that was sent to it
 * last: null while it has none. A couple without a linked venue note down
 * themselves what they told theirs, and then there is no `LinkedVenue`.
 */
export type LinkedVenue = Readonly<{ sent: number | null }>;

/** People as Guests counts them: who is invited to dinner, and who comes for the evening only. */
export type Some = Readonly<{ dinner: number; evening: number; /** Who it is, when it is one person. */ only: string | null }>;

/** A payment they still have to make. */
export type WeddingPayment = Readonly<{
  id: string;
  costId: string;
  /** "Photography" */
  cost: string;
  /** "Second payment", as Money calls it. */
  label: string;
  /** "€450", or "about €450" while the price is a guess. */
  amount: string;
  due: string | null;
}>;
/** Several payments in one sum. */
export type InAll = Readonly<{ count: number; amount: string }>;

export type WeddingFigures = Readonly<{
  /** The reader's day, and the wedding's. */
  today: string;
  day: string | null;
  /** Where dinner is, in their own words, or "". */
  place: string;
  guests: Readonly<{
    /** Everybody on the list. The couple aren't on it. */
    listed: number;
    /** For dinner if everybody comes, with the couple: the large number in Guests until the first yes. */
    most: number;
    /** Nobody has been asked and nobody has answered: they are still making the list. */
    making: boolean;
    notInvited: Some;
    /** Asked, and no reply yet. */
    waiting: Some;
    replyBy: string | null;
    /** Everybody who can come to dinner has answered. */
    allIn: boolean;
  }>;
  venue: Readonly<{
    /** What the venue still has to hear: the final number, or what is different since they had it. */
    needs: "number" | "changes" | null;
    by: string | null;
    /** It has the final number, and nothing is different since. */
    knows: boolean;
  }>;
  seating: Readonly<{
    /** Somebody besides the couple has a chair. */
    begun: boolean;
    /** Coming to dinner, and no chair yet. */
    standing: Some;
  }>;
  money: Readonly<{
    /** There is a budget, or a cost. */
    begun: boolean;
    /** What they have agreed to pay and haven't paid: soonest first, and last what has no day. */
    toPay: readonly WeddingPayment[];
    /** Of these, what is past its day, and what has none. */
    late: InAll;
    undated: InAll;
    allPaid: boolean;
  }>;
}>;

/* What the rules give, as far as it is asked for here. */
type GuestFacts = Readonly<Record<"guests" | "dinnerMost" | "dinnerNow" | "dayGuests" | "dayWaiting" | "eveningWaiting" | "dayNotInvited" | "eveningNotInvited" | "joined" | "dropped" | "foodNew", number>>;
type ToPay = Readonly<{ c: Cost; p: Pay; amount: number; due: string | null }>;
type MoneyFacts = Readonly<{ budget: number | null; costs: number; allPaid: boolean }>;
type MoneyRow = Readonly<{ pays: readonly Readonly<{ id: string; label: string; about: boolean }>[] }>;
const guestRules = G as unknown as Readonly<{ VERSION: number; facts: (S: object) => GuestFacts; called: (h: Household, p: Person) => string }>;
const moneyRules = M as unknown as Readonly<{ facts: (S: MoneyPlan) => MoneyFacts; duePays: (S: MoneyPlan) => ToPay[]; rowOf: (S: MoneyPlan, c: Cost) => MoneyRow; fmt: (cents: number, cur: string) => string }>;

type Guest = Readonly<{ h: Household; p: Person }>;
const nameOf = ({ h, p }: Guest): string => (p.first ? [p.first, p.last].filter(Boolean).join(" ") : guestRules.called(h, p));

/** For one project, or null when it is no wedding. `reader`: whose day is today. Whoever calls has proved that this person may see it. */
export async function readFiguresWith(database: Parameters<typeof readStored>[0], projectId: string, reader: string, now?: number): Promise<WeddingFigures | null> {
  const [stored, plan] = await Promise.all([
    readStored(database, projectId, reader, now),
    // As with the tools: without the console nobody is linked, and a venue that can't be read keeps nobody from their wedding.
    venueConsoleOn() ? readLinkedPlan(database, projectId).catch(() => null) : null,
  ]);
  return stored?.isWedding ? figuresOf(toWedding(stored.rows, stored.context), plan && { sent: plan.sentCount && plan.sentOn ? plan.sentCount : null }) : null;
}

/** For the wedding the tools open in demo and review mode (`toolsFor`), whichever project is open. */
export const sampleFigures = async (): Promise<WeddingFigures> => figuresOf((await import("@wedding-tools/made/sample")).sample as unknown as Wedding);

export function figuresOf(W: Wedding, linked: LinkedVenue | null = null): WeddingFigures {
  const { day, people, room } = W;
  const everybody: Guest[] = people.households.flatMap((h) => h.people.map((p) => ({ h, p })));
  const some = (dinner: number, evening: number, which: (guest: Guest) => boolean): Some => {
    const one = dinner + evening === 1 ? everybody.find(which) : undefined;
    return { dinner, evening, only: one ? nameOf(one) : null };
  };

  const f = guestRules.facts({ v: guestRules.VERSION, rev: W.rev, ...day, ...people });
  const open = ({ p }: Guest) => p.reply === null;
  const asked = ({ h }: Guest) => h.sent !== null && h.sentFor === h.invited;
  const dinnerOpen = f.dayWaiting + f.dayNotInvited;
  const allIn = f.guests > 0 && (f.dayGuests > 0 ? dinnerOpen : f.eveningWaiting + f.eveningNotInvited) === 0;
  const nearly = day.finalBy !== null && daysBetween(day.today, day.finalBy) <= 7;
  // A linked venue has what was sent to it, whatever they noted down: `number` in wedding-tools/core/venue.js, and the test
  // holds the two together. They may have told it of two more who aren't on the list, and that holds for as long as the count does.
  const told = people.told?.final ? people.told : null, sent = linked && linked.sent;
  const counted = sent !== null && told && told.adults + told.children === sent ? sent - (told.plus ?? 0) : sent;
  const has = linked ? sent !== null : told !== null;
  const changed = linked ? sent !== null && f.dinnerNow !== sent && f.dinnerNow !== counted : f.joined + f.dropped + f.foodNew > 0;

  const seated = new Set(room.tables.flatMap((t) => t.seats));
  const stands = ({ h, p }: Guest) => h.invited === "day" && p.reply === "yes" && !seated.has(p.id);

  const S = moneyFor(W);
  const m = moneyRules.facts(S);
  const bills = moneyRules.duePays(S);
  const inAll = (l: readonly ToPay[]): InAll => ({ count: l.length, amount: moneyRules.fmt(l.reduce((sum, x) => sum + x.amount, 0), S.cur) });
  return {
    today: day.today, day: day.day, place: day.place,
    guests: {
      listed: f.guests, most: f.dinnerMost, making: f.guests > 0 && !people.asking && everybody.every((guest) => open(guest) && guest.h.sent === null),
      notInvited: some(f.dayNotInvited, f.eveningNotInvited, (guest) => open(guest) && !asked(guest)), waiting: some(f.dayWaiting, f.eveningWaiting, (guest) => open(guest) && asked(guest)),
      replyBy: day.replyBy, allIn,
    },
    venue: {
      needs: has ? (changed ? "changes" : null) : day.finalBy !== null && f.guests > 0 && (allIn || nearly) ? "number" : null,
      by: day.finalBy, knows: has && !changed,
    },
    seating: { begun: [...seated].some((id) => id !== null && !PAIR.includes(id as never)), standing: some(everybody.filter(stands).length, 0, stands) },
    money: {
      begun: m.budget !== null || m.costs > 0,
      toPay: bills.map(({ c, p, amount, due }) => {
        const row = moneyRules.rowOf(S, c).pays.find(({ id }) => id === p.id)!;
        return { id: p.id, costId: c.id, cost: c.name, label: row.label, amount: `${row.about ? "about " : ""}${moneyRules.fmt(amount, S.cur)}`, due };
      }),
      late: inAll(bills.filter(({ due }) => due !== null && due < day.today)), undated: inAll(bills.filter(({ due }) => due === null)), allPaid: m.allPaid,
    },
  };
}
