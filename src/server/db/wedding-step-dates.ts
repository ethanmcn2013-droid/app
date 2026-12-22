import "server-only";

import { and, eq, gte, inArray, lt } from "drizzle-orm";
import type { CoupleAccessDb } from "./couple-access-term";
import { activities, meta, tasks } from "./schema";
import { getTemplate } from "@/lib/templates";
import { resolveTemplateDueAt } from "@/lib/template-anchor";
import { WEDDING_TEMPLATE_ID } from "@/lib/wedding-template-timeline";
import { dateOnlyDueLabel } from "@/lib/tasks/stored-due-transition";
import { templateApplicationKeyPrefix, templateFingerprint, templateTaskId } from "./template-application-identity";

type Executor = Pick<CoupleAccessDb, "select" | "update">;

const calendarDay = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

/**
 * The template steps in this Project that sit a set distance from the wedding
 * day, by task id. Found through the template's own receipts, so a step the
 * couple renamed still counts and a task that only shares a title does not.
 */
async function anchoredSteps(executor: Executor, projectId: string): Promise<Map<string, number>> {
  const prefix = templateApplicationKeyPrefix(projectId);
  // ";" follows ":", so this is an exact prefix match on the primary key.
  const receipts = await executor.select({ key: meta.key, value: meta.value }).from(meta)
    .where(and(gte(meta.key, prefix), lt(meta.key, `${prefix.slice(0, -1)};`)));
  const template = getTemplate(WEDDING_TEMPLATE_ID);
  const steps = new Map<string, number>();
  for (const receipt of receipts) {
    const stored = JSON.parse(receipt.value) as { fingerprint?: unknown; anchorDate?: string | null };
    const wedding = [undefined, stored.anchorDate ?? null]
      .some((anchorDate) => templateFingerprint(WEDDING_TEMPLATE_ID, anchorDate) === stored.fingerprint);
    if (!wedding) continue;
    const applicationId = receipt.key.slice(prefix.length);
    template.tasks.forEach((task, index) => {
      if (task.dueOffsetDays !== undefined) steps.set(templateTaskId(applicationId, index), task.dueOffsetDays);
    });
  }
  return steps;
}

/**
 * Keeps those steps the right distance from the wedding day when it is saved,
 * moved or cleared. Call it in the transaction that saves the date.
 *
 * A step the couple dated is theirs and is never touched. That is any step
 * whose date someone has edited, or whose date is not the one the previous
 * wedding date gave it.
 */
export async function dateWeddingSteps(
  executor: Executor,
  input: Readonly<{ projectId: string; previousDate: string | null; weddingDate: string | null }>,
  now: Date,
): Promise<number> {
  const steps = await anchoredSteps(executor, input.projectId);
  if (!steps.size) return 0;
  const ids = [...steps.keys()];
  const rows = await executor.select({ id: tasks.id, dueAt: tasks.dueAt }).from(tasks)
    .where(and(eq(tasks.workspaceId, input.projectId), inArray(tasks.id, ids)));
  const edits = await executor.select({ taskId: activities.taskId, payload: activities.payload }).from(activities)
    .where(and(eq(activities.workspaceId, input.projectId), eq(activities.kind, "update"), inArray(activities.taskId, ids)));
  const datedByHand = new Set(edits
    .filter((edit) => (edit.payload as { field?: unknown } | null)?.field === "due")
    .map((edit) => edit.taskId));

  let changed = 0;
  for (const row of rows) {
    if (datedByHand.has(row.id)) continue;
    const dueOffsetDays = steps.get(row.id)!;
    const current = calendarDay(row.dueAt);
    if (current !== null && current !== calendarDay(resolveTemplateDueAt({ anchorDate: input.previousDate, dueOffsetDays }))) continue;
    const next = calendarDay(resolveTemplateDueAt({ anchorDate: input.weddingDate, dueOffsetDays }));
    if (next === current) continue;
    // The date picker's own encoding of a day with no time: every reader, in
    // any time zone, then shows the day itself.
    const dueAt = next === null ? null : new Date(`${next}T09:00:00.000Z`);
    await executor.update(tasks)
      .set({ dueAt, due: dueAt && dateOnlyDueLabel(dueAt), updatedAt: new Date(Math.floor(now.getTime() / 1000) * 1000) })
      .where(and(eq(tasks.id, row.id), eq(tasks.workspaceId, input.projectId)));
    changed++;
  }
  return changed;
}
