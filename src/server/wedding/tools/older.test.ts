import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { diffMoney, newMoneyId, type MoneyState } from "@/lib/wedding/money-sync";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { weddingPayments } from "../../db/schema";
import type { ToolsDatabase } from "./stored";

/**
 * The screens from before, on a wedding the new tools have written. What
 * somebody does there is a change like any other, and what they can't see
 * there doesn't come back as something else.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/older.test.ts
 */

let kit: typeof import("./stored.testkit");
let walk: typeof import("./walk.testkit");
let rules: typeof import("./rules");
let save: typeof import("./save");
let ids: typeof import("./example.testkit");
let money: typeof import("../money");
let guard: typeof import("../write-guard");
before(async () => {
  [kit, walk, rules, save, ids, money, guard] = await Promise.all([import("./stored.testkit"), import("./walk.testkit"), import("./rules"), import("./save"), import("./example.testkit"), import("../money"), import("../write-guard")]);
});

const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`) / 1000;
const sum = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0);
/** What each cost comes to, how much of it is paid, and what is left to pay, as the new Money says it. */
function sums(W: Wedding): Record<string, number[]> {
  const S = rules.moneyFor(W);
  return Object.fromEntries(S.costs.map((k) => [k.id, [rules.M.priceOf(S, k), rules.M.paidOut(k), sum(k.pays.map((p) => (p.paid ? 0 : rules.M.payAmount(S, k, p))))]]));
}
/** One change on the older Money page, saved as that page saves it. */
async function onTheOldPage(db: ToolsDatabase, change: (m: MoneyState) => MoneyState): Promise<void> {
  const is = await money.readMoneyWith(db, kit.ONE);
  const ops = diffMoney(is, change(is));
  const done = await guard.runWeddingWrite(db, "mara", kit.ONE, (ws, tx) => money.applyMoneyOpsWith(tx, { workspaceId: ws, memberIds: new Set(["mara", "finn"]) }, ops));
  assert.ok(done.ok, JSON.stringify(done));
}

test("what has no date yet gets one on the older page, and every cost still comes to the same", async () => {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const all = new Map<string, Wedding>();
  await walk.walk(14, 40, 77, (W, at) => { all.set(at.split(/[:/]/)[0]!, W); });
  let dated = 0;
  for (const [at, is] of all) {
    const now = noon(is.day.today);
    await kit.asProject(db, kit.ONE, is);
    await kit.putWedding(db, kit.ONE, ids.withNewIds(is, new Map()), now);
    const W = await kit.weddingIn(db, kit.ONE, "mara", now);

    // "€50 of the agreed price has no date yet", and "Add a payment date".
    await onTheOldPage(db, (m) => ({ ...m, costs: m.costs.map((c) => {
      const open = Math.round((c.amount - sum(c.payments.map((p) => p.amount))) * 100) / 100;
      if (c.state !== "booked" || open <= 0) return c;
      dated++;
      return { ...c, payments: [...c.payments, { id: newMoneyId("wp"), label: "Last payment", amount: open, due: "2027-05-01", paid: null, recordedBy: null }] };
    }) }));
    const then = await kit.weddingIn(db, kit.ONE, "mara", now);
    assert.deepEqual(sums(then), sums(W), at);

    // And the next save of the new tools leaves one payment for each that they show.
    const noted = { ...then, day: { ...then.day, replyBy: "2027-04-01" } };
    const done = await save.saveWith(db, "mara", kit.ONE, rules.diff(rules.asTyped(then), rules.asTyped(noted)), await kit.revisionOf(db, kit.ONE), now);
    assert.ok(done.ok, `${at}: ${JSON.stringify(done)}`);
    const last = await kit.weddingIn(db, kit.ONE, "mara", now);
    assert.deepEqual(sums(last), sums(W), at);
    const shown = last.money.costs.flatMap((k) => k.pays.map((p) => p.id)).sort();
    assert.deepEqual((await db.select().from(weddingPayments).where(eq(weddingPayments.workspaceId, kit.ONE))).map((r) => r.id).sort(), shown, at);
  }
  assert.ok(dated > 20, `${dated} costs`);
});
