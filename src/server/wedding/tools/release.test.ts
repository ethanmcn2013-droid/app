import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { before, test } from "node:test";
import { diffGuestLists, newGuestId, newHouseholdId } from "@/lib/wedding/guest-sync";
import type { Household } from "@/lib/wedding/guests";
import { diffMoney, newMoneyId, type MoneyState } from "@/lib/wedding/money-sync";
import type { SavedPlan, SeatingState } from "@/lib/wedding/seating";
import { rebaseSeating } from "@/lib/wedding/seating-rebase";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import type { ToolsDatabase } from "./stored";

/**
 * A window that stays open over a release. On one side of it stand the screens
 * from before, on the other the new tools, and both write into the same rows.
 *
 * Before: what an old window sends is what its server functions do with it.
 * They are in the new release too (`src/server/actions/wedding-guests.ts`).
 * After: the way back (`NEXT_PUBLIC_WEDDING_TOOLS=off`) is built, and somebody
 * still has the new tools open.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/release.test.ts
 */

process.env.NEXT_PUBLIC_WEDDING_TOOLS = "off"; // for this file the way back is live. The address may not mind

let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let rules: typeof import("./rules");
let guests: typeof import("../guests");
let sync: typeof import("../guest-sync");
let money: typeof import("../money");
let seating: typeof import("../seating");
let settings: typeof import("../settings");
let guard: typeof import("../write-guard");
before(async () => {
  [kit, net, rules, guests, sync, money, seating, settings, guard] = await Promise.all([
    import("./stored.testkit"), import("./net.testkit"), import("./rules"), import("../guests"), import("../guest-sync"), import("../money"), import("../seating"), import("../settings"), import("../write-guard"),
  ]);
});

/** What a window with the screens from before has in it. */
type Old = Readonly<{ households: readonly Household[]; money: MoneyState; plan: SeatingState }>;
const opened = async (db: ToolsDatabase): Promise<Old> => {
  const [list, spent, plan] = [await guests.readGuestListWith(db as never, kit.ONE), await money.readMoneyWith(db as never, kit.ONE), await seating.readSeatingStateWith(db as never, kit.ONE)];
  return { households: list.households, money: spent, plan };
};
/** What it sends goes through the same functions as in its server actions. */
const write = async <T>(db: ToolsDatabase, f: (tx: never, ws: string, memberIds: ReadonlySet<string>) => Promise<T>) => {
  const said = await guard.runWeddingWrite(db as never, "finn", kit.ONE, async (ws, tx) => f(tx as never, ws, new Set((await settings.readWeddingPartnersWith(tx, ws)).map((p) => p.id))));
  assert.ok(said.ok, said.ok ? "" : said.message);
  return said.value;
};
const saveList = (db: ToolsDatabase, was: readonly Household[], is: readonly Household[]) => write(db, (tx, ws, memberIds) => sync.applyGuestOpsWith(tx, { workspaceId: ws, actorUserId: "finn", memberIds }, diffGuestLists(was, is)));
const saveMoney = (db: ToolsDatabase, was: MoneyState, is: MoneyState) => write(db, (tx, ws, memberIds) => money.applyMoneyOpsWith(tx, { workspaceId: ws, memberIds }, diffMoney(was, is)));
const savePlan = (db: ToolsDatabase, plan: SavedPlan, revision: number) => write(db, (tx, ws, memberIds) => seating.saveSeatingWith(tx, { workspaceId: ws, memberIds, actorUserId: "finn" }, plan, revision));

const change = (was: Wedding, is: Wedding): Step[] => [...rules.diff(net.bare(was) as never, net.bare(is) as never)];
/** Where something is different: "people households wh-1 people wg-2 reply". ">" is the order of a list. */
const where = (steps: readonly Step[]): string[] => steps.map(([p]) => p.join(" "));
const byId = <T extends { id: string }>(l: readonly T[], id: string): T => { const found = l.find((x) => x.id === id); assert.ok(found, id); return found; };

test("what an old window presses arrives, and nothing else of what the new tools keep has changed", async () => {
  let pressed = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const { db, w, is } = await net.start(seed, (["mara", "late", "changed"] as const)[seed % 3]);
    const mara = await w.open("mara");
    // The new tools have been used for a while: prices for each guest, free chairs, turned tables, quotes, people taken off.
    for (let i = 0; i < 40; i++) await w.presses(mara);
    await w.run(6000);
    const old = await opened(db); // the old window as it was opened
    for (let i = 0; i < 25; i++) await w.presses(mara);
    await w.run(6000);
    const one = <T>(l: readonly T[]): T => l[Math.floor(w.R() * l.length)]!;
    /** It presses, and only `parts` may be different then. */
    const press = async (at: string, parts: readonly RegExp[], f: () => Promise<unknown>) => {
      const was = await is(), rev = await kit.revisionOf(db, kit.ONE);
      await f();
      const now = await is(), steps = change(was, now);
      assert.deepEqual([rules.wrong(now), await kit.revisionOf(db, kit.ONE)], [[], rev + 1], `${seed} ${at}`);
      assert.deepEqual(where(steps).filter((p) => !parts.some((x) => x.test(p))), [], `${seed} ${at}`);
      await w.run(25_000);
      assert.deepEqual(change(now, mara.CORE.core.W), [], `${seed} ${at}: the new window has heard of it`);
      pressed++;
      return { was, now, steps };
    };

    const now0 = await is();
    const still = old.households.filter((h) => now0.people.households.some((x) => x.id === h.id && h.guests.every((g) => x.people.some((p) => p.id === g.id))));
    const h = one(still.filter((x) => x.guests.length)), g = one(h.guests);
    const edit = (f: (h: Household) => Household) => saveList(db, old.households, old.households.map((x) => (x === h ? f(x) : x)));
    const answered = g.rsvp === "attending" ? "not_attending" as const : "attending" as const;
    await press("a reply", [new RegExp(`^people households ${h.id} (people|came) `), /^room tables \S+ seats/, /^room (freed|queue)/, /^money costs \S+ pays/], () => edit((x) => ({ ...x, guests: x.guests.map((y) => (y === g ? { ...y, rsvp: answered } : y)) })));
    assert.equal(byId(byId((await is()).people.households, h.id).people, g.id).reply, answered === "attending" ? "yes" : "no");
    await press("a note", [new RegExp(`^people households ${h.id} ours$`)], () => edit((x) => ({ ...x, notes: `a note from before ${seed}` })));
    assert.equal(net.noteOf(await is(), h.id), `a note from before ${seed}`);
    const id = newHouseholdId();
    await press("a new family", [new RegExp(`^people households ${id}`), /^people households >$/], () => saveList(db, old.households, [...old.households, { ...h, id, name: "Old Window", notes: null, guests: [{ ...g, id: newGuestId(), firstName: "Olda", lastName: "Window", rsvp: "awaiting", dietary: null, plusOneOf: null }] }]));
    assert.equal(byId((await is()).people.households, id).people[0]!.first, "Olda");

    // One that was cancelled since has nothing left to pay, so a payment for it stays in its row and isn't shown.
    const costs = old.money.costs.filter((c) => now0.money.costs.some((x) => x.id === c.id && x.state !== "cancelled")), c = one(costs);
    const book = (f: (c: MoneyState["costs"][number]) => MoneyState["costs"][number]) => saveMoney(db, old.money, { ...old.money, costs: old.money.costs.map((x) => (x === c ? f(x) : x)) });
    const pay = newMoneyId("wp");
    await press("a payment", [new RegExp(`^money costs ${c.id} `)], () => book((x) => ({ ...x, payments: [...x.payments, { id: pay, label: "From before", amount: 40, due: now0.day.today, paid: null, recordedBy: null }] })));
    assert.equal(byId(byId((await is()).money.costs, c.id).pays, pay).amount, 4000);
    await press("a cost", [/^money costs (>|wc-\S+)$/, /^money later/], () => saveMoney(db, old.money, { ...old.money, costs: [...old.money.costs, { ...c, id: newMoneyId("wc"), name: "From before", payments: [], quotes: [], perPerson: null, amount: 90, state: "estimate" }] }));

    // Seating sends the whole plan with the number it had. That number is an old one, so nothing is written, and the newest plan comes back.
    const plan = old.plan.plan, table = plan.tables.find((t) => (plan.at[t.id]?.length ?? 0) > 1);
    if (!table) continue;
    const who = plan.at[table.id]![0]!, mine: SavedPlan = { ...plan, at: { ...plan.at, [table.id]: plan.at[table.id]!.slice(1) } };
    const was = await is(), said = await savePlan(db, mine, old.plan.revision);
    if (said.saved) { assert.deepEqual(where(change(was, await is())).filter((p) => !/^room (tables \S+ seats|freed|queue)/.test(p)), []); continue; } // nobody has touched the plan since
    assert.deepEqual(change(was, await is()), [], `${seed}: an old plan writes nothing`);
    if (!said.latest.plan.tables.some((t) => t.id === table.id)) continue;
    const again = rebaseSeating(said.latest.plan, plan, mine);
    const { now } = await press("the plan once more, on top of the newest", [/^room tables \S+ seats/, /^room (freed|queue)/], async () => assert.ok((await savePlan(db, again, said.latest.revision)).saved));
    assert.ok(!byId(now.room.tables, table.id).seats.includes(who), "whoever was taken from the table is gone from it");
  }
  assert.ok(pressed > 55, `${pressed}`);
});

test("after the way back the new tools still open somewhere save everything, and the old screens open on it", async () => {
  assert.equal((await import("@/components/app/wedding/tools/which")).TOOLS_ON, false);
  const { db, w, is } = await net.start(77);
  const mara = await w.open("mara");
  for (let i = 0; i < 80; i++) { await w.presses(mara); await w.run(500); }
  mara.close(); // with whatever was pressed last on its way
  await w.run(60_000);
  assert.deepEqual([w.nos, change(mara.CORE.core.W, await is())], [[], []]);
  const old = await opened(db), W = await is();
  assert.equal(old.households.length, W.people.households.length);
  assert.equal(old.money.costs.length, W.money.costs.length);
  assert.equal(Object.values(old.plan.plan.at).flat().length, W.room.tables.flatMap((t) => t.seats.filter(Boolean)).length);
});

test("nothing between the address and the rows asks whether the new tools are switched on", () => {
  for (const f of ["../../../app/api/wedding-tools/route.ts", "../../../app/day/[token]/route.ts", "../../../app/reply/[token]/route.ts", "run-sheet.ts", "run-links.ts", "http.ts", "save.ts", "stored.ts", "says.ts", "check.ts", "rules.ts", "rows.ts", "links.ts", "told.ts"]) {
    assert.doesNotMatch(readFileSync(new URL(f, `file:///${__dirname.replaceAll("\\", "/")}/`), "utf8"), /WEDDING_TOOLS\b|tools\/which/, f);
  }
});
