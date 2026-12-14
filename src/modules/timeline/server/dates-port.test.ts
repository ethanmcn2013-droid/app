import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./db/timeline-schema";
import { encodePersistedAudienceState, encodePersistedDateOverride } from "./db/timeline-queries";
import { bigDayNodeId, effectiveDatesForWith, type LiveDateRow } from "./dates-port";

/** The real Timeline schema in a disposable in-memory database. Invented data only. */
async function fixture() {
  const client = createClient({ url: ":memory:" });
  for (const file of ["0000_timeline_baseline.sql", "0001_suite_project_bindings.sql", "0002_master3_presentation.sql"]) {
    await client.executeMultiple(
      readFileSync(new URL(`../../../../drizzle-timeline/${file}`, import.meta.url), "utf8").replaceAll("--> statement-breakpoint", ""),
    );
  }
  const db = drizzle(client, { schema });
  await db.insert(schema.workspaces).values([
    { slug: "orla", name: "Orla and Sam", ownerUserId: "clerk-orla", suiteWorkspaceId: "p-wedding" },
    { slug: "tom", name: "Tom", ownerUserId: "clerk-tom", suiteWorkspaceId: "p-other" },
  ]);
  await db.insert(schema.projects).values([
    { workspaceSlug: "orla", slug: "plan", name: "The plan", oneLiner: "", accent: "plum", sourceTasksWorkspaceId: "p-wedding" },
    { workspaceSlug: "orla", slug: "side", name: "Side plan", oneLiner: "", accent: "plum", sortOrder: 1 },
    { workspaceSlug: "tom", slug: "plan", name: "The plan", oneLiner: "", accent: "plum", sourceTasksWorkspaceId: "p-other" },
  ]);
  const overlay = (values: Partial<typeof schema.nodeOverlays.$inferInsert> & { nodeId: string }) =>
    db.insert(schema.nodeOverlays).values({ workspaceSlug: "orla", ...values });
  return { db, overlay, close: () => client.close() };
}

const LIVE: ReadonlyMap<string, readonly LiveDateRow[]> = new Map([
  [
    "p-wedding",
    [
      { id: "t-venue", title: "Venue visit", date: "2026-09-20", done: true },
      { id: "t-menu", title: "Menu tasting", date: "2026-10-09", done: false },
      { id: "t-secret", title: "PRIVATE surprise", date: "2026-10-11", done: false },
      { id: "t-band", title: "Book the band", date: null, done: false },
    ],
  ],
]);

test("the owner gets Tasks dates with their Timeline changes, and the dates added on the Timeline", async () => {
  const f = await fixture();
  try {
    await f.overlay({ nodeId: "ms-p-wedding-t-menu", labelOverride: "Tasting at the Orchard", dateOverride: encodePersistedDateOverride({ mode: "date", date: "2026-10-10" }) });
    await f.overlay({ nodeId: "ms-p-wedding-t-band", dateOverride: encodePersistedDateOverride({ mode: "date", date: "2026-10-20" }), laneOverride: encodePersistedAudienceState("covered") });
    await f.overlay({ nodeId: "ms-p-wedding-t-secret", hidden: true });
    await f.overlay({ nodeId: "manual:plan:fitting", source: "manual", manualTitle: "Dress fitting", manualStatus: "next", manualTargetDate: "2026-10-07" });
    await f.overlay({ nodeId: bigDayNodeId("plan"), source: "manual", manualTitle: "The wedding day", manualStatus: "next", manualTargetDate: "2026-10-17" });
    // On another plan of the same Timeline: not this Project's date.
    await f.overlay({ nodeId: "manual:side:other", source: "manual", manualTitle: "Side plan date", manualStatus: "next", manualTargetDate: "2026-10-08" });

    const result = await effectiveDatesForWith(f.db, "clerk-orla", LIVE);
    assert.deepEqual([...result.keys()], ["p-wedding"]);
    const wedding = result.get("p-wedding")!;
    assert.equal(wedding.bigDay, "shown");
    assert.equal(wedding.bigDayMoved, false);
    assert.equal(wedding.passedIsDone, false);
    assert.deepEqual(
      [...wedding.dates].sort((a, b) => a.id.localeCompare(b.id)),
      [
        { id: "manual:plan:big-day", taskId: null, title: "The wedding day", date: "2026-10-17", done: false, bigDay: true },
        { id: "manual:plan:fitting", taskId: null, title: "Dress fitting", date: "2026-10-07", done: false, bigDay: false },
        { id: "ms-p-wedding-t-band", taskId: "t-band", title: "Book the band", date: "2026-10-20", done: true, bigDay: false },
        { id: "ms-p-wedding-t-menu", taskId: "t-menu", title: "Tasting at the Orchard", date: "2026-10-10", done: false, bigDay: false },
        { id: "ms-p-wedding-t-venue", taskId: "t-venue", title: "Venue visit", date: "2026-09-20", done: true, bigDay: false },
      ],
    );
  } finally {
    f.close();
  }
});

test("non-owner gets nothing", async () => {
  const f = await fixture();
  try {
    await f.overlay({ nodeId: "manual:plan:fitting", source: "manual", manualTitle: "Dress fitting", manualStatus: "next", manualTargetDate: "2026-10-07" });
    // Tom owns a Timeline, but not the one for this Project.
    assert.equal((await effectiveDatesForWith(f.db, "clerk-tom", LIVE)).size, 0);
    assert.equal((await effectiveDatesForWith(f.db, "clerk-nobody", LIVE)).size, 0);
    assert.equal((await effectiveDatesForWith(f.db, "", LIVE)).size, 0);
    // Asking about a Project gives nothing about another one the reader owns.
    const other = await effectiveDatesForWith(f.db, "clerk-tom", new Map([["p-other", []]]));
    assert.deepEqual([...other.keys()], ["p-other"]);
    assert.doesNotMatch(JSON.stringify([...other.values()]), /Dress fitting/);
  } finally {
    f.close();
  }
});

test("hidden never leaves", async () => {
  const f = await fixture();
  try {
    await f.overlay({ nodeId: "ms-p-wedding-t-secret", hidden: true });
    await f.overlay({ nodeId: "ms-p-wedding-t-menu", laneOverride: encodePersistedAudienceState("cancelled") });
    await f.overlay({ nodeId: "manual:plan:hidden", source: "manual", manualTitle: "PRIVATE manual", manualStatus: "next", manualTargetDate: "2026-10-07", hidden: true });
    await f.overlay({ nodeId: bigDayNodeId("plan"), source: "manual", manualTitle: "PRIVATE big day", manualStatus: "next", manualTargetDate: "2026-10-17", hidden: true });

    const wedding = (await effectiveDatesForWith(f.db, "clerk-orla", LIVE)).get("p-wedding")!;
    assert.deepEqual(wedding.dates.map((row) => row.taskId), ["t-venue", "t-band"]);
    // The big day is known to be hidden, so nobody adds it back; its words stay inside.
    assert.equal(wedding.bigDay, "hidden");
    assert.doesNotMatch(JSON.stringify(wedding), /PRIVATE|Menu tasting/);
    for (const row of wedding.dates) assert.deepEqual(Object.keys(row).sort(), ["bigDay", "date", "done", "id", "taskId", "title"]);
  } finally {
    f.close();
  }
});

test("the port is read-only and carries no notes, places or publications", () => {
  const source = readFileSync(new URL("./dates-port.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\.(insert|update|delete)\(/);
  assert.doesNotMatch(source, /timelinePublications|audienceShares|milestoneDetails|master3/i);
  // The plan's settings are read for how it counts, and only that is taken from them.
  assert.match(source, /function countRuleOf\(settings: unknown\): \{ market\?: [^}]*calAll\?: boolean \}/);
  assert.match(source, /eq\(workspaces\.ownerUserId, viewerClerkId\)/);
});

test("a big day the owner moved or undated says so; one that follows the target does not", async () => {
  const f = await fixture();
  try {
    await f.overlay({ nodeId: bigDayNodeId("plan"), source: "manual", manualTitle: "The wedding day", manualStatus: "next", manualTargetDate: "2026-10-03", dateOverride: encodePersistedDateOverride({ mode: "date", date: "2026-10-10" }) });
    const moved = (await effectiveDatesForWith(f.db, "clerk-orla", LIVE)).get("p-wedding")!;
    assert.equal(moved.bigDayMoved, true);
    assert.equal(moved.bigDaySavedFor, "2026-10-03");
    assert.equal(moved.dates.find((row) => row.bigDay)?.date, "2026-10-10");
  } finally {
    f.close();
  }
});

test("how the plan counts leaves the port as one flag, and nothing else from its settings", async () => {
  const f = await fixture();
  try {
    const read = async () => (await effectiveDatesForWith(f.db, "clerk-orla", LIVE)).get("p-wedding")!;
    assert.equal((await read()).passedIsDone, false);
    await f.db.insert(schema.timelineProjectPresentation).values({
      workspaceSlug: "orla",
      projectSlug: "plan",
      settingsJson: { presentation: { market: "school", place: "SETTINGS-ONLY hall" }, items: { "ms-p-wedding-t-menu": { note: "SETTINGS-ONLY note" } } },
    });
    const school = await read();
    assert.equal(school.passedIsDone, true);
    assert.doesNotMatch(JSON.stringify(school), /SETTINGS-ONLY/);
    // Settings on another plan of the same Timeline do not change this one.
    await f.db.update(schema.timelineProjectPresentation).set({ settingsJson: { presentation: { market: "wedding" } } });
    await f.db.insert(schema.timelineProjectPresentation).values({ workspaceSlug: "orla", projectSlug: "side", settingsJson: { presentation: { calAll: true } } });
    assert.equal((await read()).passedIsDone, false);
    await f.db.update(schema.timelineProjectPresentation).set({ settingsJson: { presentation: { calAll: true } } });
    assert.equal((await read()).passedIsDone, true);
  } finally {
    f.close();
  }
});
