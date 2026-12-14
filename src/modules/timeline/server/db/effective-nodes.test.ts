import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import type { NodeOverlay } from "./timeline-schema";
import {
  effectiveNodesFrom,
  encodePersistedAudienceState,
  encodePersistedDateOverride,
  type EffectiveNodeSourceRow,
} from "./timeline-queries";

/**
 * The merge was lifted out of `getEffectiveNodesForWorkspace` so the Project
 * page and Home can run it too. This pins what it returns, field for field,
 * and that the Timeline's own read is nothing but a call to it.
 */

const AT = new Date("2026-10-01T09:00:00Z");
const row = (over: Partial<EffectiveNodeSourceRow> & { id: string }): EffectiveNodeSourceRow => ({
  projectSlug: "plan",
  title: over.id,
  status: "next",
  targetDate: null,
  sortOrder: 0,
  updatedAt: AT,
  ...over,
});
const overlay = (over: Partial<NodeOverlay> & { nodeId: string }): NodeOverlay => ({
  workspaceSlug: "orla",
  hidden: false,
  labelOverride: null,
  laneOverride: null,
  dateOverride: null,
  sortOverride: null,
  source: "synced",
  manualTitle: null,
  manualStatus: null,
  manualTargetDate: null,
  createdAt: AT,
  updatedAt: AT,
  ...over,
});

test("extraction returns identical nodes", () => {
  const nodes = effectiveNodesFrom(
    "orla",
    [
      row({ id: "ms-p-1", title: "Venue visit", status: "shipped", targetDate: "2026-09-20", sortOrder: 0 }),
      row({ id: "ms-p-2", title: "Menu tasting", status: "in-flight", targetDate: "2026-10-09", sortOrder: 1 }),
      row({ id: "ms-p-3", title: "Book the band", sortOrder: 2 }),
      row({ id: "ms-p-4", title: "Send invitations", targetDate: "2026-10-12", sortOrder: 3 }),
    ],
    [
      overlay({ nodeId: "ms-p-2", labelOverride: "Tasting", dateOverride: encodePersistedDateOverride({ mode: "date", date: "2026-10-10" }) }),
      overlay({ nodeId: "ms-p-3", hidden: true, laneOverride: encodePersistedAudienceState("cancelled") }),
      overlay({ nodeId: "ms-p-4", dateOverride: encodePersistedDateOverride({ mode: "undated" }), sortOverride: 7 }),
      overlay({ nodeId: "ms-p-gone", labelOverride: "No row behind this one" }),
      overlay({ nodeId: "manual:side:a", source: "manual", manualTitle: "Dress fitting", manualStatus: "next", manualTargetDate: "2026-10-07", sortOverride: 2 }),
      overlay({ nodeId: "legacy-manual", source: "manual", manualTargetDate: null }),
    ],
    [{ slug: "plan" }, { slug: "side" }],
  );

  const base = { workspaceSlug: "orla", labelOverride: null, laneOverride: null, audienceStateOverride: null, dateOverride: null, hidden: false, driftDetected: false };
  assert.deepEqual(nodes, [
    { ...base, id: "ms-p-1", projectSlug: "plan", title: "Venue visit", status: "shipped", targetDate: "2026-09-20", sourceTargetDate: "2026-09-20", sortOrder: 0, lane: "Shipped", audienceState: "covered", sourceAudienceState: "covered", dateOverrideMode: "inherit", source: "synced", updatedAt: AT },
    { ...base, id: "ms-p-2", projectSlug: "plan", title: "Tasting", status: "in-flight", targetDate: "2026-10-10", sourceTargetDate: "2026-10-09", sortOrder: 1, lane: "In flight", audienceState: "now", sourceAudienceState: "now", labelOverride: "Tasting", dateOverride: "2026-10-10", dateOverrideMode: "date", source: "synced", driftDetected: true, updatedAt: AT },
    { ...base, id: "ms-p-3", projectSlug: "plan", title: "Book the band", status: "next", targetDate: null, sourceTargetDate: null, sortOrder: 2, lane: "Later", audienceState: "cancelled", sourceAudienceState: "later", audienceStateOverride: "cancelled", hidden: true, laneOverride: encodePersistedAudienceState("cancelled"), dateOverrideMode: "inherit", source: "synced", driftDetected: true, updatedAt: AT },
    { ...base, id: "manual:side:a", projectSlug: "side", title: "Dress fitting", status: "next", targetDate: "2026-10-07", sourceTargetDate: "2026-10-07", sortOrder: 2, lane: "Next", audienceState: "next", sourceAudienceState: "next", dateOverrideMode: "inherit", source: "manual", updatedAt: AT },
    { ...base, id: "ms-p-4", projectSlug: "plan", title: "Send invitations", status: "next", targetDate: null, sourceTargetDate: "2026-10-12", sortOrder: 7, lane: "Later", audienceState: "later", sourceAudienceState: "next", dateOverrideMode: "undated", source: "synced", driftDetected: true, updatedAt: AT },
    { ...base, id: "legacy-manual", projectSlug: "plan", title: "(untitled)", status: "next", targetDate: null, sourceTargetDate: null, sortOrder: 9999, lane: "Later", audienceState: "later", sourceAudienceState: "later", dateOverrideMode: "inherit", source: "manual", updatedAt: AT },
  ]);
});

test("the Timeline's own read is the same merge, with nothing added after it", () => {
  const source = readFileSync(new URL("./timeline-queries.ts", import.meta.url), "utf8").replaceAll("\r\n", "\n");
  const start = source.indexOf("export const getEffectiveNodesForWorkspace = cache(");
  const body = source.slice(start, source.indexOf("\n});", start));
  assert.match(body, /if \(isDemoMode\(\)\) return demoEffectiveNodes\(workspaceSlug\);/);
  assert.match(body, /return effectiveNodesFrom\(workspaceSlug, allMilestoneTasks, allOverlays, workspaceProjects\);\s*$/);
  // One merge: the mapping lives in the extracted function only.
  assert.equal(source.split("resolveEffectiveAudienceState(").length - 1, 3);
});

test("no rows and no overlays is an empty Timeline", () => {
  assert.deepEqual(effectiveNodesFrom("orla", [], [], []), []);
});
