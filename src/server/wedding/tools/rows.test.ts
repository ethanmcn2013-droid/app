import assert from "node:assert/strict";
import { before, test } from "node:test";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { coupleOf } from "@/lib/wedding/couple";
import { olderRows } from "./older.testkit";
import { moneyIn } from "./engine";
import { alike, asTyped, changed, diff, apply, M, mended, moneyFor, settle, wrong } from "./rules";
import { NO_ROWS, toRows, toWedding, type CostRow, type GuestRow, type HouseholdRow, type PaymentRow, type RowContext, type SeatRow, type SettingsRow, type SourceRow, type TableRow, type WeddingRows } from "./rows";

/**
 * A wedding goes into its rows and comes out as it was: the demo's seven, and
 * every state random presses take them to. Rows an old page wrote open as a
 * wedding the tools can work with, and what they can't show is never taken
 * away.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/rows.test.ts
 */

let kit: typeof import("./walk.testkit");
before(async () => { kit = await import("./walk.testkit"); });

const TODAY = "2026-12-24";
const NOON = Date.parse(`${TODAY}T12:00:00Z`) / 1000;
const WS = "p-0000000000000000000042";
const context = (more: Partial<RowContext> = {}): RowContext => ({
  workspaceId: WS, today: TODAY, dayOf: (s) => new Date(s * 1000).toISOString().slice(0, 10), day: "2027-08-14", couple: coupleOf("Mara & Finn", null), cur: "EUR",
  accounts: [{ id: "mara", name: "Mara Byrne" }, { id: "finn", name: "Finn Doyle" }], ...more,
});
const wrote = { at: NOON, by: "mara" };
/** As they come out of a database: other objects, the same words. */
const stored = (rows: WeddingRows): WeddingRows => JSON.parse(JSON.stringify(rows)) as WeddingRows;
const differs = (a: object, b: object): string => JSON.stringify(diff(a, b)).slice(0, 600);

test("the seven weddings, and every state random presses take them to, come back as they were", async () => {
  let rows = NO_ROWS;
  let kept = 0;
  let written = 0;
  let c = context();
  let at = NOON;
  const n = await kit.walk(21, 60, 500, (W, where, first) => {
    if (first) rows = NO_ROWS;
    // Seating can still rename one of the couple here. In the app their names come from the wedding's name.
    if (first || W.day.couple.join() !== c.couple.names?.join()) c = kit.contextOf(W);
    const next = toRows(W, rows, c, { at: (at += 7), by: "mara" });
    const back = toWedding(stored(next), { ...c });
    assert.ok(alike(kit.bare(back), kit.bare(W)), `${where}\n${differs(kit.bare(W), kit.bare(back))}`);
    for (const k of Object.keys(next) as (keyof WeddingRows)[]) {
      const was = rows[k];
      const is = next[k];
      if (!Array.isArray(is) || !Array.isArray(was)) continue;
      const had = new Set<unknown>(was);
      for (const r of is as { more?: string | null }[]) if (!had.has(r)) { if (!first) written++; if (r.more?.includes("\"whole\"")) kept++; }
    }
    // Nothing is written again that says the same already.
    const again = toRows(back, next, c, { at: at + 1, by: "finn" });
    for (const k of Object.keys(next) as (keyof WeddingRows)[]) {
      const a = again[k];
      if (Array.isArray(a)) assert.ok(a.length === (next[k] as unknown[]).length && a.every((r) => (next[k] as unknown[]).includes(r)), `${where}: ${k} is written again`);
      else assert.ok(a === next[k], `${where}: settings are written again`);
    }
    rows = next;
  });
  assert.ok(n > 600, `${n} presses`);
  assert.equal(kept, 0, "a thing had to be kept whole, because no field says it");
  assert.ok(written / n < 4, `${(written / n).toFixed(1)} rows for each press`);
});

/* ---------- rows from the old pages ---------- */

const house = (id: string, more: Partial<HouseholdRow> = {}): HouseholdRow => ({
  id, workspaceId: WS, name: "The Tolans", email: null, phone: null, address: null, groupLabel: null, invitedTo: "day", invitation: "not_sent", notes: null, createdBy: "mara", createdAt: NOON - 9e6, updatedAt: NOON - 9e6,
  lookingAfter: null, lastReminder: null, replyVia: null, replyTokenHash: null, replyLinkAt: null, replyNote: null, repliedAt: null, more: null, replyTokenSealed: null, replyTokenHashBefore: null, replyLinkOffAt: null, ...more,
});
const guest = (id: string, householdId: string, more: Partial<GuestRow> = {}): GuestRow => ({
  id, workspaceId: WS, householdId, firstName: "Ríona", lastName: "Tolan", rsvp: "awaiting", meal: "not_provided", dietary: null, isChild: false, plusOneOf: null, sortOrder: 0, createdAt: NOON - 9e6, updatedAt: NOON - 9e6, more: null, ...more,
});
const cost = (id: string, more: Partial<CostRow> = {}): CostRow => ({
  id, workspaceId: WS, name: "Band", category: "Photos and music", state: "booked", amountCents: 200000, supplier: null, phone: null, email: null, lookingAfter: null, hours: null, note: null, perAdultCents: null, perChildCents: null, sortOrder: 0, createdAt: NOON, updatedAt: NOON, more: null, ...more,
});
const bill = (id: string, costId: string, more: Partial<PaymentRow> = {}): PaymentRow => ({
  id, workspaceId: WS, costId, label: "Deposit", amountCents: 50000, due: null, paid: null, recordedBy: null, sortOrder: 0, createdAt: NOON, updatedAt: NOON, more: null, ...more,
});
const source = (id: string, more: Partial<SourceRow> = {}): SourceRow => ({
  id, workspaceId: WS, name: "Mara’s parents", promisedCents: 500000, arrivedCents: 200000, arrives: "2027-03-01", covers: null, coversCostId: null, sortOrder: 0, createdAt: NOON, updatedAt: NOON, more: null, ...more,
});
const table = (id: string, number: number, more: Partial<TableRow> = {}): TableRow => ({
  id: `${WS}~${id}`, workspaceId: WS, number, name: `Table ${number}`, shape: "round", places: 8, x: 0.5, y: 0.5, oneSide: false, createdAt: NOON, updatedAt: NOON, more: null, ...more,
});
const settings = (more: Partial<SettingsRow> = {}): SettingsRow => ({
  workspaceId: WS, currency: "EUR", mealsOn: false, dinnerPlaces: null, replyBy: null, venue: null, place: null, ceremonyTime: null, eveningTime: null, budgetCents: null, updatedAt: NOON, seatingRevision: 0, seatingBy: null, more: null, revision: 0, recentSaves: null, ...more,
});
/** Opens them, and sees that the wedding is whole, that writing it changes nothing it says, and that it comes back the same. */
function opened(rows: Partial<WeddingRows>, c = context()): { W: Wedding; rows: WeddingRows; next: WeddingRows } {
  const all = { ...NO_ROWS, ...rows };
  const W = toWedding(all, c);
  assert.deepEqual(wrong(W), []);
  assert.ok(settle(W) === W && mended(W) === W, "it is whole, and has nothing left to follow");
  const next = toRows(W, all, c, wrote);
  const back = toWedding(stored(next), { ...c });
  assert.ok(alike(back, W), differs(W, back));
  return { W, rows: all, next };
}

/** The rows after a change, as they come out of a database again. They say what was saved. */
function saved(W: Wedding, was: WeddingRows, c: RowContext): WeddingRows {
  const next = stored(toRows(W, was, c, wrote));
  const back = toWedding(next, { ...c });
  assert.ok(alike(back, W), differs(W, back));
  return next;
}
/** A change in the new Money, by its own name. */
function paying(W: Wedding, op: string, ...a: unknown[]): Wedding {
  const S = JSON.parse(JSON.stringify(moneyFor(W))) as ReturnType<typeof moneyFor>;
  assert.notEqual(M.CHANGE[op]!(S, ...a), null, `${op} did nothing`);
  return settle({ ...W, money: moneyIn(S) });
}

test("a project with nothing in it, not even a date, a name or a venue", () => {
  const { W, next } = opened({}, context({ day: null, couple: coupleOf(null, "Mara Byrne"), accounts: [{ id: "mara", name: "Mara Byrne" }] }));
  assert.deepEqual(W.day, { couple: ["", ""], called: null, host: "Mara", day: null, place: "", where: "", at: "", eveningAt: "", replyBy: null, finalBy: null, seats: null, meals: false, today: TODAY, cur: "EUR" });
  assert.deepEqual([W.people.households, W.people.asking, W.money.usual, W.money.costs, W.money.people, W.room.tables.length], [[], false, true, [], [], 9]);
  assert.equal(next.tables.length, 0, "the tables every wedding starts with are not written until somebody changes them");
  assert.equal(next.sources.length, 0);
});

test("one that has no two names is called what they call it, and one long past or far away opens too", () => {
  for (const day of ["1999-01-01", "9999-12-31", TODAY]) assert.equal(opened({ households: [house("wh-1")], guests: [guest("wg-1", "wh-1")] }, context({ day })).W.day.day, day);
  const { W } = opened({}, context({ couple: coupleOf("The Murphy wedding", "Mara Byrne") }));
  assert.deepEqual([W.day.couple, W.day.called, W.day.host], [["", ""], "The Murphy wedding", null]);
});

test("who was asked, and what they said, on the old guest list", () => {
  const { W, next } = opened({
    households: [
      house("wh-1", { invitation: "sent", replyLinkAt: Date.parse("2026-11-02T09:00:00Z") / 1000, lastReminder: "2026-12-01", replyVia: "link", repliedAt: Date.parse("2026-12-05T20:00:00Z") / 1000, replyNote: "So looking\nforward to it ", lookingAfter: "finn", notes: "  Two  spaces " }),
      house("wh-2", { name: "Nobody here" }),
      house("wh-3", { invitation: "not_sent", lookingAfter: "a-helper", replyVia: "mara", repliedAt: Date.parse("2026-12-06T20:00:00Z") / 1000, createdAt: NOON - 8e6 }),
    ],
    guests: [
      guest("wg-1", "wh-1", { rsvp: "attending", meal: "vegan" }), guest("wg-2", "wh-1", { firstName: null, lastName: null, plusOneOf: "wg-1", rsvp: "attending", dietary: "Halal, and no nuts", sortOrder: 1 }),
      guest("wg-3", "wh-1", { firstName: "Tadhg", isChild: true, rsvp: "attending", meal: "child", sortOrder: 2 }), guest("wg-4", "wh-3", { firstName: " Órla  ", rsvp: "not_attending", updatedAt: NOON }), guest("wg-9", "wh-gone"),
    ],
  });
  const [a, b] = W.people.households;
  assert.equal(W.people.households.length, 2);
  assert.deepEqual([a!.sent, a!.undated, a!.again, a!.sentFor, a!.care, a!.note, a!.ours, a!.answers], ["2026-11-02", true, ["2026-12-01"], "day", 1, "So looking forward to it", "Two spaces", 1]);
  assert.deepEqual(a!.came, [{ on: "2026-12-05", said: ["wg-1", "wg-2", "wg-3"], food: ["wg-1", "wg-2"], needs: [], named: [], note: true }]);
  assert.deepEqual(a!.people.map((p) => [p.reply, p.how, p.on, p.diet, p.allergy, p.ate]), [["yes", "link", "2026-12-05", "vegan", null, true], ["yes", "link", "2026-12-05", "halal", "and no nuts", true], ["yes", "link", "2026-12-05", null, null, false]]);
  assert.deepEqual([b!.sent, b!.care, b!.people[0]!.first, b!.people[0]!.reply, b!.people[0]!.how, b!.people[0]!.on], [null, null, "Órla", "no", "told", "2026-12-06"]);
  assert.equal(W.people.asking, true, "whoever has sent one is asking");
  // What nobody changed stays as it was typed, and what the tools can't show stays where it is.
  assert.deepEqual([next.households.find((h) => h.id === "wh-1")!.notes, next.households.find((h) => h.id === "wh-3")!.lookingAfter], ["  Two  spaces ", "a-helper"]);
  assert.ok(next.households.some((h) => h.id === "wh-2") && next.guests.some((g) => g.id === "wg-9"));
});

test("a child's meal, picked by a family or by the couple, says that somebody is a child", () => {
  const picked = { rsvp: "attending", meal: "child" } as const;
  const c = context();
  const { W, rows } = opened({
    households: [house("wh-1", { invitation: "sent", replyVia: "link", repliedAt: NOON - 9e5 }), house("wh-2")],
    guests: [
      guest("wg-1", "wh-1", { firstName: "Gráinne", rsvp: "attending", meal: "no_preference" }), guest("wg-2", "wh-1", { firstName: "Rían", sortOrder: 1, ...picked }), guest("wg-3", "wh-1", { firstName: "Saoirse", sortOrder: 2, ...picked }),
      guest("wg-4", "wh-1", { firstName: null, lastName: null, plusOneOf: "wg-1", sortOrder: 3, ...picked }), guest("wg-5", "wh-2", { firstName: "Tom", ...picked }), guest("wg-6", "wh-2", { firstName: "Nell", plusOneOf: "wg-5", sortOrder: 1 }),
    ],
  }, c);
  const says = (X: Wedding) => Object.fromEntries(X.people.households.flatMap((h) => h.people).map((p) => [p.id.slice(3), [p.child, p.ate, p.plusOf]]));
  assert.deepEqual(says(W), { 1: [false, true, null], 2: [true, true, null], 3: [true, true, null], 4: [true, true, "wg-1"], 5: [false, true, null], 6: [false, false, "wg-5"] }, "but not somebody who brings a guest");
  const row = (r: WeddingRows, id: string) => r.guests.find((g) => g.id === id)!;

  const noted = saved(changed(W, "editPerson", "wg-3", { needs: "High chair" })!, rows, c);
  assert.deepEqual([row(noted, "wg-3").isChild, row(noted, "wg-3").meal, row(noted, "wg-2").meal], [true, "child", "child"], "something else about them takes no answer away");
  const grown = saved(changed(W, "editPerson", "wg-3", { child: false })!, noted, c);
  assert.deepEqual(says(toWedding(grown, { ...c }))[3], [false, true, null], "a grown-up after all, and that stays");
  const again = { ...grown, guests: grown.guests.map((g) => (g.id === "wg-3" ? { ...g, meal: "child" } : g)) };
  assert.deepEqual(says(toWedding(again, { ...c }))[3], [true, true, null], "picked later, when the tools have written them already");
  const alone = saved(changed(W, "removePerson", "wg-6")!, rows, c);
  assert.deepEqual(says(toWedding(alone, { ...c }))[5], [false, true, null], "and whoever brought somebody is no child when that guest goes");
});

test("payments and prices that never agreed on the old money page", () => {
  const { W, next } = opened({
    settings: settings({ budgetCents: 2000000 }),
    costs: [
      cost("wc-even"), cost("wc-less", { sortOrder: 1 }), cost("wc-more", { sortOrder: 2, amountCents: 60000 }), cost("wc-guess", { sortOrder: 3, state: "estimate", amountCents: 0 }), cost("wc-each", { sortOrder: 4, state: "estimate", amountCents: 0, perAdultCents: 9500, perChildCents: 4000 }),
      cost("wc-aside", { sortOrder: 5, state: "set_aside", amountCents: 100000 }), cost("wc-paid", { sortOrder: 6, state: "estimate", hours: "14:00 to 22:00", note: "Two of them" }), cost("wc-open", { sortOrder: 7, amountCents: 90000 }), cost("wc-head", { sortOrder: 8, amountCents: 10000, perAdultCents: 5000, perChildCents: 0 }),
    ],
    payments: [
      bill("wp-1", "wc-even", { paid: "2026-11-01" }), bill("wp-2", "wc-even", { amountCents: 150000, label: "Balance", due: "2027-07-01", sortOrder: 1 }), bill("wp-3", "wc-less", { due: "2027-02-01" }),
      bill("wp-4", "wc-more", { paid: "2026-11-01" }), bill("wp-5", "wc-more", { amountCents: 40000, due: "2027-02-01", sortOrder: 1 }), bill("wp-6", "wc-paid", { amountCents: 20000, paid: "2026-12-01" }),
      bill("wp-7", "wc-open", { amountCents: 30000, paid: "2026-12-01" }), bill("wp-8", "wc-open", { amountCents: 0, label: "Balance", due: "2027-08-01", sortOrder: 1 }), bill("wp-9", "wc-head", { amountCents: 70000, due: "2027-01-01" }),
    ],
    sources: [source("ws-1")],
  });
  const by = Object.fromEntries(W.money.costs.map((k) => [k.id, k]));
  const says = (id: string) => by[id]!.pays.map((p) => [p.id, p.label, p.rest ? "the rest" : p.amount, p.due, p.paid]);
  assert.deepEqual([by["wc-even"]!.state, by["wc-even"]!.amount, says("wc-even")], ["agreed", 200000, [["wp-1", "Deposit", 50000, null, "2026-11-01"], ["wp-2", "Balance", "the rest", "2027-07-01", null]]]);
  assert.deepEqual(says("wc-less"), [["wp-3", "Deposit", 50000, "2027-02-01", null], ["wc-less-s0", "Last payment", "the rest", null, null]]);
  assert.deepEqual([by["wc-more"]!.amount, says("wc-more")], [90000, [["wp-4", "Deposit", 50000, null, "2026-11-01"], ["wp-5", "Deposit", "the rest", "2027-02-01", null]]]);
  assert.deepEqual([by["wc-guess"]!.state, by["wc-guess"]!.amount, by["wc-each"]!.head, by["wc-aside"], W.money.aside], ["guess", null, { adult: 9500, child: 4000 }, undefined, 100000]);
  assert.deepEqual([by["wc-paid"]!.state, by["wc-paid"]!.about, by["wc-paid"]!.note], ["agreed", true, "14:00 to 22:00. Two of them"]);
  assert.deepEqual(says("wc-open"), [["wp-7", "Deposit", 30000, null, "2026-12-01"], ["wp-8", "Balance", "the rest", "2027-08-01", null]]);
  assert.deepEqual([by["wc-head"]!.amount, by["wc-head"]!.head, by["wc-head"]!.headWas], [70000, null, { adult: 5000, child: 0 }]);
  assert.deepEqual(W.money.people.map((p) => [p.name, p.promised, p.gifts.filter((g) => !g.on).map((g) => [g.amount, g.due])]), [["Our savings", null, []], ["Mara’s parents", 500000, [[300000, "2027-03-01"]]]]);
  assert.equal(W.money.typed, undefined, "the bills are as they stand, and not something the count made of them");
  assert.equal(next.sources.length, 1, "their own savings are written when somebody changes them");
});

/** What the first cost comes to, and every payment of it that is still open, with its day. */
const toPay = (W: Wedding) => { const S = moneyFor(W); const k = S.costs[0]!; return [M.priceOf(S, k), ...k.pays.filter((p) => !p.paid).map((p) => [M.payAmount(S, k, p), p.due])]; };

test("a payment without a day, which the old money page doesn't show, is never asked for twice", () => {
  const c = context();
  const { W, rows } = opened({ costs: [cost("wc-1", { amountCents: 80000 })] }, c);
  const two = paying(paying(W, "bill", "wc-1", { amount: 30000, label: "For the singer" }), "bill", "wc-1", { amount: 50000, label: "For the others" });
  assert.deepEqual(toPay(two), [80000, [30000, null], [50000, null]]);
  const is = saved(two, rows, c);
  const added = (amountCents: number): WeddingRows => ({ ...is, payments: [...is.payments, bill("wp-old", "wc-1", { amountCents, due: "2027-05-01", sortOrder: 2 })] });

  // "€800 of the agreed price has no date yet": one of the two gets its day there, or both together.
  const one = toWedding(added(50000), { ...c });
  assert.deepEqual(toPay(one), [80000, [30000, null], [50000, "2027-05-01"]]);
  assert.equal(one.money.costs[0]!.pays[0]!.label, "For the singer", "the one with the same amount is the one that has a day now");
  assert.equal(saved(paying(one, "rename", "wc-1", "The band"), added(50000), c).payments.length, 2, "and the row of the one that has a day now goes");
  assert.deepEqual(toPay(toWedding(added(80000), { ...c })), [80000, [80000, "2027-05-01"]]);
  // A price that is lowered there stays what they typed.
  assert.deepEqual(toPay(toWedding({ ...is, costs: is.costs.map((r) => ({ ...r, amountCents: 60000 })) }, { ...c })), [60000, [10000, null], [50000, null]]);
});

test("somebody can't come after all, and more was paid for the dinner than it costs now", () => {
  const c = context();
  const four = { households: [house("wh-1")], guests: [guest("wg-1", "wh-1"), guest("wg-2", "wh-1", { firstName: "Cian", sortOrder: 1 })] };
  const { W, rows } = opened({ ...four, costs: [cost("wc-1", { amountCents: 38000, perAdultCents: 9500, perChildCents: 0 })] }, c);
  const paid = paying(W, "payNow", W.money.costs[0]!.pays[0]!.id);
  const three = changed(paid, "reply", "wg-2", "no")!;
  const is = saved(three, saved(paid, rows, c), c);
  assert.deepEqual(toPay(three), [28500]);
  const all = paying(three, "inAll", "wc-1");
  assert.equal(all.money.costs[0]!.amount, 38000, "one price for all of it is never less than what was paid");
  saved(all, is, c);
  // Should two people at once ever leave it lower than that, the rows say that too.
  saved({ ...all, money: { ...all.money, costs: [{ ...all.money.costs[0]!, amount: 28500 }] } }, is, c);
});

test("money held back for surprises on the old money page is one sum in the new one, and both always say the same", () => {
  const c = context();
  const held = (id: string, amountCents: number, more: Partial<CostRow> = {}) => cost(id, { name: "Held back for surprises", category: "Just in case", state: "set_aside", amountCents, ...more });
  const { W, rows } = opened({ settings: settings({ budgetCents: 2000000 }), costs: [held("wc-a", 150000, { sortOrder: 1 }), cost("wc-1", { amountCents: 90000 }), held("wc-b", 70000, { name: "Emergency fund", note: "Do not touch", sortOrder: 2 })], quotes: [{ id: "wq-1", workspaceId: WS, costId: "wc-b", supplier: "Wildstem", amountCents: 5000, note: null, createdAt: NOON, more: null }] }, c);
  const inRows = (r: WeddingRows) => r.costs.filter((x) => x.state === "set_aside").map((x) => [x.name, x.amountCents]);
  assert.deepEqual([W.money.aside, W.money.costs.map((k) => k.id)], [220000, ["wc-1"]]);
  const same = saved(paying(W, "rename", "wc-1", "The band"), rows, c);
  assert.deepEqual([...same.costs.filter((r) => r.state === "set_aside"), ...same.quotes], [rows.costs[0], rows.costs[2], ...rows.quotes], "something else is changed, and they stay as they were");

  const less = saved(paying(W, "setAside", 100000), same, c);
  assert.deepEqual([inRows(less), less.quotes], [[["Held back for surprises", 100000]], []]);
  const older: WeddingRows = { ...less, costs: less.costs.map((r) => (r.state === "set_aside" ? { ...r, amountCents: 120000 } : r)) };
  const again = toWedding(older, { ...c });
  assert.equal(again.money.aside, 120000, "what is typed on the page from before counts");
  assert.equal(toWedding({ ...less, costs: less.costs.filter((r) => r.state !== "set_aside") }, { ...c }).money.aside, undefined, "and what is taken away there is gone here");
  // Taken away, and that is undone: it is there for both pages again.
  const none = saved(paying(again, "setAside", null), older, c);
  assert.deepEqual([inRows(none), toWedding(none, { ...c }).money.aside], [[], undefined]);
  assert.deepEqual(inRows(saved(again, none, c)), [["Held back for surprises", 120000]]);
});

test("a cost that is taken off and comes back has who handled it, and no gift points at one that isn't there", () => {
  const c = context();
  const { W, rows } = opened({
    costs: [cost("wc-1", { amountCents: 80000, lookingAfter: "finn" }), cost("wc-2", { name: "Cake", amountCents: 20000, sortOrder: 1 })],
    sources: [source("ws-1", { coversCostId: "wc-1" }), source("ws-2", { name: "Granny Byrne", coversCostId: "wc-2", sortOrder: 1 })],
  }, c);
  const covers = (r: WeddingRows) => ["ws-1", "ws-2"].map((id) => r.sources.find((x) => x.id === id)!.coversCostId);
  const off = saved(paying(W, "off", "wc-1"), rows, c);
  assert.deepEqual([off.costs.map((r) => r.id), covers(off)], [["wc-2"], [null, "wc-2"]]);
  // Something else is saved in between, and then it is put back.
  const later = saved(paying(toWedding(off, { ...c }), "rename", "wc-2", "The cake"), off, c);
  const back = saved(paying(toWedding(later, { ...c }), "putBack", "wc-1"), later, c);
  assert.deepEqual(back.costs.map((r) => [r.id, r.lookingAfter]), [["wc-1", "finn"], ["wc-2", null]]);
  assert.equal(back.settings!.more!.includes("handled"), false, "and nothing waits any more");
});

/** The budget, and what each of them gives, has given and is still to give, as the new Money says it. */
const giving = (W: Wedding) => [W.money.budget, ...W.money.people.map((p) => [p.name, p.promised, ...[true, false].map((here) => p.gifts.filter((g) => !!g.on === here).reduce((n, g) => n + g.amount, 0))])];
const oneGuest = { households: [house("wh-1")], guests: [guest("wg-1", "wh-1")] };

test("what the couple typed for themselves on the old money page stays as it is until somebody changes the money", () => {
  const c = context();
  const { W, rows } = opened({
    ...oneGuest, settings: settings({ budgetCents: 2500000 }),
    sources: [source("ws-1", { name: "Our parents", promisedCents: 500000, arrivedCents: 0, arrives: null }), source("ws-us", { name: "Our savings", promisedCents: 1200000, arrivedCents: 300000, arrives: null, sortOrder: 1 })],
  }, c);
  assert.deepEqual(giving(W), [2500000, ["Our savings", null, 300000, 1700000], ["Our parents", 500000, 0, 500000]], "theirs is what nobody else gives, and only what had arrived is here");
  const yes = saved(changed(W, "reply", "wg-1", "yes")!, rows, c);
  assert.deepEqual([yes.sources.toSorted((a, b) => (a.id < b.id ? -1 : 1)), yes.settings!.budgetCents], [rows.sources, 2500000]);

  const us = (r: WeddingRows) => { const x = r.sources.find((s) => s.id === "ws-us")!; return [x.promisedCents, x.arrivedCents, (JSON.parse(x.more!) as { said: number }).said]; };
  const less = saved(paying(toWedding(yes, { ...c }), "setBudget", 2000000), yes, c);
  assert.deepEqual(us(less), [1500000, 300000, 1200000], "from then on the row follows the budget, and what they had typed is kept");
  const more = saved(paying(toWedding(less, { ...c }), "gives", "ws-1", 700000), less, c);
  assert.deepEqual([us(more), more.sources.find((s) => s.id === "ws-1")!.promisedCents, more.settings!.budgetCents], [[1500000, 300000, 1200000], 700000, 2200000]);
});

test("where nobody ever typed a budget the tools show what everybody gives together, and write none down", () => {
  const c = context();
  const { W, rows } = opened({ ...oneGuest, sources: [source("ws-us", { name: "Savings", promisedCents: 900000, arrivedCents: 900000, arrives: null }), source("ws-1", { promisedCents: 400000, arrivedCents: 0, sortOrder: 1 })] }, c);
  assert.deepEqual(giving(W), [1300000, ["Savings", null, 900000, 0], ["Mara’s parents", 400000, 0, 400000]]);
  const yes = saved(changed(W, "reply", "wg-1", "yes")!, rows, c);
  assert.equal(yes.settings!.budgetCents, null);
  const dearer = { ...yes, sources: yes.sources.map((r) => (r.id === "ws-1" ? { ...r, promisedCents: 600000 } : r)) };
  assert.equal(toWedding(dearer, { ...c }).money.budget, 1500000, "somebody promises more on the old page");
  assert.equal(saved(paying(W, "gives", "ws-1", 500000), yes, c).settings!.budgetCents, 1400000, "changed in the new Money it is theirs");

  // The only money there is, and they take the budget away: it doesn't come back by itself.
  const alone = opened({ ...oneGuest, sources: [source("ws-us", { name: "Savings", promisedCents: 900000, arrivedCents: 900000, arrives: null })] }, c);
  const none = saved(paying(alone.W, "setBudget", null), alone.rows, c);
  assert.deepEqual([toWedding(none, { ...c }).money.budget, none.settings!.budgetCents], [null, null]);
  // One bill that was paid, and then it wasn't: whose money it was stays in the list.
  const paid = opened({ costs: [cost("wc-1")], payments: [bill("wp-1", "wc-1", { amountCents: 200000, paid: TODAY })] }, c);
  saved(paying(paid.W, "notPaid", "wp-1"), paid.rows, c);
});

test("whose money it is, by its name", () => {
  const own = (name: string) => M.ownName({ couple: ["Mara", "Finn"] }, name);
  for (const name of ["Our savings", "Joint account", "AIB savings", "Credit union loan", "Loan from the bank", "Ourselves", "Us", "Mara & Finn", "Finn", "Mara’s savings", "Our own money"]) assert.ok(own(name), name);
  for (const name of ["Our parents", "Our parents’ savings", "Dad's savings", "Mams account", "Loan from Tom", "Savings from Granny", "Mara’s mam", "Aunt Rose", "Our friends", ""]) assert.ok(!own(name), name);
});

test("a plan from the old seating page: all three ways to say who the couple are, and chairs that are taken twice", () => {
  const people = { households: [house("wh-1")], guests: [guest("wg-1", "wh-1"), guest("wg-2", "wh-1", { firstName: "Cian", sortOrder: 1 }), guest("wg-3", "wh-1", { firstName: "Nuala", rsvp: "not_attending", sortOrder: 2 })] };
  const sits = (personId: string, position: number, t = "t1") => ({ workspaceId: WS, personId, tableId: `${WS}~${t}`, position });
  const seats = (W: Wedding, i = 0) => W.room.tables[i]!.seats;
  const now = opened({ ...people, tables: [table("t1", 1, { places: 4 }), table("t2", 2, { shape: "long", oneSide: true, x: 0.25, y: 0.75 })], seats: [sits("couple-2", 0), sits("couple-1", 1), sits("wg-1", 1), sits("wg-nobody", 2)] });
  assert.deepEqual([seats(now.W), now.W.room.tables[1]!.x, now.W.room.tables[1]!.y, now.W.room.tables[1]!.sides, now.W.room.w, now.W.room.dance.on], [["couple:1", "couple:0", "wg-1", null], 395, 570, 1, 1580, false]);
  const old = opened({ ...people, tables: [table("t1", 1, { places: 2 })], seats: [sits("couple:finn", 0), sits("wg-2", 1)] });
  assert.deepEqual(seats(old.W), ["couple:1", "couple:0", "wg-2"], "the other one gets the chair beside, and a full table grows");
  const left = opened({ ...people, tables: [table("t1", 1)], seats: [sits("couple:somebody-who-left", 3), sits("wg-3", 5)] });
  assert.deepEqual([seats(left.W).slice(2, 6), left.W.room.freed], [[null, "couple:0", "couple:1", null], [{ id: "wg-3", at: "t1", i: 5 }]], "whoever isn’t coming gets up");
  // The first place is Finn's when he is the owner, whatever the wedding's name says first.
  const turned = opened({ ...people, tables: [table("t1", 1)], seats: [sits("couple-1", 0), sits("couple-2", 1)] }, context({ accounts: [{ id: "finn", name: "Finn Doyle" }, { id: "mara", name: "Mara Byrne" }] }));
  assert.deepEqual(seats(turned.W).slice(0, 2), ["couple:1", "couple:0"]);
  assert.deepEqual(turned.next.seats.map((s) => [s.personId, s.position]), [["couple-1", 0], ["couple-2", 1]]);
});

test("a rule the tools have no place for stays, and one they show can be taken away", () => {
  const rows = {
    households: [house("wh-1")], guests: [guest("wg-1", "wh-1"), guest("wg-2", "wh-1", { firstName: "Cian", sortOrder: 1 }), guest("wg-3", "wh-1", { firstName: "Nuala", sortOrder: 2 })],
    rules: [["wr-1", "together", "wg-1", "wg-2"], ["wr-2", "apart", "wg-3", "wg-1"], ["wr-3", "apart", "couple-1", "wg-2"]].map(([id, kind, guestA, guestB]) => ({ id: id!, workspaceId: WS, kind: kind!, guestA: guestA!, guestB: guestB!, createdAt: NOON })),
  };
  const { W, rows: all } = opened(rows);
  assert.deepEqual(W.people.apart, [["wg-3", "wg-1"]]);
  const next = toRows({ ...W, people: { ...W.people, apart: [["wg-2", "wg-3"]] } }, all, context(), { ...wrote, id: () => "new" });
  assert.deepEqual(next.rules.map((r) => [r.id, r.kind]), [["wr-new", "apart"], ["wr-1", "together"], ["wr-3", "apart"]]);
});

test("an old page writes on rows the tools have written: what it says counts, and the rest stays", async () => {
  await kit.walk(1, 0, 1, (W) => {
    const c = kit.contextOf(W);
    const rows = stored(toRows(W, NO_ROWS, c, { at: NOON - 9e6, by: "mara" }));
    const with1 = <K extends "guests" | "households" | "costs" | "payments">(k: K, id: string, patch: object): WeddingRows => ({ ...rows, [k]: (rows[k] as readonly { id: string }[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) });
    const open = (r: WeddingRows) => { const X = toWedding(r, { ...c }); assert.deepEqual(wrong(X), []); return X; };
    const p = (X: Wedding, id: string) => X.people.households.flatMap((h) => h.people).find((q) => q.id === id)!;
    // somebody said yes and says no now
    const no = open(with1("guests", "p1", { rsvp: "not_attending", updatedAt: Date.parse("2026-07-15T09:00:00Z") / 1000 }));
    assert.deepEqual([p(no, "p1").reply, p(no, "p1").how, p(no, "p1").on, p(no, "p1").before, p(no, "p1").pair], ["no", "told", "2026-07-15", { reply: "yes", on: "2026-06-11" }, "p2"]);
    // the food, as the old page says it
    assert.deepEqual([p(open(with1("guests", "p1", { meal: "vegan", dietary: "nuts" })), "p1").diet, p(open(with1("guests", "p1", { dietary: "Halal" })), "p1").diet], ["vegan", "halal"]);
    // the price of something that was paid in part, and a payment of its own
    const k = (X: Wedding, id: string) => X.money.costs.find((q) => q.id === id)!;
    const dearer = open(with1("costs", "venue", { amountCents: 500000 }));
    assert.deepEqual([k(dearer, "venue").amount, k(dearer, "venue").pays.at(-1)!.rest], [500000, true]);
    const paid = open(with1("payments", "venue-p1", { paid: "2026-07-10", amountCents: 300000 }));
    assert.deepEqual([k(paid, "venue").pays.map((q) => [q.amount, q.paid, q.rest]), k(paid, "venue").pays[1]!.parts], [[[150000, "2026-03-12", false], [300000, "2026-07-10", false]], [{ from: "us", amount: 300000 }]]);
    const more = open(with1("payments", "venue-p1", { amountCents: 400000 }));
    assert.deepEqual([k(more, "venue").amount, k(more, "venue").pays.length], [550000, 2]);
    // invited for the evening after all, and reminded again
    const h = (X: Wedding, id: string) => X.people.households.find((q) => q.id === id)!;
    const late = open(with1("households", "h1", { invitedTo: "evening", lastReminder: "2026-07-14" }));
    assert.deepEqual([h(late, "h1").invited, h(late, "h1").sentFor, h(late, "h1").again], ["evening", "day", ["2026-07-14"]]);
    // rows whose `more` says nothing anybody can read
    const broken: WeddingRows = { ...rows, guests: rows.guests.map((r) => ({ ...r, more: "[1" })), settings: { ...rows.settings!, more: "7" }, costs: rows.costs.map((r) => ({ ...r, more: "{\"off\":3,\"whole\":[]}" })) };
    assert.equal(open(broken).people.households.length, W.people.households.length);
  });
});

/** What the columns of each row say, without when it was written and what only the tools read. A child's meal says that somebody is a child, and now their row does too. */
const columns = (rows: readonly object[]) => Object.fromEntries(rows.map((r) => [("id" in r ? r.id : (r as SeatRow).personId) as string, { ...r, more: null, updatedAt: 0, ...("isChild" in r && { isChild: null }) }]));

test("weddings from the screens before, by chance: they open whole, and a small change takes nothing else with it", () => {
  for (let seed = 1; seed <= 300; seed++) {
    const c = context();
    const { W, rows } = opened(olderRows(seed, WS, NOON), c);
    const p = W.people.households[seed % W.people.households.length]!.people[0]!;
    const next = toRows(changed(W, "editPerson", p.id, { needs: "High chair" })!, rows, c, wrote);
    for (const k of ["households", "guests", "quotes", "sources", "seats", "rules"] as const) assert.deepEqual(columns(next[k]), columns(rows[k]), `wedding ${seed}: ${k}`);
    const held = (l: readonly CostRow[]) => l.filter((r) => r.state === "set_aside");
    assert.deepEqual(held(next.costs), held(rows.costs), `wedding ${seed}: what is held back for surprises`);
    assert.equal(next.settings!.budgetCents, rows.settings?.budgetCents ?? null, `wedding ${seed}: the budget`);
  }
});

test("the same weddings, with presses by chance in all three tools", async () => {
  let n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const c = context();
    let rows = olderRows(seed, WS, NOON);
    let at = NOON;
    n += await kit.walkIn(toWedding(rows, c), `wedding ${seed}`, 40, seed, (W, where) => {
      const next = toRows(W, rows, c, { at: (at += 7), by: "mara" });
      const back = toWedding(stored(next), { ...c });
      assert.ok(alike(kit.bare(back), kit.bare(W)), `${where}\n${differs(kit.bare(W), kit.bare(back))}`);
      rows = next;
    });
  }
  assert.ok(n > 1200, `${n} presses`);
});

test("a day ahead is today, and one much further ahead was a clock that was wrong", () => {
  const rows = { households: [house("wh-1", { invitation: "sent", more: JSON.stringify({ sent: "2026-12-20", for: "day", fed: "2026-12-25" }) })], guests: [guest("wg-1", "wh-1", { rsvp: "attending", more: JSON.stringify({ yes: { how: "told", on: "2026-12-25" } }) })] };
  assert.deepEqual([opened(rows).W.day.today, opened(rows).W.people.households[0]!.people[0]!.on, opened(rows).W.people.households[0]!.fed], ["2026-12-25", "2026-12-25", "2026-12-25"]);
  const wild = { households: [{ ...rows.households[0]!, more: JSON.stringify({ sent: "2026-12-20", for: "day", fed: "2031-01-01" }) }], guests: [guest("wg-1", "wh-1", { rsvp: "attending", more: JSON.stringify({ yes: { how: "told", on: "2031-01-01" } }) })] };
  const W = toWedding({ ...NO_ROWS, ...wild }, context());
  assert.deepEqual([W.day.today, W.people.households[0]!.people[0]!.on, W.people.households[0]!.fed, wrong(W)], ["2026-12-25", "2026-12-25", "2026-12-25", []]);
});

test("steps: from one wedding to the next, also without what the count made of the bills", async () => {
  let was: Wedding | null = null;
  const n = await kit.walk(14, 60, 900, (W, where, first) => {
    if (was && !first) {
      const steps = JSON.parse(JSON.stringify(diff(was, W))) as ReturnType<typeof diff>;
      const { rev: _, ...got } = apply(was, steps) as Wedding;
      const { rev: _r, ...is } = W;
      assert.ok(alike(got, is), where);
      const typed = settle(apply(asTyped(was), JSON.parse(JSON.stringify(diff(asTyped(was), asTyped(W)))) as ReturnType<typeof diff>));
      const { rev: _s, ...same } = typed;
      assert.ok(alike(same, is), `${where}, as typed\n${differs(is, same)}`);
      assert.ok(mended(W) === W, `${where}: mending changes a wedding that is right`);
    }
    was = W;
  });
  assert.ok(n > 400, `${n} presses`);
});
