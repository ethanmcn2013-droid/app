import assert from "node:assert/strict";
import { before, test } from "node:test";
import { readFileSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import type { OwnerDatePhotoSet } from "@/modules/timeline/lib/date-photo";
import * as schema from "./db/timeline-schema";
import type { HomeMomentsAsk } from "./home-port";

let encodePersistedAudienceState: typeof import("./db/timeline-queries").encodePersistedAudienceState, encodePersistedDateOverride: typeof import("./db/timeline-queries").encodePersistedDateOverride;
let bigDayNodeId: typeof import("./dates-port").bigDayNodeId, homeMomentsWith: typeof import("./home-port").homeMomentsWith;
before(async () => {
  // Importing the port opens the Timeline's own database. Here that is one in memory that nobody asks anything.
  process.env.TIMELINE_DATABASE_URL = "file::memory:";
  delete process.env.TIMELINE_AUTH_TOKEN;
  [{ encodePersistedAudienceState, encodePersistedDateOverride }, { bigDayNodeId }, { homeMomentsWith }] = await Promise.all([import("./db/timeline-queries"), import("./dates-port"), import("./home-port")]);
});

/** The real Timeline schema in a disposable in-memory database. Orla owns the wedding's Timeline, Sam plans with her, Tom has a wedding of his own. Invented data only. */
async function fixture() {
  const client = createClient({ url: ":memory:" });
  for (const file of ["0000_timeline_baseline.sql", "0001_suite_project_bindings.sql", "0002_master3_presentation.sql"]) {
    await client.executeMultiple(readFileSync(new URL(`../../../../drizzle-timeline/${file}`, import.meta.url), "utf8").replaceAll("--> statement-breakpoint", ""));
  }
  const db = drizzle(client, { schema });
  await db.insert(schema.workspaces).values([
    { slug: "orla", name: "Orla and Sam", ownerUserId: "clerk-orla", suiteWorkspaceId: "p-wedding" },
    { slug: "tom", name: "Tom", ownerUserId: "clerk-tom", suiteWorkspaceId: "p-other" },
  ]);
  await db.insert(schema.projects).values([
    { workspaceSlug: "orla", slug: "plan", name: "The plan", oneLiner: "", accent: "plum", sourceTasksWorkspaceId: "p-wedding" },
    { workspaceSlug: "tom", slug: "plan", name: "The plan", oneLiner: "", accent: "plum", sourceTasksWorkspaceId: "p-other" },
  ]);
  const overlay = (values: Partial<typeof schema.nodeOverlays.$inferInsert> & { nodeId: string }) => db.insert(schema.nodeOverlays).values({ workspaceSlug: "orla", ...values });
  await overlay({ nodeId: "manual:plan:fitting", source: "manual", manualTitle: "Dress fitting", manualStatus: "next", manualTargetDate: "2026-10-07" });
  await overlay({ nodeId: bigDayNodeId("plan"), source: "manual", manualTitle: "The wedding day", manualStatus: "next", manualTargetDate: "2026-10-17" });
  const asked: string[] = [];
  const photo = (id: string) => ({ id, version: "0123456789abcdef", width: 1536, height: 1024, caption: "PRIVATE caption" }) as unknown as OwnerDatePhotoSet[number];
  const photosForPlan = async (workspace: string, plan: string): Promise<ReadonlyMap<string, OwnerDatePhotoSet>> => {
    asked.push(`${workspace}/${plan}`);
    return new Map([["ms-p-wedding-t-venue", [photo("venue-1"), photo("venue-2")]], ["ms-p-wedding-t-secret", [photo("secret-1")]]]);
  };
  const rowsIn = async () => (await Promise.all([db.select().from(schema.workspaces), db.select().from(schema.projects), db.select().from(schema.nodeOverlays)])).map((rows) => rows.length);
  return { db, overlay, asked, photosForPlan, rowsIn, close: () => client.close() };
}

const ASK: HomeMomentsAsk = {
  readerClerkId: "clerk-orla", projectId: "p-wedding", weddingDay: "2026-10-17", today: "2026-10-01",
  milestones: [
    { id: "t-menu", title: "Menu tasting", date: "2026-10-09", done: false },
    { id: "t-venue", title: "Venue visit", date: "2026-09-20", done: true },
    { id: "t-secret", title: "PRIVATE surprise", date: "2026-10-11", done: false },
    { id: "t-band", title: "Book the band", date: null, done: false },
  ],
};

test("the owner gets the dates of the plan by day, each with its first photo and nothing else", async () => {
  const f = await fixture();
  try {
    const moments = await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, ASK);
    assert.deepEqual(moments.map(({ id, title, date, done, bigDay }) => ({ id, title, date, done, bigDay })), [
      { id: "t-venue", title: "Venue visit", date: "2026-09-20", done: true, bigDay: false },
      { id: "manual:plan:fitting", title: "Dress fitting", date: "2026-10-07", done: false, bigDay: false },
      { id: "t-menu", title: "Menu tasting", date: "2026-10-09", done: false, bigDay: false },
      { id: "t-secret", title: "PRIVATE surprise", date: "2026-10-11", done: false, bigDay: false },
      { id: "manual:plan:big-day", title: "The wedding day", date: "2026-10-17", done: false, bigDay: true },
    ], "one without a day has no place on Home");
    assert.match(moments[0]!.photo!.large, /venue-1\/large\?v=/);
    assert.deepEqual(Object.keys(moments[0]!.photo!).sort(), ["height", "large", "small", "width"]);
    for (const moment of moments) assert.deepEqual(Object.keys(moment).sort(), ["bigDay", "date", "done", "id", "photo", "title"]);
    assert.doesNotMatch(JSON.stringify(moments), /caption|venue-2/);
  } finally {
    f.close();
  }
});

test("the partner gets nothing, and nobody even looks for photos", async () => {
  const f = await fixture();
  try {
    // Sam is in the project too, and Home asks for him with everything it has.
    assert.deepEqual(await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, { ...ASK, readerClerkId: "clerk-sam" }), []);
    assert.deepEqual(f.asked, []);
  } finally {
    f.close();
  }
});

test("a stranger gets nothing, also when he owns another Timeline, and nothing is set up for him", async () => {
  const f = await fixture();
  try {
    const before = await f.rowsIn();
    for (const readerClerkId of ["clerk-tom", "clerk-nobody", ""]) assert.deepEqual(await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, { ...ASK, readerClerkId }), [], readerClerkId);
    assert.deepEqual(await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, { ...ASK, projectId: "p-nowhere" }), []);
    assert.deepEqual(f.asked, []);
    // For his own wedding he gets his own, and no word of hers.
    const his = await homeMomentsWith({ database: f.db, photosForPlan: async () => new Map() }, { ...ASK, readerClerkId: "clerk-tom", projectId: "p-other", milestones: [], weddingDay: null });
    assert.deepEqual(his, []);
    assert.deepEqual(await f.rowsIn(), before);
  } finally {
    f.close();
  }
});

test("hidden and cancelled dates never leave, with or without a photo", async () => {
  const f = await fixture();
  try {
    await f.overlay({ nodeId: "ms-p-wedding-t-secret", hidden: true });
    await f.overlay({ nodeId: "ms-p-wedding-t-menu", laneOverride: encodePersistedAudienceState("cancelled") });
    await f.overlay({ nodeId: "manual:plan:hidden", source: "manual", manualTitle: "PRIVATE manual", manualStatus: "next", manualTargetDate: "2026-10-08", hidden: true });
    const moments = await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, ASK);
    assert.deepEqual(moments.map(({ id }) => id), ["t-venue", "manual:plan:fitting", "manual:plan:big-day"]);
    assert.doesNotMatch(JSON.stringify(moments), /PRIVATE|Menu tasting|secret/);
  } finally {
    f.close();
  }
});

test("photos that can't be read keep nobody from their dates", async () => {
  const f = await fixture();
  try {
    const moments = await homeMomentsWith({ database: f.db, photosForPlan: async () => { throw new Error("no photos today"); } }, ASK);
    assert.equal(moments.length, 5);
    assert.ok(moments.every(({ photo }) => photo === null));
  } finally {
    f.close();
  }
});

test("the wedding day follows the project, unless they moved it on the Timeline", async () => {
  const f = await fixture();
  const bigDay = async (weddingDay: string | null) => (await homeMomentsWith({ database: f.db, photosForPlan: f.photosForPlan }, { ...ASK, weddingDay })).find((moment) => moment.bigDay)?.date;
  try {
    assert.equal(await bigDay("2026-10-24"), "2026-10-24");
    await f.db.delete(schema.nodeOverlays);
    await f.overlay({ nodeId: bigDayNodeId("plan"), source: "manual", manualTitle: "The wedding day", manualStatus: "next", manualTargetDate: "2026-10-03", dateOverride: encodePersistedDateOverride({ mode: "date", date: "2026-10-10" }) });
    assert.equal(await bigDay("2026-10-03"), "2026-10-10");
    assert.equal(await bigDay("2026-10-24"), "2026-10-24", "the project has another day since");
  } finally {
    f.close();
  }
});

test("the port only reads, and asks for the owner itself", () => {
  const source = readFileSync(new URL("./home-port.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /\.(insert|update|delete)\(/);
  assert.match(source, /eq\(workspaces\.ownerUserId, readerClerkId\)/);
});
