import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, before, beforeEach, test } from "node:test";
import { eq } from "drizzle-orm";
import type { HomeAnswer, HomeBefore } from "@/lib/home/picture";

/**
 * What can be pressed on Home, on the real actions and a real database that is
 * made here and thrown away. "owner" and "member" plan wedding a, "outsider"
 * has wedding b. Whatever happens there is an answer, and never an error.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --test src/server/actions/home-picture.test.ts
 */

const { usageFixture } = createRequire(import.meta.url)("../sponsored-use/fixture.cjs") as { usageFixture: (options: object) => Promise<Fixture> };
type Fixture = Readonly<{
  db: typeof import("@/server/db").db; schema: typeof import("@/server/db/schema"); state: { actor: string; ambient: string | null; demo: boolean };
  load: (file: string) => Record<string, (...args: never[]) => Promise<unknown>>; close: () => void;
}>;
type Actions = typeof import("./home-picture");

const GONE = { ok: false, why: "gone" }, REFUSED = { ok: false, why: "refused" }, AGAIN = { ok: false, why: "again" }, OK = { ok: true };
let f: Fixture, act: Actions;
before(async () => {
  // Setting the day tells the Timeline, which is another database. Here that one is in memory and empty, so it says that it didn't follow, and the day is set all the same.
  process.env.TIMELINE_DATABASE_URL = "file::memory:";
  delete process.env.TIMELINE_AUTH_TOKEN;
  f = await usageFixture({ seedClaim: false, actualBoardConfig: true });
  act = f.load("src/server/actions/home-picture.ts") as unknown as Actions;
});
after(() => f.close());

const DUE = new Date("2027-05-07T09:00:00Z");
beforeEach(async () => {
  const { db, schema, state } = f;
  Object.assign(state, { actor: "owner", ambient: "a", demo: false });
  await db.delete(schema.tasks);
  await db.delete(schema.activities);
  await db.delete(schema.meta);
  await db.update(schema.workspaces).set({ activeDomain: "wedding", archivedAt: null, completedAt: null, primaryDate: null });
  const task = (id: string, more: Partial<typeof schema.tasks.$inferInsert> = {}) => ({ id, workspaceId: "a", title: id, lane: "todo" as const, priority: "p2" as const, ...more });
  await db.insert(schema.tasks).values([
    task("menu", { lane: "doing" }), task("weekly", { due: "2027-05-07", dueAt: DUE, recurrence: { kind: "weekly", weekday: 5 } }),
    task("part", { parentTaskId: "menu" }), task("old", { archivedAt: new Date() }), task("theirs", { workspaceId: "b" }),
  ]);
});
const taskNow = async (id: string) => (await f.db.select().from(f.schema.tasks).where(eq(f.schema.tasks.id, id)))[0]!;
const everything = async () => JSON.stringify([await f.db.select().from(f.schema.tasks), await f.db.select().from(f.schema.activities), await f.db.select().from(f.schema.workspaces)]);
/** Runs it, and makes sure that nothing at all has changed. */
async function changesNothing(run: () => Promise<HomeAnswer>, answer: object, why: string) {
  const was = await everything();
  assert.deepEqual(await run(), answer, why);
  assert.equal(await everything(), was, `${why}: nothing is written`);
}

test("a tick is a tick: the second one does nothing", async () => {
  assert.deepEqual(await act.tickFromHome("a", "menu"), OK);
  const once = await taskNow("menu");
  assert.equal(once.lane, "done");
  assert.ok(once.completedAt);
  await changesNothing(() => act.tickFromHome("a", "menu"), OK, "pressed again");
  f.state.actor = "member";
  await changesNothing(() => act.tickFromHome("a", "menu"), OK, "pressed by the partner a moment later");
});

test("when both tick it in the same moment it stays done", async () => {
  const tasks = f.load("src/server/actions/tasks.ts"), real = tasks.toggleCompleteAction!;
  // The partner's tick lands between looking and ticking, so ours takes it back.
  tasks.toggleCompleteAction = async (...args) => { await real(...args); return real(...args); };
  try {
    assert.deepEqual(await act.tickFromHome("a", "menu"), OK);
  } finally {
    tasks.toggleCompleteAction = real;
  }
  const now = await taskNow("menu");
  assert.deepEqual([now.lane, now.completedAt !== null], ["done", true]);
});

test("nobody reaches a task that isn't theirs, and nobody learns that there is one", async () => {
  await changesNothing(() => act.tickFromHome("a", "theirs"), GONE, "a task of another wedding, through one's own");
  await changesNothing(() => act.tickFromHome("b", "theirs"), GONE, "a task of a wedding one isn't in");
  await changesNothing(() => act.untickFromHome("b", "theirs", "todo"), GONE, "the same, to put back");
  await changesNothing(() => act.tickFromHome("a", "nowhere"), GONE, "no such task");
  await changesNothing(() => act.tickFromHome("a", "part"), GONE, "a part of a task isn't on Home");
  await changesNothing(() => act.tickFromHome("a", "old"), GONE, "an archived task");
  f.state.actor = "outsider";
  await changesNothing(() => act.tickFromHome("a", "menu"), GONE, "a stranger");
  await changesNothing(() => act.untickFromHome("a", "menu", "todo"), GONE, "a stranger, to put back");
  await changesNothing(() => act.dateFromHome("a", "2027-06-12"), GONE, "a stranger, the day");
});

test("what is only there to look at can't be changed", async () => {
  for (const values of [{ archivedAt: new Date() }, { completedAt: new Date() }]) {
    await f.db.update(f.schema.workspaces).set({ archivedAt: null, completedAt: null, ...values }).where(eq(f.schema.workspaces.id, "a"));
    const why = Object.keys(values)[0]!;
    await changesNothing(() => act.tickFromHome("a", "menu"), REFUSED, why);
    await changesNothing(() => act.untickFromHome("a", "menu", "todo"), REFUSED, why);
    await changesNothing(() => act.dateFromHome("a", "2027-06-12"), REFUSED, why);
  }
});

test("taken back, a task is where it was", async () => {
  await act.tickFromHome("a", "menu");
  assert.deepEqual(await act.untickFromHome("a", "menu", "doing"), OK);
  const now = await taskNow("menu");
  assert.deepEqual([now.lane, now.completedAt], ["doing", null]);
  await changesNothing(() => act.untickFromHome("a", "menu", "todo"), OK, "it is open already, and stays where it is");
  // A column that was deleted since, one that means done, and something that isn't one.
  for (const column of ["deleted-since", "done", "<b>"]) {
    await act.tickFromHome("a", "menu");
    assert.deepEqual(await act.untickFromHome("a", "menu", column), OK);
    assert.equal((await taskNow("menu")).lane, "todo", column);
  }
});

test("on a board where another column means done, that is where it goes", async () => {
  const board = f.load("src/server/actions/board.ts"), means = board.setColumnDoneAction as unknown as (project: string, column: string, done: boolean) => Promise<unknown>;
  await means("a", "review", true);
  await means("a", "done", false);
  assert.deepEqual(await act.tickFromHome("a", "menu"), OK);
  assert.equal((await taskNow("menu")).lane, "review");
  await changesNothing(() => act.tickFromHome("a", "menu"), OK, "pressed again");
  assert.deepEqual(await act.untickFromHome("a", "menu", "doing"), OK);
  assert.equal((await taskNow("menu")).lane, "doing");
});

test("a task that repeats goes on by one time, and back again", async () => {
  const first = (await act.tickFromHome("a", "weekly", "2027-05-07")) as { ok: true; before: HomeBefore };
  const next = await taskNow("weekly");
  assert.equal(first.ok, true);
  assert.equal(next.lane, "todo");
  assert.ok(next.dueAt! > DUE);
  assert.deepEqual(first.before, { due: "2027-05-07", dueAt: DUE.getTime(), next: next.dueAt!.getTime() });
  await changesNothing(() => act.tickFromHome("a", "weekly", "2027-05-07"), OK, "a second press from the same page");
  await changesNothing(() => act.untickFromHome("a", "weekly", "todo"), REFUSED, "without its day nobody can put it back");
  for (const odd of [null, {}, { ...first.before, due: 7 }, { ...first.before, dueAt: "x" }, { ...first.before, dueAt: Infinity }, { ...first.before, next: 1 }]) await changesNothing(() => act.untickFromHome("a", "weekly", "todo", odd as never), REFUSED, JSON.stringify(odd));
  assert.deepEqual(await act.untickFromHome("a", "weekly", "todo", first.before), OK);
  const back = await taskNow("weekly");
  assert.deepEqual([back.lane, back.due, back.dueAt!.getTime()], ["todo", "2027-05-07", DUE.getTime()]);
});

test("the day is set by whoever has the wedding", async () => {
  const day = async () => (await f.db.select().from(f.schema.workspaces).where(eq(f.schema.workspaces.id, "a")))[0]!.primaryDate;
  f.state.actor = "member";
  await changesNothing(() => act.dateFromHome("a", "2027-06-12"), REFUSED, "the partner");
  f.state.actor = "owner";
  for (const odd of ["", "soon", "2027-02-30", "2027-6-1", null, 7]) await changesNothing(() => act.dateFromHome("a", odd as never), REFUSED, `${odd} is no day`);
  assert.deepEqual(await act.dateFromHome("a", "2027-06-12"), OK);
  assert.equal(await day(), "2027-06-12");
  assert.deepEqual(await act.dateFromHome("a", "2027-06-19"), OK);
  assert.equal(await day(), "2027-06-19");
});

test("whatever breaks, the answer is that it can be tried again, and nothing of the error", async () => {
  const tasks = f.load("src/server/actions/tasks.ts"), real = tasks.toggleCompleteAction!, warn = console.warn;
  const logged: string[] = [];
  console.warn = (...args) => { logged.push(args.join(" ")); };
  tasks.toggleCompleteAction = async () => { throw new Error("SQLITE_BUSY: PRIVATE detail"); };
  try {
    await changesNothing(() => act.tickFromHome("a", "menu"), AGAIN, "the database is busy");
  } finally {
    tasks.toggleCompleteAction = real;
    console.warn = warn;
  }
  assert.doesNotMatch(logged.join("\n"), /PRIVATE|menu/);
});

test("things that are no ids are answered like ids nobody has", async () => {
  for (const odd of [null, undefined, 7, {}, [], ""]) {
    await changesNothing(() => act.tickFromHome(odd as never, "menu"), GONE, `project ${JSON.stringify(odd)}`);
    await changesNothing(() => act.tickFromHome("a", odd as never), GONE, `task ${JSON.stringify(odd)}`);
  }
});

test("in the demo everything can be pressed and nothing is saved", async () => {
  f.state.demo = true;
  await changesNothing(() => act.tickFromHome("a", "menu"), OK, "tick");
  await changesNothing(() => act.untickFromHome("a", "menu", "todo"), OK, "untick");
  await changesNothing(() => act.dateFromHome("a", "2027-06-12"), OK, "date");
});
