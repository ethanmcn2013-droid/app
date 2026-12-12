import { test } from "node:test";
import assert from "node:assert/strict";
import { buildChooserCatalog } from "./project-chooser";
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
