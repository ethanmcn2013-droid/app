import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChooserCatalog, switchDestinationFor } from "./project-chooser";
import { buildProjectUrl } from "./project-url";
import type { ProjectCatalog } from "@/server/projects/catalog";
import { assertProjectId, type ProjectSummary } from "./project-ref";

/** `workspaces.archived_at` is stored in seconds; read as milliseconds it said 1970. */
test("an archived Project shows the day it was archived", () => {
  const project: ProjectSummary = {
    id: assertProjectId("ws-archived"),
    slug: "ws-archived",
    name: "Harbour fair",
    role: "primary-owner",
    capabilities: {
      open: true,
      viewPrivateTimeline: true,
      createOrEditTasks: true,
      manageProject: true,
      moveIntoPlanningPeriod: true,
      curatePrimaryTimeline: true,
      publishTimeline: true,
      revokeTimeline: true,
      deleteOrTransferOwnership: true,
    },
    planningPeriod: null,
    position: 1000,
    revision: 1,
    archivedAt: Date.UTC(2026, 8, 23, 12) / 1000,
    activeRootTaskCount: 0,
    disambiguator: null,
  };
  const catalog: ProjectCatalog = {
    groups: [{
      kind: "archived",
      id: "archived",
      planningPeriodId: null,
      name: "Archived",
      startDate: null,
      endDate: null,
      collapsed: true,
      readOnly: true,
      projects: [project],
    }],
    allProjects: [project],
    ambiguousProjectIds: [],
    truncated: false,
  };
  assert.equal(
    buildChooserCatalog(catalog).rows[0]?.subtitle,
    "Archived 23 September 2026 · read-only",
  );
});

test("a switch keeps the kind of page you are on, and lands on Home where it cannot", () => {
  const next = assertProjectId("ws-next");
  const landing = (pathname: string) => new URL(buildProjectUrl(switchDestinationFor(pathname), next), "https://app.invalid").pathname;
  assert.equal(landing("/app/tasks"), "/app/tasks");
  assert.equal(landing("/app/tasks/list"), "/app/tasks/list");
  assert.equal(landing("/app/tasks/calendar"), "/app/tasks/calendar");
  assert.equal(landing("/app/timeline"), "/app/timeline");
  assert.equal(landing("/app/project"), "/app/project");
  assert.equal(landing("/app/project/overview"), "/app/project/overview");
  assert.equal(landing("/app/settings"), "/app/settings");
  // One task and one plan belong to the project being left.
  assert.equal(landing("/app/task/task-1"), "/app/tasks");
  assert.equal(landing("/app/timeline/old-plan"), "/app/timeline");
  for (const pathname of ["/app/home", "/app/files", "/app/analytics", "/app/wedding/guests", "/app/wedding/money", "/app/wedding/seating", "/app/automations"]) {
    assert.equal(landing(pathname), "/app/home", pathname);
  }
});
