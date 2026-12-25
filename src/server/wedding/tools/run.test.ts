import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, afterEach, before, test } from "node:test";
import { eq } from "drizzle-orm";
import type { SaveResult, Step } from "@/lib/wedding/tools/door";
import type { RunSheet } from "@/lib/wedding/tools/run-sheet";
import type { RunPart, Wedding } from "@/lib/wedding/tools/wedding";
import { users, weddingRun, weddingRunLinks, workspaces } from "../../db/schema";
import { generateShareSecret, hashShareToken } from "../../share-token";
import { dayLimiter } from "../reply-limits";
import type { ToolsDatabase } from "./stored";

/**
 * The run sheet on the server: it goes into its rows and comes back, one save
 * at a time or two at once; its links; and the page behind a link, which gets
 * little and may do less.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/wedding/tools/run.test.ts
 */

let save: typeof import("./save");
let links: typeof import("./run-links");
let sheet: typeof import("./run-sheet");
let kit: typeof import("./stored.testkit");
let rules: typeof import("./rules");
let rows: typeof import("./rows");
let check: typeof import("./check");
let example: typeof import("./example.testkit").example;
before(async () => {
  [save, links, sheet, kit, rules, rows, check, { example }] = await Promise.all([import("./save"), import("./run-links"), import("./run-sheet"), import("./stored.testkit"), import("./rules"), import("./rows"), import("./check"), import("./example.testkit")]);
});

const KEY = "PROVIDER_TOKEN_KEY", had = process.env[KEY];
const key = (to: string | undefined) => { if (to === undefined) delete process.env[KEY]; else process.env[KEY] = to; };
before(() => key(randomBytes(32).toString("base64")));
afterEach(() => { if (!process.env[KEY]) key(randomBytes(32).toString("base64")); });
after(() => key(had));

const noon = (day: string): number => Date.parse(`${day}T12:00:00Z`) / 1000;
const own = () => `wr-${randomUUID()}`;
/** One sign, and two in `length`. */
const TULIP = "\u{1f337}";
/** What a page sends: which save it is, what the wedding is now in short, and the steps. `old`: a page that knows nothing of a run sheet. */
const steps = (was: Wedding, is: Wedding, old = false): Step[] => {
  const { couple: _c, called: _n, host: _h, day: _d, today: _t, cur: _m, ...day } = is.day;
  const mark = [randomUUID(), rules.digest({ day, people: is.people, money: is.money, room: is.room }), { from: 1, nr: 1, ...(!old && { run: rules.digest(is.run) }) }];
  return [[["mark"], mark], ...rules.diff(rules.asTyped(was), rules.asTyped(is))];
};
type Given = readonly { p: Wedding["people"]["households"][number]["people"][number]; last: string }[];

/** `onTheDay`: today is their wedding day. In the sample somebody looks after a few things already; here nobody has touched the run sheet yet. */
async function wedding({ onTheDay = false, run }: { onTheDay?: boolean; run?: (guests: Given) => Partial<RunPart> } = {}) {
  const { db, client, cleanup } = await kit.seeded();
  after(cleanup);
  const W: Wedding = { ...example("mara"), run: rows.NO_RUN }, now = noon(onTheDay ? W.day.day! : W.day.today);
  await kit.asProject(db, kit.ONE, W);
  await kit.putWedding(db, kit.ONE, W, now);
  const read = () => kit.weddingIn(db, kit.ONE, "mara", now), guests = W.people.households.flatMap((h) => h.people.filter((p) => p.first && p.last && p.reply === "yes").map((p) => ({ p, last: p.last })));
  const saveAs = async (who: string, was: Wedding, change: (run: RunPart) => Partial<RunPart>, at = now, rev?: number): Promise<SaveResult> => {
    const is = { ...was, run: { ...was.run, ...change(structuredClone(was.run)) } };
    return save.saveWith(db, who, kit.ONE, steps(was, is), rev ?? (await kit.revisionOf(db, kit.ONE)), at);
  };
  const press = async (change: (run: RunPart) => Partial<RunPart>) => { const done = await saveAs("mara", await read(), change); assert.ok(done.ok, JSON.stringify(done)); return done; };
  if (run) await press(() => run(guests));
  return { db, client, now, read, guests, saveAs, press };
}
const secretIn = (address: string | undefined): string => address!.split("/").at(-1)!;
const opens = async (db: ToolsDatabase, secret: string, now?: number) => { const answer = await sheet.sheetByLink(db, secret, null, false, now); return answer.ok ? answer.sheet!.to.name : answer.why; };

/* ---------- saved, and there again ---------- */

test("what was typed on a run sheet is in its row, and comes back as it was", async () => {
  const { db, read, guests, press } = await wedding(), [a, b] = guests, mine = own();
  assert.deepEqual((await read()).run, rows.NO_RUN, "nobody has touched it");
  const run: RunPart = {
    list: [
      { id: "drinks", at: "ceremony+75", who: ["couple:1"] }, { id: "car", gone: true }, { id: "ceremony", long: 60, where: "St. Kevin’s Church" }, { id: "some-new-thing-of-a-newer-page", note: TULIP.repeat(500) },
      { id: mine, what: "Granny’s lift \u{1f697}", at: 780, long: 0, who: [a!.p.id, "couple:0", b!.p.id], note: "The side \"door\"" },
    ],
    given: [{ id: a!.p.id, name: `${a!.p.first} ${a!.last}`, on: "2026-09-12" }, { id: "couple:0", name: "Mara", on: "2026-09-12" }, { id: own(), name: "The venue", on: "2026-09-13" }],
    live: { on: "2026-10-03", done: { flowers: 604, [mine]: 0 }, late: { from: 990, by: 15, who: "couple:0" } },
    without: ["food"],
  };
  const done = await press(() => run);
  assert.equal(done.W, undefined, "the page has the same");
  assert.deepEqual((await read()).run, run);
  const [row] = await db.select().from(weddingRun);
  assert.equal(row!.updatedBy, "mara");
  assert.doesNotMatch(row!.more! + row!.live!, /couple:/, "one of the two is their place in the rows, as with a chair");
  await press(() => ({ list: [], given: [], live: rows.NO_RUN.live, without: [] }));
  assert.deepEqual((await read()).run, rows.NO_RUN);
  await db.update(weddingRun).set({ more: JSON.stringify({ list: [], given: [] }) });
  assert.deepEqual((await read()).run, rows.NO_RUN, "a row that says nothing of what is kept off the page");
});

test("the largest one there can be goes in, and one thing more doesn't", async () => {
  const { read, guests, saveAs } = await wedding(), who = guests.slice(0, 12).map((x) => x.p.id), full = "\"".repeat(500);
  assert.equal(who.length, 12);
  const list = Array.from({ length: 200 }, () => ({ id: own(), what: full.slice(0, 120), where: full.slice(0, 120), note: full, at: 1800, long: 1440, who, gone: true as const }));
  const given = Array.from({ length: 12 }, () => ({ id: own(), name: full.slice(0, 120), on: "2026-09-12" }));
  const most: RunPart = { list, given, live: { on: "2026-10-03", done: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`${"x".repeat(77)}${i + 100}`, 1800])), late: { from: 1800, by: 240, who: given[0]!.id } }, without: ["tables", "food"] };
  const done = await saveAs("mara", await read(), () => most);
  assert.ok(done.ok && !done.W, JSON.stringify(done).slice(0, 300));
  assert.deepEqual((await read()).run, most);
  for (const more of [{ list: [...list, { id: "car", gone: true as const }] }, { given: [...given, { id: own(), name: "One more", on: "2026-09-12" }] }]) {
    const was = await read(), no = await saveAs("mara", was, () => more);
    assert.equal(no.ok, false);
    assert.deepEqual((await read()).run, most);
  }
});

test("whatever isn't one is refused, field by field, and nothing changes", async () => {
  const { read, guests, saveAs, press } = await wedding(), id = guests[0]!.p.id;
  await press(() => ({ list: [{ id: "drinks", long: 30 }] }));
  const thing = (x: object) => ({ list: [x] }), live = (x: object) => ({ live: { on: "2026-10-03", done: {}, late: null, ...x } });
  const nonsense: object[] = [
    thing({ id: "drinks", at: 1801 }), thing({ id: "drinks", at: -1 }), thing({ id: "drinks", at: 10.5 }), thing({ id: "drinks", at: "ceremony" }), thing({ id: "drinks", at: "ceremony+1801" }), thing({ id: "drinks", at: "dinner+10" }), thing({ id: "drinks", at: "ceremony+75 " }), thing({ id: "drinks", at: null }),
    thing({ id: "ceremony", at: 840 }), thing({ id: "evening", at: "ceremony+300" }),
    thing({ id: "drinks", long: 1441 }), thing({ id: "drinks", what: "" }), thing({ id: "drinks", what: " " }), thing({ id: "drinks", what: "a".repeat(121) }), thing({ id: "drinks", what: "two\nlines" }), thing({ id: "drinks", where: "a".repeat(121) }), thing({ id: "drinks", note: "a".repeat(501) }), thing({ id: "drinks", note: TULIP.repeat(501) }), thing({ id: "drinks", note: 7 }),
    thing({ id: "drinks", who: [] }), thing({ id: "drinks", who: [id, id] }), thing({ id: "drinks", who: "couple:0" }), thing({ id: "drinks", who: ["couple:2"] }), thing({ id: "drinks", gone: false }), thing({ id: "drinks", cost: 12 }),
    thing({ id: "two words", long: 5 }), thing({ id: own(), at: 780 }), thing({ id: own(), what: "No time" }), thing({ id: "wr-1", what: "Not an id of this wedding", at: 780 }), { list: [{ id: "car", gone: true }, { id: "car", long: 5 }] }, { list: { drinks: {} } },
    { given: [{ id: "wg-of-somebody-else", name: "A stranger", on: "2026-09-12" }] }, { given: [{ id, name: "", on: "2026-09-12" }] }, { given: [{ id, name: "Twice", on: "2026-09-12" }, { id, name: "Twice", on: "2026-09-12" }] }, { given: [{ id, name: "When", on: "soon" }] }, { given: [{ id, name: "With a link", on: "2026-09-12", link: "https://example.test" }] },
    live({ on: "tomorrow" }), live({ done: { flowers: 1801 } }), live({ done: { flowers: null } }), live({ done: { "two words": 5 } }), live({ late: { from: 990, by: 0 } }), live({ late: { from: 990, by: 241 } }), live({ late: { from: 990 } }), live({ late: { from: 990, by: 15, who: "two words" } }), live({ late: { from: 990, by: 15, who: null } }), live({ pressed: { flowers: 1 } }),
    { without: ["money"] }, { without: ["food", "food"] }, { without: "food" }, { more: true },
  ];
  const was = await read();
  for (const x of nonsense) {
    const N = { ...was, run: { ...was.run, ...x } } as Wedding;
    assert.ok(check.faults(N).length || check.strangers(N, was).length, JSON.stringify(x).slice(0, 200));
    const done = await saveAs("mara", was, () => x as Partial<RunPart>);
    assert.equal(done.ok, false, JSON.stringify(x).slice(0, 200));
  }
  assert.deepEqual((await read()).run, was.run);
});

test("two of them at once: both changes stay, also two about the same thing", async () => {
  const { db, read, guests, saveAs, press } = await wedding(), id = guests[0]!.p.id, hers = own(), his = own();
  await press(() => ({ list: [{ id: "drinks", long: 60 }] }));
  const was = await read(), rev = await kit.revisionOf(db, kit.ONE);
  const she = await saveAs("mara", was, (run) => ({ list: [{ ...run.list[0]!, note: "By the lake" }, { id: hers, what: "Rings to Liam", at: 700 }, { id: "car", gone: true }] }), undefined, rev);
  const he = await saveAs("finn", was, (run) => ({ list: [{ ...run.list[0]!, at: 915 }, { id: his, what: "Granny’s lift", at: 720 }, { id: "speeches", who: [id] }], given: [{ id, name: "Aoife Byrne", on: "2026-09-12" }] }), undefined, rev);
  assert.ok(she.ok && he.ok, JSON.stringify([she, he]).slice(0, 400));
  const { run } = await read(), by = new Map(run.list.map((x) => [x.id, x]));
  assert.deepEqual(by.get("drinks"), { id: "drinks", long: 60, note: "By the lake", at: 915 });
  assert.deepEqual([by.get("car")?.gone, by.get("speeches")?.who, by.has(hers), by.has(his), run.given.length], [true, [id], true, true, 1]);
  assert.deepEqual(he.W?.run, run, "whoever is behind gets the whole of it");
});

test("a page from before the run sheet goes on saving, and never touches it", async () => {
  const { db, read, now, press } = await wedding();
  await press(() => ({ list: [{ id: "drinks", long: 60 }] }));
  const was = await read(), is = { ...was, day: { ...was.day, seats: 77 } };
  const send = (old: boolean, of = is) => kit.revisionOf(db, kit.ONE).then((rev) => save.saveWith(db, "mara", kit.ONE, steps({ ...was, run: of.run }, of, old), rev, now));
  const done = await send(true);
  assert.ok(done.ok && !done.W, "it has the same as the server, as far as it knows");
  assert.deepEqual([(await read()).day.seats, (await read()).run], [77, was.run]);
  // A page that knows the run sheet and has another one is put right.
  const other = await send(false, { ...is, day: { ...is.day, seats: 78 }, run: rows.NO_RUN });
  assert.ok(other.ok);
  assert.deepEqual(other.W?.run, was.run);
});

/* ---------- the links ---------- */

test("whoever is given the sheet has a link with that save, one each, and it is shown again later", async () => {
  const { db, now, guests, press, read } = await wedding(), [a, b] = guests.map((x) => x.p), other = own();
  const first = await press(() => ({ given: [{ id: a!.id, name: "Aoife Byrne", on: "2026-09-12" }, { id: "couple:1", name: "Finn", on: "2026-09-12" }] }));
  const runs = (all: Readonly<Record<string, string>> | undefined) => Object.fromEntries(Object.entries(all ?? {}).filter(([k]) => k.startsWith("run:"))), shown = runs(first.links);
  assert.deepEqual(Object.keys(shown).sort(), [`run:${a!.id}`, "run:couple:1"].sort());
  assert.match(shown[`run:${a!.id}`]!, /^https:\/\/[^/]+\/day\/[\w-]{43}$/);
  const secret = secretIn(shown[`run:${a!.id}`]);
  assert.equal(await opens(db, secret), a!.first);
  assert.doesNotMatch(JSON.stringify([await db.select().from(weddingRunLinks), await db.select().from(weddingRun)]), new RegExp(secret), "reading the database opens nothing");
  assert.doesNotMatch(JSON.stringify(await read()), /\/day\/|run:/, "the wedding itself doesn't know it");
  const second = await press((run) => ({ given: [...run.given, { id: b!.id, name: "Liam Healy", on: "2026-09-12" }, { id: other, name: "The venue", on: "2026-09-12" }] }));
  assert.deepEqual(Object.keys(runs(second.links)).sort(), [`run:${b!.id}`, `run:${other}`].sort());
  const open = (await save.openWith(db, "finn", kit.ONE, now))!.links;
  assert.deepEqual(runs(open), { ...shown, ...runs(second.links) });
  assert.equal(await opens(db, secretIn(open[`run:${other}`])), "The venue");
});

test("taken away it opens nothing, and with Undo the same link works again; turned off it stays off", async () => {
  const { db, now, guests, press, read } = await wedding({ run: ([a]) => ({ given: [{ id: a!.p.id, name: "Aoife Byrne", on: "2026-09-12" }] }) }), id = guests[0]!.p.id, whose = `run:${id}`;
  const links0 = async () => (await save.openWith(db, "mara", kit.ONE, now))!.links[whose], one = secretIn(await links0()), { given } = (await read()).run;
  await press(() => ({ given: [] }));
  assert.deepEqual([await opens(db, one), await links0()], ["gone", undefined]);
  assert.equal(secretIn((await press(() => ({ given }))).links![whose]), one);
  assert.notEqual(await opens(db, one), "gone");
  const anew = await links.runLinkWith(db, "finn", kit.ONE, whose, "new");
  assert.ok(anew.ok);
  assert.deepEqual([await opens(db, one), await opens(db, secretIn(anew.links[whose]))], ["gone", guests[0]!.p.first]);
  const off = await links.runLinkWith(db, "mara", kit.ONE, whose, "off");
  assert.ok(off.ok);
  assert.equal(off.links[whose], "");
  assert.ok(off.rev > anew.rev, "every open page hears of it");
  await press(() => ({ given: [] }));
  assert.equal((await press(() => ({ given }))).links![whose], "", "nobody makes a new one by themselves");
  assert.equal(await opens(db, secretIn(anew.links[whose])), "gone");
});

test("without a key a link is made, works, and is shown that once", async () => {
  key(undefined);
  const { db, now, guests, press } = await wedding(), id = guests[0]!.p.id;
  const shown = (await press(() => ({ given: [{ id, name: "Aoife Byrne", on: "2026-09-12" }] }))).links![`run:${id}`];
  assert.equal(await opens(db, secretIn(shown)), guests[0]!.p.first);
  assert.equal((await save.openWith(db, "mara", kit.ONE, now))!.links[`run:${id}`], undefined);
});

test("only those who plan the wedding give it away; and an archived one, one that is none and a forged link all say the same", async () => {
  const { db, guests, press } = await wedding(), id = guests[0]!.p.id, whose = `run:${id}`;
  assert.equal((await links.runLinkWith(db, "mara", kit.ONE, whose, "new")).ok, false, "it isn't with them yet");
  const secret = secretIn((await press(() => ({ given: [{ id, name: "Aoife Byrne", on: "2026-09-12" }] }))).links![whose]);
  const stranger = await links.runLinkWith(db, "aoife", kit.ONE, whose, "off");
  assert.deepEqual([stranger.ok, await opens(db, secret)], [false, guests[0]!.p.first]);
  for (const forged of [secret.toUpperCase(), `${secret}x`, "", "../reply", randomBytes(32).toString("base64url")]) assert.equal(await opens(db, forged), "gone", forged);
  const project = (set: Partial<typeof workspaces.$inferInsert>) => db.update(workspaces).set(set).where(eq(workspaces.id, kit.ONE));
  await project({ archivedAt: new Date() });
  assert.equal(await opens(db, secret), "gone");
  await project({ archivedAt: null, completedAt: new Date() });
  assert.equal(await opens(db, secret), guests[0]!.p.first, "completed is only about its tasks");
  await project({ activeDomain: "general", contextType: "general" } as never);
  assert.equal(await opens(db, secret), "gone");
});

/* ---------- what leaves ---------- */

/** Every text and every sum of the wedding that is nobody's business there gets a mark. What may leave is left as it is. */
function marked(W: Wedding): { W: Wedding; marks: string[] } {
  const marks: string[] = [];
  let n = 0;
  const text = () => { const mark = `secret-${n += 1}-x`; marks.push(mark); return mark; };
  /** An amount like no other number there is, in cents and as one reads it. */
  const cents = () => { const sum = 71_000_000 + 1013 * (n += 1); marks.push(String(sum), (sum / 100).toFixed(2), Math.floor(sum / 100).toLocaleString("en-IE"), String(Math.floor(sum / 100))); return sum; };
  const X = structuredClone(W);
  for (const h of [...X.people.households, ...X.people.off.map((x) => x.h)]) {
    Object.assign(h, { name: text(), group: text(), note: text(), ours: text(), email: text(), phone: text(), address: text() });
    for (const p of h.people) { if (p.last) p.last = `B${text()}`; p.short = null; p.needs = p.needs && "A seat near the door"; }
  }
  X.money.budget = cents();
  for (const g of X.money.people) { g.name = text(); g.promised = cents(); for (const x of g.gifts) x.amount = cents(); }
  for (const c of X.money.costs) {
    // Its name, and who it is with and their number, are for whoever has to ring them. Nobody rings one that was cancelled.
    c.note = text(); c.email = text(); c.amount = c.amount && cents(); c.guess = c.guess && cents();
    if (c.head) c.head = { adult: cents(), child: cents() };
    if (c.state === "cancelled" || c.state === "aside") { c.who = text(); c.phone = text(); }
    for (const p of c.pays) { p.label = text(); if (p.amount) p.amount = cents(); if (p.how) p.how = text(); }
    for (const q of c.quotes) { q.who = text(); q.note = text(); q.amount = cents(); }
  }
  return { W: X, marks };
}

test("whoever has a link gets the day, and nothing that wasn't meant for them", async () => {
  const { db, cleanup } = await kit.seeded();
  after(cleanup);
  const { W, marks } = marked(example("mara")), now = noon(W.day.today), guests = W.people.households.flatMap((h) => h.people).filter((p) => p.first && p.last && p.reply === "yes");
  const [a, b] = guests, silent = W.people.households.flatMap((h) => h.people).filter((p) => p.reply === null && p.first).map((p) => p.first);
  await kit.asProject(db, kit.ONE, W);
  const run: RunPart = { list: [{ id: "speeches", who: [a!.id, b!.id], note: "Aoife first" }, { id: "car", gone: true }, { id: own(), what: "Granny’s lift", at: 700, where: "The side door", who: ["couple:1"] }], given: [{ id: a!.id, name: `${a!.first} ${a!.last}`, on: "2026-09-12" }, { id: b!.id, name: `${b!.first} ${b!.last}`, on: "2026-09-12" }], live: { on: W.day.day, done: {}, late: { from: 900, by: 15, who: b!.id } }, without: [] };
  await kit.putWedding(db, kit.ONE, { ...W, run }, now);
  assert.ok(marks.length > 200, `${marks.length} marks`);
  await db.update(users).set({ email: "marked-mail@example.test" });
  const secret = "s".repeat(43);
  await db.insert(weddingRunLinks).values({ workspaceId: kit.ONE, personId: a!.id, tokenHash: hashShareToken(secret), tokenSealed: null, madeAt: now, offAt: null, openedAt: null });
  const answer = await sheet.sheetByLink(db, secret, null, true, now);
  assert.ok(answer.ok && answer.sheet);
  const s = answer.sheet, said = JSON.stringify(answer);
  for (const mark of [...marks, "marked-mail", secret, kit.ONE, "run:", a!.last, b!.last, a!.id, b!.id]) assert.ok(!said.includes(mark), `${mark} is in ${said.slice(Math.max(0, said.indexOf(mark) - 120), said.indexOf(mark) + 60)}`);
  // And it has what they need: the day, whom to ring, who sits where and who can't eat what.
  assert.deepEqual([s.to.name, s.couple, s.day, s.place, s.late], [a!.first, W.day.couple, W.day.day, W.day.place, { from: 900, by: 15, who: b!.first }]);
  const speeches = s.list.find((x) => x.id === "speeches")!;
  assert.deepEqual([speeches.mine, speeches.who, speeches.note], [true, [a!.first, b!.first], "Aoife first"]);
  assert.ok(!s.list.some((x) => x.id === "car"));
  assert.ok(s.calls.length && s.calls.every((c) => c.phone && c.who) && s.tables.length && s.food.length && s.dinner.n > 0);
  assert.ok(s.needs.length && s.needs.every((x) => x.needs === "A seat near the door"));
  for (const name of [...s.tables.flatMap((t) => t.who), ...s.food.map((f) => f.name), ...s.needs.map((x) => x.name)]) assert.match(name, /^\S+( \S+)*$/u);
  assert.ok(s.tables.flatMap((t) => t.who).some((name) => / B\.$/.test(name)), "a first name and one letter");
  assert.ok(!Object.keys(s).some((k) => /wait|repl/i.test(k)) && !/"waiting"/.test(said), `who hasn't replied stays with the couple: ${silent.length}`);
});

test("what the couple keep off the page isn't in it, whatever else is", async () => {
  const { db, now, press, guests } = await wedding({ run: ([a]) => ({ given: [{ id: a!.p.id, name: "Aoife Byrne", on: "2026-09-12" }], without: ["tables"] }) });
  const secret = secretIn((await save.openWith(db, "mara", kit.ONE, now))!.links[`run:${guests[0]!.p.id}`]);
  const get = async () => { const answer = await sheet.sheetByLink(db, secret, null, false, now); assert.ok(answer.ok && answer.sheet); return answer.sheet; };
  const one = await get();
  assert.ok(!one.tables.length && one.food.length && one.needs.length && [...one.food, ...one.needs].every((f) => f.table === null));
  await press(() => ({ without: ["food"] }));
  const two = await get();
  assert.ok(two.tables.length && !two.food.length && !two.needs.length);
});

test("every field is named: something new in the tools' own sheet stays behind", async () => {
  const { read, guests } = await wedding({ run: ([a]) => ({ given: [{ id: a!.p.id, name: "Aoife Byrne", on: "2026-09-12" }] }) }), W = await read(), id = guests[0]!.p.id;
  assert.deepEqual(sheet.sheetFor(W, id), rules.sheetOf(W, id), "Something is new in Run.sheet. May whoever has the link see it? Then name it in sheetFor");
  const real = rules.Run.sheet, more = (x: object): object => (Array.isArray(x) ? x.map((y: unknown) => (y && typeof y === "object" ? more(y) : y)) : { ...Object.fromEntries(Object.entries(x).map(([k, y]) => [k, y && typeof y === "object" ? more(y as object) : y])), brandnew: "brandnew" });
  try {
    (rules.Run as { sheet: unknown }).sheet = (...a: Parameters<typeof real>) => more(real(...a)!);
    assert.match(JSON.stringify(rules.sheetOf(W, id)), /brandnew/);
    assert.doesNotMatch(JSON.stringify(sheet.sheetFor(W, id)), /brandnew/);
  } finally {
    (rules.Run as { sheet: unknown }).sheet = real;
  }
  assert.equal(sheet.sheetFor(W, guests[1]!.p.id), null, "and nobody else has one");
});

test("a page that has the newest is told so with one question and no wedding, and when it was last open is known to the hour", async () => {
  const { db, now, press, guests } = await wedding({ run: ([a]) => ({ given: [{ id: a!.p.id, name: "Aoife Byrne", on: "2026-09-12" }] }) });
  const secret = secretIn((await save.openWith(db, "mara", kit.ONE, now))!.links[`run:${guests[0]!.p.id}`]);
  const openedAt = async () => (await db.select().from(weddingRunLinks))[0]!.openedAt;
  const first = await sheet.sheetByLink(db, secret, null, false, now);
  assert.ok(first.ok);
  assert.equal(await openedAt(), null, "a picture of the link in a message is nobody who opened it");
  const no = () => assert.fail("the whole wedding was read"), cheap = new Proxy(db, { get: (of, k) => (k === "batch" ? no : Reflect.get(of, k, of)) });
  const whose = `run:${guests[0]!.p.id}`, told = async (rev: number) => (await save.pullWith(db, "mara", kit.ONE, rev, now))?.opened;
  assert.deepEqual((await save.openWith(db, "mara", kit.ONE, now))!.opened, { [whose]: null });
  assert.deepEqual(await sheet.sheetByLink(cheap, secret, first.rev, true, now), { ok: true, rev: first.rev });
  assert.equal(await openedAt(), now);
  assert.deepEqual(await told(first.rev), { [whose]: now }, "the first time an open page of the couple hears of it");
  const rev = await kit.revisionOf(db, kit.ONE);
  await sheet.sheetByLink(cheap, secret, rev, true, now + 1800);
  assert.equal(await openedAt(), now);
  await sheet.sheetByLink(cheap, secret, rev, true, now + 3600);
  assert.deepEqual([await openedAt(), await told(rev)], [now + 3600, undefined], "and after that nobody has to");
  await press(() => ({ list: [{ id: "drinks", note: "By the lake" }] }));
  const news = await sheet.sheetByLink(db, secret, rev, true, now + 7200);
  assert.ok(news.ok && news.rev > rev);
  assert.equal(news.sheet?.list.find((x) => x.id === "drinks")?.note, "By the lake");
  assert.equal(await openedAt(), now + 7200);
  const anew = await links.runLinkWith(db, "mara", kit.ONE, whose, "new");
  assert.ok(anew.ok);
  assert.deepEqual(anew.opened, { [whose]: null }, "nobody has opened the new one");
});

/* ---------- what comes in ---------- */

test("a press is a thing that is done, or how late they are, and nothing else at all", () => {
  const good = [{ done: ["flowers", 604] }, { done: ["flowers", null] }, { done: ["flowers", 0], ago: 172800 }, { late: { from: 990, by: 10 } }, { late: { from: 0, by: 15 }, ago: 5 }, { late: { from: 990, by: 20 } }, { late: { by: 30, from: 1800 } }, { late: null }];
  for (const x of good) assert.deepEqual(sheet.readPress(x), { ago: 0, ...x });
  const bad: unknown[] = [
    null, undefined, 7, "done", [], {}, { done: "flowers" }, { done: ["flowers"] }, { done: ["flowers", 604, 1] }, { done: ["flowers", 1801] }, { done: ["flowers", -1] }, { done: ["flowers", 1.5] }, { done: ["flowers", "604"] }, { done: ["flowers", undefined] }, { done: [7, 604] }, { done: ["two words", 604] }, { done: ["x".repeat(81), 604] }, { done: ["", 604] },
    { late: { from: 990, by: 5 } }, { late: { from: 990, by: 240 } }, { late: { from: 990, by: "10" } }, { late: { from: 990 } }, { late: { from: -1, by: 10 } }, { late: { from: 990, by: 10, note: "x" } }, { late: { from: 990, by: 10, who: "couple:0" } }, { late: false }, { late: [990, 10] },
    { done: ["flowers", 604], late: null }, { done: ["flowers", 604], note: "x" }, { done: ["flowers", 604], ago: -1 }, { done: ["flowers", 604], ago: 172801 }, { done: ["flowers", 604], ago: null }, { list: [] }, { steps: [] }, new Date(), Object.create({ late: null }),
  ];
  for (const x of bad) assert.equal(sheet.readPress(x), null, JSON.stringify(x));
});

async function onTheDay() {
  const at = await wedding({ onTheDay: true, run: ([a, b]) => ({ given: [{ id: a!.p.id, name: "Aoife Byrne", on: "2026-09-12" }, { id: b!.p.id, name: "Liam Healy", on: "2026-09-12" }] }) });
  const all = (await save.openWith(at.db, "mara", kit.ONE, at.now))!.links, [aoife, liam] = at.guests.slice(0, 2).map((x) => secretIn(all[`run:${x.p.id}`]));
  const send = (secret: string, input: unknown, now = at.now, zone?: string) => sheet.pressByLink(at.db, secret, input, now, zone);
  const live = async () => (await at.read()).run.live;
  return { ...at, aoife: aoife!, liam: liam!, send, live };
}

test("two phones on the day: each press changes its own thing, both pages have both, and the couple hear who it was", async () => {
  const { db, now, aoife, liam, send, live, read, guests } = await onTheDay(), before = await read(), rev = await kit.revisionOf(db, kit.ONE), who = guests[0]!.p.id;
  const one = await send(aoife, { done: ["flowers", 604] }), two = await send(liam, { done: ["cake", 660] });
  assert.ok(one.ok && two.ok && two.sheet);
  assert.deepEqual((await live()), { on: before.day.day, done: { flowers: 604, cake: 660 }, late: null });
  assert.deepEqual(["flowers", "cake"].map((id) => two.sheet!.list.find((x) => x.id === id)?.done), [604, 660]);
  assert.equal(two.rev, rev + 2);
  assert.equal((await send(liam, { done: ["cake", 660] })).ok, true);
  assert.equal(await kit.revisionOf(db, kit.ONE), rev + 2, "sent twice it counts once");
  const late = await send(aoife, { late: { from: 900, by: 15 } }), drinks = late.ok && late.sheet!.list.find((x) => x.plan >= 900 && !x.fixed && x.done === null);
  assert.ok(drinks && drinks.at === drinks.plan + 15);
  assert.ok((await send(liam, { late: { from: 900, by: 15 } })).ok);
  assert.deepEqual((await live()).late, { from: 900, by: 15, who }, "two who say it at once are not late twice, and it stays with the first");
  assert.ok((await send(liam, { done: ["flowers", null] })).ok);
  assert.deepEqual(await live(), { on: before.day.day, done: { cake: 660 }, late: { from: 900, by: 15, who } });
  const pull = await save.pullWith(db, "mara", kit.ONE, rev, now), told = pull!.did!;
  assert.deepEqual(told.map((d) => [d.name, d.part, d.at]), [["Aoife", "run", "flowers"], ["Liam", "run", "cake"], ["Aoife", "run", null], ["Liam", "run", "flowers"]]);
  assert.ok(told.every((d) => d.text.length > 5));
  const { run: _a, rev: _b, ...is } = await read(), { run: _c, rev: _d, ...was } = before;
  assert.deepEqual(is, was, "and nothing else of the wedding is another one");
});

test("whoever says that they are late is named to the others, for as long as they have the sheet", async () => {
  const { db, now, aoife, liam, send, live, press, guests } = await onTheDay(), { id, first } = guests[0]!.p, late = { from: 900, by: 15 };
  const seen = async () => { const answer = await sheet.sheetByLink(db, liam, null, false, now); return answer.ok && answer.sheet!.late; }, row = async () => (await db.select().from(weddingRun))[0]!.live!;
  assert.ok((await send(aoife, { late })).ok);
  assert.deepEqual([(await live()).late, await seen()], [{ ...late, who: id }, { ...late, who: first }]);
  assert.ok((await row()).includes(id));
  await press((run) => ({ given: run.given.filter((g) => g.id !== id) }));
  assert.deepEqual([(await live()).late, await seen()], [late, late], "still late, and nobody is named");
  assert.ok(!(await row()).includes(id), "in the row neither");
  await press((run) => ({ live: { ...run.live, late: { ...late, who: "couple:1" } } }));
  assert.deepEqual((await live()).late, late, "nor somebody who never had it");
});

test("a press that had to wait for a signal changes nothing where somebody has pressed since", async () => {
  const { now, aoife, liam, send, live, guests } = await onTheDay();
  assert.ok((await send(liam, { done: ["flowers", 604] }, now)).ok);
  assert.ok((await send(liam, { done: ["flowers", null] }, now + 60)).ok);
  // She pressed it before he took it back, and her phone only gets through now.
  const old = await send(aoife, { done: ["flowers", 600], ago: 300 }, now + 200);
  assert.ok(old.ok);
  assert.equal(old.sheet!.list.find((x) => x.id === "flowers")!.done, null);
  assert.deepEqual((await live()).done, {});
  // What nobody else pressed still counts, and so does a later press.
  assert.ok((await send(aoife, { done: ["cake", 601], ago: 300 }, now + 200)).ok);
  assert.ok((await send(aoife, { done: ["flowers", 610], ago: 10 }, now + 200)).ok);
  assert.deepEqual((await live()).done, { cake: 601, flowers: 610 });
  assert.ok((await send(liam, { late: { from: 900, by: 30 } }, now + 300)).ok);
  assert.ok((await send(aoife, { late: null, ago: 200 }, now + 310)).ok);
  assert.deepEqual((await live()).late, { from: 900, by: 30, who: guests[1]!.p.id });
});

test("only on the day, wherever the wedding is, and only what is in it", async () => {
  const { now, aoife, send, live, press, read } = await onTheDay(), none = { on: null, done: {}, late: null };
  const why = async (input: unknown, at = now, zone?: string) => { const answer = await send(aoife, input, at, zone); assert.ok(answer.ok || "sheet" in answer, "they see how it stands"); return answer.ok ? "ok" : answer.why; };
  // `now` is noon there: midnight is 12 hours before.
  const hour = 3600, evening = now - 16 * hour, tick = (m: number | null) => ({ done: ["flowers", m] });
  assert.equal(await why(tick(1200), evening), "day", "the evening before");
  for (const zone of [undefined, "Europe/Dublin", "No/Where", ""]) assert.equal(await why({ late: { from: 900, by: 10 } }, evening, zone), "day");
  assert.equal(await why(tick(604), now - 24 * hour), "day");
  assert.equal(await why({ nonsense: true }), "invalid");
  assert.equal(await why({ done: ["nothing-like-that", 604] }), "invalid");
  assert.equal(await why(tick(604), now + 40 * hour), "over");
  assert.deepEqual(await live(), none);
  assert.equal(await why(tick(420), evening), "ok", "far away it is 7 in the morning of their day by then");
  assert.equal(await why({ late: { from: 900, by: 10 } }, evening, "Asia/Tokyo"), "ok", "as it is where the phone seems to be");
  assert.equal(await why(tick(1500), now + 13 * hour), "ok", "and the night still belongs to it");
  await press(() => ({ list: [{ id: "flowers", gone: true }] }));
  assert.equal(await why(tick(1501), now + 14 * hour), "invalid", "they have taken it out");
  assert.equal((await read()).run.live.done.flowers, 1500);
});

test("once the day has been, no guest's name, food or seat is on anybody's page any more, whatever it asks or presses", async () => {
  const { db, now, aoife, send } = await onTheDay(), hour = 3600, night = now + 13 * hour, after = now + 40 * hour;
  const get = async (at: number) => { const answer = await sheet.sheetByLink(db, aoife, null, false, at); assert.ok(answer.ok && answer.sheet); return answer; };
  const names = (s: RunSheet) => [s.food, s.needs, s.tables, s.loose ?? []].map((l) => l.length > 0), there = await get(night), gone = await get(after);
  assert.deepEqual([names(there.sheet!), names(gone.sheet!)], [[true, true, true, true], [false, false, false, false]]);
  assert.deepEqual({ ...gone.sheet, food: 0, needs: 0, tables: 0, loose: 0 }, { ...there.sheet, food: 0, needs: 0, tables: 0, loose: 0 }, "the hours, who does what and whom to ring stay");
  assert.deepEqual(await sheet.sheetByLink(db, aoife, gone.rev, true, after), { ok: true, rev: gone.rev }, "a page that has the newest still only hears so");
  // Refused because it is over, because it is nonsense, and one of the day itself that had no signal until now.
  for (const [press, why] of [[{ done: ["flowers", 604] }, "over"], [{ nonsense: true }, "invalid"], [{ done: ["flowers", 604], ago: 40 * hour }, null], [{ done: ["flowers", 600], ago: 41 * hour }, null]] as const) {
    const answer = await send(aoife, press, after);
    assert.ok("sheet" in answer && answer.sheet);
    assert.deepEqual([answer.ok ? null : answer.why, names(answer.sheet)], [why, [false, false, false, false]], JSON.stringify(press));
  }
});

test("how often a phone may press is counted for its address and for its link, and a link that is none isn't looked up", async () => {
  const { db, aoife } = await onTheDay(), asked: string[] = [];
  const send = (secret: string, most: number) => sheet.sendPress(db, async (bucket, who) => { asked.push(`${bucket} ${who}`); return asked.length <= most; }, "203.0.113.7", secret, { late: null });
  assert.deepEqual(await send("nothing", 9), { ok: false, why: "gone" });
  assert.deepEqual(asked, []);
  assert.deepEqual(await send(aoife, 1), { ok: false, why: "limit" });
  assert.deepEqual(asked, ["send ip:203.0.113.7", `send link:${hashShareToken(aoife).slice(0, 32)}`]);
});

test("a phone that has pressed too often is refused, and the others on the same Wi-Fi are not", async () => {
  const [aoife, liam] = [generateShareSecret(), generateShareSecret()], counted = new Map<string, number>();
  // Only how often is asked here, so nothing is saved. The counter is a stand-in that counts as Redis does.
  const db = { transaction: async () => ({ ok: true, rev: 1 }) } as unknown as ToolsDatabase, press = (secret: string) => sheet.sendPress(db, dayLimiter, "203.0.113.7", secret, { late: null });
  const env: Record<string, string | undefined> = process.env, names = ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "KV_REST_API_URL", "KV_REST_API_TOKEN"], before = names.map((name) => env[name]), realFetch = globalThis.fetch;
  try {
    for (const name of names) delete env[name];
    Object.assign(env, { KV_REST_API_URL: "https://redis.example.invalid", KV_REST_API_TOKEN: "synthetic-token" });
    globalThis.fetch = async (_url, init) => {
      const [[, k]] = JSON.parse(String(init!.body)) as [[string, string]];
      counted.set(k, (counted.get(k) ?? 0) + 1);
      return Response.json([{ result: counted.get(k) }, { result: 1 }]);
    };
    for (let i = 1; i <= 120; i++) assert.ok((await press(aoife)).ok, `press ${i}`);
    assert.deepEqual(await press(aoife), { ok: false, why: "limit" });
    assert.ok((await press(liam)).ok);
    // All of them together have an end too, ten times as far away.
    for (let i = 123; i <= 1200; i++) assert.ok((await press(generateShareSecret())).ok, `press ${i}`);
    assert.deepEqual(await press(liam), { ok: false, why: "limit" });
  } finally {
    globalThis.fetch = realFetch;
    names.forEach((name, i) => { if (before[i] === undefined) delete env[name]; else env[name] = before[i]; });
  }
});
