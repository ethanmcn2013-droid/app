import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { weddingHouseholds, workspaces } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import type { ToolsDatabase } from "./stored";

/**
 * A household's reply link: there from the start, shown for as long as it
 * works, and never a link that doesn't. With and without the key it is sealed
 * with.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/links.test.ts
 */

let save: typeof import("./save");
let links: typeof import("./links");
let kit: typeof import("./stored.testkit");
let rules: typeof import("./rules");
let example: typeof import("./example.testkit").example;
before(async () => { [save, links, kit, rules, { example }] = await Promise.all([import("./save"), import("./links"), import("./stored.testkit"), import("./rules"), import("./example.testkit")]); });

const KEYS = ["PROVIDER_TOKEN_KEY", "PROVIDER_TOKEN_KEY_VERSION", "PROVIDER_TOKEN_KEY_RETIRED"] as const;
const had = KEYS.map((k) => process.env[k] ?? null);
const set = (...to: (string | null)[]) => KEYS.forEach((k, i) => { const v = to[i] ?? null; if (v === null) delete process.env[k]; else process.env[k] = v; });
/** `old`: the key before it, which is kept only to open what it sealed. */
const key = (now: string | null, old: string | null = null) => set(now, old && "2", old && JSON.stringify({ 1: old }));
afterEach(() => set(...had));
const aKey = () => randomBytes(32).toString("base64");

async function wedding() {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const W = example("mara");
  const now = Date.parse(`${W.day.today}T12:00:00Z`) / 1000;
  await kit.asProject(db, kit.ONE, W);
  await kit.putWedding(db, kit.ONE, W, now);
  const open = async () => (await save.openWith(db, "mara", kit.ONE, now))!.links;
  /** A change by its own name in the tools, or a whole wedding as it was before (Undo), saved the way a page does. */
  const press = async (op: string | Wedding, ...a: unknown[]) => {
    const was = await kit.weddingIn(db, kit.ONE, "mara", now);
    const is = typeof op === "string" ? rules.changed(was, op, ...a) : op;
    assert.ok(is, String(op));
    const done = await save.saveWith(db, "mara", kit.ONE, rules.diff(rules.asTyped(was), rules.asTyped(is)), await kit.revisionOf(db, kit.ONE), now);
    assert.ok(done.ok, JSON.stringify(done));
    return done;
  };
  return { db, now, open, press, W: () => kit.weddingIn(db, kit.ONE, "mara", now), id: W.people.households[0]!.id, all: W.people.households.length };
}
const secretIn = (address: string | undefined): string => address!.split("/").at(-1)!;
const rowOf = async (db: ToolsDatabase, id: string) => (await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.id, id)))[0]!;
const whose = async (db: ToolsDatabase, secret: string) => (await links.findLinkWith(db, secret))?.householdId ?? null;

test("with a key every link is shown each time, and it is the same one", async () => {
  key(aKey());
  const { db, open, id, all } = await wedding();
  const one = await open();
  assert.equal(Object.keys(one).length, all);
  assert.deepEqual(await open(), one);
  assert.equal(await whose(db, secretIn(one[id])), id);
  const row = await rowOf(db, id);
  assert.ok(row.replyTokenSealed && !JSON.stringify(row).includes(secretIn(one[id])), "the secret itself is nowhere in the row");
  assert.deepEqual(await links.replyLinkWith(db, kit.ONE, id), { secret: secretIn(one[id]), replaced: false }, "asked for on the old page it is the same one too");
});

test("without a key a link is made and works, is shown when it is made, and stays as it is after", async () => {
  key(null);
  const { db, open, id, all } = await wedding();
  const one = await open();
  assert.equal(Object.keys(one).length, all);
  assert.deepEqual(await open(), {}, "nobody can say it again");
  assert.equal(await whose(db, secretIn(one[id])), id, "and it goes on working");
  assert.equal((await rowOf(db, id)).replyTokenSealed, null);
  // Whoever asks for one gets a new one then, and is told that the old one is gone.
  const next = await links.replyLinkWith(db, kit.ONE, id);
  assert.ok(next?.replaced);
  assert.deepEqual([await whose(db, next.secret), await whose(db, secretIn(one[id]))], [id, null]);
  // A key that can't be used is as good as none.
  key("nonsense");
  assert.deepEqual(await open(), {});
});

test("a key that comes later: those that were sent go on working beside the one that can be shown", async () => {
  key(null);
  const { db, open, id } = await wedding();
  const sent = secretIn((await open())[id]);
  key(aKey());
  const shown = secretIn((await open())[id]);
  assert.notEqual(shown, sent);
  assert.deepEqual([await whose(db, sent), await whose(db, shown)], [id, id]);
  assert.equal(secretIn((await open())[id]), shown);
});

test("a new key with the old one beside it changes nothing, and one without it loses no link", async () => {
  const old = aKey();
  key(old);
  const { db, open, id } = await wedding();
  const one = await open();
  key(aKey(), old);
  assert.deepEqual(await open(), one);
  key(aKey());
  const two = await open();
  assert.notEqual(two[id], one[id]);
  assert.deepEqual([await whose(db, secretIn(one[id])), await whose(db, secretIn(two[id]))], [id, id]);
});

test("a copy an older version of the app left behind is never shown", async () => {
  key(aKey());
  const { db, open, id } = await wedding();
  const old = secretIn((await open())[id]);
  // The code from before knows only the hash. It makes a new link, and leaves the sealed copy of the old one where it is.
  const theirs = generateShareSecret();
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(theirs) }).where(eq(weddingHouseholds.id, id));
  const now = secretIn((await open())[id]);
  assert.ok(now !== old && now !== theirs);
  assert.deepEqual([await whose(db, now), await whose(db, theirs), await whose(db, old)], [id, id, null], "the one that was replaced stays off");
});

test("every address a page is ever told works, also when it is only told what is new", async () => {
  key(aKey());
  const { db, now, open, id } = await wedding();
  await open();
  // Two copies that don't open: one left behind, one that is gone.
  const other = (await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, kit.ONE))).map((h) => h.id).find((x) => x !== id)!;
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(generateShareSecret()) }).where(eq(weddingHouseholds.id, id));
  await db.update(weddingHouseholds).set({ replyTokenSealed: null }).where(eq(weddingHouseholds.id, other));
  const rev = await kit.revisionOf(db, kit.ONE);
  const steps: Step[] = [[["day", "place"], "Ballyhale House"]];
  const pulled = await save.pullWith(db, "mara", kit.ONE, rev - 1, now);
  const saved = await save.saveWith(db, "mara", kit.ONE, steps, rev - 1, now);
  assert.ok(pulled?.links && saved.ok && saved.W && saved.links);
  for (const told of [pulled.links, saved.links]) {
    assert.deepEqual([id in told, other in told], [false, false]);
    for (const [household, address] of Object.entries(told)) assert.equal(await whose(db, secretIn(address)), household);
  }
  // The next time the page is opened they have one again.
  const all = await open();
  for (const household of [id, other]) assert.equal(await whose(db, secretIn(all[household])), household);
});

test("a copy only opens in its own household", async () => {
  key(aKey());
  const { db, open, id } = await wedding();
  const one = await open();
  const other = Object.keys(one).find((x) => x !== id)!;
  const { replyTokenSealed, replyTokenHash } = await rowOf(db, other);
  await db.update(weddingHouseholds).set({ replyTokenHash: null }).where(eq(weddingHouseholds.id, other));
  await db.update(weddingHouseholds).set({ replyTokenSealed, replyTokenHash }).where(eq(weddingHouseholds.id, id));
  assert.notEqual((await open())[id], one[other]);
});

test("one that was turned off opens nothing, and nobody makes a new one by themselves", async () => {
  key(aKey());
  const { db, open, id, all } = await wedding();
  const one = secretIn((await open())[id]);
  await links.turnOffReplyLinkWith(db, kit.ONE, id);
  const after1 = await open();
  assert.deepEqual([id in after1, Object.keys(after1).length, await whose(db, one)], [false, all - 1, null]);
  // Asked for, there is one again.
  const next = (await links.replyLinkWith(db, kit.ONE, id))!;
  assert.deepEqual([next.replaced, await whose(db, next.secret), secretIn((await open())[id])], [false, id, next.secret]);
});

test("a household that was taken off the list: its links open nothing, and when it is back they are the ones it had", async () => {
  key(aKey());
  const { db, open, press, W } = await wedding();
  // One was sent from the page before, and the tools have made the one they can show. Both are in somebody's phone.
  const sent = generateShareSecret();
  const start = await W();
  const [h] = start.people.households.filter((x) => x.sent && x.people.length > 1);
  const alone = start.people.households.find((x) => x.sent && x.people.length === 1 && x.invited === h!.invited)!;
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(sent) }).where(eq(weddingHouseholds.id, h!.id));
  const shown = await open();
  const theirs = async () => [await whose(db, sent), await whose(db, secretIn(shown[h!.id]))];
  assert.deepEqual(await theirs(), [h!.id, h!.id]);

  await press("removeHousehold", h!.id);
  assert.deepEqual(await theirs(), [null, null]);
  await press(start);
  assert.deepEqual(await theirs(), [h!.id, h!.id], "Undo");

  // Weeks later, after other things have been saved, and on a page that was opened in between: it is told their address.
  await press("removeHousehold", h!.id);
  for (const p of alone.people) await press("editPerson", p.id, { needs: "A high chair" });
  const later = await save.openWith(db, "finn", kit.ONE);
  const row = await kit.storedOf(db, kit.ONE);
  assert.ok(!(h!.id in later!.links) && row.rows.settings!.more!.includes(hashShareToken(sent)) && !JSON.stringify(later).includes(hashShareToken(sent)), "it waits on the server, and no page hears of it");
  const back = await press("putBack", (await W()).people.off.findIndex((x) => x.h.id === h!.id));
  assert.deepEqual(await theirs(), [h!.id, h!.id], "Put back");
  assert.deepEqual(back.links, { [h!.id]: shown[h!.id] });

  // The only one of a household is put with another one, and that is undone.
  const before1 = await W();
  await press("moveTo", alone.people[0]!.id, h!.id);
  assert.equal(await whose(db, secretIn(shown[alone.id])), null);
  await press(before1);
  assert.equal(await whose(db, secretIn(shown[alone.id])), alone.id, "a move that is undone");
  assert.equal((await kit.storedOf(db, kit.ONE)).rows.settings!.more!.includes("replyToken"), false, "nothing waits for a household that is there");
});

test("one that was turned off is off when the household comes back, too", async () => {
  key(aKey());
  const { db, open, press, W, id } = await wedding();
  const one = secretIn((await open())[id]);
  await links.turnOffReplyLinkWith(db, kit.ONE, id);
  const start = await W();
  await press("removeHousehold", id);
  const back = await press(start);
  assert.deepEqual([back.links, id in (await open()), await whose(db, one), (await rowOf(db, id)).replyLinkOffAt !== null], [undefined, false, null, true]);
});

test("no code of a link is in what somebody can download of their account, on the list or off it", async () => {
  key(aKey());
  const { db, open, press, id } = await wedding();
  await open();
  const codes = (r: typeof weddingHouseholds.$inferSelect) => [r.replyTokenHash!, r.replyTokenSealed!];
  const rows = await db.select().from(weddingHouseholds);
  await press("removeHousehold", id);
  const { exportAccountData } = await import("../../account-export");
  const all = JSON.stringify(await exportAccountData(db as never, "mara"));
  assert.ok(all.includes(rows.find((r) => r.id !== id)!.name), "the guest list is in it");
  assert.deepEqual(rows.flatMap(codes).filter((code) => all.includes(code)), []);
});

test("an archived wedding, one that is none, and a forged link all say the same", async () => {
  key(aKey());
  const { db, now, open, id } = await wedding();
  const secret = secretIn((await open())[id]);
  for (const forged of ["", "x", secret.slice(1), `${secret}x`, generateShareSecret()]) assert.equal(await whose(db, forged), null);
  await db.update(workspaces).set({ archivedAt: new Date(now * 1000) }).where(eq(workspaces.id, kit.ONE));
  assert.equal(await whose(db, secret), null);
  await db.update(workspaces).set({ archivedAt: null, activeDomain: "work" }).where(eq(workspaces.id, kit.ONE));
  assert.equal(await whose(db, secret), null);
});
