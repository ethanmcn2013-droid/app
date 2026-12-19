import "server-only";

/**
 * Project Finale in demo and review mode. Demo never touches a database, so
 * completion lives in process memory for the length of the server process:
 * enough to rehearse complete, the finale, the summary and reopen, and gone on
 * restart. No tenant data is reachable from here.
 */

import { buildCompletionMetrics } from "@/lib/projects/completion-metrics";
import type { CompletionRecord } from "@/server/projects/completion";
import { DEMO_USER_ID, DEMO_WORKSPACE_ID, DEMO_WORKSPACE_NAME, demoTasks } from "./tasks-demo";

type DemoState = { completedAt: Date | null; records: CompletionRecord[]; keys: Map<string, string> };
const g = globalThis as unknown as { __signalDemoCompletion?: DemoState };
const state = (): DemoState => (g.__signalDemoCompletion ??= { completedAt: null, records: [], keys: new Map() });

export function demoCompletedAt(): Date | null {
  return state().completedAt;
}

export function demoCompletions(): CompletionRecord[] {
  return [...state().records].sort((a, b) => b.sequence - a.sequence);
}

/** The demo board is a rehearsal: every fixture task counts as done once the reviewer ticks the last one. */
export function demoComplete(idempotencyKey: string, taskCount: number): { record: CompletionRecord; replay: boolean } {
  const s = state();
  const known = s.keys.get(idempotencyKey);
  const found = known ? s.records.find((r) => r.id === known) : null;
  if (found) return { record: found, replay: true };
  const open = s.completedAt ? s.records.find((r) => !r.reopenedAt) : null;
  if (open) return { record: open, replay: true };
  const now = new Date();
  const fixture = demoTasks();
  const created = new Date(now.getTime() - 212 * 24 * 60 * 60 * 1000);
  const tasks = fixture.map((t) => ({ id: t.id, parentId: t.parentTaskId ?? null, done: true, milestone: Boolean(t.isMilestone) }));
  // The reviewer may have added tasks on the board; count what they finished.
  while (tasks.length < taskCount) tasks.push({ id: `extra-${tasks.length}`, parentId: null, done: true, milestone: false });
  const metrics = buildCompletionMetrics({
    projectName: DEMO_WORKSPACE_NAME,
    contextType: "wedding",
    tasks: tasks.slice(0, Math.max(taskCount, 1)),
    createdAt: created,
    completedAt: now,
    contributorIds: [DEMO_USER_ID, "demo-aoife", "demo-orla"],
  });
  const record: CompletionRecord = Object.freeze({
    id: `demo-completion-${s.records.length + 1}`,
    projectId: DEMO_WORKSPACE_ID,
    sequence: s.records.length + 1,
    completedAt: now.toISOString(),
    completedBy: DEMO_USER_ID,
    metrics,
    reopenedAt: null,
  });
  s.records.push(record);
  s.keys.set(idempotencyKey, record.id);
  s.completedAt = now;
  return { record, replay: false };
}

export function demoReopen(): boolean {
  const s = state();
  if (!s.completedAt) return false;
  const now = new Date().toISOString();
  s.records = s.records.map((r) => (r.reopenedAt ? r : Object.freeze({ ...r, reopenedAt: now })));
  s.completedAt = null;
  return true;
}
