import assert from "node:assert/strict";
import { weddingUrl } from "@/lib/projects/wedding-address";
import { test } from "node:test";
import { freshMemoryDb } from "../db/memory-test-db";
import { attachments, meta, resources, tasks, users, workspaces } from "../db/schema";
import { projectColumnsMetaKey } from "@/lib/projects/project-hub";
import { bigDayBesideWedding, buildHomeBento } from "@/lib/home/home-bento";
import { bigDayFacts, countUpcomingDates, readFilesAddedWith, readHomeFactsWith, readPrimaryDatesWith, withPrimaryDates } from "./home-bento-read";

/**
 * Home's reads against the real schema, in a disposable in-memory database:
 * review mode never runs these selects, so this is where they are proved.
 * Nothing here touches a configured database.
 */

const SINCE = Date.parse("2026-01-01T00:00:00Z");
const WEEK_START = Date.parse("2026-10-19T00:00:00Z");
const WEEK_END = Date.parse("2026-10-26T00:00:00Z");
const at = (iso: string) => new Date(`${iso}T09:00:00Z`);

type TaskSeed = Partial<typeof tasks.$inferInsert> & { id: string; workspaceId: string };

async function seeded() {
  const local = await freshMemoryDb();
  await local.db.insert(users).values({ id: "orla", clerkId: "orla", handle: "orla", name: "Orla Byrne", email: "orla@example.test", initials: "OB", color: "fixture" });
  for (const id of ["p-a", "p-b", "p-c"]) await local.db.insert(workspaces).values({ id, slug: id, name: id, ownerUserId: "orla" });
  // p-b calls its finished column "signed-off".
  await local.db.insert(meta).values({ key: projectColumnsMetaKey("p-b"), value: JSON.stringify({ custom: [{ key: "signed-off", name: "Signed off" }], doneKeys: ["done", "signed-off"] }) });

  const task = (seed: TaskSeed) => local.db.insert(tasks).values({ title: seed.id, lane: "todo", priority: "p2", assignees: [], ...seed });
  await task({ id: "a-done", workspaceId: "p-a", lane: "done", completedAt: at("2026-10-20") });
  await task({ id: "a-done-march", workspaceId: "p-a", lane: "done", completedAt: at("2026-03-02") });
  await task({ id: "a-done-last-year", workspaceId: "p-a", lane: "done", completedAt: at("2025-11-02") });
  // Reopened: a finish moment on an open task is stale.
  await task({ id: "a-reopened", workspaceId: "p-a", lane: "doing", completedAt: at("2026-10-14") });
  await task({ id: "a-sub-done", workspaceId: "p-a", lane: "done", completedAt: at("2026-10-20"), parentTaskId: "a-done" });
  await task({ id: "a-due", workspaceId: "p-a", dueAt: at("2026-10-22") });
  await task({ id: "a-due-done", workspaceId: "p-a", lane: "done", dueAt: at("2026-10-21"), completedAt: at("2026-10-19") });
  await task({ id: "a-due-next-week", workspaceId: "p-a", dueAt: at("2026-10-27") });
  await task({ id: "a-due-archived", workspaceId: "p-a", dueAt: at("2026-10-22"), archivedAt: at("2026-10-19") });
  await task({ id: "b-signed-off", workspaceId: "p-b", lane: "doing", boardColumnKey: "signed-off", completedAt: at("2026-10-15") });
  await task({ id: "b-due", workspaceId: "p-b", dueAt: at("2026-10-25") });
  // p-c is real but not asked about: nothing of it may come back.
  await task({ id: "c-done", workspaceId: "p-c", lane: "done", completedAt: at("2026-10-20"), dueAt: at("2026-10-22") });
  return local;
}

test("finished work and this week's due tasks come only from the Projects asked about", async () => {
  const local = await seeded();
  const facts = await readHomeFactsWith(local.db, { projectIds: ["p-a", "p-b"], since: SINCE, weekStart: WEEK_START, weekEnd: WEEK_END });

  assert.deepEqual(
    [...facts.completions.get("p-a")!].sort(),
    [at("2026-03-02"), at("2026-10-19"), at("2026-10-20")].map((d) => d.getTime()),
    "top-level finishes since the start date, in a done column",
  );
  assert.deepEqual(facts.completions.get("p-b"), [at("2026-10-15").getTime()], "a custom done column counts");
  assert.equal(facts.completions.has("p-c"), false);
  assert.deepEqual(Object.fromEntries(facts.dueThisWeek), { "p-a": 1, "p-b": 1 }, "open, live, top-level, due inside the week");
  assert.equal(facts.truncated, false);
});

test("late tasks are late by the day, as Analytics counts them", async () => {
  const local = await seeded();
  const task = (seed: TaskSeed) => local.db.insert(tasks).values({ title: seed.id, lane: "todo", priority: "p2", assignees: [], ...seed });
  // Today is 22 Oct. Due 09:00 today is not late at any hour; due yesterday is.
  await task({ id: "a-late", workspaceId: "p-a", dueAt: at("2026-10-21") });
  await task({ id: "a-late-sub", workspaceId: "p-a", dueAt: at("2026-10-20"), parentTaskId: "a-late" });
  await task({ id: "b-late-signed-off", workspaceId: "p-b", lane: "doing", boardColumnKey: "signed-off", dueAt: at("2026-10-01") });
  const todayStart = Date.parse("2026-10-22T00:00:00Z");
  const facts = await readHomeFactsWith(local.db, { projectIds: ["p-a", "p-b"], since: SINCE, weekStart: WEEK_START, weekEnd: WEEK_END, todayStart });
  // a-due (22 Oct), done, archived and sub-tasks are out; p-b's only late task is in a done column.
  assert.deepEqual(Object.fromEntries(facts.lateTasks!), { "p-a": 1 });
  const unasked = await readHomeFactsWith(local.db, { projectIds: ["p-a"], since: SINCE, weekStart: WEEK_START, weekEnd: WEEK_END });
  assert.equal(unasked.lateTasks, null);
});

test("no Projects reads nothing", async () => {
  const local = await seeded();
  const facts = await readHomeFactsWith(local.db, { projectIds: [], since: SINCE, weekStart: WEEK_START, weekEnd: WEEK_END });
  assert.equal(facts.completions.size + facts.dueThisWeek.size, 0);
  assert.equal(await readFilesAddedWith(local.db, { projectIds: [], since: SINCE }), 0);
});

test("files added count each file once, on live tasks in the Projects asked about", async () => {
  const local = await seeded();
  const recent = Math.floor(Date.parse("2026-10-10T09:00:00Z") / 1000);
  const old = Math.floor(Date.parse("2025-06-01T09:00:00Z") / 1000);
  await local.db.insert(attachments).values([
    { id: "att-1", workspaceId: "p-a", taskId: "a-due", uploaderUserId: "orla", filename: "brief.pdf", storedPath: "x", mimeType: "application/pdf", sizeBytes: 1, createdAt: at("2026-10-10") },
    { id: "att-2", workspaceId: "p-a", taskId: "a-due", uploaderUserId: "orla", filename: "plan.pdf", storedPath: "x", mimeType: "application/pdf", sizeBytes: 1, createdAt: at("2026-10-11") },
    { id: "att-archived", workspaceId: "p-a", taskId: "a-due-archived", uploaderUserId: "orla", filename: "gone.pdf", storedPath: "x", mimeType: "application/pdf", sizeBytes: 1, createdAt: at("2026-10-11") },
    { id: "att-other", workspaceId: "p-c", taskId: "c-done", uploaderUserId: "orla", filename: "private.pdf", storedPath: "x", mimeType: "application/pdf", sizeBytes: 1, createdAt: at("2026-10-11") },
  ]);
  const resource = (id: string, workspaceId: string, taskId: string, addedAt: number) =>
    ({ id, workspaceId, taskId, kind: "upload" as const, provider: "file", title: id, addedAt });
  await local.db.insert(resources).values([
    // The mirror of att-1: the same file.
    resource("res-att-1", "p-a", "a-due", recent),
    resource("res-link", "p-b", "b-due", recent),
    resource("res-old", "p-a", "a-due", old),
    resource("res-other", "p-c", "c-done", recent),
  ]);

  assert.equal(await readFilesAddedWith(local.db, { projectIds: ["p-a", "p-b"], since: SINCE }), 3);
});

test("the Timeline card counts open dates from today on, in active Projects, and the big day once", () => {
  const row = (over: Partial<Parameters<typeof countUpcomingDates>[0][number]>) => ({
    id: "p",
    name: "p",
    start: "2026-09-01",
    target: null,
    total: 4,
    complete: 1,
    status: null,
    statsKnown: true,
    milestones: [],
    href: null,
    sample: false,
    archived: false,
    ...over,
  }) as Parameters<typeof countUpcomingDates>[0][number];
  const rows = [
    row({
      target: "2026-11-30",
      milestones: [
        { id: "m1", title: "Menu tasting", date: "2026-10-25", done: false },
        { id: "m2", title: "Venue walk", date: "2026-10-26", done: true },
        { id: "m3", title: "Deposit", date: "2026-10-01", done: false },
        // The big day arrives as one of the Project's dates, not as an extra.
        { id: "manual:big-day:p", title: "The big day", date: "2026-11-30", done: false },
      ],
    }),
    row({ id: "wrapped", status: "complete", target: "2026-12-01" }),
    row({ id: "archived", archived: true, target: "2026-12-01" }),
    row({ id: "past", target: "2026-10-01" }),
  ];
  assert.equal(countUpcomingDates(rows, "2026-10-21"), 2);
  assert.equal(countUpcomingDates([], "2026-10-21"), 0);
});

test("Next big day uses the wedding date when a Project has no target date", async () => {
  const local = await freshMemoryDb();
  await local.db.insert(users).values({ id: "aoife", clerkId: "aoife", handle: "aoife", name: "Aoife Lyons", email: "aoife@example.test", initials: "AL", color: "fixture" });
  await local.db.insert(workspaces).values([
    { id: "p-wedding", slug: "p-wedding", name: "Nell & Ronan", ownerUserId: "aoife", activeDomain: "wedding", primaryDate: "2027-06-12" },
    { id: "p-other", slug: "p-other", name: "Other", ownerUserId: "aoife", primaryDate: "2027-01-02" },
    { id: "p-none", slug: "p-none", name: "No date", ownerUserId: "aoife" },
  ]);
  // p-other is not asked about, so its date is never read.
  const dates = await readPrimaryDatesWith(local.db as never, ["p-wedding", "p-none"]);
  assert.deepEqual([...dates], [["p-wedding", "2027-06-12"]]);

  const row = (id: string, name: string, target: string | null) => ({
    id, name, target, start: null, total: 0, complete: 0, overdue: 0, status: null, statsKnown: true,
    milestones: [], href: null, sample: false, archived: false,
  });
  // A target date always wins over the primary date.
  const rows = withPrimaryDates([row("p-wedding", "Nell & Ronan", null), row("p-none", "No date", null), row("p-set", "Set", "2027-03-01")], new Map([...dates, ["p-set", "2027-09-09"]]));
  assert.deepEqual(rows.map((r) => r.target), ["2027-06-12", null, "2027-03-01"]);

  const base = { timeZone: "UTC", firstName: null, hasProjects: true, launches: [], completions: [], dueThisWeek: 0, openTasks: 0, activeProjects: 1, finishedProjects: 0, filesThisMonth: 0, messages: null };
  const wedding = rows.slice(0, 1) as never;
  const model = buildHomeBento({ ...base, now: Date.parse("2026-12-19T09:00:00Z"), bigDays: bigDayFacts(wedding) });
  assert.equal(model.launches.length, 0, "no tasks yet, so no chart");
  assert.deepEqual(model.nextBigDay, { id: "p-wedding", name: "Nell & Ronan", date: "2027-06-12", daysLeft: 175, href: "/nell-and-ronan-edding/timeline" });
  // A day already gone is not the next one.
  assert.equal(buildHomeBento({ ...base, now: Date.parse("2027-06-13T09:00:00Z"), bigDays: bigDayFacts(wedding) }).nextBigDay, null);
});

test("Home keeps one countdown: Next big day steps aside for a wedding that is the only big day", () => {
  const base = { timeZone: "UTC", firstName: null, hasProjects: true, launches: [], completions: [], dueThisWeek: 0, openTasks: 0, activeProjects: 1, finishedProjects: 0, filesThisMonth: 0, messages: null, now: Date.parse("2026-12-19T09:00:00Z") };
  const day = (id: string, date: string) => ({ id, name: id, date, href: weddingUrl({ id, name: id }, "/timeline") });
  const card = { projectId: "p-wedding", projectName: "Mara & Finn", day: "2027-06-12" };
  const only = buildHomeBento({ ...base, bigDays: [day("p-wedding", "2027-06-12")] });
  assert.deepEqual(bigDayBesideWedding(only, card), { show: false, day: null, counts: false, launches: [] }, "the wedding card already counts down");
  assert.equal(bigDayBesideWedding(only, null).day?.id, "p-wedding", "no wedding card: the tile counts down");
  const two = buildHomeBento({ ...base, bigDays: [day("p-wedding", "2027-06-12"), day("p-launch", "2027-08-01")] });
  assert.deepEqual(bigDayBesideWedding(two, card), { show: true, day: two.bigDays[1]!, counts: false, launches: [] }, "names the next other dated Project");
  const none = buildHomeBento({ ...base, bigDays: [] });
  assert.deepEqual(bigDayBesideWedding(none, card), { show: true, day: null, counts: false, launches: [] }, "nothing dated: the usual empty tile");
  // With tasks there is a chart, and it counts down to whichever day is next.
  const charts = (...l: [id: string, target: string, name?: string][]) => ({ ...only, launches: l.map(([id, target, name = id]) => ({ id, target, name })) as never }), chart = (id: string) => charts([id, "2027-06-12"]);
  assert.equal(bigDayBesideWedding(chart("p-wedding"), card).counts, true, "the tile has the wedding's days, so the card leaves them out");
  assert.equal(bigDayBesideWedding(chart("p-launch"), card).counts, false, "another day comes first: the card keeps the wedding's");
  assert.equal(bigDayBesideWedding(chart("p-wedding"), null).counts, false);
  const same = bigDayBesideWedding(charts(["p-launch", "2027-06-12"], ["p-wedding", "2027-06-12"], ["p-trip", "2027-07-01"]), card);
  assert.deepEqual([same.counts, same.launches.map((l) => l.id)], [true, ["p-wedding", "p-launch", "p-trip"]], "of two on the same day the wedding leads");
  const later = bigDayBesideWedding(charts(["p-launch", "2027-05-01"], ["p-wedding", "2027-06-12"]), card);
  assert.deepEqual([later.counts, later.launches.map((l) => l.id)], [false, ["p-launch", "p-wedding"]], "a nearer day stays first");
  // Another Project says the same words as the card: people read them once.
  assert.equal(bigDayBesideWedding(charts(["p-other", "2027-06-12", "Mara & Finn"]), card).counts, true);
  assert.equal(bigDayBesideWedding(charts(["p-other", "2027-06-13", "Mara & Finn"]), card).counts, false, "another day is another wedding");
  assert.equal(bigDayBesideWedding(buildHomeBento({ ...base, bigDays: [{ ...day("p-other", "2027-06-12"), name: "Mara & Finn" }, day("p-trip", "2027-07-01")] }), card).day?.id, "p-trip");
});
