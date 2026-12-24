import { dice } from "../../../../wedding-tools/checks/presses.mjs";
import type { CostRow, GuestRow, HouseholdRow, PaymentRow, QuoteRow, RuleRow, SeatRow, SettingsRow, SourceRow, TableRow, WeddingRows } from "./rows";

/**
 * For tests only: the rows of a wedding as the screens from before 24 December
 * 2026 left them, by chance. Each says something a couple or a guest could
 * type there, and nothing in it knows of the tools. Invented people.
 */

const DAY = 86_400;
const FIRST = ["Mary", "Tom", "Aoife", "Seán", "Mary-Kate", "Órla", "Pat", "Nuala", "Cian", "Ríona"];
const LAST = [null, "Kelly", "Ann Kelly", "O'Brien", "de Búrca", "Nolan-Smyth", "Byrne"];
const FOOD = [null, null, "Coeliac", "Halal", "halal, no nuts", "Nut allergy, severe; carries an EpiPen", "vegan but eats honey", "No onions/garlic"];
const COSTS = ["Venue", "Dinner", "Band", "Flowers", "Cake", "Rings", "Photography", "Suits"];
const SOURCES = ["Our savings", "Aoife’s parents", "Our parents", "Joint account", "Granny Byrne", "Credit union loan", "Mum and Dad", "Savings"];

export function olderRows(seed: number, workspaceId: string, now: number): WeddingRows {
  const R = dice(seed);
  const yes = (part = 0.5) => R() < part;
  const int = (from: number, to: number) => from + Math.floor(R() * (to - from + 1));
  const one = <T>(l: readonly T[]): T => l[Math.floor(R() * l.length)]!;
  const isoDay = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
  const day = (from: number, to: number) => isoDay(now + int(from, to) * DAY);
  /** A moment between then and now. */
  const since = (then: number) => Math.round(then + R() * (now - then));

  const households: HouseholdRow[] = [];
  const guests: GuestRow[] = [];
  for (let i = 1; i <= int(1, 9); i++) {
    const id = `wh-${i}`;
    const createdAt = now - int(30, 200) * DAY;
    const link = yes() ? since(createdAt) : null;
    const byLink = link !== null && yes(0.6);
    const told = !byLink && yes(0.4);
    const off = link !== null && !byLink && yes(0.3); // turned off again: nothing of it is left
    const repliedAt = byLink ? since(link) : null;
    households.push({
      id, workspaceId, name: `${one(FIRST)} and family`, email: yes(0.3) ? "mary@example.test" : null, phone: yes(0.3) ? "087 555 0100" : null, address: yes(0.2) ? "1 Main St, Kilkenny" : null, groupLabel: yes(0.3) ? "Family" : null,
      invitedTo: yes(0.8) ? "day" : "evening", invitation: byLink || yes(0.6) ? "sent" : "not_sent", notes: yes(0.3) ? " Call  first" : null, createdBy: "mara", createdAt, updatedAt: since(createdAt),
      lookingAfter: one([null, "mara", "finn", "a-planner"]), lastReminder: yes(0.3) ? isoDay(since(createdAt)) : null, replyVia: byLink ? "link" : told ? one(["mara", "finn"]) : null, repliedAt, replyNote: byLink && yes() ? "So looking\nforward to it" : null,
      replyTokenHash: link !== null && !off ? `${seed}-${i}` : null, replyLinkAt: off ? null : link, replyTokenSealed: null, replyTokenHashBefore: null, replyLinkOffAt: null, more: null,
    });
    const its: GuestRow[] = [];
    for (let k = 0; k < int(1, 4); k++) {
      const host = k && yes(0.3) ? its.find((g) => !g.plusOneOf && !g.isChild && g.meal !== "child" && !its.some((x) => x.plusOneOf === g.id)) : undefined;
      const named = !host || yes();
      const isChild = !host && k > 0 && yes(0.15);
      const answered = byLink || (told && yes(0.8));
      its.push({
        id: `wg-${i}-${k}`, workspaceId, householdId: id, firstName: named ? one(FIRST) : null, lastName: named ? one(LAST) : null, rsvp: answered ? one(["attending", "attending", "not_attending"]) : "awaiting",
        meal: isChild ? "child" : one(["not_provided", "not_provided", "no_preference", "vegetarian", "vegan", "pescatarian", ...(host ? [] : ["child"])]), dietary: one(FOOD), isChild, plusOneOf: host?.id ?? null, sortOrder: k,
        createdAt, updatedAt: repliedAt ?? since(createdAt), more: null,
      });
    }
    guests.push(...its);
  }

  const costs: CostRow[] = [];
  const payments: PaymentRow[] = [];
  const quotes: QuoteRow[] = [];
  for (let i = 1; i <= int(0, 7); i++) {
    const id = `wc-${i}`;
    const state = one(["estimate", "booked", "booked", "set_aside"]);
    const amountCents = int(2, 120) * 10_000;
    costs.push({
      id, workspaceId, name: state === "set_aside" ? "Just in case" : one(COSTS), category: state === "set_aside" ? "Just in case" : "Venue and food", state, amountCents, supplier: yes(0.4) ? "The Orchard" : null, phone: null, email: yes(0.2) ? "hello@example.test" : null,
      lookingAfter: one([null, "mara", "finn"]), hours: yes(0.2) ? "2pm to 1am" : null, note: yes(0.3) ? "They bring their own lights" : null, perAdultCents: null, perChildCents: null, sortOrder: i - 1, createdAt: now - 20 * DAY, updatedAt: now - 20 * DAY, more: null,
    });
    // On those screens a payment always has a day, and together they are often less than the price.
    if (state === "booked") for (let left = amountCents, k = 0, n = int(0, 3); k < n && left; k++) {
      const amount = yes(0.3) ? left : Math.ceil((left * R()) / 100) * 100;
      left -= amount;
      const paid = yes(0.4) ? day(-60, 0) : null;
      payments.push({ id: `wp-${i}-${k}`, workspaceId, costId: id, label: one(["Deposit", "Payment", "Balance"]), amountCents: amount, due: day(-60, 200), paid, recordedBy: paid && "mara", sortOrder: k, createdAt: now - 10 * DAY, updatedAt: now - 10 * DAY, more: null });
    }
    if (yes(0.3)) quotes.push({ id: `wq-${i}`, workspaceId, costId: id, supplier: "Wildstem", amountCents: 85_000, note: "Bouquets", createdAt: now - 15 * DAY, more: null });
  }
  const sources: SourceRow[] = Array.from({ length: int(0, 4) }, (_, i) => {
    const promisedCents = int(1, 40) * 50_000;
    return {
      id: `ws-${i}`, workspaceId, name: one(SOURCES), promisedCents, arrivedCents: one([0, promisedCents, promisedCents / 2]), arrives: yes(0.4) ? day(-20, 200) : null, covers: yes(0.2) ? "The band" : null, coversCostId: costs.length && yes(0.3) ? one(costs).id : null,
      sortOrder: i, createdAt: now - 20 * DAY, updatedAt: now - 20 * DAY, more: null,
    };
  });

  const tables: TableRow[] = Array.from({ length: yes() ? int(1, 4) : 0 }, (_, i) => ({
    id: `${workspaceId}~t${i + 1}`, workspaceId, number: i + 1, name: `Table ${i + 1}`, shape: one(["round", "long"]), places: int(4, 10), x: R(), y: R(), oneSide: yes(0.2), createdAt: now, updatedAt: now, more: null,
  }));
  const seats: SeatRow[] = [];
  const sit = (personId: string) => {
    const free = tables.filter((t) => seats.filter((s) => s.tableId === t.id).length < t.places);
    if (free.length) { const t = one(free); seats.push({ workspaceId, personId, tableId: t.id, position: seats.filter((s) => s.tableId === t.id).length }); }
  };
  if (tables.length) { sit("couple-1"); sit("couple-2"); for (const g of guests) if (g.rsvp !== "not_attending" && households.find((h) => h.id === g.householdId)!.invitedTo === "day" && yes(0.6)) sit(g.id); }
  const rules: RuleRow[] = guests.length > 2 && yes(0.3) ? [{ id: "wr-1", workspaceId, kind: one(["apart", "together"]), guestA: guests[0]!.id, guestB: guests.at(-1)!.id, createdAt: now }] : [];

  const settings: SettingsRow | null = yes(0.1) ? null : {
    workspaceId, currency: "EUR", mealsOn: yes(), dinnerPlaces: yes(0.3) ? 80 : null, replyBy: yes() ? day(10, 100) : null, venue: yes() ? "The Orchard" : null, place: yes() ? "Kilkenny" : null, ceremonyTime: yes() ? "2pm" : null, eveningTime: yes(0.3) ? "7.30pm" : null,
    budgetCents: yes(0.6) ? int(5, 40) * 100_000 : null, updatedAt: now, seatingRevision: 3, seatingBy: "mara", more: null, revision: 5, recentSaves: null,
  };
  return { settings, households, guests, costs, payments, quotes, sources, tables, seats, rules };
}
