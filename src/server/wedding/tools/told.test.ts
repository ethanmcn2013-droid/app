import assert from "node:assert/strict";
import { before, test } from "node:test";
import { eq } from "drizzle-orm";
import { users, weddingSettings, workspaceMembers } from "../../db/schema";
import type { Page } from "./net.testkit";

/**
 * What the other one of the two did is said beside Undo, with their name:
 * "Finn: Fiona can't come." The sentences come from the page they were pressed
 * on, and who it was from the server (`told.ts`, and `words` in
 * `wedding-tools/core/net.js`).
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/told.test.ts
 */

let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let told: typeof import("./told");
let save: typeof import("./save");
let rules: typeof import("./rules");
before(async () => { [kit, net, told, save, rules] = await Promise.all([import("./stored.testkit"), import("./net.testkit"), import("./told"), import("./save"), import("./rules")]); });

/** What a page said of the other one, in the tool that was up. */
const lines = (p: Page) => p.heard.filter((h) => h.op === "theirs").map((h) => h.line);
/** They press something by its own name, as the tools do. */
const guests = (p: Page, op: string, ...a: unknown[]) => { p.wake("guests"); assert.ok(p.G.Store.change(op, ...a), op); };
const money = (p: Page, op: string, ...a: unknown[]) => { p.wake("money"); assert.ok(p.M.Store.change(op, ...a), op); };
const person = (p: Page, first: string) => { for (const h of p.CORE.core.W.people.households) for (const x of h.people) if (x.first === first) return { h, x }; assert.fail(first); };
const cost = (p: Page, name: string) => p.CORE.core.W.money.costs.find((c) => c.name === name)!.id;

test("each of the two hears of the other's, with the name, and not of their own", async () => {
  const { w } = await net.start(1);
  const [mara, finn] = [await w.open("mara"), await w.open("finn")];
  assert.deepEqual([mara.first.me, finn.first.me, (mara.CORE.core as unknown as { me: number }).me, (finn.CORE.core as unknown as { me: number }).me], [0, 1, 0, 1]);
  await w.run(1000);
  const fiona = person(finn, "Fiona");
  guests(finn, "reply", fiona.x.id, "no");
  await w.run(24_000);
  money(mara, "price", cost(mara, "Photography"), 275_000);
  await w.run(24_000);
  assert.deepEqual([lines(mara).length, lines(finn)], [1, ["Mara changed the price of Photography."]], "and no amount");
  assert.match(lines(mara)[0]!, /^Finn: Fiona can't come\b.*\./);
  // It leads to where it was done, from another tool. At home it is there already.
  const [one, two] = [mara.heard.find((h) => h.op === "theirs")!, finn.heard.find((h) => h.op === "theirs")!];
  assert.deepEqual([one.in, one.to, one.last, one.touched.includes(fiona.h.id)], ["guests", null, false, true]);
  assert.deepEqual([two.in, two.to, two.last], ["guests", { part: "money", id: cost(mara, "Photography") }, false]);
  // Undo is still about one's own.
  assert.deepEqual([mara, finn].map((p) => p.CORE.core.back.map((h) => h.text.slice(0, 11))), [["Photography"], ["\u2068Fiona\u2069 can"]]);
  mara.G.Store.undo();
  await w.run(6000);
  assert.deepEqual([person(mara, "Fiona").x.reply, lines(finn).at(-1)], ["no", "Mara took back: Changed the price of Photography."]);
});

test("nobody is told of what they did themselves in another window, or on their phone", async () => {
  const { w } = await net.start(2);
  const disk = new Map<string, string>(), [a, b, phone] = [await w.open("mara", disk), await w.open("mara", disk), await w.open("mara")];
  await w.run(1000);
  guests(a, "reply", person(a, "Fiona").x.id, "no");
  await w.run(45_000);
  for (const p of [b, phone]) assert.deepEqual([person(p, "Fiona").x.reply, lines(p), p.told], ["no", [], []]);
});

test("several presses in one save are the last of them, and how many more", async () => {
  const { w } = await net.start(3);
  const [mara, finn] = [await w.open("mara"), await w.open("finn")];
  await w.run(1000);
  const names = ["Photography", "Flowers", "Music", "Cake"].filter((n) => finn.CORE.core.W.money.costs.some((c) => c.name === n)), l = finn.CORE.core.W.people.households.filter((h) => h.id !== person(finn, "Fiona").h.id).slice(0, 4);
  for (const h of l) guests(finn, "editHousehold", h.id, { ours: `about ${h.name}` });
  guests(finn, "reply", person(finn, "Fiona").x.id, "no");
  await w.run(24_000);
  assert.equal(w.asked.filter((x) => x.ask.steps).length, 1);
  assert.match(lines(mara).join("|"), /^Finn: Fiona can't come[^.]*, and 4 more changes\./);
  // Done and taken back again is nothing to tell. What is left is.
  const cakes = names[0]!;
  money(finn, "price", cost(finn, cakes), 111_100); finn.G.Store.undo();
  guests(finn, "editHousehold", l[0]!.id, { address: "1 Main Street" });
  await w.run(6000);
  assert.deepEqual(lines(mara).slice(1), [`Finn wrote down the address for ${l[0]!.name}.`], "and it says whose, because no card is open here");
  money(finn, "price", cost(finn, cakes), 111_100); finn.G.Store.undo();
  await w.run(6000);
  assert.equal(lines(mara).length, 2);
  // A whole train ride: only the last five sentences go along, and the number is still the true one.
  w.offline = true;
  for (const h of finn.CORE.core.W.people.households.slice(0, 12)) { net.write(finn, h.id, `on the train, ${h.name}`); await w.run(3000); }
  w.offline = false;
  await w.run(8000);
  // The first one had gone out by itself, so she may hear of it by itself.
  const ride = lines(mara).slice(2);
  assert.equal(ride.reduce((n, t) => n + 1 + Number(/, and (\d+) more changes?\.$/.exec(t)?.[1] ?? 0), 0), 12, ride.join(" | "));
});

test("a sentence with markup in it is only text, and signs that nobody sees are gone", async () => {
  const { w } = await net.start(4);
  const [mara, finn] = [await w.open("mara"), await w.open("finn")];
  await w.run(1000);
  money(finn, "put", { name: "<img src=x onerror=alert(1)>", amount: 10_000 });
  await w.run(24_000);
  assert.deepEqual(lines(mara), ["Finn added <img src=x onerror=alert(1)>."]);
  const long = "x".repeat(200);
  assert.deepEqual(told.didOf([{ part: "guests", text: "A\u202ecba\u2066who=1\u2069\n\u0000 B", at: "wh-1" }, { part: "money", text: long, at: "<b>" }, { part: "photos", text: "no such tool" }, { part: "guests", text: " \n " }, { part: "guests" }, null, "text"]),
    [], "only the last five are looked at, and none of these makes sense");
  assert.deepEqual(told.didOf([{ part: "guests", text: "A\u202ecba\u2066who=1\u2069\n\u0000 B", at: "wh-1" }, { part: "money", text: long, at: "<b>" }]),
    [{ part: "guests", text: "A cba who=1 B", at: "wh-1" }, { part: "money", text: "x".repeat(160), at: null }]);
  for (const nothing of [null, undefined, 7, "x", {}, [[]]]) assert.deepEqual(told.didOf(nothing), []);
});

test("a page from before, which says nothing in words, still saves, and nonsense in it is no reason to lose a press", async () => {
  const { db, now, w, is } = await net.start(5);
  const mara = await w.open("mara"), W = await is(), h = W.people.households[0]!;
  await w.run(1000);
  let rev = await kit.revisionOf(db, kit.ONE);
  for (const [i, did] of [undefined, "no list", [{ part: "guests" }], [{ part: "guests", text: 7, at: {} }]].entries()) {
    const steps = [[["mark"], [`0000000${i}-1111-4111-8111-000000000000`, null, { nr: 1, was: [], said: {}, now: 0, ...(did !== undefined && { did }) }]], [["people", "households", h.id, "ours"], `note ${i}`]];
    const said = await save.saveWith(db, "finn", kit.ONE, steps, rev, now);
    assert.ok(said.ok);
    rev = said.rev;
  }
  await w.run(24_000);
  assert.deepEqual([net.noteOf(mara.CORE.core.W, h.id), lines(mara)], ["note 3", []]);
});

test("the last thirty are kept, far below what the row can hold, and they are no part of the wedding", async () => {
  const { db, w, is } = await net.start(6);
  const finn = await w.open("finn"), of = async () => (await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE)))[0]!;
  const had = (await of()).more, id = person(finn, "Fiona").h.id;
  for (let i = 0; i < 40; i++) { net.write(finn, id, `note ${i}`); await w.run(1200); }
  const row = await of(), { did, ...rest } = JSON.parse(row.more!) as { did: unknown[][] };
  assert.deepEqual([did.length, did[0]![0], did.at(-1)![0], new Set(did.map((x) => x[1])).size], [30, row.revision - 29, row.revision, 1]);
  assert.doesNotMatch(JSON.stringify(did), /finn/i, "who it was stands there as a short sum");
  assert.deepEqual(rest, had === null ? {} : JSON.parse(had));
  const most = told.together(null, told.doneBy("finn", 1e6, 1e10, Array.from({ length: 200 }, () => ({ part: "seating" as const, text: "\u{1F382}".repeat(160), at: "w".repeat(80) }))))!;
  assert.ok(most.length < 20_000, `${most.length} letters of 2,000,000`);
  // The rows still say the same wedding, and a guest's answer keeps what stands there.
  assert.deepEqual([rules.wrong(await is()), told.apart(row.more).more === null || JSON.stringify(rest) === told.apart(row.more).more], [[], true]);
});

test("somebody else in the planning has their own name, and whoever has left it has none", async () => {
  const { db, w } = await net.start(7);
  await db.insert(users).values({ id: "anna", clerkId: "anna", handle: "anna", name: "Anna Byrne", email: "anna@example.test", initials: "A", color: "fixture" });
  await db.insert(workspaceMembers).values({ workspaceId: kit.ONE, userId: "anna", role: "member", joinedAt: new Date(3_000_000) });
  const [mara, anna] = [await w.open("mara"), await w.open("anna")];
  assert.equal(anna.first.me, null);
  await w.run(1000);
  guests(anna, "reply", person(anna, "Fiona").x.id, "no");
  await w.run(24_000);
  assert.match(lines(mara)[0]!, /^Anna: Fiona can't come/);
  money(anna, "price", cost(anna, "Photography"), 275_000);
  await w.run(1000);
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, "anna"));
  await w.run(6000);
  assert.equal(lines(mara).at(-1), "Changed the price of Photography.", "it doesn't say that Mara did it");
});

test("who of the couple somebody is, by their first name, and nobody when it isn't sure", () => {
  const at = (names: [string, string] | null, ...accounts: (string | null)[]) => accounts.map((_, i) => told.placeOf({ couple: { names, called: null, host: null }, accounts: accounts.map((name, j) => ({ id: String(j), name })) }, String(i)));
  assert.deepEqual(at(["Mara", "Finn"], "Mara", "Finn"), [0, 1]);
  assert.deepEqual(at(["Mara", "Finn"], "Finn", "Mara"), [1, 0]);
  assert.deepEqual(at(["Mara", "Finn"], "Mary", "Finn"), [null, 1], "Mary may be Mara's mother");
  assert.deepEqual(at(["Mara", "Finn"], "Mary", "Mara", "Finn"), [null, 0, 1]);
  assert.deepEqual(at(["Dan", "Órla"], "Daniel", "orla"), [0, 1]);
  assert.deepEqual(at(["Dan", "Ana"], "Dan", "Daniela"), [0, null]);
  assert.deepEqual(at(["Sam", "Sam"], "Sam", "Sam"), [null, null]);
  assert.deepEqual(at(["Mara", "Finn"], null, "Zoe"), [null, null]);
  assert.deepEqual(at(null, "Mara", "Finn"), [null, null]);
  assert.deepEqual(at(["Aoife Kelly", "Conor Walsh"], "Aoife", "Conor"), [0, 1]);
});
