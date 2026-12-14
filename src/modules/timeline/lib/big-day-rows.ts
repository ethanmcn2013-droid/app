/**
 * Which row is the big day, and which day a plan counts to. Pure, so the plan
 * page, the editor and the actions all answer it the same way.
 */

import type { EffectiveNode } from "@/modules/timeline/server/db/timeline-queries";
import { AUDIENCE_ITEM_STATES } from "@/modules/timeline/lib/audience-timeline";

type DayRow = Pick<
  EffectiveNode,
  "id" | "targetDate" | "sourceTargetDate" | "dateOverrideMode" | "hidden" | "audienceState" | "sortOrder"
>;

const going = (row: Pick<DayRow, "hidden" | "audienceState">) => !row.hidden && row.audienceState !== "cancelled";

/**
 * The owner's own date for the big-day row stands until the target date is
 * changed on the Project page; then that newer day wins. `sourceTargetDate`
 * is the target date the row was last saved against.
 */
export function keepsOwnDay(row: Pick<DayRow, "sourceTargetDate" | "dateOverrideMode">, targetDate: string): boolean {
  return row.dateOverrideMode !== "inherit" && (!row.sourceTargetDate || row.sourceTargetDate.slice(0, 10) === targetDate);
}

/** The day the plan counts to: the target date, or where the owner has just moved the big day. */
export function bigDayOn(nodes: readonly DayRow[], bigDayNodeId: string, targetDate: string): string {
  const row = nodes.find((node) => node.id === bigDayNodeId);
  return row && going(row) && row.targetDate && keepsOwnDay(row, targetDate) ? row.targetDate : targetDate;
}

/** The big-day row as the next open of the plan will leave it: on the newer target date. */
export function redatedBigDay(nodes: readonly EffectiveNode[], bigDayNodeId: string, targetDate: string): EffectiveNode[] {
  return nodes.map((node) => {
    if (node.id !== bigDayNodeId || node.sourceTargetDate === targetDate || keepsOwnDay(node, targetDate)) return node;
    const audienceState = node.audienceStateOverride ?? node.sourceAudienceState;
    return {
      ...node,
      targetDate,
      sourceTargetDate: targetDate,
      dateOverride: null,
      dateOverrideMode: "inherit",
      audienceState,
      lane: audienceState === "covered" ? "Shipped" : audienceState === "now" ? "In flight" : audienceState === "next" ? "Next" : "Later",
    };
  });
}

/**
 * The plan's rows with its big day among them, for a screen that opens before
 * the row is saved. Same rule as `ensureBigDayRow`: nothing is added when the
 * owner already has the row, or when another shown date sits on the day.
 */
export function withBigDayRow(
  nodes: readonly EffectiveNode[],
  bigDay: Readonly<{ nodeId: string; title: string; targetDate: string; workspaceSlug: string; planSlug: string }>,
): EffectiveNode[] {
  const { nodeId, targetDate } = bigDay;
  const rows = redatedBigDay(nodes, nodeId, targetDate);
  if (rows.some((node) => node.id === nodeId || (going(node) && node.targetDate === targetDate))) return rows;
  return [
    ...rows,
    {
      id: nodeId,
      projectSlug: bigDay.planSlug,
      workspaceSlug: bigDay.workspaceSlug,
      title: bigDay.title,
      status: "next",
      targetDate,
      sourceTargetDate: targetDate,
      sortOrder: 9999,
      lane: "Next",
      audienceState: "next",
      sourceAudienceState: "next",
      audienceStateOverride: null,
      hidden: false,
      laneOverride: null,
      labelOverride: null,
      dateOverride: null,
      dateOverrideMode: "inherit",
      source: "manual",
      driftDetected: false,
      updatedAt: new Date(0),
    },
  ];
}

/**
 * An ordinary date stands in for the big day when it is the one shown date on
 * the target date and the plan shows no big-day row of its own.
 *
 * With several dates on that day none of them is picked out, so moving one
 * leaves the target date alone. `claimed` is for Undo: the row that has just
 * carried the big day somewhere may bring it back from a shared day.
 */
export function standsForBigDay(
  nodes: readonly DayRow[],
  rowId: string,
  bigDayNodeId: string,
  targetDate: string,
  claimed = false,
): boolean {
  if (nodes.some((node) => node.id === bigDayNodeId && going(node) && node.targetDate)) return false;
  const onTheDay = nodes.filter((node) => going(node) && node.targetDate === targetDate);
  return onTheDay.some((node) => node.id === rowId) && (claimed || onTheDay.length === 1);
}

/**
 * The row the countdown follows as the owner moves it: the big day's own, or
 * the one date that stands in for it. Null when no row carries the day.
 */
export function bigDayCarrierId(nodes: readonly DayRow[], bigDayNodeId: string, targetDate: string): string | null {
  if (nodes.some((node) => node.id === bigDayNodeId && going(node) && node.targetDate)) return bigDayNodeId;
  const counted = countedRowId(nodes, () => false, targetDate);
  return counted && standsForBigDay(nodes, counted, bigDayNodeId, targetDate) ? counted : null;
}

/**
 * The row the countdown points at when something names it: the owner's final
 * flag, else the first row on the day the plan counts to, in Master 4's order.
 * Null leaves it to the last dated row.
 */
export function countedRowId(
  nodes: readonly DayRow[],
  isFlagged: (id: string) => boolean,
  day: string | null,
): string | null {
  const place = (node: DayRow) => AUDIENCE_ITEM_STATES.indexOf(node.audienceState);
  const dated = nodes
    .filter((node) => going(node) && node.targetDate)
    .sort((a, b) => a.targetDate!.localeCompare(b.targetDate!) || place(a) - place(b) || a.sortOrder - b.sortOrder);
  return (dated.find((node) => isFlagged(node.id)) ?? (day ? dated.find((node) => node.targetDate === day) : undefined))?.id ?? null;
}
