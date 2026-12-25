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
      editWedding: true,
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
  const next = { id: assertProjectId("ws-22222222-2222-4222-8222-222222b7d4e1"), name: "Seán & Róisín" };
  const landing = (page: string) => buildProjectUrl(switchDestinationFor(`/aoife-and-conor-3f2b8c${page}`), next).replace("/sean-and-roisin-b7d4e1", "") || "/";
  for (const page of ["/tasks", "/tasks/list", "/tasks/calendar", "/timeline", "/projects", "/overview", "/settings"]) {
    assert.equal(landing(page), page);
  }
  // One task and one plan belong to the project being left.
  assert.equal(landing("/tasks/t-91c2ab00"), "/tasks");
  assert.equal(landing("/timeline/old-plan"), "/timeline");
  for (const page of ["", "/files", "/analytics", "/guests", "/money", "/seating", "/automations"]) {
    assert.equal(landing(page), "/", page);
  }
});
