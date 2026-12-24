import type { Cost, Payment, Quote } from "@/lib/wedding/suite-demo";

/**
 * Wedding tools: one save path for Money (19 Dec 2026).
 *
 * Like Guests, the Money screen changes its data in place and keeps an Undo.
 * `diffMoney` says what moved between two versions as a short list of
 * operations, so a change and its Undo save the same way. Amounts travel in
 * whole units as the screen shows them; the server stores integer cents.
 * Ids are made on the device: `wc-` costs, `wp-` payments, `wq-` quotes and
 * `ws-` sources, each followed by a random UUID. What is left of a price is a
 * payment the new Money makes by itself, named after its cost: `wc-<uuid>-s0`.
 */

export type MoneySource = Readonly<{
  id: string; name: string; promised: number; arrived: number; arrives: string | null; covers: string | null; coversCost?: string | null;
}>;
export type MoneyState = Readonly<{ budget: number | null; costs: readonly Cost[]; sources: readonly MoneySource[] }>;

export type CostRow = Omit<Cost, "payments" | "quotes"> & Readonly<{ sortOrder: number }>;
export type PaymentRow = Payment & Readonly<{ sortOrder: number }>;

export type MoneyOp =
  | Readonly<{ kind: "budget"; amount: number | null }>
  | Readonly<{ kind: "putCost"; cost: CostRow }>
  | Readonly<{ kind: "deleteCost"; id: string }>
  | Readonly<{ kind: "putPayment"; costId: string; payment: PaymentRow }>
  | Readonly<{ kind: "deletePayment"; id: string }>
  | Readonly<{ kind: "putQuote"; costId: string; quote: Quote }>
  | Readonly<{ kind: "deleteQuote"; id: string }>
  | Readonly<{ kind: "putSource"; source: MoneySource & { sortOrder: number } }>
  | Readonly<{ kind: "deleteSource"; id: string }>;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const MONEY_ID = { cost: new RegExp(`^wc-${UUID}$`), payment: new RegExp(`^(?:wp-${UUID}|wc-${UUID}-s\\d{1,4})$`), quote: new RegExp(`^wq-${UUID}$`), source: new RegExp(`^ws-${UUID}$`) } as const;
export const MAX_MONEY_OPS = 400;
export const newMoneyId = (kind: "wc" | "wp" | "wq" | "ws"): string => `${kind}-${crypto.randomUUID()}`;

function costRow(cost: Cost, sortOrder: number): CostRow {
  const row: Record<string, unknown> = { ...cost, sortOrder };
  delete row.payments;
  delete row.quotes;
  return row as CostRow;
}
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function diffMoney(before: MoneyState, after: MoneyState): MoneyOp[] {
  const ops: MoneyOp[] = [];
  const later: MoneyOp[] = [];
  if (before.budget !== after.budget) ops.push({ kind: "budget", amount: after.budget });
  const oldCosts = new Map(before.costs.map((c, i) => [c.id, { c, i }]));
  const newIds = new Set(after.costs.map((c) => c.id));
  after.costs.forEach((cost, i) => {
    const old = oldCosts.get(cost.id);
    if (old?.c === cost && old.i === i) return;
    if (!old || !same(costRow(old.c, old.i), costRow(cost, i))) ops.push({ kind: "putCost", cost: costRow(cost, i) });
    const oldPayments = new Map((old?.c.payments ?? []).map((p, k) => [p.id, { ...p, sortOrder: k }]));
    const paymentIds = new Set(cost.payments.map((p) => p.id));
    cost.payments.forEach((p, k) => {
      const row = { ...p, sortOrder: k };
      if (!same(oldPayments.get(p.id), row)) ops.push({ kind: "putPayment", costId: cost.id, payment: row });
    });
    for (const p of old?.c.payments ?? []) if (!paymentIds.has(p.id)) later.push({ kind: "deletePayment", id: p.id });
    const oldQuotes = new Map((old?.c.quotes ?? []).map((q) => [q.id, q]));
    const quoteIds = new Set(cost.quotes.map((q) => q.id));
    for (const q of cost.quotes) if (!same(oldQuotes.get(q.id), q)) ops.push({ kind: "putQuote", costId: cost.id, quote: q });
    for (const q of old?.c.quotes ?? []) if (!quoteIds.has(q.id)) later.push({ kind: "deleteQuote", id: q.id });
  });
  for (const c of before.costs) if (!newIds.has(c.id)) later.push({ kind: "deleteCost", id: c.id });
  const oldSources = new Map(before.sources.map((s, i) => [s.id, { ...s, sortOrder: i }]));
  const sourceIds = new Set(after.sources.map((s) => s.id));
  after.sources.forEach((s, i) => {
    const row = { ...s, sortOrder: i };
    if (!same(oldSources.get(s.id), row)) ops.push({ kind: "putSource", source: row });
  });
  for (const s of before.sources) if (!sourceIds.has(s.id)) later.push({ kind: "deleteSource", id: s.id });
  return [...ops, ...later];
}
