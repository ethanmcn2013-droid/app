import "server-only";

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/server/db";
import { weddingCosts, weddingPayments, weddingQuotes, weddingSettings, weddingSources } from "@/server/db/schema";
import { cleanEmail, cleanText } from "@/lib/wedding/guests";
import { MAX_MONEY_OPS, MONEY_ID, type MoneyOp, type MoneySource, type MoneyState } from "@/lib/wedding/money-sync";
import type { Cost, CostState, Payment, Quote } from "@/lib/wedding/suite-demo";
import { GuestListError } from "@/server/wedding/guests";

/**
 * Wedding tools: Money, persisted (19 Dec 2026). Budget lines (a set-aside
 * is an ordinary line), the supplier details behind a line, its payments
 * and quotes, and who is paying. Integer cents in storage, whole units on
 * screen. Every statement carries the proven Project id.
 */

type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;
type Context = Readonly<{ workspaceId: string; memberIds: ReadonlySet<string> }>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const STATES: readonly CostState[] = ["estimate", "booked", "set_aside"];
const MAX_CENTS = 100_000_000_000;
const nowSeconds = () => Math.floor(Date.now() / 1000);
const toUnits = (cents: number): number => cents / 100;

function cents(amount: unknown): number {
  if (typeof amount !== "number" || !Number.isFinite(amount) || amount < 0) throw new GuestListError("invalid", "That amount doesn’t look right.");
  const value = Math.round(amount * 100);
  if (value > MAX_CENTS) throw new GuestListError("invalid", "That amount is too large.");
  return value;
}
const date = (value: unknown): string | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !ISO_DATE.test(value)) throw new GuestListError("invalid", "That date doesn’t look right.");
  return value;
};
const member = (ctx: Context, value: unknown): string | null => {
  if (value === null || value === undefined) return null;
  if (typeof value !== "string" || !ctx.memberIds.has(value)) throw new GuestListError("invalid", "Only someone planning this wedding can be named here.");
  return value;
};
function id(kind: keyof typeof MONEY_ID, value: unknown): string {
  if (typeof value !== "string" || !MONEY_ID[kind].test(value)) throw new GuestListError("invalid", "That change couldn’t be read.");
  return value;
}

export async function readMoneyWith(ex: Executor, workspaceId: string): Promise<MoneyState> {
  const [settings, costRows, paymentRows, quoteRows, sourceRows] = await Promise.all([
    ex.select({ budgetCents: weddingSettings.budgetCents }).from(weddingSettings).where(eq(weddingSettings.workspaceId, workspaceId)).limit(1),
    ex.select().from(weddingCosts).where(eq(weddingCosts.workspaceId, workspaceId)).orderBy(asc(weddingCosts.sortOrder), asc(weddingCosts.createdAt), asc(weddingCosts.id)),
    ex.select().from(weddingPayments).where(eq(weddingPayments.workspaceId, workspaceId)).orderBy(asc(weddingPayments.sortOrder), asc(weddingPayments.createdAt), asc(weddingPayments.id)),
    ex.select().from(weddingQuotes).where(eq(weddingQuotes.workspaceId, workspaceId)).orderBy(asc(weddingQuotes.createdAt), asc(weddingQuotes.id)),
    ex.select().from(weddingSources).where(eq(weddingSources.workspaceId, workspaceId)).orderBy(asc(weddingSources.sortOrder), asc(weddingSources.createdAt), asc(weddingSources.id)),
  ]);
  const payments = new Map<string, Payment[]>();
  for (const p of paymentRows) {
    // Paid without ever having had a day: the day it was paid. Neither lined up for a day nor paid: what is left of a price, as the new Money keeps it. This screen has a day for every payment, and says by itself how much of a price has none.
    if (!p.due && !p.paid) continue;
    payments.set(p.costId, [...(payments.get(p.costId) ?? []), { id: p.id, label: p.label, amount: toUnits(p.amountCents), due: p.due ?? p.paid ?? "", paid: p.paid, recordedBy: p.recordedBy }]);
  }
  const quotes = new Map<string, Quote[]>();
  for (const q of quoteRows) quotes.set(q.costId, [...(quotes.get(q.costId) ?? []), { id: q.id, supplier: q.supplier, amount: toUnits(q.amountCents), note: q.note ?? "" }]);
  const costs: Cost[] = costRows.map((c) => ({
    id: c.id, name: c.name, category: c.category as Cost["category"], state: (STATES as readonly string[]).includes(c.state) ? c.state as CostState : "estimate",
    amount: toUnits(c.amountCents), supplier: c.supplier, phone: c.phone, email: c.email, lookingAfter: c.lookingAfter, hours: c.hours, note: c.note,
    payments: payments.get(c.id) ?? [], quotes: quotes.get(c.id) ?? [],
    perPerson: c.perAdultCents !== null && c.perChildCents !== null ? { adult: toUnits(c.perAdultCents), child: toUnits(c.perChildCents) } : null,
  }));
  const sources: MoneySource[] = sourceRows.map((s) => ({
    id: s.id, name: s.name, promised: toUnits(s.promisedCents), arrived: toUnits(s.arrivedCents), arrives: s.arrives, covers: s.covers, coversCost: s.coversCostId,
  }));
  const budget = settings[0]?.budgetCents;
  return { budget: budget === null || budget === undefined ? null : toUnits(budget), costs, sources };
}

export async function loadMoney(workspaceId: string): Promise<MoneyState> {
  return readMoneyWith(db, workspaceId);
}

/** Updates a row this Project owns, or inserts it; an id another Project owns fails on its primary key. */
async function put(ex: Executor, table: typeof weddingCosts | typeof weddingPayments | typeof weddingQuotes | typeof weddingSources, rowId: string, ws: string, values: Record<string, unknown>) {
  const set = { ...values };
  delete set.createdAt;
  const done = await ex.update(table).set(set).where(and(eq(table.id, rowId), eq(table.workspaceId, ws))).returning({ id: table.id });
  if (done.length === 0) await ex.insert(table).values({ id: rowId, workspaceId: ws, ...values } as never);
}

async function ownedCost(ex: Executor, ws: string, costId: string): Promise<void> {
  const [row] = await ex.select({ id: weddingCosts.id }).from(weddingCosts).where(and(eq(weddingCosts.id, costId), eq(weddingCosts.workspaceId, ws))).limit(1);
  if (!row) throw new GuestListError("not-found", "That cost isn’t in this budget.");
}

async function ownedChild(ex: Executor, table: typeof weddingPayments | typeof weddingQuotes, ws: string, rowId: string, costId: string): Promise<void> {
  // A payment or quote never moves to another cost: its id must be new or already on this cost.
  const [row] = await ex.select({ costId: table.costId }).from(table).where(and(eq(table.id, rowId), eq(table.workspaceId, ws))).limit(1);
  if (row && row.costId !== costId) throw new GuestListError("invalid", "That change couldn’t be read.");
}

export async function applyMoneyOpsWith(ex: Executor, ctx: Context, ops: readonly MoneyOp[]): Promise<{ applied: number }> {
  if (!Array.isArray(ops) || ops.length === 0) return { applied: 0 };
  if (ops.length > MAX_MONEY_OPS) throw new GuestListError("invalid", "That was too many changes at once.");
  const ws = ctx.workspaceId;
  const now = nowSeconds();
  for (const op of ops) {
    switch (op?.kind) {
      case "budget": {
        const budgetCents = op.amount === null ? null : cents(op.amount);
        await ex.insert(weddingSettings).values({ workspaceId: ws, budgetCents, updatedAt: now })
          .onConflictDoUpdate({ target: weddingSettings.workspaceId, set: { budgetCents, updatedAt: now } });
        break;
      }
      case "putCost": {
        const c = op.cost;
        const costId = id("cost", c?.id);
        const name = cleanText(c.name, 120);
        if (!name) throw new GuestListError("invalid", "A cost needs a name.");
        const email = cleanEmail(c.email ?? null);
        if (email === "invalid") throw new GuestListError("invalid", "That email address doesn’t look right.");
        if (!(STATES as readonly string[]).includes(c.state)) throw new GuestListError("invalid", "That change couldn’t be read.");
        await put(ex, weddingCosts, costId, ws, {
          name, category: cleanText(c.category, 60) ?? "Ceremony and extras", state: c.state, amountCents: cents(c.amount),
          supplier: cleanText(c.supplier, 120), phone: cleanText(c.phone, 40), email, lookingAfter: member(ctx, c.lookingAfter),
          hours: cleanText(c.hours, 40), note: cleanText(c.note, 1000),
          perAdultCents: c.perPerson ? cents(c.perPerson.adult) : null, perChildCents: c.perPerson ? cents(c.perPerson.child) : null,
          sortOrder: Number.isInteger(c.sortOrder) ? Math.max(0, Math.min(c.sortOrder, 10_000)) : 0, createdAt: now, updatedAt: now,
        });
        break;
      }
      case "deleteCost": {
        const costId = id("cost", op.id);
        const done = await ex.delete(weddingCosts).where(and(eq(weddingCosts.id, costId), eq(weddingCosts.workspaceId, ws))).returning({ id: weddingCosts.id });
        if (done.length === 0) throw new GuestListError("not-found", "That cost isn’t in this budget.");
        await ex.delete(weddingPayments).where(and(eq(weddingPayments.costId, costId), eq(weddingPayments.workspaceId, ws)));
        await ex.delete(weddingQuotes).where(and(eq(weddingQuotes.costId, costId), eq(weddingQuotes.workspaceId, ws)));
        await ex.update(weddingSources).set({ coversCostId: null }).where(and(eq(weddingSources.coversCostId, costId), eq(weddingSources.workspaceId, ws)));
        break;
      }
      case "putPayment": {
        const costId = id("cost", op.costId);
        const p = op.payment;
        const paymentId = id("payment", p?.id);
        await ownedCost(ex, ws, costId);
        await ownedChild(ex, weddingPayments, ws, paymentId, costId);
        const label = cleanText(p.label, 60);
        if (!label) throw new GuestListError("invalid", "A payment needs a name.");
        await put(ex, weddingPayments, paymentId, ws, {
          costId, label, amountCents: cents(p.amount), due: date(p.due), paid: date(p.paid), recordedBy: member(ctx, p.recordedBy),
          sortOrder: Number.isInteger(p.sortOrder) ? Math.max(0, Math.min(p.sortOrder, 1000)) : 0, createdAt: now, updatedAt: now,
        });
        break;
      }
      case "deletePayment": {
        const paymentId = id("payment", op.id);
        const done = await ex.delete(weddingPayments).where(and(eq(weddingPayments.id, paymentId), eq(weddingPayments.workspaceId, ws))).returning({ id: weddingPayments.id });
        if (done.length === 0) throw new GuestListError("not-found", "That payment isn’t in this budget.");
        break;
      }
      case "putQuote": {
        const costId = id("cost", op.costId);
        const q = op.quote;
        const quoteId = id("quote", q?.id);
        await ownedCost(ex, ws, costId);
        await ownedChild(ex, weddingQuotes, ws, quoteId, costId);
        const supplier = cleanText(q.supplier, 120);
        if (!supplier) throw new GuestListError("invalid", "A quote needs a supplier.");
        await put(ex, weddingQuotes, quoteId, ws, { costId, supplier, amountCents: cents(q.amount), note: cleanText(q.note, 500), createdAt: now });
        break;
      }
      case "deleteQuote": {
        const quoteId = id("quote", op.id);
        await ex.delete(weddingQuotes).where(and(eq(weddingQuotes.id, quoteId), eq(weddingQuotes.workspaceId, ws)));
        break;
      }
      case "putSource": {
        const s = op.source;
        const sourceId = id("source", s?.id);
        const name = cleanText(s.name, 120);
        if (!name) throw new GuestListError("invalid", "Say who the money is from.");
        const coversCostId = s.coversCost ? id("cost", s.coversCost) : null;
        if (coversCostId) await ownedCost(ex, ws, coversCostId);
        await put(ex, weddingSources, sourceId, ws, {
          name, promisedCents: cents(s.promised), arrivedCents: cents(s.arrived), arrives: date(s.arrives), covers: cleanText(s.covers, 120), coversCostId,
          sortOrder: Number.isInteger(s.sortOrder) ? Math.max(0, Math.min(s.sortOrder, 1000)) : 0, createdAt: now, updatedAt: now,
        });
        break;
      }
      case "deleteSource": {
        const sourceId = id("source", op.id);
        await ex.delete(weddingSources).where(and(eq(weddingSources.id, sourceId), eq(weddingSources.workspaceId, ws)));
        break;
      }
      default:
        throw new GuestListError("invalid", "That change couldn’t be read.");
    }
  }
  return { applied: ops.length };
}

/** Unpaid payments with a due date, soonest first: what Home and reminders read. */
export async function readUpcomingPaymentsWith(ex: Executor, workspaceIds: readonly string[], limit = 3) {
  if (!workspaceIds.length) return [];
  const rows = await ex
    .select({ workspaceId: weddingPayments.workspaceId, label: weddingPayments.label, amountCents: weddingPayments.amountCents, due: weddingPayments.due, paid: weddingPayments.paid, cost: weddingCosts.name, supplier: weddingCosts.supplier })
    .from(weddingPayments)
    .innerJoin(weddingCosts, and(eq(weddingCosts.id, weddingPayments.costId), eq(weddingCosts.workspaceId, weddingPayments.workspaceId)))
    .where(inArray(weddingPayments.workspaceId, [...workspaceIds]));
  return rows.filter((r) => r.due && !r.paid).sort((a, b) => (a.due ?? "").localeCompare(b.due ?? "")).slice(0, limit);
}
