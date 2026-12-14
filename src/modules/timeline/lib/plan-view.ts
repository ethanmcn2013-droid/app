/**
 * The order dates keep when they share a day.
 *
 * Order only means something between dates that tie, so "earlier" and "later"
 * trade places within one run: same state, same day. Plain functions over the
 * effective node shape, with no clock reads.
 */

import type { AudienceItemState } from "@/modules/timeline/server/db/timeline-schema";

/** The fields of an effective node this module reads. */
export type PlanNode = {
  id: string;
  targetDate: string | null;
  sortOrder: number;
  audienceState: AudienceItemState;
};

type RunKey = "now" | "next" | "later" | "undated" | "done" | "cancelled";

const RUN_ORDER: readonly RunKey[] = ["now", "next", "later", "undated", "done", "cancelled"];

function runKey(node: PlanNode): RunKey {
  if (node.audienceState === "covered") return "done";
  if (node.audienceState === "cancelled") return "cancelled";
  return node.targetDate ? node.audienceState : "undated";
}

function byDateThenOrder(a: PlanNode, b: PlanNode): number {
  if (a.targetDate && b.targetDate && a.targetDate !== b.targetDate) return a.targetDate < b.targetDate ? -1 : 1;
  if (a.targetDate && !b.targetDate) return -1;
  if (!a.targetDate && b.targetDate) return 1;
  return a.sortOrder - b.sortOrder;
}

/** Every date in the order it is saved: by state, then day, then the owner's own order. */
export function displayOrder<T extends PlanNode>(nodes: readonly T[]): T[] {
  return RUN_ORDER.flatMap((key) => nodes.filter((node) => runKey(node) === key).sort(byDateThenOrder));
}

/**
 * The dates one can trade places with: same state, same day (or both undated).
 */
export function moveRun<T extends PlanNode>(nodes: readonly T[], id: string): T[] {
  const node = nodes.find((candidate) => candidate.id === id);
  if (!node) return [];
  const key = runKey(node);
  return displayOrder(nodes).filter(
    (candidate) => runKey(candidate) === key && candidate.targetDate === node.targetDate,
  );
}

/**
 * Splice a reordered run back into the full display order and number every
 * node, so what is saved is exactly what is shown.
 */
export function applyRunOrder<T extends PlanNode>(nodes: readonly T[], runIds: readonly string[]): T[] {
  const ordered = displayOrder(nodes);
  const runSet = new Set(runIds);
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const queue = [...runIds];
  return ordered
    .map((node) => (runSet.has(node.id) ? byId.get(queue.shift()!)! : node))
    .map((node, index) => ({ ...node, sortOrder: index }));
}
