import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import { eq } from "drizzle-orm";
import type { SaveMark, Step } from "@/lib/wedding/tools/door";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { users, weddingSettings, workspaceMembers, workspaces } from "../../db/schema";
import type { ToolsDatabase } from "./stored";

/**
 * A save that comes twice, or late, or at the same moment as somebody else's:
 * what a page says beside its steps, and what comes of it.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/says.test.ts
 */

let save: typeof import("./save");
let kit: typeof import("./stored.testkit");
let rules: typeof import("./rules");
let example: typeof import("./example.testkit").example;
before(async () => { [save, kit, rules, { example }] = await Promise.all([import("./save"), import("./stored.testkit"), import("./rules"), import("./example.testkit")]); });

const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`) / 1000;
const typed = (W: Wedding) => { const { rev: _, ...is } = rules.asTyped(W); return is; };
type More = Partial<SaveMark[1][2]>;
/** What a page sends: which save it is, what it knew, and the steps from one wedding to the other. */
const sends = (was: Wedding, is: Wedding, page: string = crypto.randomUUID(), more: More = {}) =>
  [[["mark"], [page, null, { nr: 1, was: [], said: {}, now: 0, ...more }]], ...rules.diff(typed(was), typed(is))] as [SaveMark, ...Step[]];
const change = (W: Wedding, op: string, ...a: unknown[]): Wedding => { const N = rules.changed(W, op, ...a); assert.ok(N, op); return N; };
const personIn = (W: Wedding, id: string) => W.people.households.flatMap((h) => h.people).find((p) => p.id === id) ?? W.people.off.flatMap((x) => x.h.people).find((p) => p.id === id)!;
async function wedding() {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const sample = example("mara");
  const now = noon(sample.day.today);
  await kit.asProject(db, kit.ONE, sample);
  await kit.putWedding(db, kit.ONE, sample, now);
  const is = () => kit.weddingIn(db, kit.ONE, "mara", now);
  return { db, now, W: await is(), is, rev: await kit.revisionOf(db, kit.ONE) };
}
const ok = async (db: ToolsDatabase, who: string, steps: readonly Step[], rev: number, now: number, day: string | null = null) => {
  const done = await save.saveWith(db, who, kit.ONE, steps, rev, now, day);
  assert.ok(done.ok, JSON.stringify(done));
  return done;
};

test("a save that comes again after very many others still counts once", async () => {
  const { db, now, W, is, rev } = await wedding();
  const h = W.people.households[3]!;
  const page = crypto.randomUUID();
  const lost = sends(W, change(W, "replyAll", h.id, "no"), page);
  await ok(db, "mara", lost, rev, now);
  for (let i = 0; i < 40; i++) {
    const was = await is();
    await ok(db, "finn", sends(was, change(was, "editHousehold", h.id, { ours: `Note ${i}` })), await kit.revisionOf(db, kit.ONE), now);
  }
  const was = await is();
  await ok(db, "finn", sends(was, change(was, "replyAll", h.id, "yes")), await kit.revisionOf(db, kit.ONE), now);
  const again = await ok(db, "mara", lost, rev, now);
  assert.ok(again.W, "the page gets the wedding as it is now");
  assert.ok((await is()).people.households.find((x) => x.id === h.id)!.people.every((p) => p.reply === "yes"));
  const [{ text }] = await db.select({ text: weddingSettings.recentSaves }).from(weddingSettings).where(eq(weddingSettings.workspaceId, kit.ONE)) as [{ text: string }];
  assert.ok(text.length < 8_000);
});

test("two hundred pages later the oldest are let go of, and there is always room for them", async () => {
  const { lastSaves } = await import("./says");
  let text: string | null = null;
  const save = (i: number) => ({ page: String(i).padStart(13, "0"), nr: 999_999, sum: "zzzzzzz" });
  for (let i = 0; i < 200; i++) text = lastSaves(text).with(save(i), 9_999_999);
  assert.ok(text!.length < 8_000, String(text!.length));
  assert.deepEqual([lastSaves(text).has(save(199)), lastSaves(text).has(save(10))], [{ rev: 9_999_999 }, null]);
  for (const bad of ["", "{", "7", "[1,[2],[\"a\"]]", null, undefined]) assert.equal(lastSaves(bad).has(save(1)), null);
});

test("a page's older save is one that has been here. Its last number with other steps in it is another window's, and counts", async () => {
  const { db, now, W, is, rev } = await wedding();
  const [a, b, c] = W.people.households;
  const page = crypto.randomUUID();
  const note = (V: Wedding, id: string, text: string) => change(V, "editHousehold", id, { ours: text });
  const first = sends(W, note(W, a!.id, "first"), page, { nr: 1 });
  await ok(db, "mara", first, rev, now);
  const W1 = await is();
  await ok(db, "mara", sends(W1, note(W1, a!.id, "second"), page, { nr: 2 }), rev + 1, now);
  await ok(db, "mara", first, rev, now);
  assert.equal((await is()).people.households[0]!.ours, "second", "the first one that comes once more changes nothing");
  // A window that was opened out of what this one had kept sends number three for it. This one is still there, and sends its own.
  const W2 = await is();
  await ok(db, "mara", sends(W2, note(W2, b!.id, "from the new window"), page, { nr: 3 }), rev + 2, now);
  await ok(db, "mara", sends(W2, note(W2, c!.id, "from the old one"), page, { nr: 3 }), rev + 2, now);
  const W3 = await is();
  assert.deepEqual([W3.people.households[1]!.ours, W3.people.households[2]!.ours], ["from the new window", "from the old one"]);
});

test("when a save comes twice, the second answer has the new household's link as well", async () => {
  const had = process.env.PROVIDER_TOKEN_KEY;
  process.env.PROVIDER_TOKEN_KEY = randomBytes(32).toString("base64");
  try {
    const { db, now, W, rev } = await wedding();
    const N = change(W, "addHousehold", { name: "", group: null, people: [{ first: "Ada", last: "New", child: false }] });
    const steps = sends(W, N);
    const id = N.people.households.at(-1)!.id;
    const [one, two] = [await ok(db, "mara", steps, rev, now), await ok(db, "mara", steps, rev, now)];
    assert.ok(one.links?.[id]);
    assert.deepEqual([two.rev, two.W, two.links?.[id]], [one.rev, undefined, one.links[id]]);
  } finally {
    if (had === undefined) delete process.env.PROVIDER_TOKEN_KEY; else process.env.PROVIDER_TOKEN_KEY = had;
  }
});

test("an answer that comes in late gives way to a newer one, and otherwise takes its place", async () => {
  const { db, now, W, is, rev } = await wedding();
  const HOUR = 3600;
  const [today, yesterday] = [W.day.today, rules.addDays(W.day.today, -1)];
  const l = W.people.households.filter((h) => h.sent).flatMap((h) => h.people.filter((p) => !p.reply && !p.plusOf));
  assert.ok(l.length > 4);
  const on = (V: Wedding, id: string, reply: "yes" | "no" | null, how: "link" | "told" | null, day: string | null): Wedding => ({
    ...V, people: { ...V.people, households: V.people.households.map((h) => ({ ...h, people: h.people.map((p) => (p.id === id ? { ...p, reply, how, on: day, before: null } : p)) })) },
  });
  /** They answer `theirs` hours ago. Then a press from `hers` hours ago comes in, from a page that knew nothing of it. */
  const late = async (id: string, theirs: number, hers: number, reply: "yes" | "no" | null, knew: readonly [string | null, string | null, string | null] = [null, null, null]) => {
    const was = await is();
    const dayAt = (hours: number) => new Date((now - hours * HOUR) * 1000).toISOString().slice(0, 10);
    const answered = on(was, id, "yes", "link", dayAt(theirs));
    await ok(db, "finn", sends(was, answered), await kit.revisionOf(db, kit.ONE), now - theirs * HOUR);
    const at = now - hers * HOUR;
    // The clock of that computer is wrong by a year, and how long ago it was is right.
    const clock = (seconds: number) => (seconds + 366 * 86_400) * 1000;
    await ok(db, "mara", sends(was, on(was, id, reply, reply && "told", reply && dayAt(hers)), crypto.randomUUID(), { said: { [id]: [clock(at), ...knew] }, now: clock(now) }), rev, now);
    const { reply: is1, how, on: day, before } = personIn(await is(), id);
    return [is1, how, day, before?.reply ?? null, before?.on ?? null];
  };
  assert.deepEqual(await late(l[0]!.id, 2, 30, "no"), ["yes", "link", today, null, null], "answered on a later day");
  assert.deepEqual(await late(l[1]!.id, 2, 3, "no"), ["yes", "link", today, null, null], "answered an hour later");
  assert.deepEqual(await late(l[2]!.id, 3, 2, "no"), ["no", "told", today, "yes", today], "pressed an hour later, and what they had said themselves is still there");
  assert.deepEqual(await late(l[3]!.id, 30, 2, "no"), ["no", "told", today, "yes", yesterday], "pressed a day later");
  assert.deepEqual(await late(l[4]!.id, 3, 2, "yes"), ["yes", "link", today, null, null], "the same answer: then it is their own");

  // What the page knew already is no news. Something else about them was changed since, and that makes no answer newer.
  const [p] = W.people.households.filter((h) => h.sent).flatMap((h) => h.people).filter((p) => p.reply === "yes");
  const was = await is();
  await ok(db, "finn", sends(was, change(was, "editPerson", p!.id, { needs: "A seat near the door" })), await kit.revisionOf(db, kit.ONE), now - HOUR);
  await ok(db, "mara", sends(was, change(was, "reply", p!.id, "no"), crypto.randomUUID(), { said: { [p!.id]: [now - 2 * HOUR, p!.reply, p!.how, p!.on] }, now }), rev, now);
  const now2 = personIn(await is(), p!.id);
  assert.deepEqual([now2.reply, now2.needs], ["no", "A seat near the door"]);
});

test("what one of them types about somebody stays while the other one moves them, takes them off the list or puts them back", async () => {
  const { db, now, W, is } = await wedding();
  const h = W.people.households.find((h) => h.people.length > 1 && h.invited === "day" && h.sent && !h.people.some((p) => p.plusOf || p.pair))!;
  const [p, to] = [h.people[1]!, W.people.households.find((x) => x.id !== h.id && x.invited === "day" && x.sent)!];
  const types = (V: Wedding) => change(V, "editPerson", p.id, { allergy: "nuts", needs: "a high chair" });
  const moves: Record<string, (V: Wedding) => Wedding> = {
    "with another household": (V) => change(V, "moveTo", p.id, to.id), "the household off the list": (V) => change(V, "removeHousehold", h.id), "only this one off the list": (V) => change(V, "removePerson", p.id),
  };
  const known = (V: Wedding, steps: readonly Step[]) => {
    const all = new Map<string, object>();
    const go = (x: unknown): void => { if (x && typeof x === "object") { if ("id" in x) all.set(String(x.id), x); Object.values(x).forEach(go); } };
    go(typed(V).people);
    return steps.flatMap(([, v]) => { const out: object[] = []; const find = (x: unknown): void => { if (!x || typeof x !== "object") return; const old = "id" in x && all.get(String(x.id)); if (old) out.push(old); else Object.values(x).forEach(find); }; find(v); return out; });
  };
  for (const [name, move] of Object.entries(moves)) for (const typedFirst of [true, false]) {
    await kit.putWedding(db, kit.ONE, W, now);
    const [rev, was] = [await kit.revisionOf(db, kit.ONE), await is()];
    const steps = (V: Wedding) => { const l = sends(was, V); return sends(was, V, crypto.randomUUID(), { was: known(was, l.slice(1)) }); };
    const two = [["finn", steps(types(was))], ["mara", steps(move(was))]] as const;
    for (const [who, l] of typedFirst ? two : [two[1], two[0]]) await ok(db, who, l, rev, now);
    const { allergy, needs } = personIn(await is(), p.id);
    assert.deepEqual([allergy, needs], ["nuts", "a high chair"], `${name}, ${typedFirst ? "typed" : "moved"} first`);
    assert.deepEqual(rules.wrong(await is()), []);
  }
  // And back again, by both of them.
  await kit.putWedding(db, kit.ONE, W, now);
  const off = await kit.revisionOf(db, kit.ONE);
  await ok(db, "mara", sends(await is(), change(await is(), "removeHousehold", h.id)), off, now);
  const [rev, was] = [await kit.revisionOf(db, kit.ONE), await is()];
  const back = change(was, "putBack", was.people.off.length - 1);
  const steps = () => { const l = sends(was, back); return sends(was, back, crypto.randomUUID(), { was: known(was, l.slice(1)) }); };
  await ok(db, "finn", steps(), rev, now);
  const there = await is();
  await ok(db, "finn", sends(there, types(there)), rev + 1, now);
  await ok(db, "mara", steps(), rev, now);
  assert.deepEqual([personIn(await is(), p.id).allergy, (await is()).people.off.length], ["nuts", W.people.off.length]);
});

test("no price ends up below what has been paid: one of them lowers it while the other one pays", async () => {
  const { db, now, W, is, rev } = await wedding();
  // The venue: a deposit is paid, and what is left is one more payment.
  const c = W.money.costs.find((c) => c.state === "agreed" && !c.head && c.pays.length === 2 && c.pays[0]!.paid && c.pays[1]!.rest)!;
  const [deposit, left] = [c.pays[0]!.amount, c.amount! - c.pays[0]!.amount];
  const cost = (f: (x: typeof c) => typeof c): Wedding => ({ ...W, money: { ...W.money, costs: W.money.costs.map((x) => (x.id === c.id ? f(x) : x)) } });
  const pays = cost((x) => ({ ...x, pays: [x.pays[0]!, { ...x.pays[1]!, rest: false, amount: left, paid: W.day.today, parts: [{ from: W.money.people[0]!.id, amount: left }] }] }));
  const lowers = cost((x) => ({ ...x, amount: deposit + 5_000 }));
  await ok(db, "finn", sends(W, pays), rev, now);
  const said = await ok(db, "mara", sends(W, lowers), rev, now);
  const N = await is();
  assert.equal(N.money.costs.find((x) => x.id === c.id)!.amount, deposit + left);
  assert.ok(rules.alike(typed(N), typed({ ...said.W, rev: 0 } as unknown as Wedding)), "and the rows say the same as the page is told");
  assert.deepEqual(rules.wrong(N), []);
});

test("another day, name, currency or partner: an open page hears of it when it saves something, and when it asks", async () => {
  const { db, now, W, is } = await wedding();
  const first = async () => (await save.openWith(db, "mara", kit.ONE, now))!;
  const ways: Record<string, () => Promise<unknown>> = {
    "the day": () => db.update(workspaces).set({ primaryDate: "2027-09-04" }).where(eq(workspaces.id, kit.ONE)),
    "the name": () => db.update(workspaces).set({ name: "Mara & Oisín" }).where(eq(workspaces.id, kit.ONE)),
    "the currency": () => db.update(workspaces).set({ currency: "GBP" }).where(eq(workspaces.id, kit.ONE)),
    "somebody's own name": () => db.update(users).set({ name: "Fionn Doyle" }).where(eq(users.id, "finn")),
    "who plans it": () => db.insert(workspaceMembers).values({ workspaceId: kit.ONE, userId: "aoife", role: "member", joinedAt: new Date(3_000_000) }),
  };
  for (const [what, happens] of Object.entries(ways)) {
    const { rev, day } = await first();
    assert.equal(await save.pullWith(db, "mara", kit.ONE, rev, now, day), null, `${what}: nothing is new yet`);
    await happens();
    const pulled = await save.pullWith(db, "mara", kit.ONE, rev, now, day);
    assert.ok(pulled && pulled.day !== day && pulled.rev === rev, what);
    const was = await is();
    const saved = await ok(db, "mara", sends(was, change(was, "editHousehold", W.people.households[0]!.id, { ours: what })), rev, now, day);
    assert.deepEqual([saved.day, saved.rev, rules.alike(saved.W?.day, pulled.W.day)], [pulled.day, rev + 1, true], what);
    assert.equal(await save.pullWith(db, "mara", kit.ONE, saved.rev, now, saved.day), null, `${what}: and it is said once`);
  }
  // And tomorrow is another day.
  const { rev, day } = await first();
  const pulled = await save.pullWith(db, "mara", kit.ONE, rev, now + 86_400, day);
  assert.equal(pulled?.W.day.today, rules.addDays(W.day.today, 1));
});
