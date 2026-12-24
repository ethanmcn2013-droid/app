import assert from "node:assert/strict";
import { after, afterEach, before, test } from "node:test";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { weddingGuests, weddingHouseholds, weddingSettings, workspaces } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import { olderRows } from "./older.testkit";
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
let rows: typeof import("./rows");
let example: typeof import("./example.testkit").example;
before(async () => { [save, links, kit, rules, rows, { example }] = await Promise.all([import("./save"), import("./links"), import("./stored.testkit"), import("./rules"), import("./rows"), import("./example.testkit")]); });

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

test("a question the database didn't answer never makes a good link one that isn't in use", async () => {
  key(aKey());
  const { db, open, id } = await wedding(), secret = secretIn((await open())[id]);
  assert.equal(await whose(db, secret), id);
  let asked = 0;
  // first whose link it is, then whether the wedding is being deleted: this one doesn't get through
  const shaky = new Proxy(db, { get: (to, k) => (k === "select" ? (...a: unknown[]) => { asked += 1; if (asked === 2) throw new Error("no line"); return (to.select as (...x: unknown[]) => unknown)(...a); } : Reflect.get(to, k)) }) as ToolsDatabase;
  await assert.rejects(whose(shaky, secret), /no line/);
  assert.equal(await whose(shaky, secret), id, "and the next time it is there");
});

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
  assert.deepEqual([after1[id], Object.keys(after1).length, await whose(db, one)], ["", all, null], "a page can tell it from a family that never had one");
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
  const { settings } = (await kit.storedOf(db, kit.ONE)).rows;
  assert.ok(!(h!.id in later!.links) && settings!.more!.includes(hashShareToken(sent)) && !JSON.stringify(later).includes(hashShareToken(sent)), "it waits on the server, and no page hears of it");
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
  assert.deepEqual([back.links, (await open())[id], await whose(db, one), (await rowOf(db, id)).replyLinkOffAt !== null], [{ [id]: "" }, "", null, true]);
});

test("the tools turn a link off and make a new one: every older one stops working, and every open page hears of it", async () => {
  key(aKey());
  const { db, now, open, W, id } = await wedding();
  // It was sent from the page before, too, so there are two that work.
  const sent = generateShareSecret();
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(sent) }).where(eq(weddingHouseholds.id, id));
  const first = secretIn((await open())[id]);
  const [was, rev] = [await W(), await kit.revisionOf(db, kit.ONE)];
  const opens = async (...secrets: string[]) => Promise.all(secrets.map((x) => whose(db, x)));
  assert.deepEqual(await opens(sent, first), [id, id]);

  assert.deepEqual(await links.linkWith(db, "finn", kit.ONE, id, "off"), { ok: true, rev: rev + 1, links: { [id]: "" } });
  assert.deepEqual(await opens(sent, first), [null, null]);
  const heard = await save.pullWith(db, "mara", kit.ONE, rev, now);
  assert.deepEqual([heard?.rev, heard?.links?.[id], (await open())[id]], [rev + 1, "", ""]);

  const made = await links.linkWith(db, "mara", kit.ONE, id, "new");
  assert.ok(made.ok && made.rev === rev + 2);
  const second = secretIn(made.links[id]);
  const again = await links.linkWith(db, "mara", kit.ONE, id, "new");
  assert.ok(again.ok);
  assert.deepEqual([await opens(sent, first, second, secretIn(again.links[id])), await open()], [[null, null, null, id], { ...(await open()), ...again.links }]);
  assert.ok(rules.alike(await W(), was), "and nothing else in the wedding moves");
});

test("only those who plan a wedding change a link of it, and only of a household that is on its list", async () => {
  key(aKey());
  const { db, now, open, press, id } = await wedding();
  const first = secretIn((await open())[id]);
  const rev = await kit.revisionOf(db, kit.ONE);
  const why = async (...a: Parameters<typeof links.linkWith>) => { const done = await links.linkWith(...a); return done.ok || done.why; };
  assert.deepEqual([
    await why(db, "aoife", kit.ONE, id, "off"), await why(db, "nobody", kit.ONE, id, "new"), await why(db, "aoife", kit.TWO, id, "off"), await why(db, "mara", "../x", id, "off"),
    await why(db, "mara", kit.ONE, "wh-nobody", "new"), await why(db, "mara", kit.ONE, id, "on" as "off"), await why(db, "mara", kit.ONE, [id] as never, "off"),
  ], ["denied", "denied", "refused", "denied", "refused", "refused", "refused"]);
  await db.update(workspaces).set({ archivedAt: new Date(now * 1000) }).where(eq(workspaces.id, kit.ONE));
  assert.equal(await why(db, "mara", kit.ONE, id, "off"), "denied");
  await db.update(workspaces).set({ archivedAt: null }).where(eq(workspaces.id, kit.ONE));
  assert.deepEqual([await whose(db, first), await kit.revisionOf(db, kit.ONE)], [id, rev]);
  await press("removeHousehold", id);
  assert.equal(await why(db, "finn", kit.ONE, id, "new"), "refused", "the other one has taken them off the list");
});

/* ---------- the day they were asked ---------- */

/** Families as the guest list from before left them, 60 days ago. That page never kept the day on which one was asked. */
async function olderFamilies() {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const day = 86_400;
  const at = (daysAgo: number) => kit.NOW - daysAgo * day;
  const families: [string, Partial<typeof weddingHouseholds.$inferInsert>, string?][] = [
    ["asked 40 days ago", { invitation: "sent", replyTokenHash: hashShareToken(generateShareSecret()), replyLinkAt: at(40) }],
    ["asked 12 days ago", { invitation: "sent", replyTokenHash: hashShareToken(generateShareSecret()), replyLinkAt: at(12), lastReminder: "2027-01-10" }],
    ["answered on their page", { invitation: "sent", replyTokenHash: hashShareToken(generateShareSecret()), replyLinkAt: at(40), replyVia: "link", repliedAt: at(30), replyNote: "Can’t wait" }, "attending"],
    ["asked, and never had a link", { invitation: "sent" }],
    ["answered without a link", { invitation: "sent", replyVia: "mara" }, "attending"],
    ["had a link that was turned off", { invitation: "sent", replyVia: "mara" }, "not_attending"],
    ["reminded, and not marked as asked", { lastReminder: "2026-12-20" }],
    ["not asked yet", {}],
  ];
  const ids = families.map(() => `wh-${crypto.randomUUID()}`);
  await db.insert(weddingHouseholds).values(families.map(([name, more], i) => ({ id: ids[i]!, workspaceId: kit.ONE, name, createdBy: "mara", createdAt: at(60), updatedAt: at(5), ...more })));
  await db.insert(weddingGuests).values(families.map(([, , rsvp = "awaiting"], i) => ({ id: `wg-${crypto.randomUUID()}`, workspaceId: kit.ONE, householdId: ids[i]!, firstName: "Ada", rsvp, createdAt: at(60), updatedAt: at(5) })));
  const read = (days = 0) => kit.weddingIn(db, kit.ONE, "mara", kit.NOW + days * day);
  return { db, ids, read, open: (days = 0) => save.openWith(db, "mara", kit.ONE, kit.NOW + days * day) };
}

test("opening the tools, on any day, never changes when a family from before was asked", async () => {
  for (const k of [aKey(), null]) {
    key(k);
    const { db, ids, read, open } = await olderFamilies();
    const was = await read();
    assert.deepEqual(Object.fromEntries(was.people.households.map((h) => [h.name, h.sent])), {
      "asked 40 days ago": "2026-12-06", "asked 12 days ago": "2027-01-03", "answered on their page": "2026-12-06", "asked, and never had a link": "2026-11-16",
      "answered without a link": "2026-11-16", "had a link that was turned off": "2026-11-16", "reminded, and not marked as asked": "2026-11-16", "not asked yet": null,
    });
    const later = await read(20);
    const first = await open();
    assert.ok(rules.alike({ ...first!.W, rev: 0 }, { ...was, rev: 0 }), "the page opens with what the rows said");
    assert.equal(Object.keys(first!.links).length, k ? ids.length : ids.length - 3, "and everybody has a link: without a key the three that were sent stay as they are, and can't be shown");
    assert.ok(rules.alike(await read(), was) && rules.alike(await read(20), later), "and so do the rows from then on");

    // Whatever is done to a link after that, and on whichever screen.
    for (const id of ids) await links.replyLinkWith(db, kit.ONE, id, true);
    assert.ok(rules.alike(await read(20), later), "a new link");
    for (const id of ids) await links.turnOffReplyLinkWith(db, kit.ONE, id);
    assert.ok(rules.alike(await read(20), later), "turned off");
    for (const id of ids) await links.replyLinkWith(db, kit.ONE, id);
    assert.ok(rules.alike(await read(20), later), "and one again");

    // Once the tools write a family themselves it has a day of its own, the same one.
    const W = await read();
    const N = rules.changed(W, "editHousehold", ids[3]!, { ours: "Mam’s friend" })!;
    assert.ok((await save.saveWith(db, "mara", kit.ONE, rules.diff(rules.asTyped(W), rules.asTyped(N)), await kit.revisionOf(db, kit.ONE), kit.NOW)).ok);
    const { more } = await rowOf(db, ids[3]!);
    assert.deepEqual([JSON.parse(more!).sent, "asked" in JSON.parse(more!), (await read(20)).people.households.find((h) => h.id === ids[3])!.sent], ["2026-11-16", false, "2026-11-16"]);
  }
});

test("two hundred weddings from before, by chance: links are made for all of them, and nothing else in the wedding moves", () => {
  const context = { workspaceId: kit.ONE, dayOf: (s: number) => new Date(s * 1000).toISOString().slice(0, 10), day: "2027-08-14", couple: { names: ["Mara", "Finn"] as [string, string], called: null, host: null }, cur: "EUR", accounts: [{ id: "mara", name: "Mara" }, { id: "finn", name: "Finn" }] };
  let made = 0;
  for (let seed = 1; seed <= 200; seed++) {
    key(seed % 2 ? aKey() : null);
    const was = olderRows(seed, kit.ONE, kit.NOW);
    const { rows: households, fresh } = links.withLinks(was.households, kit.NOW);
    made += fresh.length;
    for (const today of ["2027-01-15", "2027-02-20"]) assert.ok(rules.alike(rows.toWedding({ ...was, households }, { ...context, today }), rows.toWedding(was, { ...context, today })), `wedding ${seed}`);
  }
  assert.ok(made > 400, `${made} links`);
});

test("no code of a link is in what somebody can download of their account, on the list or off it", async () => {
  key(aKey());
  const { db, now, open, press, id } = await wedding();
  // One of them was sent a link from the page before, so it has two.
  await db.update(weddingHouseholds).set({ replyTokenHash: hashShareToken(generateShareSecret()), replyLinkAt: now }).where(eq(weddingHouseholds.id, id));
  await open();
  const codes = (r: typeof weddingHouseholds.$inferSelect) => [r.replyTokenHash, r.replyTokenSealed, r.replyTokenHashBefore].flatMap((code) => (code ? [code] : []));
  const rows = await db.select().from(weddingHouseholds);
  const theirs = codes(rows.find((r) => r.id === id)!);
  await press("removeHousehold", id);
  const [settings] = await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE));
  assert.ok(theirs.length === 3 && theirs.every((code) => settings!.more!.includes(code)), "off the list they wait in the settings");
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
