import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import type { Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { projectDriveOperations, weddingGuests, weddingHouseholds, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import type { ToolsDatabase } from "./stored";

/**
 * Saving: what a page sends goes into the rows, all of it or nothing, for
 * those who plan this wedding and nobody else.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/save.test.ts
 */

let save: typeof import("./save");
let kit: typeof import("./stored.testkit");
let walk: typeof import("./walk.testkit");
let rules: typeof import("./rules");
let example: typeof import("./example.testkit").example;
let ids: typeof import("./example.testkit");
let wire: typeof import("./wire.testkit");
before(async () => {
  [save, kit, walk, rules, ids, wire] = await Promise.all([import("./save"), import("./stored.testkit"), import("./walk.testkit"), import("./rules"), import("./example.testkit"), import("./wire.testkit")]);
  ({ example } = ids);
});

const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`) / 1000;
const doc = ({ rev: _, ...W }: Wedding) => W;
/** What a page sends: the steps, and before them which save this is and what the wedding is now. */
const steps = (was: Wedding, is: Wedding, mark = crypto.randomUUID()): Step[] => {
  const { couple: _c, called: _n, host: _h, day: _d, today: _t, cur: _m, ...day } = is.day;
  return [[["mark"], [mark, rules.digest({ day, people: is.people, money: is.money, room: is.room })]], ...rules.diff(doc(rules.asTyped(was)), doc(rules.asTyped(is)))];
};
async function wedding(name: Parameters<typeof example>[0] = "mara") {
  const { db, client, cleanup } = await kit.seeded();
  after(cleanup);
  const W = example(name);
  const now = noon(W.day.today);
  await kit.asProject(db, kit.ONE, W);
  await kit.putWedding(db, kit.ONE, W, now);
  return { db, client, now, W: await kit.weddingIn(db, kit.ONE, "mara", now) };
}
const change = (W: Wedding, op: string, ...a: unknown[]): Wedding => {
  const N = rules.changed(W, op, ...a);
  assert.ok(N, op);
  return N;
};
const alikeDay = (a: Wedding, b: Wedding) => rules.alike(a.day, b.day);
const everything = (db: ToolsDatabase, ws: string, now: number) => kit.storedOf(db, ws, "mara", now).then((s) => s.rows);

test("whatever is pressed on a page is in the rows a moment later, and the page never has to be put right", async () => {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  let W: Wedding | null = null;
  let now = 0;
  const all: [Wedding, string, boolean][] = [];
  let names = new Map<string, string>();
  const n = await walk.walk(7, 24, 900, (is, at, first) => {
    if (first) names = new Map();
    all.push([ids.withNewIds(is, names), at, first]);
  });
  for (const [is, at, first] of all) {
    if (first) {
      now = noon(is.day.today);
      await kit.asProject(db, kit.ONE, is);
      await kit.putWedding(db, kit.ONE, is, now);
      W = await kit.weddingIn(db, kit.ONE, "mara", now);
    }
    const N: Wedding = { ...is, day: { ...W!.day }, people: { ...is.people, ids: { h: 0, p: 0 } } };
    const rev = await kit.revisionOf(db, kit.ONE);
    const done = await save.saveWith(db, "mara", kit.ONE, steps(W!, N), rev, now);
    assert.ok(done.ok, `${at}: ${JSON.stringify(done)}`);
    assert.equal(done.W, undefined, `${at}: the page had to be put right\n${JSON.stringify(rules.diff(doc(N), (done.W ?? doc(N)) as Wedding)).slice(0, 700)}`);
    W = N;
  }
  assert.ok(n > 80, `${n} presses`);
});

test("two of them change the wedding at the same time: both changes stay, and whoever is behind gets the whole of it", async () => {
  const { db, now, W } = await wedding();
  const both = kit.oneByOne(db);
  const rev = await kit.revisionOf(db, kit.ONE);
  const [h, k] = W.people.households.filter((x) => x.sent && x.people.every((p) => !p.reply));
  const hers = change(W, "reply", h!.people[0]!.id, "yes");
  const his = change(W, "reply", k!.people[0]!.id, "no");
  const [one, two] = await Promise.all([save.saveWith(both, "mara", kit.ONE, steps(W, hers), rev, now), save.saveWith(both, "finn", kit.ONE, steps(W, his), rev, now)]);
  assert.ok(one.ok && two.ok);
  assert.deepEqual([one.rev, two.rev, one.W, Boolean(two.W)], [rev + 1, rev + 2, undefined, true]);
  const now2 = await kit.weddingIn(db, kit.ONE, "mara", now);
  assert.deepEqual(rules.alike(two.W, doc(now2)), true);
  const reply = (id: string) => now2.people.households.flatMap((x) => x.people).find((p) => p.id === id)!.reply;
  assert.deepEqual([reply(h!.people[0]!.id), reply(k!.people[0]!.id)], ["yes", "no"]);

  // They ask for what is new, and are told only when there is something.
  assert.equal(await save.pullWith(db, "mara", kit.ONE, two.rev, now), null);
  const pulled = await save.pullWith(db, "mara", kit.ONE, one.rev, now);
  assert.deepEqual([pulled?.rev, rules.alike(pulled?.W, doc(now2))], [rev + 2, true]);
});

test("two of them empty the same household: it goes with the last of its people, and both can be put back", async () => {
  const { db, now, W } = await wedding();
  const two = W.people.households.filter((h) => h.people.length === 2 && h.people.every((p) => p.first));
  const [gone, split] = [two[0]!, two[1]!];
  const rev = await kit.revisionOf(db, kit.ONE);
  const other = W.people.households.find((h) => h !== gone && h !== split && h.people.length > 2)!;
  // Mara: one of each. Finn hasn't heard of it, takes off the first one's other half, gives the second one's an invitation of their own, and answers for somebody else.
  const hers = change(change(W, "removePerson", gone.people[0]!.id), "removePerson", split.people[0]!.id);
  const his = change(change(change(W, "removePerson", gone.people[1]!.id), "moveTo", split.people[1]!.id, "new"), "replyAll", other.id, "no");
  assert.ok((await save.saveWith(db, "mara", kit.ONE, steps(W, hers), rev, now)).ok);
  const done = await save.saveWith(db, "finn", kit.ONE, steps(W, his), rev, now);
  assert.ok(done.ok && done.W, JSON.stringify(done));
  const is = await kit.weddingIn(db, kit.ONE, "mara", now);
  assert.deepEqual([gone.id, split.id].map((id) => is.people.households.some((h) => h.id === id)), [false, false]);
  assert.ok(is.people.households.find((h) => h.id === other.id)!.people.every((p) => p.reply === "no"), "what else was in the save counts too");
  assert.deepEqual(rules.wrong(is), []);
  let back = is;
  for (const p of [...gone.people, split.people[0]!]) back = change(back, "putBack", back.people.off.findIndex((x) => x.h.people.some((y) => y.id === p.id)));
  assert.deepEqual([...back.people.households.find((h) => h.id === gone.id)!.people].map((p) => p.id).sort(), gone.people.map((p) => p.id).sort());
  assert.ok((await save.saveWith(db, "finn", kit.ONE, steps(is, back), await kit.revisionOf(db, kit.ONE), now)).ok);
});

test("the venue, the town and the times can be left empty, however a page says so", async () => {
  const { db, now, W } = await wedding();
  const FIELDS = ["place", "where", "at", "eveningAt"] as const;
  const full = change(W, "setUp", { place: "The Orchard", where: "County Wicklow", at: "2 o’clock", eveningAt: "8 o’clock" });
  let rev = await kit.revisionOf(db, kit.ONE);
  const send = async (list: Step[]) => {
    const done = await save.saveWith(db, "mara", kit.ONE, list, rev, now);
    assert.ok(done.ok, JSON.stringify([list.at(-1), done]));
    rev = done.rev;
    return done;
  };
  for (const k of FIELDS) {
    const before = await kit.weddingIn(db, kit.ONE, "mara", now);
    if (!alikeDay(before, full)) await send(steps(before, full));
    const pressed = await send(steps(full, change(full, "setUp", { [k]: "" })));
    assert.equal(pressed.W, undefined, "and the page isn't put right for it");
    for (const nothing of [[["day", k], null], [["day", k]]] as Step[]) {
      await send([[["day", k], "Something"]]);
      await send([nothing]);
      assert.deepEqual((await kit.weddingIn(db, kit.ONE, "mara", now)).day, { ...full.day, [k]: "" });
    }
  }
});

test("one chair, two people at the same moment: the newest press has it, and nobody sits twice", async () => {
  const { db, now, W } = await wedding();
  const rev = await kit.revisionOf(db, kit.ONE);
  const seated = new Set(W.room.tables.flatMap((t) => t.seats));
  const [a] = W.people.households.filter((h) => h.invited === "day").flatMap((h) => h.people).filter((p) => p.reply === "yes" && !seated.has(p.id)).map((p) => p.id);
  const free = W.room.tables.flatMap((t) => t.seats.flatMap((x, i) => (x === null ? [[t.id, i] as const] : [])));
  assert.ok(a && free.length > 1);
  const sit = (id: string, [at, i]: readonly [string, number]): Wedding => ({ ...W, room: { ...W.room, tables: W.room.tables.map((t) => (t.id === at ? { ...t, seats: t.seats.map((x, j) => (j === i ? id : x)) } : t)) } });
  assert.ok((await save.saveWith(db, "mara", kit.ONE, steps(W, sit(a, free[0]!)), rev, now)).ok);
  const done = await save.saveWith(db, "finn", kit.ONE, steps(W, sit(a, free[1]!)), rev, now);
  assert.ok(done.ok && done.W);
  const now2 = await kit.weddingIn(db, kit.ONE, "mara", now);
  assert.deepEqual(rules.wrong(now2), []);
  assert.deepEqual(now2.room.tables.flatMap((t) => t.seats.flatMap((x, i) => (x === a ? [[t.id, i]] : []))), [[...free[1]!]]);
});

test("a save whose answer was lost comes again, and counts once", async () => {
  const { db, now, W } = await wedding();
  const { rev } = (await save.openWith(db, "mara", kit.ONE, now))!;
  const h = W.people.households[3]!;
  const sent = steps(W, change(W, "replyAll", h.id, "no"));
  const first = await save.saveWith(db, "mara", kit.ONE, sent, rev, now);
  assert.deepEqual(first, { ok: true, rev: rev + 1 });
  const again = await save.saveWith(db, "mara", kit.ONE, sent, rev, now);
  assert.ok(again.ok);
  assert.deepEqual([again.rev, again.W], [rev + 1, undefined], "nothing else has happened since, so there is nothing to say");
  const W1 = await kit.weddingIn(db, kit.ONE, "mara", now);
  const back = await save.saveWith(db, "finn", kit.ONE, steps(W1, change(W1, "replyAll", h.id, "yes")), rev + 1, now);
  assert.ok(back.ok);
  // Finn has said yes for them since. The old save that comes once more doesn't undo that.
  const third = await save.saveWith(db, "mara", kit.ONE, sent, rev, now);
  assert.ok(third.ok && third.W && third.rev === rev + 2);
  assert.ok((await kit.weddingIn(db, kit.ONE, "mara", now)).people.households.find((x) => x.id === h.id)!.people.every((p) => p.reply === "yes"));
});

test("a new household has its link at once, and the page is told that one and no other", async () => {
  const { db, now, W } = await wedding();
  const opened = await save.openWith(db, "mara", kit.ONE, now);
  assert.ok(opened);
  const N = change(W, "addHousehold", { name: "", group: null, people: [{ first: "Ada", last: "New", child: false }] });
  const made = N.people.households.at(-1)!;
  const done = await save.saveWith(db, "mara", kit.ONE, steps(W, N), opened.rev, now);
  assert.ok(done.ok && !done.W);
  assert.deepEqual(Object.keys(done.links ?? {}), [made.id]);
  assert.match(done.links![made.id]!, /^https?:\/\/[^/]+\/reply\/[\w-]{43}$/);
});

test("nobody else can read or change any of it, and nobody at all once it is archived", async () => {
  const { db, now, W } = await wedding();
  const rev = await kit.revisionOf(db, kit.ONE);
  const N = change(W, "replyAll", W.people.households[0]!.id, "no");
  const rows = await everything(db, kit.ONE, now);
  for (const who of ["aoife", "nobody"]) {
    const done = await save.saveWith(db, who, kit.ONE, steps(W, N), rev, now);
    assert.ok(!done.ok && done.why === "denied");
    assert.equal(await save.pullWith(db, who, kit.ONE, -1, now), null);
    assert.equal(await save.openWith(db, who, kit.ONE, now), null);
  }
  for (const id of ["", "p-0000000000000000000099", "../x", kit.ONE + " "]) assert.deepEqual([await save.openWith(db, "mara", id, now), (await save.saveWith(db, "mara", id, steps(W, N), rev, now)).ok], [null, false]);
  await db.update(workspaces).set({ archivedAt: new Date(now * 1000) }).where(eq(workspaces.id, kit.ONE));
  const shut = await save.saveWith(db, "mara", kit.ONE, steps(W, N), rev, now);
  assert.deepEqual([shut.ok, !shut.ok && shut.why], [false, "denied"]);
  const seen = await save.openWith(db, "mara", kit.ONE, now);
  assert.deepEqual([seen?.can, seen?.links], [{ edit: false, why: "archived" }, {}]);
  assert.deepEqual(await everything(db, kit.ONE, now), rows);
  // Somebody who was taken out of the planning can't either.
  await db.update(workspaces).set({ archivedAt: null }).where(eq(workspaces.id, kit.ONE));
  await db.delete(workspaceMembers).where(eq(workspaceMembers.userId, "finn"));
  assert.equal((await save.saveWith(db, "finn", kit.ONE, steps(W, N), rev, now)).ok, false);
});

test("a wedding that is being deleted can be looked at, and whoever changes something is told why it isn't saved", async () => {
  const { db, now, W } = await wedding();
  const rev = await kit.revisionOf(db, kit.ONE);
  const N = change(W, "replyAll", W.people.households[0]!.id, "no");
  await db.insert(projectDriveOperations).values({ id: "op-1", workspaceId: kit.ONE, operationKind: "project_delete", status: "pending", dedupeKey: "a".repeat(64) });
  const rows = await everything(db, kit.ONE, now);
  const seen = await save.openWith(db, "mara", kit.ONE, now);
  assert.deepEqual([seen?.can, seen?.links, seen?.W.people], [{ edit: false, why: "deleting" }, {}, W.people]);
  const done = await save.saveWith(db, "mara", kit.ONE, steps(W, N), rev, now);
  assert.ok(!done.ok && done.why === "denied");
  assert.match(done.message, /being deleted/);
  assert.deepEqual(await everything(db, kit.ONE, now), rows);
  // Only that one answer is final. When the question itself fails it can be the network, and the page tries again.
  const broken = { transaction: (f: (tx: unknown) => Promise<unknown>) => db.transaction((tx) => f(new Proxy(tx, { get: (t, k) => (k === "select" ? (...a: unknown[]) => { const q = (t.select as (...x: unknown[]) => { from: (y: unknown) => unknown })(...a); const from = q.from.bind(q); q.from = (table) => { if (table === projectDriveOperations) throw new Error("the network"); return from(table); }; return q; } : Reflect.get(t, k)) })) ) } as unknown as ToolsDatabase;
  const away = await save.saveWith(broken, "mara", kit.ONE, steps(W, N), rev, now);
  assert.equal(!away.ok && away.why, "away");
});

test("a completed wedding goes on in all three tools, for both of them; and a page knows from the start why nothing can be changed", async () => {
  const { db, now, W } = await wedding();
  const at = new Date((now - 4 * 86_400) * 1000);
  const set = (values: Partial<typeof workspaces.$inferInsert>) => db.update(workspaces).set(values).where(eq(workspaces.id, kit.ONE));
  const open = (who: string) => save.openWith(db, who, kit.ONE, now), can = async (who: string) => (await open(who))?.can;
  /** A note with a family, one with a cost, and what a table is called. */
  const noted = (V: Wedding, text: string): Wedding => ({
    ...V, people: { ...V.people, households: V.people.households.map((h, i) => (i ? h : { ...h, ours: text })) },
    money: { ...V.money, costs: V.money.costs.map((c, i) => (i ? c : { ...c, note: text })) }, room: { ...V.room, tables: V.room.tables.map((t, i) => (i ? t : { ...t, name: text })) },
  });
  const notes = async () => { const { people, money, room } = await kit.weddingIn(db, kit.ONE, "mara", now); return [people.households[0]!.ours, money.costs[0]!.note, room.tables[0]!.name]; };
  const saves = async (who: string, text: string) => { const V = await kit.weddingIn(db, kit.ONE, "mara", now), done = await save.saveWith(db, who, kit.ONE, steps(V, noted(V, text)), await kit.revisionOf(db, kit.ONE), now); return done.ok || done.why; };

  await set({ completedAt: at });
  assert.equal(Object.keys((await open("mara"))?.links ?? {}).length, W.people.households.length, "its families get their links, as in any other");
  for (const who of ["mara", "finn"]) {
    const text = `${who} was here`;
    assert.deepEqual([await can(who), await save.whyNot(db, who, kit.ONE), await saves(who, text), await notes()], [{ edit: true }, null, true, [text, text, text]]);
  }
  assert.deepEqual([await saves("aoife", "a stranger was here"), await open("aoife")], ["denied", null]);

  // Archived or being deleted, it is as shut as any other. More than one can hold.
  await set({ archivedAt: at });
  assert.deepEqual([await can("mara"), await save.whyNot(db, "mara", kit.ONE), await saves("mara", "too late")], [{ edit: false, why: "archived" }, { edit: false, why: "archived" }, "denied"]);
  await db.insert(projectDriveOperations).values({ id: "op-2", workspaceId: kit.ONE, operationKind: "project_delete", status: "pending", dedupeKey: "b".repeat(64) });
  assert.deepEqual(await can("mara"), { edit: false, why: "deleting" });
  await set({ archivedAt: null });
  assert.deepEqual([await can("mara"), await saves("mara", "too late")], [{ edit: false, why: "deleting" }, "denied"]);
  assert.deepEqual(await notes(), Array(3).fill("finn was here"));
  // A stranger is told no reason, or it would say that there is such a wedding.
  for (const id of [kit.ONE, "p-0000000000000000000099", ""]) assert.equal(await save.whyNot(db, "aoife", id), null);
});

test("somebody who may only look at a wedding is told that", () => {
  const capabilities = { editWedding: false } as Parameters<typeof save.canOf>[0]["capabilities"];
  assert.deepEqual(save.canOf({ capabilities, archived: false }, false), { edit: false, why: "look" });
});

test("an id of another wedding is never written to, and never taken in", async () => {
  const { db, now, W } = await wedding();
  await db.insert(weddingHouseholds).values({ id: "wh-0b1f7c1e-0000-4000-a000-000000000001", workspaceId: kit.TWO, name: "The Kellys", createdBy: "aoife", createdAt: now, updatedAt: now });
  await db.insert(weddingGuests).values({ id: "wg-0b1f7c1e-0000-4000-a000-000000000001", workspaceId: kit.TWO, householdId: "wh-0b1f7c1e-0000-4000-a000-000000000001", firstName: "Aoife", sortOrder: 0, createdAt: now, updatedAt: now });
  const theirs = async () => [await db.select().from(weddingHouseholds).where(eq(weddingHouseholds.workspaceId, kit.TWO)), await db.select().from(weddingGuests).where(eq(weddingGuests.workspaceId, kit.TWO))];
  const was = [await theirs(), await everything(db, kit.ONE, now)];
  const rev = await kit.revisionOf(db, kit.ONE);
  const h = W.people.households[0]!;
  const copy = (id: string, people: typeof h.people) => ({ ...h, id, people, came: [], answers: 0, was: null });
  const mine = { ...h.people[0]!, id: "wg-0b1f7c1e-0000-4000-a000-000000000001", pair: null, plusOf: null };
  for (const step of [
    [["people", "households", "wh-0b1f7c1e-0000-4000-a000-000000000001"], copy("wh-0b1f7c1e-0000-4000-a000-000000000001", [{ ...mine, id: "wg-0b1f7c1e-0000-4000-a000-000000000002" }])],
    [["people", "households", h.id, "people", mine.id], mine],
    [["people", "apart", "+", 0, 1], [h.people[0]!.id, mine.id]],
    [["room", "tables", W.room.tables[0]!.id, "seats", 0], mine.id],
  ] as Step[]) {
    const done = await save.saveWith(db, "mara", kit.ONE, [step], rev, now);
    assert.deepEqual([done.ok, !done.ok && done.why], [false, "refused"], JSON.stringify(step[0]));
  }
  // Who waits for a chair is only remembered. Nothing is refused for it, and nothing of it is kept.
  const done = await save.saveWith(db, "mara", kit.ONE, [[["room", "queue", "+", 0, 1], "wh-0b1f7c1e-0000-4000-a000-000000000001"]], rev, now);
  assert.deepEqual([done.ok, done.ok && done.rev], [true, rev]);
  assert.deepEqual([await theirs(), await everything(db, kit.ONE, now)], was);
});

test("opening an older wedding makes its links once, and opening it again writes nothing", async () => {
  const { db, now } = await wedding();
  const one = await save.openWith(db, "mara", kit.ONE, now);
  assert.ok(one);
  const rows = await everything(db, kit.ONE, now);
  assert.ok(rows.households.length > 20 && rows.households.every((h) => h.replyTokenHash));
  assert.deepEqual(Object.keys(one.links).sort(), rows.households.map((h) => h.id).sort());
  const two = await save.openWith(db, "finn", kit.ONE, now);
  assert.deepEqual(await everything(db, kit.ONE, now), rows);
  assert.deepEqual([two?.rev, two?.can.edit, rules.alike(two?.W, one.W)], [one.rev, true, true]);
});

test("an older wedding gets its links also when somebody else is writing just as it is opened", async () => {
  let writing = 0; // so many of the next times
  const busy = (db: ToolsDatabase): ToolsDatabase => new Proxy(db, { get: (of, key) => (key !== "transaction" ? Reflect.get(of, key, of) : (...a: Parameters<ToolsDatabase["transaction"]>) => (writing-- > 0 ? Promise.reject(new Error("SQLITE_BUSY: database is locked")) : of.transaction(...a))) });
  const has = (x: Readonly<{ links?: object }> | null) => Object.keys(x?.links ?? {}).length;
  const short = await wedding();
  const all = short.W.people.households.length;
  writing = 1;
  assert.equal(has(await save.openWith(busy(short.db), "mara", kit.ONE, short.now)), all, "it is tried once more");

  const { db, now } = await wedding();
  writing = 99;
  const opened = (await save.openWith(busy(db), "mara", kit.ONE, now))!;
  assert.deepEqual([has(opened), (opened.W as unknown as Wedding).people.households.length], [0, all], "it opens all the same");
  const look = (at: Readonly<{ rev: number; day: string }>) => save.pullWith(busy(db), "mara", kit.ONE, at.rev, now, at.day);
  assert.equal(await look(opened), null, "nothing new, and still no links");
  writing = 0;
  const next = await look(opened);
  assert.deepEqual([has(next), next?.rev], [all, opened.rev], "they come as soon as they can");
  assert.equal(await look(next!), null, "and then there is nothing more to ask for");
  assert.equal((await save.openWith(db, "finn", kit.ONE, now))!.day, next!.day);
});

test("what it costs: one trip to open, one to ask, four to save", async () => {
  const { client, db, now, W } = await wedding();
  await save.openWith(db, "mara", kit.ONE, now);
  const far = await wire.overTheWire(client);
  after(far.close);
  const opened = await save.openWith(far.db, "mara", kit.ONE, now);
  assert.equal(far.trips(), 1, "to open the wedding");
  assert.ok(opened);
  assert.equal(await save.pullWith(far.db, "mara", kit.ONE, opened.rev, now), null);
  assert.equal(far.trips(), 1, "to ask whether there is anything new");
  const done = await save.saveWith(far.db, "mara", kit.ONE, steps(W, change(W, "replyAll", W.people.households[3]!.id, "no")), opened.rev, now);
  assert.deepEqual(done, { ok: true, rev: opened.rev + 1 });
  assert.equal(far.trips(), 4, "to save a change: the transaction with its first proof, the others with all rows, what changed, and the end");
  assert.ok(await save.pullWith(far.db, "finn", kit.ONE, opened.rev, now));
  assert.equal(far.trips(), 2, "to fetch what is new");
  const [settings] = await db.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE));
  assert.equal(settings?.revision, opened.rev + 1);
});
