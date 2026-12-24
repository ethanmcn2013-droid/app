import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import { weddingHouseholds } from "../../db/schema";

/**
 * A wedding of the new tools in the account's export: everything they keep is
 * in it in words, whose hands it was as well, and no way into it for anybody.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/readable.test.ts
 */

let kit: typeof import("./stored.testkit");
let net: typeof import("./net.testkit");
let exported: typeof import("../../account-export");
before(async () => { [kit, net, exported] = await Promise.all([import("./stored.testkit"), import("./net.testkit"), import("../../account-export")]); });
const had = [process.env.PROVIDER_TOKEN_KEY, process.env.PROVIDER_TOKEN_KEY_VERSION];
const set = (key?: string, version?: string) => { for (const [k, v] of [["PROVIDER_TOKEN_KEY", key], ["PROVIDER_TOKEN_KEY_VERSION", version]] as const) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
after(() => set(...had));

type Tools = { weddings: { projectId: string; name: string; amounts: string; day: unknown; guests: unknown; money: { costs: { id: string; split: unknown }[] }; seating: unknown; lastChanges: { at: string; who: string | null; in: string; what: string }[] }[]; };
const exportOf = async (db: unknown, who: string) => JSON.parse(JSON.stringify(await exported.exportAccountData(db as never, who))) as { ownedWorkspaces: Tools };

test("the owner takes the whole wedding along as the tools show it, with what was done last and by whom", async () => {
  set(randomBytes(32).toString("base64"), "1");
  const { db, w, families } = await net.start(3);
  const [mara, finn] = [await w.open("mara"), await w.open("finn")];
  for (let i = 0; i < 30; i++) { await w.presses(i % 2 ? mara : finn); await w.run(900); }
  net.write(finn, families[1]!, "Finn's own words");
  await w.run(25_000);
  // A family that is off the list keeps its link for the case that it comes back. That is put away with them.
  const before = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, kit.ONE));
  assert.ok(mara.G.Store.change("removeHousehold", families[2]!));
  net.write(finn, families[1]!, "Finn's own words, once more");
  await w.run(25_000);
  const { ownedWorkspaces } = await exportOf(db, "mara"), [it, ...more] = ownedWorkspaces.weddings;
  assert.deepEqual([more.length, it!.projectId, it!.name, it!.amounts], [0, kit.ONE, "Mara & Finn", "in cents"]);
  const { day, people, money, room } = JSON.parse(JSON.stringify(await kit.weddingIn(db, kit.ONE, "mara"))) as Record<string, unknown>;
  assert.deepEqual({ people: it!.guests, money: it!.money, room: it!.seating }, { people, money, room });
  assert.deepEqual(Object.keys(it!.day as object).sort(), Object.keys(day as object).sort());
  assert.ok(it!.lastChanges.some((x) => x.who === "Finn" && x.in === "guests" && /^You wrote down the note about /.test(x.what)), JSON.stringify(it!.lastChanges.slice(-4)));
  assert.ok(it!.lastChanges.every((x) => !Number.isNaN(Date.parse(x.at))));
  assert.deepEqual([...new Set(it!.lastChanges.map((x) => x.who))].sort(), ["Finn", "Mara"]);

  // Nobody gets into it with the export: no family's link, in no form.
  const text = JSON.stringify(ownedWorkspaces), rows = await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, kit.ONE)), links = Object.values(mara.CORE.core.links ?? {}).filter(Boolean);
  assert.ok(links.length > 5 && rows.some((r) => r.replyTokenSealed) && before.length === rows.length + 1);
  for (const secret of [...links.map((l) => l.split("/").at(-1)!), ...[...before, ...rows].flatMap((r) => [r.replyTokenHash, r.replyTokenSealed, r.replyTokenHashBefore].filter((x): x is string => Boolean(x)))]) assert.ok(!text.includes(secret));

  // It is the owner's. Somebody who plans with her has their own footprint in the export, and a stranger nothing at all.
  for (const who of ["finn", "aoife"]) assert.doesNotMatch(JSON.stringify((await exportOf(db, who)).ownedWorkspaces), /Finn's own words/);
  assert.deepEqual((await exportOf(db, "finn")).ownedWorkspaces.weddings, []);
});

test("a wedding that can't be put into words doesn't stop the export", async () => {
  const broken = { select: () => { throw new Error("no such column"); } };
  assert.deepEqual(await (await import("./readable")).readableWeddings(broken as never, [kit.ONE], "mara"), [{ projectId: kit.ONE, name: null, unreadable: true }]);
});
