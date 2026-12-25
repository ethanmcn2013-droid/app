import assert from "node:assert/strict";
import { test } from "node:test";
import { eq } from "drizzle-orm";
import { weddingCosts, weddingGuests } from "@/server/db/schema";
import { formatCents } from "@/lib/money";
import { readCalendarEntriesWith } from "./calendar";
import { figuresOf, readFiguresWith } from "./figures";
import { homeWedding } from "./home";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { withNewIds } from "./tools/example.testkit";
import { asProject, ONE, putWedding, seeded } from "./tools/stored.testkit";
import { window1 } from "../../../wedding-tools/checks/window.mjs";

/**
 * Home and the Calendar say what Guests, Money and Seating say.
 *
 * Each of the demo's weddings is put into a database as rows, read the way the
 * two pages read it, and held against the figures the three tools have for the
 * same wedding: `window1` runs their own code. Whoever counts guests or adds
 * up payments in a way of his own again finds out here.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/figures.test.ts
 */

type People = Readonly<Record<"guests" | "dinnerMost" | "dayWaiting" | "eveningWaiting" | "dayNotInvited" | "eveningNotInvited", number>>;
type Bill = Readonly<{ id: string; label: string; amount: number; about: boolean; due: string | null; paid: string | null }>;
type MoneyScreen = Readonly<{ costs: readonly Readonly<{ id: string; name: string; state: string }>[] }>;

/** What the three tools show for one of the demo's weddings: Guests' figures, Money's open bills, and who has no chair in Seating. */
function onTheScreens(name: string) {
  const w = window1({}).start(name);
  const guests = (w.G as unknown as { facts(S: object): People }).facts(w.G.Store.S);
  const money = w.M as unknown as { rowOf(S: object, c: object): { name: string; pays: readonly Bill[] }; facts(S: object): { dated: number; undated: number } };
  const S = w.M.Store.S as unknown as MoneyScreen;
  const bills = S.costs.filter((c) => c.state === "agreed").flatMap((c) => money.rowOf(S, c).pays.filter((p) => !p.paid && p.amount > 0).map((p) => ({ ...p, cost: c.name, costId: c.id })));
  return { W: w.W, guests, bills, sums: money.facts(S), left: (w.X.counts!() as { left: number }).left };
}
const noon = (day: string) => Date.parse(`${day}T12:00:00Z`) / 1000;

for (const name of ["mara", "building", "big", "late", "empty", "changed", "unusual"]) {
  test(`${name}: Home and the Calendar have the figures of the tools`, async () => {
    const { db, cleanup } = await seeded();
    try {
      const { W, guests, bills, sums, left } = onTheScreens(name);
      const ids = new Map<string, string>();
      const here = withNewIds(W, ids);
      const now = noon(W.day.today);
      await asProject(db, ONE, here);
      await putWedding(db, ONE, here, now);

      const f = await readFiguresWith(db, ONE, "mara", now);
      assert.ok(f);
      assert.deepEqual({ listed: f.guests.listed, most: f.guests.most }, { listed: guests.guests, most: guests.dinnerMost }, "the list");
      assert.deepEqual([f.guests.waiting.dinner, f.guests.waiting.evening], [guests.dayWaiting, guests.eveningWaiting], "no reply yet");
      assert.deepEqual([f.guests.notInvited.dinner, f.guests.notInvited.evening], [guests.dayNotInvited, guests.eveningNotInvited], "invitation not sent yet");
      assert.equal(f.seating.standing.dinner, left, "no chair yet");
      assert.deepEqual(f, figuresOf(here), "the rows say what the wedding says");

      const dated = bills.filter((b) => b.due).sort((a, b) => (a.due! < b.due! ? -1 : a.due! > b.due! ? 1 : 0));
      assert.equal(bills.filter((b) => b.due).reduce((sum, b) => sum + b.amount, 0), sums.dated);
      const all = await readCalendarEntriesWith(db as never, "finn", ONE, now), entries = all.filter((e) => e.kind === "payment");
      const same = (l: readonly { id: string }[]) => [...l].sort((a, b) => (a.id < b.id ? -1 : 1));
      assert.deepEqual(same(entries), same(dated.map((b) => ({
        id: ids.get(b.id)!, kind: "payment", date: b.due!, title: `${b.cost}, ${b.label[0]!.toLowerCase()}${b.label.slice(1)}`, aside: `${b.about ? "about " : ""}${formatCents(b.amount, W.day.cur)}`, page: `/money?cost=${ids.get(b.costId)}`,
      }))), "every payment with a day, by its name and its sum");
      assert.deepEqual(entries.map((e) => e.date), dated.map((b) => b.due), "soonest first");
      const own = Object.fromEntries(all.filter((e) => e.kind !== "payment").map((e) => [e.kind, e.date]));
      const open = guests.dayWaiting + guests.eveningWaiting + guests.dayNotInvited + guests.eveningNotInvited > 0 || guests.guests === 0;
      assert.equal(own.wedding ?? null, W.day.day, "the wedding, on the day it is in Guests");
      assert.equal(own.replies ?? null, open ? W.day.replyBy : null, "the day replies are due, while there are any to come");
      assert.equal(own.numbers ?? null, W.people.told?.final ? own.numbers ?? null : W.day.finalBy, "the day the venue needs the number, until it has it");

      const card = homeWedding(f, { id: ONE, name: "Mara & Finn" }, { setDate: true });
      const text = card.steps.map((s) => s.text).join("\n");
      const counted = (heading: string, day: number, evening: number) => new RegExp(`^${heading}(: ${!day ? `${evening} for the evening` : `${day} for dinner${evening ? `, ${evening} more for the evening` : ""}`}${day + evening === 1 ? "| (from|to) \\D+" : ""}),?$`, "m");
      if (card.steps.some((s) => s.text.startsWith("No reply yet"))) assert.match(text, counted("No reply yet", guests.dayWaiting, guests.eveningWaiting));
      if (card.steps.some((s) => s.text.startsWith("Invitation"))) assert.match(text, counted("Invitation not sent yet", guests.dayNotInvited, guests.eveningNotInvited));
      const late = dated.filter((b) => b.due! < W.day.today);
      if (late.length > 1) assert.ok(card.steps.some((s) => s.late && s.text === `${late.length} payments are late,` && s.when === `${formatCents(late.reduce((sum, b) => sum + b.amount, 0), W.day.cur)} together`), text);
      else if (dated.length) assert.ok(card.steps.some((s) => s.text === `${formatCents(dated[0]!.amount, W.day.cur)} for ${dated[0]!.cost}` && s.href.endsWith(`/money?cost=${ids.get(dated[0]!.costId)}`)), text);
    } finally {
      cleanup();
    }
  });
}

/** As the tools have it: `number` in wedding-tools/core/venue.js. */
type VenueRules = Readonly<{ set(venue: object | null): void; number(W: Wedding): { now: number; off: boolean; sent: { n: number } | null }; written(W: Wedding, n: number): object }>;

test("a linked venue has the number that was sent to it, as in the tools, and not what they noted down", () => {
  const w = window1({}).start("mara");
  const rules = w.CORE.core.venue as unknown as VenueRules, told = w.CORE.core.told as unknown as (is: object, said: string) => void;
  /** What Home and the Calendar go by, once it says the same as the tools. */
  const venue = (n: number | null) => {
    rules.set({ venue: "The Orchard", sent: n === null ? null : { n, on: w.W.day.today } });
    const own = rules.number(w.W), { needs, knows } = figuresOf(w.W, { sent: n }).venue;
    assert.equal(own.sent?.n ?? null, n);
    assert.deepEqual([needs === "changes", knows], [own.off, n !== null && !own.off], `sent ${n}, and it is ${own.now} now`);
    return needs ?? (knows ? "knows" : "nothing yet");
  };
  const count = () => rules.number(w.W).now;
  const cancels = () => {
    const guest = w.W.people.households.find((h) => h.invited === "day" && h.people.some((p) => p.reply === "yes"))!.people.find((p) => p.reply === "yes")!;
    assert.ok(w.G.Store.change("reply", guest.id, "no"));
  };
  assert.equal(venue(null), "nothing yet");
  assert.equal(venue(count()), "knows");

  // Everybody has answered, and "I've sent it" is pressed under the note in Guests. Nothing has gone to a linked venue with that.
  for (const p of w.W.people.households.filter((h) => h.invited === "day").flatMap((h) => h.people.filter((p) => p.reply === null))) w.G.Store.change("reply", p.id, "yes");
  assert.ok(w.G.Store.change("tell"));
  assert.ok(w.W.people.told?.final);
  assert.equal(venue(null), "number", "it is still asked for");
  assert.equal(figuresOf(w.W).venue.knows, true, "without a linked venue their own note counts");

  // They send it, and somebody cancels afterwards.
  const n = count();
  assert.equal(venue(n), "knows");
  cancels();
  assert.equal(venue(n), "changes");
  assert.equal(venue(count()), "knows");

  // They know of two more who aren't on the list, and say so. That holds until the count is another one.
  const more = count() + 2;
  assert.equal(venue(more), "changes", "a number nobody has explained");
  told(rules.written(w.W, more), "The venue has your number");
  assert.equal(w.W.people.told?.plus, 2);
  assert.equal(venue(more), "knows");
  cancels();
  assert.equal(venue(more), "changes");
});

test("a bill for each person follows an answer, whatever its row still says", async () => {
  const { db, cleanup } = await seeded();
  try {
    const { W } = onTheScreens("mara");
    const now = noon(W.day.today);
    const here = withNewIds(W);
    await putWedding(db, ONE, here, now);
    const dinner = here.money.costs.find((c) => c.head)!;
    const bill = async () => (await readCalendarEntriesWith(db as never, "mara", ONE, now)).filter((e) => e.page.endsWith(dinner.id)).map((e) => e.aside);
    const was = await bill();
    const row = async () => (await db.select({ cents: weddingCosts.amountCents }).from(weddingCosts).where(eq(weddingCosts.id, dinner.id)))[0]!.cents!;
    const cents = await row();
    assert.deepEqual(was, [formatCents(cents, "EUR")]);

    // Somebody who hadn't answered can't come, and only that is written.
    const open = here.people.households.find((h) => h.invited === "day" && h.sent && h.people.some((p) => p.reply === null && !p.child))!;
    const guest = open.people.find((p) => p.reply === null && !p.child)!;
    await db.update(weddingGuests).set({ rsvp: "not_attending" }).where(eq(weddingGuests.id, guest.id));
    assert.equal(await row(), cents, "the row of the bill has not changed");
    assert.deepEqual(await bill(), [formatCents(cents - dinner.head!.adult, "EUR")]);
  } finally {
    cleanup();
  }
});
