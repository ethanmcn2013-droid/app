import { test } from "node:test";
import assert from "node:assert/strict";
import { withSuiteContext } from "@/lib/suite-context";
import { assertProjectId, parseProjectId } from "@/lib/projects/project-ref";
import {
  PROJECT_DESTINATION_SURFACES,
  buildProjectUrl,
  canonicaliseProjectUrl,
  parseProjectDestination,
  urlEmitsV2Vocabulary,
  withActiveProject,
  readableProjectName,
  type ProjectDestination,
} from "@/lib/projects/project-url";

const A = assertProjectId("ws-a");

test("readable project names never replace identity or change old links", () => {
  const first = buildProjectUrl({ surface: "tasks", view: "calendar" }, A, "Ethan & Emma's Wedding");
  const parsed = new URL(first, "https://app.signalstudio.ie");
  assert.equal(parsed.searchParams.get("project"), "ethan-emma-s-wedding");
  assert.equal(parsed.searchParams.get("workspaceId"), A);
  assert.equal(parsed.pathname, "/app/tasks/calendar");
  assert.equal(canonicaliseProjectUrl(first).workspaceId, A);
  assert.equal(buildProjectUrl({ surface: "tasks" }, A), "/app/tasks?workspaceId=ws-a");
  assert.equal(readableProjectName("<script> ??"), "script");
  assert.equal(readableProjectName("\u00c9adaoin's plan"), "\u00e9adaoin-s-plan");
  assert.equal(readableProjectName(" "), "");
  assert.equal(new URL(buildProjectUrl({ surface: "tasks" }, assertProjectId("ws-b"), "Same name"), "https://app.signalstudio.ie").searchParams.get("workspaceId"), "ws-b");
});

test("every V3 destination carries workspaceId and no V2 vocabulary", () => {
  const destinations: ProjectDestination[] = [
    { surface: "tasks" },
    { surface: "tasks", view: "list" },
    { surface: "tasks", view: "calendar" },
    { surface: "timeline" },
    { surface: "timeline", timelineSlug: "our-day", mode: "edit" },
    { surface: "timeline", plan: "primary" },
    { surface: "project" },
    { surface: "projects" },
    { surface: "settings" },
    { surface: "home" },
    { surface: "your-work" },
  ];
  const covered = new Set(destinations.map((d) => d.surface));
  assert.deepEqual(
    [...covered].sort(),
    [...PROJECT_DESTINATION_SURFACES].sort(),
    "every allowlisted surface must be exercised here",
  );

  for (const destination of destinations) {
    const url = buildProjectUrl(destination, A);
    assert.equal(urlEmitsV2Vocabulary(url), false, url);
    assert.match(url, /(\?|&)workspaceId=ws-a(&|$)/, url);
    assert.match(url, /^\/app\//, url);
  }
});

test("the canonical routes match the locked URL contract", () => {
  assert.equal(buildProjectUrl({ surface: "tasks" }, A), "/app/tasks?workspaceId=ws-a");
  assert.equal(
    buildProjectUrl({ surface: "tasks", view: "list" }, A),
    "/app/tasks/list?workspaceId=ws-a",
  );
  // Tasks has three views; /app/timeline is the Timeline product and the
  // retired Schedule view is no longer a destination anyone can mint.
  assert.equal(
    buildProjectUrl({ surface: "tasks", view: "calendar" }, A),
    "/app/tasks/calendar?workspaceId=ws-a",
  );
  assert.equal(parseProjectDestination({ surface: "tasks", view: "timeline" }), null);
  assert.equal(
    buildProjectUrl({ surface: "timeline", timelineSlug: "our-day", mode: "edit" }, A),
    "/app/timeline/our-day?workspaceId=ws-a&mode=edit",
  );
  // "view" is the default and stays out of the URL.
  assert.equal(
    buildProjectUrl({ surface: "timeline", mode: "view" }, A),
    "/app/timeline?workspaceId=ws-a",
  );
  // One Project's page, and the list of every Project, are different places.
  assert.equal(buildProjectUrl({ surface: "project" }, A), "/app/project/overview?workspaceId=ws-a");
  assert.equal(buildProjectUrl({ surface: "projects" }, A), "/app/project?workspaceId=ws-a");
  assert.equal(buildProjectUrl({ surface: "settings" }, A), "/app/settings?workspaceId=ws-a");
  // A Project's own plan, not All projects; a named plan is already one.
  assert.equal(
    buildProjectUrl({ surface: "timeline", plan: "primary" }, A),
    "/app/timeline?workspaceId=ws-a&open=project",
  );
  assert.equal(
    buildProjectUrl({ surface: "timeline", timelineSlug: "our-day", plan: "primary" }, A),
    "/app/timeline/our-day?workspaceId=ws-a",
  );
  assert.equal(buildProjectUrl({ surface: "home" }, A), "/app/home?workspaceId=ws-a");
  assert.equal(
    buildProjectUrl({ surface: "your-work" }, A),
    "/app/your-work?workspaceId=ws-a",
  );
});

test("the destination allowlist refuses anything it does not name", () => {
  assert.equal(parseProjectDestination(null), null);
  assert.equal(parseProjectDestination("/app/tasks"), null);
  assert.equal(parseProjectDestination({ surface: "admin" }), null);
  assert.equal(parseProjectDestination({ surface: "tasks", view: "gantt" }), null);
  assert.equal(parseProjectDestination({ surface: "notes", view: "inbox" }), null);
  assert.equal(parseProjectDestination({ surface: "timeline", mode: "delete" }), null);
  assert.equal(parseProjectDestination({ surface: "timeline", plan: "../evil" }), null);
  assert.equal(parseProjectDestination({ surface: "settings", tab: "danger" })?.surface, "settings");
  assert.deepEqual(parseProjectDestination({ surface: "timeline", plan: "primary" }), { surface: "timeline", plan: "primary" });
  // An open-redirect attempt has no shape the allowlist accepts.
  assert.equal(
    parseProjectDestination({ surface: "timeline", timelineSlug: "../../evil" }),
    null,
  );
  assert.equal(parseProjectDestination({ returnTo: "https://evil.example" }), null);
  assert.deepEqual(parseProjectDestination({ surface: "tasks", view: "board" }), {
    surface: "tasks",
    view: "board",
  });
});

test("a V2 link from the shipped emitter canonicalises to a V3 URL", () => {
  const v2 = withSuiteContext("/app/tasks", {
    version: 2,
    workspaceId: "ws-a",
    planningPeriodId: "p-1",
    projectId: "proj-9",
  });
  // The emitter is retained during migration and still writes all four.
  assert.equal(urlEmitsV2Vocabulary(v2), true);

  const canonical = canonicaliseProjectUrl(v2);
  assert.equal(canonical.changed, true);
  assert.equal(canonical.url, "/app/tasks?workspaceId=ws-a");
  assert.equal(canonical.workspaceId, "ws-a");
  assert.deepEqual(
    [...canonical.droppedParams].sort(),
    ["contextVersion", "planningPeriodId", "projectId", "sourceProduct"],
  );
});

test("canonicalisation is idempotent and leaves a clean V3 URL alone", () => {
  const once = canonicaliseProjectUrl("/app/timeline/our-day?workspaceId=ws-a&mode=edit");
  assert.equal(once.changed, false);
  assert.equal(once.url, "/app/timeline/our-day?workspaceId=ws-a&mode=edit");
  const twice = canonicaliseProjectUrl(once.url);
  assert.equal(twice.url, once.url);
  assert.equal(twice.changed, false);
});

test("local view state survives canonicalisation untouched", () => {
  const result = canonicaliseProjectUrl(
    "/app/timeline/our-day?sourceProduct=tasks&contextVersion=2&workspaceId=ws-a&mode=edit#milestones",
  );
  assert.equal(result.url, "/app/timeline/our-day?workspaceId=ws-a&mode=edit#milestones");
  assert.equal(result.workspaceId, "ws-a");
});

test("Your Work keeps its local projectId; every other surface loses it", () => {
  // D-010: the tag-derived / local "project" concept becomes Label or
  // Workstream in WP9. Until then, silently dropping it here would change what
  // that page shows.
  const yourWork = canonicaliseProjectUrl("/app/your-work?workspaceId=ws-a&projectId=proj-9");
  assert.equal(yourWork.url, "/app/your-work?workspaceId=ws-a&projectId=proj-9");
  assert.equal(yourWork.droppedParams.includes("projectId"), false);

  const tasks = canonicaliseProjectUrl("/app/tasks?workspaceId=ws-a&projectId=proj-9");
  assert.equal(tasks.url, "/app/tasks?workspaceId=ws-a");
});

test("a malformed or repeated workspaceId is dropped, never passed through", () => {
  const malformed = canonicaliseProjectUrl("/app/tasks?workspaceId=../../etc");
  assert.equal(malformed.workspaceId, null);
  assert.equal(malformed.url, "/app/tasks");

  const repeated = canonicaliseProjectUrl("/app/tasks?workspaceId=ws-a&workspaceId=ws-b");
  assert.equal(repeated.workspaceId, null);
  assert.equal(repeated.url, "/app/tasks");
});

test("withActiveProject appends the one canonical parameter and replaces a stale one", () => {
  assert.equal(withActiveProject("/app/tasks", A), "/app/tasks?workspaceId=ws-a");
  assert.equal(
    withActiveProject("/app/timeline/our-day?mode=edit", A),
    "/app/timeline/our-day?mode=edit&workspaceId=ws-a",
  );
  assert.equal(
    withActiveProject("/app/tasks?workspaceId=ws-old", A),
    "/app/tasks?workspaceId=ws-a",
  );
  assert.throws(() => withActiveProject("https://app.signalstudio.ie/app/tasks", A));
});

test("withActiveProject keeps the fragment, and agrees with the canonicaliser", () => {
  // This is *the* contextual-link builder: WP3, WP6 and WP9 run every in-app
  // link through it. Dropping the hash would have silently broken every
  // in-page anchor the moment a link gained a Project.
  assert.equal(
    withActiveProject("/app/timeline/our-day?mode=edit#milestones", A),
    "/app/timeline/our-day?mode=edit&workspaceId=ws-a#milestones",
  );
  assert.equal(
    withActiveProject("/app/tasks#board", A),
    "/app/tasks?workspaceId=ws-a#board",
  );

  // The two builders must not disagree about what an in-app URL is made of.
  const built = withActiveProject("/app/timeline/our-day?mode=edit#milestone-3", A);
  assert.equal(canonicaliseProjectUrl(built).url, built);
  assert.equal(canonicaliseProjectUrl(built).changed, false);
});

test("parseProjectId refuses the shapes a Project id can never have", () => {
  assert.equal(parseProjectId(undefined), null);
  assert.equal(parseProjectId(null), null);
  assert.equal(parseProjectId(""), null);
  assert.equal(parseProjectId("-leading-hyphen"), null);
  assert.equal(parseProjectId("has space"), null);
  assert.equal(parseProjectId("a".repeat(129)), null);
  assert.equal(parseProjectId(["ws-a", "ws-b"]), null);
  assert.equal(parseProjectId("ws-a"), "ws-a");
});
