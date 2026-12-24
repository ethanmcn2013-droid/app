import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const ts = require("typescript");
// Keep the actual route/action/SQLite regressions in the existing Linux default
// gate as well as the source contracts, without separate package wiring.
import "../../../experience/recipient-project-work/server.test.cjs";

/**
 * Route-boundary source contracts.
 *
 * These assert *structure*, deliberately, because the properties that matter
 * most here are ordering and absence properties that a behavioural test on a
 * Server Component cannot observe: that the proof precedes the read, that no
 * route can forward a server-only reason code, that no print route can render
 * an artefact it did not authorize, and that the ambient accessor is gone from
 * the surface rather than merely unused. Modelled on
 * `active-project-contract.test.mjs` and `tenant-scope.test.mjs`, which parse
 * source for the same reason.
 *
 * The behavioural half is the recipient suite imported above, which opens the
 * real pages over a real database, and `src/app/app/task-project.test.ts`,
 * which proves which Project an old task link opens.
 */

const root = process.cwd();
const read = (relative) => readFileSync(path.join(root, relative), "utf8");

const routeAuthz = read("src/server/projects/route-authz.ts");
const weddingRoute = read("src/server/projects/wedding-route.ts");
const forwarder = read("src/app/app/[[...path]]/page.tsx");
const taskProject = read("src/app/app/task-project.ts");
const attachmentRoute = read("src/app/api/attachments/[id]/route.ts");
const printGate = read("src/app/[wedding]/print/print-project.tsx");
const printLayout = read("src/app/[wedding]/print/layout.tsx");
const shell = read("src/components/app/tasks-runtime-shell.tsx");
const authSource = read("src/server/auth.ts");

/** A wedding's pages, and the ones without the app around them: print and setup. */
const SIGNED_IN = "src/app/(signed-in)/[wedding]";
const WEDDING_DIRS = [SIGNED_IN, "src/app/[wedding]"];

/** Every page a wedding has, with the path its folder gives it after the wedding. */
const weddingPages = WEDDING_DIRS.flatMap((dir) =>
  readdirSync(path.join(root, dir), { recursive: true })
    .map((file) => String(file).replaceAll(path.sep, "/"))
    .filter((file) => /(?:^|\/)page\.tsx$/.test(file))
    .map((file) => ({
      file: `${dir}/${file}`,
      page: `/${file.split("/").slice(0, -1).filter((part) => !part.startsWith("(")).join("/")}`,
      source: read(`${dir}/${file}`),
    })))
  // Throws on purpose, for the review of the error page. It reads nothing.
  .filter(({ page }) => page !== "/review-states/broke");
const pageSource = (page) => {
  const found = weddingPages.find((candidate) => candidate.page === page);
  assert(found, `${page} must be a page`);
  return found.source;
};
const taskPage = pageSource("/tasks/[taskId]");
const tasksPage = pageSource("/tasks");

function loadSourceWithMockedBoundaries(source, boundaries) {
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const loaded = { exports: {} };
  new Function("require", "module", "exports", compiled)(
    (name) => {
      // Ordinary non-RSC calls remain fresh; render-guard-cache.test.mjs
      // exercises the installed React server dispatcher and Flight renderer.
      if (name === "react") return { cache: (work) => work };
      if (!Object.hasOwn(boundaries, name)) throw Error(`Unexpected fixture import ${name}`);
      return boundaries[name];
    }, loaded, loaded.exports,
  );
  return loaded.exports;
}

const loadRouteWithMockedBoundaries = (boundaries) => loadSourceWithMockedBoundaries(routeAuthz, boundaries);

test("actor-bearing resolver shares the freshly mapped actor with the exact authorized decision", async () => {
  let demo = false;
  let actor = "internal_a";
  let authCalls = 0;
  const seen = [];
  const ready = { id: "project-b", name: "B" };
  const route = loadRouteWithMockedBoundaries({
    "server-only": {}, "next/navigation": { redirect: () => { throw Error("redirect"); } },
    "@/lib/access-mode": { isDemoMode: () => demo },
    "@/lib/projects/project-ref": { assertProjectId: (value) => value, parseProjectId: (value) => value },
    "@/server/projects/capabilities": { projectCapabilities: () => ({}) },
    "@/server/auth": { getCurrentUser: async () => {
      authCalls++;
      if (actor === "rejected") throw Error("fresh identity rejected");
      return actor;
    } },
    "@/server/diagnostics/identity-timing": { withRouteResolverIdentityTiming: (work) => work() },
    "@/server/diagnostics/identity-outbound": { withIdentityOutboundScope: (_scope, work) => work() },
    "@/server/projects/active-project-cookie": { readActiveProjectCookies: async () => ({ unified: "project-a", legacy: null }) },
    "@/server/projects/request-scope": { resolveActiveProjectForRoute: async (scope) => {
      seen.push(scope);
      return { state: { kind: "ready", project: ready, source: "url" }, redirectTo: null };
    } },
    "@/server/demo/completion-demo": { demoCompletedAt: () => null }, "@/server/demo/tasks-demo": { DEMO_USER_ID: "demo_actor", DEMO_WORKSPACE_ID: "demo_ws",
      DEMO_WORKSPACE_NAME: "Demo", DEMO_WORKSPACE_SLUG: "demo", demoTasks: () => [] },
  });
  const withActor = await route.resolveProjectForRouteWithActor("project-b");
  assert.equal(withActor.actorUserId, "internal_a");
  assert.equal(withActor.decision.kind, "ready");
  assert.equal(withActor.decision.workspaceId, "project-b");
  assert.deepEqual(seen[0], { actorUserId: "internal_a", requestedWorkspaceId: "project-b",
    cookieWorkspaceId: "project-a", legacyCookieWorkspaceId: null });
  assert.equal(authCalls, 1);
  actor = "internal_b";
  const publicDecision = await route.resolveProjectForRoute("project-b");
  assert.equal(publicDecision.kind, "ready");
  assert.equal(Object.hasOwn(publicDecision, "actorUserId"), false);
  assert.equal(seen[1].actorUserId, "internal_b");
  assert.equal(authCalls, 2);
  actor = "rejected";
  await assert.rejects(route.resolveProjectForRouteWithActor("project-b"), /fresh identity rejected/);
  assert.equal(seen.length, 2, "an identity failure cannot authorize or read a project");
  demo = true;
  const demoResult = await route.resolveProjectForRouteWithActor("demo_ws");
  assert.equal(demoResult.actorUserId, "demo_actor");
  assert.equal(demoResult.decision.workspaceId, "demo_ws");
  assert.equal(authCalls, 3);
  assert.equal(seen.length, 2);
});

test("route actor is the mapped persisted user, not the Clerk subject, and provisioning stays in the fresh proof", async () => {
  const oldSecret = process.env.CLERK_SECRET_KEY;
  const oldPublic = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  process.env.CLERK_SECRET_KEY = "synthetic-secret";
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = "synthetic-public";
  let provisionCalls = 0;
  const scopes = [];
  try {
    const auth = loadSourceWithMockedBoundaries(authSource, {
      "server-only": {}, "next/headers": { cookies: async () => ({ get: () => undefined }) },
      "@clerk/nextjs/server": { auth: async () => ({ userId: "clerk_subject" }), currentUser: async () => null },
      "drizzle-orm": { eq: (_column, value) => value, and: (...values) => values },
      "@/server/db": { db: { select: () => ({ from: () => ({ where: async () => [{ id: "mapped_internal" }] }) }) } },
      "@/server/db/schema": { users: { id: "users.id", clerkId: "users.clerkId" }, workspaceMembers: {} },
      "@/server/db/seed": { LEGACY_WORKSPACE_ID: "legacy" },
      "@/server/db/ensure-user": { resolveProvisionedUserId: async () => { provisionCalls++; return "mapped_internal"; } },
      "@/lib/access-mode": { isDemoMode: () => false },
      "@/server/projects/catalog": { firstMembershipByCatalogOrder: async () => null },
      "@/server/demo/completion-demo": { demoCompletedAt: () => null }, "@/server/demo/tasks-demo": { DEMO_USER_ID: "demo_user", DEMO_WORKSPACE_ID: "demo_ws" },
      "@/server/diagnostics/identity-timing": { beginIdentityTiming: () => ({ measure: (_name, work) => work(), finish() {} }) },
      "@/server/diagnostics/identity-outbound": { observeCurrentUserOutbound: (work) => work() },
      "@/server/projects/member-workspaces": { demoMemberWorkspaces: () => [], listMyWorkspacesForUser: async () => [] },
    });
    const route = loadRouteWithMockedBoundaries({
      "server-only": {}, "next/navigation": { redirect: () => { throw Error("redirect"); } },
      "@/lib/access-mode": { isDemoMode: () => false },
      "@/lib/projects/project-ref": { assertProjectId: (value) => value, parseProjectId: (value) => value },
      "@/server/projects/capabilities": { projectCapabilities: () => ({}) },
      "@/server/auth": { getCurrentUser: auth.getCurrentUser },
      "@/server/diagnostics/identity-timing": { withRouteResolverIdentityTiming: (work) => work() },
      "@/server/diagnostics/identity-outbound": { withIdentityOutboundScope: (_scope, work) => work() },
      "@/server/projects/active-project-cookie": { readActiveProjectCookies: async () => ({ unified: null, legacy: null }) },
      "@/server/projects/request-scope": { resolveActiveProjectForRoute: async (scope) => {
        scopes.push(scope);
        return { state: { kind: "ready", project: { id: "project-b", name: "B" }, source: "url" }, redirectTo: null };
      } },
      "@/server/demo/completion-demo": { demoCompletedAt: () => null }, "@/server/demo/tasks-demo": { DEMO_USER_ID: "demo_user", DEMO_WORKSPACE_ID: "demo_ws",
        DEMO_WORKSPACE_NAME: "Demo", DEMO_WORKSPACE_SLUG: "demo", demoTasks: () => [] },
    });
    const result = await route.resolveProjectForRouteWithActor("project-b");
    assert.equal(result.actorUserId, "mapped_internal");
    assert.equal(scopes[0].actorUserId, "mapped_internal");
    assert.notEqual(result.actorUserId, "clerk_subject");
    assert.equal(provisionCalls, 1);
  } finally {
    if (oldSecret === undefined) delete process.env.CLERK_SECRET_KEY; else process.env.CLERK_SECRET_KEY = oldSecret;
    if (oldPublic === undefined) delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY = oldPublic;
  }
});

const PRINT_PAGES = ["board", "list", "calendar"].map((view) => [view, pageSource(`/print/${view}`)]);

/* ── The wedding in the address ─────────────────────────────────────────── */

test("every page opens the wedding in its address, under its own path", () => {
  assert(weddingPages.length > 25, "the walk must reach the pages");
  for (const { file, page, source } of weddingPages) {
    const body = source.slice(source.indexOf("export default"));
    assert.match(body, /\b(?:openWedding|gatePrintProject)\(/, `${file} must open the wedding its address names`);
    // A changed name forwards to the page it is told, so it must be told its
    // own. A page with a slot in its path builds it.
    if (!page.includes("[")) {
      assert(
        body.includes(`openWedding({ page: "${page}"`) || body.includes(`gatePrintProject("${page}"`),
        `${file} must give its own path, ${page}`,
      );
    }
  }
});

test("a wedding that can't be opened is one answer, and the last one chosen never stands in for it", () => {
  const body = weddingRoute.slice(weddingRoute.indexOf("export async function openWedding"));
  assert.match(body, /const wedding = await findWedding\(segment\);\s*\n\s*if \(!wedding\) return null;/);
  // Found among the reader's own, then proved by the check every route runs.
  assert.match(weddingRoute, /chooseWedding\(asked, own\);\s*\n\s*return found \? proveWedding\(found\.id\) : null;/);
  assert.doesNotMatch(weddingRoute, /Cookie|resolveProjectForRouteWithActor\(\s*(?:undefined|null)?\s*\)/);
});

/* ── The ambient accessor is gone from the owned surface ─────────────────── */

test("no signed-in page resolves a Project from the cookie", () => {
  const surface = {
    "[[...path]]/page.tsx": forwarder,
    "task-project.ts": taskProject,
    "wedding-route.ts": weddingRoute,
    "api/attachments/[id]/route.ts": attachmentRoute,
    "print/layout.tsx": printLayout,
    "print/print-project.tsx": printGate,
    "tasks-runtime-shell.tsx": shell,
    "route-authz.ts": routeAuthz,
    ...Object.fromEntries(weddingPages.map(({ file, source }) => [file, source])),
  };
  for (const [name, source] of Object.entries(surface)) {
    // The call, not the word: these files discuss the accessor at length in
    // their docblocks, and prose is not a call site.
    assert.doesNotMatch(
      source,
      /getActiveWorkspace(?:OrNull)?\s*\(/,
      `${name} must not resolve the ambient cookie`,
    );
  }
  // One address may open the last Project chosen: one that names none, which
  // forwards to an address that does.
  for (const { file, source } of weddingPages) {
    assert.doesNotMatch(source, /resolveProjectForRoute/, `${file} must take its Project from openWedding`);
  }
});

test("the shared helper never returns the resolver's server-only reason code", () => {
  // `ProjectRouteResolution.reason` distinguishes missing-or-forbidden from
  // malformed. Surfacing it is an existence leak (ADR 0001 §4).
  const decisionType = routeAuthz.slice(
    routeAuthz.indexOf("export type RouteProjectDecision"),
    routeAuthz.indexOf("function demoDecision"),
  );
  assert.doesNotMatch(decisionType, /reason/);
  assert.match(decisionType, /kind: "unavailable"/);
  assert.match(decisionType, /kind: "empty"/);

  // And no route may read it off the resolution either.
  for (const source of [weddingRoute, forwarder, taskProject, attachmentRoute, printGate, shell, ...weddingPages.map((page) => page.source)]) {
    assert.doesNotMatch(source, /\.reason\b/);
  }
});

test("every authorization goes through the resolver's EXPLICIT branch", () => {
  // The implicit branch falls back through a catalog that
  // `listProjectCatalogRows` truncates at `.limit(2000)` with no ORDER BY, so
  // catalog presence is not proof of access. `authorizeObjectProject` must
  // always pass a requestedWorkspaceId.
  const objectAuth = routeAuthz.slice(
    routeAuthz.indexOf("export async function authorizeObjectProject"),
  );
  assert.match(objectAuth, /requestedWorkspaceId: projectId/);
  assert.doesNotMatch(
    objectAuth,
    /cookieWorkspaceId|legacyCookieWorkspaceId/,
    "an object's Project is never resolved from a cookie",
  );
});

test("authorizeObjectProject shape-gates before it queries, and re-checks identity", () => {
  const body = routeAuthz.slice(
    routeAuthz.indexOf("export async function authorizeObjectProject"),
  );
  const parseAt = body.indexOf("parseProjectId(storedWorkspaceId)");
  const resolveAt = body.indexOf("resolveActiveProjectForRoute(");
  assert(parseAt > 0 && parseAt < resolveAt, "shape gate precedes the query");
  assert.match(
    body,
    /decision\.workspaceId !== projectId/,
    "the returned Project must be asserted to be the one asked for",
  );
});

test("demo mode still compares the object's Project instead of waving it through", () => {
  const body = routeAuthz.slice(
    routeAuthz.indexOf("export async function authorizeObjectProject"),
  );
  const demoAt = body.indexOf("isDemoMode()");
  const parseAt = body.indexOf("parseProjectId(storedWorkspaceId)");
  assert(parseAt < demoAt, "the id is parsed before the demo branch reads it");
  assert.match(
    body.slice(demoAt),
    /projectId === DEMO_WORKSPACE_ID/,
    "returning a bare ready in demo would authorize an object from any Project",
  );
});

/* ── Defect 1 · the link to one task ────────────────────────────────────── */

test("an old task link learns its Project, proves it, and reads no content", () => {
  const body = taskProject.slice(taskProject.indexOf("export async function projectOfTaskWith"));
  const learnAt = body.indexOf("deps.loadTaskProject(taskId)");
  const proveAt = body.indexOf("deps.authorize(stored.workspaceId)");
  assert(learnAt > 0 && proveAt > learnAt, "the proof follows learning the Project");
  assert.match(forwarder, /select\(\{ workspaceId: tasks\.workspaceId, archivedAt: tasks\.archivedAt \}\)/, "only the owner and the archive mark are read before the proof");
  assert.match(forwarder, /authorize: authorizeObjectProject/);
});

test("the page for one task reads it from the wedding in the address, and says the same for foreign as for missing", () => {
  const openAt = taskPage.indexOf("await openWedding(");
  const readAt = taskPage.indexOf("getTaskDetail(taskId, wedding.workspaceId)");
  assert(openAt > 0 && readAt > openAt, "task content is read only after the proof, and only from that Project");
  assert.equal((taskPage.match(/"Task not found"/g) ?? []).length, 1);
});

test("the forwarder checks access first, and builds every address it sends", () => {
  const body = forwarder.slice(forwarder.indexOf("export default async function"));
  assert(body.indexOf("await requireAppAccessTasks();") < body.indexOf("readOldAddress("));
  // Never a string from the request: a wedding's address, or setup.
  for (const [, target] of body.matchAll(/\b(?:permanentRedirect|redirect)\(((?:await )?[\w"/]+)/g)) {
    assert.match(target, /^(?:weddingUrl|await namedAddress|"\/welcome")$/, target);
  }
});

/* ── Defect 3 · print artefacts ─────────────────────────────────────────── */

test("every print page gates before reading tasks", () => {
  for (const [view, source] of PRINT_PAGES) {
    const gateAt = source.indexOf(`gatePrintProject("/print/${view}", props)`);
    const tasksAt = source.indexOf("getTasks(");
    assert(gateAt > 0, `/print/${view} must run the Project gate on its own address`);
    assert(
      gateAt < tasksAt,
      `/print/${view} must authorize before it reads tasks`,
    );
    assert.match(
      source,
      /gate\.kind === "refused"/,
      `/print/${view} must refuse rather than render an unauthorized artefact`,
    );
  }
});

test("a refused print renders a refusal, never an empty board", () => {
  // The distinction the gate exists to preserve: an authorized Project with
  // no tasks prints an empty board; an unauthorized one must not produce a
  // page that looks like one.
  assert.match(printGate, /export function PrintRefusal/);
  const refusal = printGate.slice(printGate.indexOf("export function PrintRefusal"));
  assert.doesNotMatch(
    refusal,
    /workspaceName|generatedAt/,
    "the refusal must not assert a workspace name or a generated date",
  );
  for (const [view, source] of PRINT_PAGES) {
    const refusedAt = source.indexOf('gate.kind === "refused"');
    const renderAt = source.search(/return\s+\(\s*\n?\s*<Print(Board|List|Timeline|Calendar)/);
    assert(
      refusedAt < renderAt,
      `/print/${view} must return the refusal before the artefact`,
    );
  }
});

test("the print layout resolves no Project at all", () => {
  // Each page proves its own. Calls, not words: prose is not a call site.
  assert.doesNotMatch(
    printLayout,
    /getActiveWorkspace\s*\(|resolveProjectForRoute\w*\s*\(|(?:open|find)Wedding\s*\(|isFirstRun\s*\(/,
  );
});

/* ── Defect 4 · the attachment export ───────────────────────────────────── */

test("the attachment route derives its Project from the attachment", () => {
  const body = attachmentRoute.slice(attachmentRoute.indexOf("export async function GET"));
  const loadAt = body.indexOf("getAttachmentById(id)");
  const proveAt = body.indexOf("authorizeObjectProject(att.workspaceId)");
  const openAt = body.indexOf("resolveStoredPath(");
  assert(loadAt > 0 && proveAt > loadAt, "the attachment names the Project to prove");
  assert(openAt > proveAt, "no byte is opened before the proof");
  assert.doesNotMatch(
    body,
    /att\.workspaceId !== /,
    "comparing to an ambient Project is the defect, not the fix",
  );
});

test("an unauthorized attachment is indistinguishable from a missing one", () => {
  const body = attachmentRoute.slice(attachmentRoute.indexOf("export async function GET"));
  // Both paths must return the same neutral 404 helper.
  assert.match(body, /if \(!att\) \{\s*return notFound\(\);/);
  assert.match(body, /project\.kind !== "ready" && project\.kind !== "archived"\s*\)\s*\{\s*return notFound\(\);/);
  assert.doesNotMatch(body, /403|Forbidden/, "opacity is the right default here");
});

/* ── Defect 6 · the board follows its address ───────────────────────────── */

test("the Tasks page refuses rather than rendering a wrong board", () => {
  const body = tasksPage.slice(tasksPage.indexOf("export default async function TasksPage"));
  const refusalAt = body.indexOf("if (!wedding) return <ProjectUnavailable />;");
  const renderAt = body.indexOf("<HybridWorkspace");
  assert(refusalAt > body.indexOf("await openWedding(") && refusalAt < renderAt, "it must be settled before the board renders");
});

test("the venue-welcome demo guard still precedes every production boundary", () => {
  // Opening a wedding goes through the same demo-first authorization seam. The
  // venue fixture must still precede its production-only reads.
  const body = tasksPage.slice(tasksPage.indexOf("export default async function TasksPage"));
  const openAt = body.indexOf("await openWedding(");
  const welcomeAt = body.indexOf('query.welcome === "venue"');
  assert(openAt > 0 && openAt < welcomeAt);
  assert.match(routeAuthz, /if \(isDemoMode\(\)\)/);
  assert.match(body.slice(welcomeAt), /if \(isDemoMode\(\)\)[\s\S]*detectVenueWelcome\(wedding\.actorUserId, wedding\.workspaceId\)/);
  assert.doesNotMatch(body, /getCurrentUser\s*\(/, "the page reuses only its freshly resolved server actor");
});

/* ── Defect 5 · the runtime shell ───────────────────────────────────────── */

test("the shell authorizes the Project it is given, and has no other", () => {
  const body = shell.slice(shell.indexOf("export async function TasksRuntimeShell"));
  assert.match(body, /projectId: ProjectId;/, "the caller always names one");
  assert.match(body, /await resolveProjectForRouteWithActor\(projectId\)/, "named, and still authorized rather than trusted");
  assert.match(
    body,
    /if \(project\.kind !== "ready" && project\.kind !== "archived"\) return <ProjectUnavailable \/>;/,
    "a Project the reader can't open is refused, never swapped for the last one chosen or LEGACY_WORKSPACE_ID",
  );
});

/* ── D-022 · the runtime mounts from the pages ──────────────────────────── */

/**
 * The segments that carry the board's data, whose mount is flag-selected in
 * `tasks-runtime-mount.tsx` (its branch shape is pinned in
 * `active-project-contract.test.mjs`). Both halves are on the wedding in the
 * path, so the chrome and the content can't name two different ones: the
 * inequality ADR 0001 §2 calls a release blocker.
 */
const RUNTIME_SEGMENTS = ["archived", "import", "my-tasks", "(home)/projects", "overview", "settings", "tasks"];
/** Mounts it from the page alone: with the flag off the summary has no board data around it. */
const RUNTIME_PAGES_WITHOUT_A_LAYOUT = ["/summary"];

test("every runtime segment's layout mounts through the flag branch and resolves nothing", () => {
  for (const segment of RUNTIME_SEGMENTS) {
    const layout = read(`${SIGNED_IN}/${segment}/layout.tsx`);
    assert.match(
      layout,
      /<TasksRuntimeLayoutMount params=\{params\}>\{children\}<\/TasksRuntimeLayoutMount>/,
      `${segment}/layout.tsx must mount the runtime through the layout half of the flag branch`,
    );
    assert.doesNotMatch(
      layout,
      /TasksRuntimeShell|resolveProjectForRoute|(?:open|find)Wedding|getActiveWorkspace\s*\(/,
      `${segment}/layout.tsx must not mount the shell directly or resolve a Project of its own`,
    );
  }
});

test("every page in a runtime segment mounts the page half, with the wedding it proved", () => {
  const segments = RUNTIME_SEGMENTS.map((segment) => `${SIGNED_IN}/${segment}/`);
  const inside = weddingPages.filter(({ file, page }) =>
    segments.some((segment) => file.startsWith(segment)) || RUNTIME_PAGES_WITHOUT_A_LAYOUT.includes(page));
  assert.equal(inside.length, 11);
  for (const { file, source } of inside) {
    assert.match(source, /<TasksRuntimePageMount projectId=\{/, `${file} must mount the runtime so the flag-on tree still has its providers`);
    assert.doesNotMatch(source, /<TasksRuntimeShell/, `${file} must go through the flag branch, never mount the shell directly`);
  }
});

test("a refusal names no Project, and mounts no other one's runtime around it", () => {
  assert.match(read("src/components/app/project/project-unavailable.tsx"), /<ActiveProjectRouteSync project=\{null\} \/>/);
  assert.match(read("src/components/app/tasks-runtime-mount.tsx"), /if \(!wedding\) return children;/);
});
