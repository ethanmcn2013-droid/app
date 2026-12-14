import assert from "node:assert/strict";
import { test } from "node:test";
import { countDates } from "@/lib/dates/date-count";
import { isTimelineOnlyDateId } from "@/lib/projects/project-date-ref";
import { projectPlan } from "@/lib/projects/project-page";
import { countUpcomingDates } from "@/server/home/home-bento-read";
import { withTimelineDatesWith, type LiveProjectDate, type ProjectDatesDeps } from "./project-dates";

/** Invented data. The Timeline side is a stand-in: the port has its own test. */
const TODAY = "2026-10-05";
const LIVE: ReadonlyMap<string, readonly LiveProjectDate[]> = new Map([
  [
    "p-wedding",
    [
      { id: "t-venue", title: "Venue visit", date: "2026-09-20", done: true },
      { id: "t-menu", title: "Menu tasting", date: "2026-10-09", done: false },
      { id: "t-band", title: "Book the band", date: null, done: false },
    ],
  ],
  ["p-launch", [{ id: "t-open", title: "Soft opening", date: "2026-11-02", done: false }]],
]);
const IDS = ["p-wedding", "p-launch"];
const NO_TARGETS = new Map<string, string | null>();

type Port = ProjectDatesDeps["effectiveDatesFor"];
const deps = (effectiveDatesFor: Port, clerkId: string | null = "clerk-orla"): ProjectDatesDeps => ({
  clerkIdOf: async () => clerkId,
  effectiveDatesFor,
});

/** The owner's Timeline for the wedding: one date moved, one added. */
const ownerTimeline: Port = async (_viewer, live) =>
  new Map([
    [
      "p-wedding",
      {
        bigDay: "none" as const,
        bigDayMoved: false,
        passedIsDone: false,
        dates: [
          ...live.get("p-wedding")!.map((row) => ({
            id: `ms-p-wedding-${row.id}`,
            taskId: row.id,
            title: row.title,
            date: row.id === "t-menu" ? "2026-10-10" : row.date,
            done: row.done,
            bigDay: false,
          })),
          { id: "manual:plan:fitting", taskId: null, title: "Dress fitting", date: "2026-10-07", done: false, bigDay: false },
        ],
      },
    ],
  ]);

test("Timeline date reaches Project page and Home", async () => {
  const dates = await withTimelineDatesWith(deps(ownerTimeline), IDS, "orla", LIVE, NO_TARGETS);
  assert.equal(dates.complete, true);
  const wedding = dates.rowsByProject.get("p-wedding")!;
  assert.deepEqual(wedding.map((row) => row.title), ["Venue visit", "Dress fitting", "Menu tasting"]);
  // Tasks rows keep their task id, so their links still open the task.
  assert.deepEqual(wedding.map((row) => isTimelineOnlyDateId(row.id)), [false, true, false]);

  // Project page: the same N and M as the one count rule.
  const plan = projectPlan(wedding, TODAY);
  assert.deepEqual(plan.counts, countDates(wedding, TODAY));
  assert.deepEqual(plan.counts, { total: 3, done: 1, passed: 0, toCome: 2 });
  assert.equal(plan.next?.title, "Dress fitting");

  // Home: the Timeline's date is one of the dates coming up.
  const home = [{ status: null, archived: false, target: null, milestones: wedding }] as unknown as Parameters<typeof countUpcomingDates>[0];
  assert.equal(countUpcomingDates(home, TODAY), 2);

  // A Project with no Timeline of the reader's keeps its Tasks dates.
  assert.deepEqual(dates.rowsByProject.get("p-launch"), [{ id: "t-open", title: "Soft opening", date: "2026-11-02", done: false }]);
});

test("override date wins", async () => {
  const dates = await withTimelineDatesWith(deps(ownerTimeline), IDS, "orla", LIVE, NO_TARGETS);
  const menu = dates.rowsByProject.get("p-wedding")!.find((row) => row.id === "t-menu");
  assert.deepEqual(menu, { id: "t-menu", title: "Menu tasting", date: "2026-10-10", done: false });
});

test("port down gives complete:false and no count", async () => {
  const down = await withTimelineDatesWith(deps(async () => { throw new Error("down"); }), IDS, "orla", LIVE, NO_TARGETS);
  assert.equal(down.complete, false);
  // Tasks rows still show.
  assert.deepEqual(down.rowsByProject.get("p-wedding")!.map((row) => row.id), ["t-venue", "t-menu"]);

  const slow = await withTimelineDatesWith(
    { ...deps(() => new Promise<never>(() => {})), timeoutMs: 20 },
    IDS,
    "orla",
    LIVE,
    NO_TARGETS,
  );
  assert.equal(slow.complete, false);
  assert.deepEqual(slow.rowsByProject.get("p-launch")!.map((row) => row.id), ["t-open"]);

  const lookupDown = await withTimelineDatesWith(
    { clerkIdOf: async () => { throw new Error("down"); }, effectiveDatesFor: ownerTimeline },
    IDS,
    "orla",
    LIVE,
    NO_TARGETS,
  );
  assert.equal(lookupDown.complete, false);
});

test("a reader with no suite identity never reaches the Timeline", async () => {
  let asked = 0;
  const dates = await withTimelineDatesWith(deps(async () => { asked += 1; return new Map(); }, null), IDS, "orla", LIVE, NO_TARGETS);
  assert.equal(asked, 0);
  assert.equal(dates.complete, true);
  assert.deepEqual(dates.rowsByProject.get("p-wedding")!.map((row) => row.id), ["t-venue", "t-menu"]);
});

test("the big day is one of the Project's dates, once", async () => {
  const targets = new Map<string, string | null>([["p-wedding", "2026-10-17"], ["p-launch", "2026-11-02"]]);
  const none = await withTimelineDatesWith(deps(ownerTimeline), IDS, "orla", LIVE, targets);
  assert.deepEqual(none.rowsByProject.get("p-wedding")!.at(-1), { id: "manual:big-day:p-wedding", title: "The big day", date: "2026-10-17", done: false });
  // A date already sits on the launch's day: nothing is added.
  assert.equal(none.rowsByProject.get("p-launch")!.length, 1);

  const withRow = (bigDay: "shown" | "hidden", rows: Awaited<ReturnType<Port>> extends ReadonlyMap<string, infer V> ? V extends { dates: infer D } ? D : never : never): Port =>
    async () => new Map([["p-wedding", { bigDay, bigDayMoved: false, passedIsDone: false, dates: rows }]]);

  // The Timeline's own row is used, and it follows the target date.
  const shown = await withTimelineDatesWith(
    deps(withRow("shown", [{ id: "manual:plan:big-day", taskId: null, title: "The wedding day", date: "2026-10-01", done: false, bigDay: true }])),
    ["p-wedding"],
    "orla",
    LIVE,
    targets,
  );
  assert.deepEqual(shown.rowsByProject.get("p-wedding"), [{ id: "manual:plan:big-day", title: "The wedding day", date: "2026-10-17", done: false }]);

  // Hidden by the owner: it stays off every screen.
  const hidden = await withTimelineDatesWith(deps(withRow("hidden", [])), ["p-wedding"], "orla", LIVE, targets);
  assert.deepEqual(hidden.rowsByProject.get("p-wedding"), []);

  // No target date, or one that is not a day: no big day.
  const bad = await withTimelineDatesWith(deps(async () => new Map()), ["p-launch"], "orla", LIVE, new Map([["p-launch", "soon"]]));
  assert.deepEqual(bad.rowsByProject.get("p-launch")!.map((row) => row.id), ["t-open"]);
});

test("only the Projects asked about come back", async () => {
  let asked: string[] = [];
  const dates = await withTimelineDatesWith(
    deps(async (_viewer, live) => { asked = [...live.keys()]; return new Map(); }),
    ["p-launch"],
    "orla",
    LIVE,
    NO_TARGETS,
  );
  assert.deepEqual(asked, ["p-launch"]);
  assert.equal(dates.complete, true);
  assert.deepEqual([...dates.rowsByProject.keys()], ["p-launch"]);
  const empty = await withTimelineDatesWith(deps(async () => { throw new Error("never asked"); }), [], "orla", LIVE, NO_TARGETS);
  assert.deepEqual(empty, { rowsByProject: new Map(), complete: true });
});

test("a big day the owner moved on the Timeline shows where they put it, on every screen", async () => {
  const targets = new Map<string, string | null>([["p-wedding", "2026-10-03"]]);
  const moved = (date: string | null): Port => async () =>
    new Map([
      [
        "p-wedding",
        {
          bigDay: "shown" as const,
          bigDayMoved: true,
          passedIsDone: false,
          dates: [{ id: "manual:plan:big-day", taskId: null, title: "The wedding day", date, done: false, bigDay: true }],
        },
      ],
    ]);
  // Moved to 10 Oct: the Timeline shows it there, so the Project page and Home do too.
  const later = await withTimelineDatesWith(deps(moved("2026-10-10")), ["p-wedding"], "orla", LIVE, targets);
  assert.deepEqual(later.rowsByProject.get("p-wedding"), [{ id: "manual:plan:big-day", title: "The wedding day", date: "2026-10-10", done: false }]);
  // Its date taken off: it is not a counted date anywhere, and it is not added back on the target day.
  const undated = await withTimelineDatesWith(deps(moved(null)), ["p-wedding"], "orla", LIVE, targets);
  assert.deepEqual(undated.rowsByProject.get("p-wedding"), []);
});

test("a target date changed after the owner moved the big day is the newer word", async () => {
  const port: Port = async () =>
    new Map([
      [
        "p-wedding",
        {
          bigDay: "shown" as const,
          bigDayMoved: true,
          bigDaySavedFor: "2026-10-03",
          passedIsDone: false,
          dates: [{ id: "manual:plan:big-day", taskId: null, title: "The wedding day", date: "2026-10-10", done: false, bigDay: true }],
        },
      ],
    ]);
  const on = async (target: string | null) =>
    (await withTimelineDatesWith(deps(port), ["p-wedding"], "orla", LIVE, new Map([["p-wedding", target]]))).rowsByProject.get("p-wedding")!.map((row) => row.date);
  assert.deepEqual(await on("2026-10-03"), ["2026-10-10"]);
  assert.deepEqual(await on("2026-10-17"), ["2026-10-17"]);
  // A cleared target date leaves the row as an ordinary date.
  assert.deepEqual(await on(null), ["2026-10-10"]);
});

test("a school plan's dates behind today are done, as on the Timeline", async () => {
  const school = (passedIsDone: boolean): Port => async (_viewer, live) =>
    new Map([
      [
        "p-wedding",
        {
          bigDay: "none" as const,
          bigDayMoved: false,
          passedIsDone,
          dates: live.get("p-wedding")!.map((row) => ({ id: `ms-p-wedding-${row.id}`, taskId: row.id, title: row.title, date: row.date, done: false, bigDay: false })),
        },
      ],
    ]);
  const read = async (passedIsDone: boolean, today?: string) =>
    (await withTimelineDatesWith(deps(school(passedIsDone)), ["p-wedding"], "orla", LIVE, NO_TARGETS, today ? { today } : {})).rowsByProject.get("p-wedding")!;
  // 20 Sep is behind 5 Oct; 9 Oct is ahead. Today itself is never passed.
  assert.deepEqual((await read(true, TODAY)).map((row) => row.done), [true, false]);
  assert.deepEqual((await read(true, "2026-09-20")).map((row) => row.done), [false, false]);
  assert.deepEqual(countDates(await read(true, TODAY), TODAY), { total: 2, done: 1, passed: 0, toCome: 1 });
  // An ordinary plan, or a caller that gives no day, is left as ticked.
  assert.deepEqual((await read(false, TODAY)).map((row) => row.done), [false, false]);
  assert.deepEqual((await read(true)).map((row) => row.done), [false, false]);
});
