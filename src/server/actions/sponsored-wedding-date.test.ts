import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { WEDDING_PAGES } from "../../lib/projects/wedding-address";
import { WEDDING_DATE_ERRORS } from "../../lib/sponsored-wedding-date";

/** Execute the actual action; only identity, DB and Next cache boundaries are fixtures. */
function actionFixture(options: { demo?: boolean; failWrite?: boolean; failCache?: boolean; cleared?: boolean } = {}) {
  const calls: Array<unknown> = [];
  const result = { ok: true, data: { projectId: "a", weddingDate: options.cleared ? null : "2029-06-01", revision: 2, canManage: true, access: { status: "active", expiresAt: "2029-08-30T00:00:00.000Z" } } };
  const boundaries: Record<string, unknown> = {
    "next/cache": { revalidatePath: (path: string, type: string) => { calls.push(["cache", path, type]); if (options.failCache) throw Error("synthetic cache failure"); } },
    "@/lib/projects/wedding-address": { WEDDING_PAGES },
    "@/lib/access-mode": { isDemoMode: () => !!options.demo },
    "@/server/auth": { getCurrentUser: async () => { calls.push("identity"); return "actual-actor"; } },
    "@/server/db": { db: "isolated-db" },
    "@/server/projects/project-timeline-day": { moveTimelineWeddingDay: async (id: string, day: string | null) => { calls.push(["timeline", id, day]); } },
    "@/server/db/sponsored-wedding-date": { updateSponsoredWeddingDate: async (db: unknown, input: unknown) => { calls.push([db, input]); if (options.failWrite) throw Error("synthetic transaction failure"); return result; } },
  };
  const source = readFileSync(new URL("./sponsored-wedding-date.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports: Record<string, (input: unknown) => Promise<unknown>> = {};
  vm.runInNewContext(code, { exports, require: (id: string) => { assert.ok(Object.hasOwn(boundaries, id), `Unexpected boundary ${id}`); return boundaries[id]; } });
  return { action: exports.saveSponsoredWeddingDate, calls, result };
}

test("date action gets the actual actor and carries only the explicit Project to the transaction", async () => {
  const f = actionFixture();
  const input = { projectId: "a", expectedRevision: 1, weddingDate: "2029-06-01", actorUserId: "forged" };
  assert.equal(await f.action(input), f.result);
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls)), ["identity", ["isolated-db", { ...input, actorUserId: "actual-actor" }], ["timeline", "a", "2029-06-01"], ["cache", WEDDING_PAGES, "layout"]]);
});
test("a date cleared on the form is taken off the Timeline too, once it is stored", async () => {
  const f = actionFixture({ cleared: true });
  await f.action({ projectId: "a", expectedRevision: 1, weddingDate: null });
  assert.deepEqual(JSON.parse(JSON.stringify(f.calls.slice(2))), [["timeline", "a", null], ["cache", WEDDING_PAGES, "layout"]]);
});
test("preview makes no identity, store or cache call and does not claim a saved date", async () => {
  const f = actionFixture({ demo: true });
  assert.deepEqual(JSON.parse(JSON.stringify(await f.action({}))), { ok: false, reason: "preview" });
  assert.deepEqual(f.calls, []);
});
test("a failed transaction is not reported as a successful save", async () => {
  const f = actionFixture({ failWrite: true });
  assert.deepEqual(JSON.parse(JSON.stringify(await f.action({ projectId: "a" }))), { ok: false, reason: "failed" });
  assert.equal(f.calls.length, 2);
});
test("cache failure after commit retains the confirmed durable readback", async () => {
  const f = actionFixture({ failCache: true });
  assert.equal(await f.action({ projectId: "a" }), f.result);
});

/** The Timeline's way in, and the Project page's. Everything around the two saves is a stand-in. */
function targetFixture(options: { wedding: boolean; refused?: boolean }) {
  const calls: Array<unknown> = [];
  const boundaries: Record<string, unknown> = {
    "next/cache": { revalidatePath: () => calls.push("cache") },
    "@/lib/access-mode": { isDemoMode: () => false },
    "@/lib/sponsored-wedding-date": { WEDDING_DATE_ERRORS },
    "@/server/auth": { getCurrentUser: async () => "actual-actor" },
    "@/server/actions/project-authz": { authorizeProjectCandidate: async () => ({ ok: true, projectId: "a" }) },
    "@/server/db": { db: { select: () => ({ from: () => ({ where: async () => [{ role: "owner" }] }) }), run: async () => calls.push("target alone") } },
    "@/server/wedding/guests": { readWeddingIdsWith: async () => (options.wedding ? ["a"] : []) },
    "@/server/projects/project-timeline-day": { moveTimelineWeddingDay: async (id: string, day: string | null) => { calls.push(["timeline", id, day]); } },
    "@/server/db/sponsored-wedding-date": { updateWeddingDate: async (_db: unknown, input: { weddingDate: string | null }) => { calls.push(input); return options.refused ? { ok: false, reason: "unavailable" } : { ok: true, data: { weddingDate: input.weddingDate } }; } },
  };
  const source = readFileSync(new URL("./project-overview.ts", import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports: Record<string, (...input: unknown[]) => Promise<unknown>> = {};
  const unused = new Proxy({}, { get: () => () => undefined });
  vm.runInNewContext(code, { exports, Error, require: (id: string) => boundaries[id] ?? unused });
  return { action: exports.setProjectTargetDateAction, calls: () => JSON.parse(JSON.stringify(calls)) };
}

test("a wedding's day said on the Timeline goes through the one save, never into the target alone", async () => {
  for (const weddingDate of ["2029-06-01", null]) {
    const f = targetFixture({ wedding: true });
    await f.action(weddingDate, "a");
    assert.deepEqual(f.calls(), [{ projectId: "a", actorUserId: "actual-actor", weddingDate }, ["timeline", "a", weddingDate], "cache"]);
  }
  const refused = targetFixture({ wedding: true, refused: true });
  await assert.rejects(refused.action("2029-06-01", "a"), /no longer available to update/);
  assert.equal(refused.calls().length, 1);
});
test("any other Project's target is saved as it always was", async () => {
  const f = targetFixture({ wedding: false });
  await f.action("2029-06-01", "a");
  assert.deepEqual(f.calls(), ["target alone", "cache"]);
});
