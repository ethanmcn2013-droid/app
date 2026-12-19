import type { Money } from "./wedding-context";
import { COUPLE_SIZE, PARTNERS, daysBetween, dinnerCount, eur as euro, longDate, type Cost, type PartnerId, type Payment } from "@/lib/wedding/suite-demo";
import m from "./money.module.css";

/**
 * Money, the one calculation every figure on the page comes from (design
 * pass, 14 Dec 2026). Pure helpers; nothing here reads the clock.
 */

export type Source = Readonly<{
  id: string; name: string; promised: number; arrived: number; arrives: string | null; covers: string | null;
  /** The id of the one cost this money is for, when it is for one thing. */
  coversCost?: string | null;
}>;
export type MoneyData = Readonly<{ budget: number | null; costs: readonly Cost[]; sources: readonly Source[] }>;
/** One payment with the cost it belongs to. */
export type Due = Readonly<{ payment: Payment; cost: Cost }>;

/** Money kept back for the things nobody plans for. One wording wherever it is a label. */
export const SET_ASIDE_LABEL = "Held back for surprises";
/** What that means, said once in the row and once in its panel, never left to a tooltip. */
export const SET_ASIDE_ABOUT = "A buffer for things nobody quoted for. It counts towards your budget.";

export const CATEGORIES: readonly Cost["category"][] = ["Venue and food", "Photos and music", "Look and feel", "Ceremony and extras", "Just in case"];

export const otherPartner = (partner: PartnerId): PartnerId => (partner === "mara" ? "finn" : "mara");
export const partnerName = (partner: PartnerId): string => PARTNERS[partner].name;

export const paidOf = (cost: Cost): number => cost.payments.reduce((total, p) => (p.paid ? total + p.amount : total), 0);
export const scheduledOf = (cost: Cost): number => cost.payments.reduce((total, p) => total + p.amount, 0);
/** Paid is never set by hand: it is booked, with every payment recorded and nothing left. */
export const isPaid = (cost: Cost): boolean =>
  cost.state === "booked" && cost.payments.length > 0 && cost.payments.every((p) => p.paid) && paidOf(cost) >= cost.amount;
export const nextPayment = (cost: Cost): Payment | null =>
  cost.payments.filter((p) => !p.paid).sort((a, b) => a.due.localeCompare(b.due))[0] ?? null;

export type Totals = Readonly<{
  planned: number; paid: number; bookedLeft: number; estimates: number; aside: number;
  estimateCount: number; budget: number | null; under: number; over: number; mostlyEstimates: boolean;
}>;

export function totals(data: MoneyData): Totals {
  let paid = 0, bookedLeft = 0, estimates = 0, aside = 0, estimateCount = 0;
  for (const cost of data.costs) {
    if (cost.state === "estimate") { estimates += cost.amount; estimateCount += 1; }
    else if (cost.state === "set_aside") aside += cost.amount;
    else {
      const p = Math.min(paidOf(cost), cost.amount);
      paid += p;
      bookedLeft += cost.amount - p;
    }
  }
  const planned = paid + bookedLeft + estimates + aside;
  const gap = data.budget === null ? 0 : data.budget - planned;
  return {
    planned, paid, bookedLeft, estimates, aside, estimateCount, budget: data.budget,
    under: Math.max(0, gap), over: Math.max(0, -gap), mostlyEstimates: planned > 0 && estimates > planned / 2,
  };
}

const flat = (costs: readonly Cost[]): Due[] => costs.flatMap((cost) => cost.payments.map((payment) => ({ payment, cost })));
/** Everything still owed, soonest first. */
export const owedList = (costs: readonly Cost[]): Due[] =>
  flat(costs).filter((d) => !d.payment.paid).sort((a, b) => a.payment.due.localeCompare(b.payment.due));
/** What is owed in date order, with the named paid ones left where they were. */
export const dueList = (costs: readonly Cost[], keep: readonly string[]): Due[] =>
  flat(costs).filter((d) => !d.payment.paid || keep.includes(d.payment.id)).sort((a, b) => a.payment.due.localeCompare(b.payment.due));
/** Everything recorded as paid, newest first. */
export const paidList = (costs: readonly Cost[]): Due[] =>
  flat(costs).filter((d) => d.payment.paid).sort((a, b) => (b.payment.paid ?? "").localeCompare(a.payment.paid ?? ""));

/** One date style everywhere in Money: "24 July", with the year only when it is not this year's. */
export const dayWords = (iso: string, ref: string): string =>
  (iso.slice(0, 4) === ref.slice(0, 4) ? longDate(iso) : `${longDate(iso)} ${iso.slice(0, 4)}`);

/** "8 days late", "today", "tomorrow", "in 8 days", or nothing when it is far off. */
export function relativeDay(today: string, due: string): string | null {
  const days = daysBetween(today, due);
  if (days < 0) return days === -1 ? "1 day late" : `${-days} days late`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return days <= 30 ? `in ${days} days` : null;
}

const MONTH = new Intl.DateTimeFormat("en-IE", { month: "long", timeZone: "UTC" });
const MONTH_YEAR = new Intl.DateTimeFormat("en-IE", { month: "long", year: "numeric", timeZone: "UTC" });
/** "July", or "January 2027" when it is not this year. */
export const monthLabel = (iso: string, today: string): string =>
  (iso.slice(0, 4) === today.slice(0, 4) ? MONTH : MONTH_YEAR).format(new Date(`${iso.slice(0, 7)}-01T00:00:00Z`));

export type Shortfall = Readonly<{ on: string; short: number; next: Readonly<{ amount: number; on: string }> | null }>;

/**
 * Walks the dated payments against the money that has arrived. Returns the
 * first day the couple would run short, and the next money due in after it.
 */
export function shortfall(data: MoneyData, today: string): Shortfall | null {
  if (!data.sources.length) return null;
  let balance = data.sources.reduce((t, s) => t + s.arrived, 0) - data.costs.reduce((t, c) => t + paidOf(c), 0);
  const events = [
    ...data.sources.filter((s) => s.arrives && s.promised > s.arrived).map((s) => ({ on: s.arrives as string, delta: s.promised - s.arrived })),
    ...owedList(data.costs).map((d) => ({ on: d.payment.due < today ? today : d.payment.due, delta: -d.payment.amount })),
  ].sort((a, b) => a.on.localeCompare(b.on) || b.delta - a.delta);
  for (const [index, event] of events.entries()) {
    balance += event.delta;
    if (event.delta < 0 && balance < 0) {
      const next = events.slice(index + 1).find((e) => e.delta > 0);
      return { on: event.on, short: -balance, next: next ? { amount: next.delta, on: next.on } : null };
    }
  }
  return null;
}

// ── Is the money there? ─────────────────────────────────────────────────

/** "Finn’s parents’" or "Aunt Mary’s". */
export const possessive = (name: string): string => (/s$/i.test(name) ? `${name}’` : `${name}’s`);
/** "Finn’s parents are", "Aunt Mary is". */
export const nameIs = (name: string): string => `${name} ${/s$/i.test(name) || / and /i.test(name) ? "are" : "is"}`;

/** The couple's own money: set aside, not promised by anyone, and never a reader of the one-page statement. */
export const isOwnMoney = (source: Source): boolean => source.id === "savings" || /^our\b/i.test(source.name);

export const arrivedTotal = (data: MoneyData): number => data.sources.reduce((t, s) => t + s.arrived, 0);
export const paidTotal = (data: MoneyData): number => data.costs.reduce((t, c) => t + paidOf(c), 0);

export type InHand = Readonly<{
  /** Money in the account that has not been paid out. */
  amount: number;
  /** True when it covers every payment that has a date. */
  covered: boolean;
  /** The whole thing as one plain sentence or two. */
  text: string;
  /** The same for the line under the headline, in full and as the few words a phone has room for. When the money is short, both are the full sentence. */
  line: string;
  brief: string;
}>;

/**
 * What has arrived, less what has been paid, set against the dated payments
 * in order. Money that is only promised is never counted as there. The tool
 * says "You have"; the page the couple sends to a parent says "We have".
 * With `nameWho` off it is a contributor's own page: it never names whose
 * money is still to come, and nothing on it is said to be due.
 */
export function inHand(eur: Money, data: MoneyData, today: string, voice: "You" | "We" = "You", nameWho = true): InHand | null {
  if (!data.sources.length) return null;
  const amount = arrivedTotal(data) - paidTotal(data);
  const owed = owedList(data.costs);
  const have = `${voice} have ${eur(Math.max(0, amount))} in the account`;
  const sum = eur(Math.max(0, amount));
  // Kept short so the header stays on one line and the tabs line up with the other tools.
  const mine = `${sum} in hand`;
  const brief = `${sum} in hand`;
  if (!owed.length) return { amount, covered: true, text: `${have}, and nothing with a date is left to pay.`, line: `${mine}, with nothing left to pay`, brief };
  let running = 0;
  for (const due of owed) {
    running += due.payment.amount;
    if (running <= amount) continue;
    const on = due.payment.due < today ? today : due.payment.due;
    const day = on === today ? "today" : dayWords(on, today);
    const waiting = data.sources.filter((s) => s.promised > s.arrived).sort((a, b) => (a.arrives ?? "9").localeCompare(b.arrives ?? "9"));
    const source = waiting.find((s) => s.coversCost === due.cost.id) ?? waiting[0];
    const why = source && nameWho ? `: ${possessive(source.name)} ${eur(source.promised - source.arrived)} has not arrived yet.` : ".";
    const text = `${have}. That is ${eur(running - amount)} short for ${day}${why}`;
    return { amount, covered: false, text, line: text, brief: text };
  }
  const last = owed[owed.length - 1]!.payment.due;
  return {
    amount, covered: true,
    line: owed.length === 1 ? `${mine}, enough for the one payment left, on ${dayWords(last, today)}` : `${mine}, enough for every payment to ${dayWords(last, today)}`,
    brief,
    text: owed.length === 1
      ? `${have}, enough for the one payment ${nameWho ? "still due" : "left"}, on ${dayWords(last, today)}.`
      : `${have}, enough for every payment ${nameWho ? "due " : ""}up to ${dayWords(last, today)}.`,
  };
}

/** How far the paying has got: "€6,030 of €20,000 paid. 3 of 9 suppliers paid in full." */
export function paidLine(eur: Money, data: MoneyData): Readonly<{ paid: number; of: number; settled: number; suppliers: number; text: string }> {
  const t = totals(data);
  const booked = data.costs.filter((c) => c.state === "booked");
  const settled = booked.filter(isPaid).length;
  const of = t.budget ?? t.planned;
  const second = booked.length ? ` ${settled} of ${booked.length} ${booked.length === 1 ? "supplier" : "suppliers"} paid in full.` : "";
  return { paid: t.paid, of, settled, suppliers: booked.length, text: `${eur(t.paid)} of ${eur(of)} paid.${second}` };
}

/** The headline says "about" when the estimates could swallow the margin, or are most of the plan. */
export const headlineIsAbout = (t: Totals): boolean => t.mostlyEstimates || (t.estimates > 0 && t.estimates > (t.over || t.under));

/** Whoever has said they will pay for this one cost. */
export const coveringSource = (data: MoneyData, costId: string): Source | null => data.sources.find((s) => s.coversCost === costId) ?? null;

/**
 * How a price sits against what was offered for it. `it` is "this" on a quote and "it" in a sentence about the cost.
 * A quote card stands on its own, so there the giver is named; after a sentence that names them, "Their" is enough.
 */
export function againstOffer(eur: Money, price: number, offered: number, it: "this" | "it" = "this", giver?: string): string {
  const whose = giver ? possessive(giver) : "Their";
  if (price > offered) return `${eur(price - offered)} more than ${giver ?? "they"} offered`;
  if (price === offered) return `${whose} ${eur(offered)} covers ${it} exactly`;
  return `${whose} ${eur(offered)} covers ${it}, with ${eur(offered - price)} left over`;
}

/** Payments that share who they go to and how much, so each needs its date to be told apart. */
export function sameToAndAmount(costs: readonly Cost[]): ReadonlySet<string> {
  const groups = new Map<string, string[]>();
  for (const cost of costs) {
    for (const p of cost.payments) {
      const key = `${cost.supplier ?? cost.name}|${p.amount}`;
      groups.set(key, [...(groups.get(key) ?? []), p.id]);
    }
  }
  return new Set([...groups.values()].filter((ids) => ids.length > 1).flat());
}

/** What a payment just marked as paid means: the supplier is settled, or what comes next. `after` is the data with it paid. */
export function paidMeaning(eur: Money, after: MoneyData, costId: string, today: string): string {
  const owed = owedList(after.costs);
  if (!owed.length) return "Everything is paid.";
  const cost = after.costs.find((c) => c.id === costId);
  if (cost && isPaid(cost)) return `${cost.supplier ?? cost.name} is paid in full.`;
  const next = owed[0]!;
  return `Next is ${eur(next.payment.amount)} to ${next.cost.supplier ?? next.cost.name} on ${dayWords(next.payment.due, today)}.`;
}

/** The sample's older words for a payment, said the way the tool says them now. */
export const paymentLabel = (label: string): string => (label === "Balance" ? "Last payment" : label === "Instalment" ? "Part payment" : label);

/** A tick in a circle. With `draw` the circle and the tick are drawn in once, when a payment has just been marked. */
export function PaidTick({ size = 16, draw = false }: { size?: number; draw?: boolean }) {
  return (
    <svg className={draw ? `${m.tick} ${m.tickDraw}` : m.tick} width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="6.25" pathLength={1} />
      <path d="M5.2 8.3l1.9 1.9 3.8-4.1" pathLength={1} />
    </svg>
  );
}

/** "20,000" or "€2 200" to 20000. Cents are dropped; the tool works in whole euro. */
export function parseAmount(text: string): number {
  const digits = text.replace(/\s/g, "").replace(/[.,]\d{1,2}$/, "").replace(/\D/g, "");
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

/** "2,200" for an input that sits beside its own currency sign. */
/** Digits only, which read the same in euro and pound. */
export const plainAmount = (amount: number): string => euro(amount).replace(/[^\d.,]/g, "");
export const CURRENCY_SIGN = euro(0).replace(/[\d.,\s]/g, "") || "€";

const WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
export const countWord = (count: number): string => WORDS[count] ?? String(count);

// ── Dinner follows the guest list ───────────────────────────────────────

/** Heads for dinner, the couple counted among the adults. */
export type DinnerHeads = Readonly<{ adultsSoFar: number; childrenSoFar: number; adultsAtMost: number; childrenAtMost: number }>;

export function dinnerHeads(households: Parameters<typeof dinnerCount>[0]): DinnerHeads {
  const count = dinnerCount(households);
  return {
    adultsSoFar: count.adultsComing + COUPLE_SIZE, childrenSoFar: count.childrenComing,
    adultsAtMost: count.adultsAtMost + COUPLE_SIZE, childrenAtMost: count.childrenAtMost,
  };
}

export const perPersonSum = (price: NonNullable<Cost["perPerson"]>, adults: number, children: number): number =>
  price.adult * adults + price.child * children;

/** A per-person estimate is never typed in: it is the guest list at its fullest, times the price. */
export const withLiveDinner = (data: MoneyData, heads: DinnerHeads): MoneyData => ({
  ...data,
  costs: data.costs.map((c) => (c.perPerson && c.state === "estimate" ? { ...c, amount: perPersonSum(c.perPerson, heads.adultsAtMost, heads.childrenAtMost) } : c)),
});

/** "27 adults and 3 children", "1 adult". */
export function headsWords(adults: number, children: number): string {
  const grown = `${adults} ${adults === 1 ? "adult" : "adults"}`;
  return children ? `${grown} and ${children} ${children === 1 ? "child" : "children"}` : grown;
}

// ── Focus: an action that removes its own control hands focus on ────────

/** After the next paint, focus the first of these `data-money-focus` keys that is on the page. */
export function focusSoon(...keys: string[]): void {
  requestAnimationFrame(() => {
    for (const key of keys) {
      // The first one on show: a phone and a laptop keep "Add a cost" in different places.
      const node = [...document.querySelectorAll<HTMLElement>(`[data-money-focus="${key}"]`)].find((el) => el.getClientRects().length > 0);
      if (node) { node.focus(); return; }
    }
  });
}

/** After the next paint, bring one control into view and focus it. */
export function focusInView(key: string): void {
  requestAnimationFrame(() => {
    const node = document.querySelector<HTMLElement>(`[data-money-focus="${key}"]`);
    if (!node) return;
    node.scrollIntoView({ block: "center" });
    node.focus({ preventScroll: true });
  });
}

/** `base`, or `base-2`, `base-3`: an id nothing in `taken` has, also after an Undo has removed one. */
export function freshId(base: string, taken: readonly Readonly<{ id: string }>[]): string {
  const used = new Set(taken.map((item) => item.id));
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

/**
 * The inverse of one edit to a cost. It puts back only what that edit changed
 * and removes only the dates and quotes it added, so anything done since stays.
 * A note written on a quote goes back to what it was.
 * Undoing a booking also drops its payment dates: an estimate has none.
 */
export function revertCost(before: Cost, after: Cost): (current: Cost) => Cost {
  const addedIds = (was: readonly Readonly<{ id: string }>[], now: readonly Readonly<{ id: string }>[]): Set<string> =>
    new Set(now.filter((item) => !was.some((w) => w.id === item.id)).map((item) => item.id));
  const newDates = addedIds(before.payments, after.payments);
  const newQuotes = addedIds(before.quotes, after.quotes);
  const unbook = before.state !== "booked" && after.state === "booked";
  return (current) => ({
    ...current,
    name: after.name !== before.name ? before.name : current.name,
    category: after.category !== before.category ? before.category : current.category,
    state: after.state !== before.state ? before.state : current.state,
    amount: after.amount !== before.amount ? before.amount : current.amount,
    supplier: after.supplier !== before.supplier ? before.supplier : current.supplier,
    phone: after.phone !== before.phone ? before.phone : current.phone,
    email: after.email !== before.email ? before.email : current.email,
    lookingAfter: after.lookingAfter !== before.lookingAfter ? before.lookingAfter : current.lookingAfter,
    hours: after.hours !== before.hours ? before.hours : current.hours,
    note: after.note !== before.note ? before.note : current.note,
    payments: unbook ? before.payments : current.payments.filter((p) => !newDates.has(p.id)),
    quotes: current.quotes.filter((q) => !newQuotes.has(q.id)).map((q) => {
      const was = before.quotes.find((x) => x.id === q.id);
      const now = after.quotes.find((x) => x.id === q.id);
      return was && now && was.note !== now.note ? { ...q, note: was.note } : q;
    }),
  });
}

/** Milliseconds for telling a double click from a decision. Only ever called from an event handler. */
export const pressTime = (): number => performance.now();
