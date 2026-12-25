import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";
import { eq } from "drizzle-orm";
import type { HomeFirst, HomeMoment, HomeTask } from "@/lib/home/picture";
import type { Wedding } from "@/lib/wedding/tools/wedding";
import { freshFileDb } from "@/server/db/memory-test-db";
import { rules } from "../../../wedding-tools/engine.mjs";

/**
 * What Home begins with, from a real database that is made here and thrown
 * away. Mara and Finn plan one wedding, Aoife another, and Mara helps with that
 * one too. The Timeline is another database: here somebody stands in for it who
 * writes down what was asked (its own rules are in home-port.test.ts).
 *
 * Every name here is invented.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/home/home-picture.test.ts
 */

const { WEDDINGS } = rules({ samples: true }) as unknown as { WEDDINGS: Record<string, () => Wedding> };
const DAY = 864e5, TODAY = new Date().toISOString().slice(0, 10), inDays = (n: number) => new Date(Date.parse(`${TODAY}T09:00:00Z`) + n * DAY), isoIn = (n: number) => inDays(n).toISOString().slice(0, 10);

type Loader = typeof import("./home-picture");
/** What the loader asks the Timeline. The module gate lets only the loader itself name the port. */
type HomeMomentsAsk = Parameters<NonNullable<Parameters<Loader["loadHomePicture"]>[1]>["homeMoments"]>[0];
let kit: typeof import("@/server/wedding/tools/stored.testkit"), home: Loader, db: typeof import("@/server/db").db, schema: typeof import("@/server/db/schema"), toolsFor: typeof import("@/server/wedding/which-screens").toolsFor;
let close = () => {};

before(async () => {
  // The database is there, and named, before anything is imported that opens one: from then on nothing here knows another.
  const { client, cleanup } = await freshFileDb();
  const [{ file }] = (await client.execute("select file from pragma_database_list where name = 'main'")).rows as unknown as [{ file: string }];
  cleanup();
  process.env.TASKS_DATABASE_URL = pathToFileURL(file.replace(/^file:\/*/, "")).href;
  delete process.env.TASKS_AUTH_TOKEN;
  // The Timeline's own database is one in memory, and nobody asks it anything.
  process.env.TIMELINE_DATABASE_URL = "file::memory:";
  delete process.env.TIMELINE_AUTH_TOKEN;
  [kit, home, { db }, schema, { toolsFor }] = await Promise.all([import("@/server/wedding/tools/stored.testkit"), import("./home-picture"), import("@/server/db"), import("@/server/db/schema"), import("@/server/wedding/which-screens")]);
  close = () => (db as unknown as { $client: { close(): void } }).$client.close();

  const person = (id: string, name: string) => ({ id, clerkId: id, handle: id, name, email: `${id}@example.test`, initials: name[0]!, color: "fixture" });
  await db.insert(schema.users).values([person("mara", "Mara Byrne"), person("finn", "Finn Doyle"), person("aoife", "Aoife Kelly")]);
  await db.insert(schema.workspaces).values([
    { id: kit.ONE, slug: "mara-finn", name: "Mara & Finn", ownerUserId: "mara", activeDomain: "wedding" },
    { id: kit.TWO, slug: "aoife", name: "Aoife’s wedding", ownerUserId: "aoife", activeDomain: "wedding" },
  ]);
  await db.insert(schema.workspaceMembers).values([
    { workspaceId: kit.ONE, userId: "mara", role: "owner", joinedAt: new Date(1_000_000) }, { workspaceId: kit.ONE, userId: "finn", role: "member", joinedAt: new Date(2_000_000) },
    { workspaceId: kit.TWO, userId: "aoife", role: "owner", joinedAt: new Date(1_000_000) }, { workspaceId: kit.TWO, userId: "mara", role: "member", joinedAt: new Date(3_000_000) },
  ]);
  const W = WEDDINGS.mara!(), day = { ...W.day, today: TODAY, day: isoIn(79) };
  await kit.asProject(db as never, kit.ONE, { ...W, day });
  await kit.putWedding(db as never, kit.ONE, { ...W, day });
  let n = 0;
  const task = (id: string, more: Partial<typeof schema.tasks.$inferInsert> = {}) => ({ id, workspaceId: kit.ONE, title: id, lane: "todo" as const, priority: "p2" as const, position: ++n, ...more });
  await db.insert(schema.tasks).values([
    task("menu", {
      title: "Read the menu", description: "# From Finn\n\n- [ ] Smoked salmon\n- Roast **lamb**", assignees: ["mara", "gone-since", "mara"], due: "Fri 3pm", dueAt: inDays(1), isMilestone: true,
      externalContactName: "PRIVATE caterer", externalContactEmail: "private.caterer@example.test", cents: 64300,
    }),
    task("flowers", { title: "Send the colours", lane: "done", completedAt: inDays(-2), assignees: ["finn"] }),
    task("water", { title: "Water the tomatoes", recurrence: { kind: "weekly", weekday: 5 }, due: "x", dueAt: inDays(3) }),
    task("old", { title: "PRIVATE archived", archivedAt: inDays(-1) }),
    task("part", { title: "PRIVATE part of the menu", parentTaskId: "menu" }),
    task("aoife", { title: "PRIVATE of Aoife", workspaceId: kit.TWO, isMilestone: true, due: "x", dueAt: inDays(5) }),
  ]);
});
after(() => close());

const MOMENT: HomeMoment = { id: "manual:plan:cake", title: "Cake tasting", date: isoIn(23), done: false, bigDay: false, photo: null };
/** Home for this person, with a Timeline that is Mara's. `asks`: every question it was asked. */
async function homeFor(actorUserId: string, workspaceId = kit.ONE, timeline?: (ask: HomeMomentsAsk) => Promise<readonly HomeMoment[]>) {
  const asks: HomeMomentsAsk[] = [];
  const homeMoments = async (ask: HomeMomentsAsk) => { asks.push(ask); return timeline ? timeline(ask) : ask.readerClerkId === "mara" && ask.projectId === kit.ONE ? [MOMENT] : []; };
  const picture = await home.loadHomePicture({ kind: "ready", actorUserId, workspaceId, name: "Mara & Finn" } as never, { toolsFor, homeMoments });
  return { picture, asks };
}

test("both of them get the board of their wedding, field by field", async () => {
  const { picture } = await homeFor("finn"), { tasks, columns, people } = picture!.home;
  assert.deepEqual(tasks.map(({ id }) => id).sort(), ["flowers", "menu", "water"], "nothing archived, no parts of a task");
  const { due, ...menu } = tasks.find(({ id }) => id === "menu")!;
  assert.equal(due, isoIn(1));
  assert.deepEqual(menu, { id: "menu", title: "Read the menu", note: "From Finn\nSmoked salmon\nRoast lamb", column: "todo", done: false, at: "09:00", who: ["mara"], milestone: true, repeats: false, finished: null });
  assert.deepEqual(tasks.filter(({ id }) => id !== "menu").map(({ id, done, repeats, finished }) => ({ id, done, repeats, finished })).sort((a, b) => a.id.localeCompare(b.id)), [
    { id: "flowers", done: true, repeats: false, finished: isoIn(-2) }, { id: "water", done: false, repeats: true, finished: null },
  ]);
  assert.ok(columns.some(({ done }) => done) && columns.every((column) => Object.keys(column).sort().join() === "done,key,name"));
  assert.deepEqual(people, [{ id: "mara", first: "Mara", me: false, couple: 0 }, { id: "finn", first: "Finn", me: true, couple: 1 }]);
});

test("two weddings of one person never mix", async () => {
  const [one, two] = [(await homeFor("mara")), (await homeFor("mara", kit.TWO))];
  assert.deepEqual(two.picture!.home.tasks.map(({ id }) => id), ["aoife"]);
  assert.doesNotMatch(JSON.stringify(one.picture), /PRIVATE of Aoife|"aoife"/);
  assert.doesNotMatch(JSON.stringify(two.picture), /Read the menu|"finn"|Cake tasting/);
  assert.deepEqual([one.asks[0]!.projectId, one.asks[0]!.milestones.map(({ id }) => id)], [kit.ONE, ["menu"]]);
  assert.deepEqual([two.asks[0]!.projectId, two.asks[0]!.milestones.map(({ id }) => id)], [kit.TWO, ["aoife"]]);
});

test("the partner gets no moment: the Timeline is asked for him, never for its owner", async () => {
  const [mara, finn] = [await homeFor("mara"), await homeFor("finn")];
  assert.deepEqual(mara.picture!.home.moments, [MOMENT]);
  assert.deepEqual(finn.asks.map(({ readerClerkId }) => readerClerkId), ["finn"]);
  assert.deepEqual(finn.picture!.home.moments, []);
  assert.doesNotMatch(JSON.stringify(finn.picture), /Cake tasting|manual:plan/);
});

test("a stranger gets nothing, and nobody asks the Timeline for her", async () => {
  for (const [who, where] of [["aoife", kit.ONE], ["nobody", kit.ONE], ["mara", "p-0000000000000000000099"], ["finn", kit.TWO], ["mara", "not a project"]] as const) {
    const { picture, asks } = await homeFor(who, where);
    assert.equal(picture, null, `${who} at ${where}`);
    assert.deepEqual(asks, []);
  }
});

test("no address leaves the server, nor who a supplier is", async () => {
  // Somebody without a name, and one whose name is their address.
  await db.insert(schema.users).values([
    { id: "plain", clerkId: "plain", initials: "P", color: "fixture", email: "plain@example.test" },
    { id: "mail", clerkId: "mail", initials: "M", color: "fixture", name: "mail@example.test", email: "mail@example.test" },
  ]);
  await db.insert(schema.workspaceMembers).values(["plain", "mail"].map((userId, i) => ({ workspaceId: kit.ONE, userId, role: "member" as const, joinedAt: new Date(4_000_000 + i * 1000) })));
  try {
    for (const who of ["mara", "finn", "plain"]) {
      const { picture } = await homeFor(who);
      assert.doesNotMatch(JSON.stringify(picture), /example\.test|PRIVATE/, who);
      assert.doesNotMatch(JSON.stringify([picture!.home, picture!.ground]), /@/, who);
      assert.deepEqual(picture!.home.people.filter(({ id }) => id === "plain" || id === "mail").map(({ first, couple }) => [first, couple]), [["", null], ["", null]]);
    }
  } finally {
    for (const id of ["plain", "mail"]) { await db.delete(schema.workspaceMembers).where(eq(schema.workspaceMembers.userId, id)); await db.delete(schema.users).where(eq(schema.users.id, id)); }
  }
});

test("what they may press is said beforehand", async () => {
  const can = async (who: string) => (await homeFor(who)).picture!.home.can;
  assert.deepEqual(await can("mara"), { tick: true, date: true });
  assert.deepEqual(await can("finn"), { tick: true, date: false }, "the day belongs to whoever has the wedding");
  const now = async (values: Partial<typeof schema.workspaces.$inferInsert>) => { await db.update(schema.workspaces).set(values).where(eq(schema.workspaces.id, kit.ONE)); };
  await now({ archivedAt: new Date() });
  assert.deepEqual([await can("mara"), await can("finn")], [{ tick: false, date: false }, { tick: false, date: false }]);
  await now({ archivedAt: null, completedAt: new Date() });
  assert.deepEqual(await can("mara"), { tick: false, date: false }, "completed: only to look at");
  await now({ completedAt: null });
  assert.deepEqual(await can("mara"), { tick: true, date: true });
});

test("Home opens without the Timeline when it fails or takes too long", async () => {
  const failed = await homeFor("mara", kit.ONE, async () => { throw new Error("down"); });
  assert.deepEqual([failed.picture!.home.moments, failed.picture!.home.tasks.length], [[], 3]);
  let late: ReturnType<typeof setTimeout> | undefined;
  const began = Date.now(), slow = await homeFor("mara", kit.ONE, () => new Promise((yes) => { late = setTimeout(() => yes([MOMENT]), 20_000); }));
  clearTimeout(late);
  assert.deepEqual(slow.picture!.home.moments, []);
  assert.ok(Date.now() - began < 10_000);
});

test("the demo has its own wedding and board, no Timeline, and everything can be pressed", async () => {
  const mode = process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE;
  process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "demo";
  try {
    const sample = WEDDINGS.mara!(), asks: HomeMomentsAsk[] = [];
    const picture = await home.loadHomePicture({ kind: "ready", actorUserId: "demo", workspaceId: "demo", name: "Mara & Finn" } as never, {
      toolsFor: async () => ({ keep: null, door: null, setDate: true, head: {}, sample }) as never, homeMoments: async (ask) => { asks.push(ask); return [MOMENT]; },
    });
    assert.ok(picture!.home.tasks.length > 0 && picture!.home.people.length > 0);
    assert.deepEqual([picture!.home.moments, picture!.home.can, asks], [[], { tick: true, date: true }, []]);
    assert.equal(picture!.ground.head.big, "79");
    assert.doesNotMatch(JSON.stringify([picture!.home, picture!.ground]), /@/);
  } finally {
    if (mode === undefined) delete process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE; else process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = mode;
  }
});

/* ---------- one task at a time ---------- */

type Row = Parameters<Loader["homeTasks"]>[0][number];
const row = (more: Partial<Row>): Row => ({ id: "t", title: "T", lane: "todo", priority: "p2", assignees: [], ...more }) as Row;
const taskOf = (more: Partial<Row>, config: Parameters<Loader["homeTasks"]>[1] = null, zone = "UTC"): HomeTask => home.homeTasks([row(more)], config, zone, new Set(["mara"]))[0]!;

test("a day without a time has none, and one with a time has it where the reader is", () => {
  const noon = new Date("2027-05-07T12:00:00Z"), dayOnly = new Date("2027-05-07T09:00:00Z");
  assert.deepEqual([taskOf({ due: "Fri 7 May", dueAt: noon }).at, taskOf({ due: "2027-05-07", dueAt: dayOnly }).at, taskOf({ due: "Fri 3pm", dueAt: new Date("2027-05-07T15:00:00Z") }).at], [null, null, "15:00"]);
  assert.deepEqual([taskOf({ due: "2027-05-07", dueAt: dayOnly }, null, "Pacific/Auckland").due, taskOf({ due: "2027-05-07", dueAt: dayOnly }, null, "America/Los_Angeles").due], ["2027-05-07", "2027-05-07"], "the day is the same everywhere");
  assert.deepEqual([taskOf({}).due, taskOf({}).at], [null, null]);
});

test("a long note stops at a word, an empty one is none, and a deleted column falls back", () => {
  const note = taskOf({ description: "word ".repeat(200) }).note!;
  assert.ok(note.length <= 300 && note.endsWith("word…"), note.slice(-12));
  assert.equal(taskOf({ description: " \n\n " }).note, null);
  assert.equal(taskOf({ boardColumnKey: "deleted-since", lane: "doing" } as Partial<Row>).column, "doing");
});

/* ---------- the first words ---------- */

type Said = Readonly<{ head: object; foot: readonly Readonly<{ id: string; big: string | null; words: string; line: string }>[] }>;
type Board = Pick<HomeFirst, "tasks" | "columns" | "people" | "can">;
const AT = { id: "p-0000000000000000000041", name: "Mara & Finn" };
const { G, M, ...core } = rules({ samples: true }) as unknown as { G: object; M: object };
const source = (name: string) => readFileSync(new URL(`../../../wedding-tools/home/${name}.js`, import.meta.url), "utf8");
/** The page's own rules, as the page runs them a moment after the server has said its first words. */
const page = new Function("CORE", `${source("model")}\nreturn HomeModel;`)({ rules: { guests: G, money: M }, core: {}, ...core }) as { of: (W: Wedding, home: object) => Said };
const plain = ({ head, foot }: Said) => ({ head, foot: foot.map(({ id, big, words, line }) => ({ id, big, words, line })) });
const both = (W: Wedding, board: Board, name: string) => {
  const mine = plain(home.groundOf(W, board, AT));
  assert.deepEqual(mine, plain(page.of(W, { ...board, moments: [] })), name);
  return mine;
};
const on = (W: Wedding, day: Partial<Wedding["day"]>): Wedding => ({ ...W, day: { ...W.day, ...day } });
/** So many tasks in each column, by the name the board shows. */
function board(counts: Readonly<Record<string, number>> = {}, can = { tick: true, date: true }): Board {
  const columns = home.homeColumns(null);
  const tasks = Object.entries(counts).flatMap(([name, n]) => {
    const column = columns.find((x) => x.name === name);
    assert.ok(column, `the board has a column ${name}`);
    return Array.from({ length: n }, (_, i): HomeTask => ({ id: `${column.key}-${i}`, title: "Something", note: null, column: column.key, done: column.done, due: null, at: null, who: [], milestone: false, repeats: false, finished: null }));
  });
  return { columns, tasks, people: [{ id: "mara", first: "Mara", me: true, couple: 0 }], can };
}

test("the first words are the page's own, for every sample wedding on every kind of day", () => {
  const boards = [board(), board({ "To do": 1 }), board({ "To do": 8, "In progress": 2, "To check": 1, Waiting: 2, Done: 18 }), board({ Done: 1 }, { tick: false, date: false })];
  const heads = new Set<string>();
  for (const [name, make] of Object.entries(WEDDINGS)) {
    const W = make(), day = W.day.day ?? "2026-10-03", from = (n: number) => new Date(Date.parse(day) - n * DAY).toISOString().slice(0, 10);
    // What they have said about the count, what is late and what they have written down differs between the samples. The days, the money and the board differ here.
    for (const n of [400, 79, 8, 1, 0, -1, -20, -200]) for (const b of boards) heads.add(both(on(W, { today: from(n), day }), b, `${name}, ${n} days before`).foot.map(({ words }) => words).join());
    for (const at of ["14:00", "half two", "2pm", "after lunch", "", null]) both(on(W, { today: day, day, at: at as never }), boards[0]!, `${name}, at ${at}`);
    for (const more of [{ budget: null }, { budget: 100 }, { costs: [] }, { budget: null, costs: [] }]) both({ ...W, money: { ...W.money, ...more } } as Wedding, boards[2]!, `${name}, ${JSON.stringify(more)}`);
    for (const b of [boards[2]!, boards[3]!]) both(on(W, { day: null, place: "" }), b, `${name}, no day`);
    both({ ...W, people: { ...W.people, asking: false, households: W.people.households.map((h) => ({ ...h, sent: null, people: h.people.map((p) => ({ ...p, reply: null })) })) } } as Wedding, boards[2]!, `${name}, nobody asked`);
    both({ ...W, room: { ...W.room, tables: [] } } as Wedding, boards[2]!, `${name}, no tables`);
  }
  assert.ok(heads.size > 8, "they are not all the same");
});

test("they are the words of the mockup", () => {
  const mara = both(WEDDINGS.mara!(), board({ "To do": 8, "In progress": 2, "To check": 1, Waiting: 2, Done: 18 }), "today");
  assert.deepEqual(JSON.parse(JSON.stringify(mara).replaceAll("\u00a0", " ")), {
    head: { big: "79", words: "days to go", line: "Saturday 3 October, The Orchard", short: "Saturday 3 October" },
    foot: [
      { id: "guests", big: "67", words: "are coming", line: "12 to answer by 14 August" }, { id: "chairs", big: "3", words: "need a chair", line: "57 have one" },
      { id: "money", big: "€2,390", words: "left over", line: "€5,580 is paid" }, { id: "tasks", big: "18", words: "tasks done", line: "8 to do, 2 in progress, 1 to check, 2 waiting" },
    ],
  });
});

test("each figure leads to its own page of this wedding", () => {
  const { foot } = home.groundOf(WEDDINGS.mara!(), board(), AT), [, address] = foot[0]!.href.split("/");
  assert.deepEqual(foot.map(({ id }) => id), ["guests", "chairs", "money", "tasks"]);
  assert.match(address!, /mara/);
  assert.deepEqual(foot.map(({ href }) => href.replace(`/${address}`, "")), ["/guests", "/seating", "/money", "/tasks"]);
});
