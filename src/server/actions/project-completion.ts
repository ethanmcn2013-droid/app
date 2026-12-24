"use server";

/**
 * Project Finale actions. Thin adapters over src/server/projects/completion.ts,
 * which owns authorization (`manageProject`, proved again inside the writer
 * transaction), eligibility, idempotency and the revision check.
 */

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { isDemoMode } from "@/lib/access-mode";
import { getCurrentUser } from "@/server/auth";
import { emitTasksChanged } from "@/server/events";
import { CHANGED_WHILE_FINISHING, completeProject, listProjectCompletions, reopenProject, type CompletionRecord } from "@/server/projects/completion";
import { demoComplete, demoCompletions, demoReopen } from "@/server/demo/completion-demo";

export type CompleteProjectResponse =
  | { ok: true; record: CompletionRecord; replay: boolean }
  | { ok: false; message: string };

const REFUSED = "You can’t complete this project. Ask an owner.";
const OPEN = "There’s still a task open. Finish it, then complete the project.";
const FAILED = "Couldn’t complete the project. Nothing has changed. Try again.";

export async function completeProjectAction(input: {
  projectId: string;
  idempotencyKey: string;
  fingerprint: string;
  /** Demo only: how many tasks the reviewer finished on the board. */
  taskCount?: number;
}): Promise<CompleteProjectResponse> {
  if (isDemoMode()) {
    const { record, replay } = demoComplete(String(input.idempotencyKey), Math.max(1, Math.min(500, Number(input.taskCount) || 1)));
    return { ok: true, record, replay };
  }
  try {
    const actorUserId = await getCurrentUser();
    const result = await completeProject({ actorUserId, projectId: String(input.projectId), idempotencyKey: String(input.idempotencyKey), fingerprint: String(input.fingerprint) });
    if (!result.ok) {
      return { ok: false, message: result.reason === "changed" ? CHANGED_WHILE_FINISHING : result.reason === "refused" ? REFUSED : OPEN };
    }
    if (!result.replay) {
      revalidatePath(WEDDING_PAGES, "layout");
      emitTasksChanged({ kind: "project-completed" });
    }
    return { ok: true, record: result.record, replay: result.replay };
  } catch {
    return { ok: false, message: FAILED };
  }
}

export async function reopenProjectAction(projectId: string): Promise<{ ok: true } | { ok: false; message: string }> {
  if (isDemoMode()) {
    demoReopen();
    return { ok: true };
  }
  try {
    const actorUserId = await getCurrentUser();
    const result = await reopenProject({ actorUserId, projectId: String(projectId) });
    if (!result.ok) return { ok: false, message: "You can’t reopen this project. Ask an owner." };
    if (result.reopened) {
      revalidatePath(WEDDING_PAGES, "layout");
      emitTasksChanged({ kind: "project-reopened" });
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Couldn’t reopen the project. Try again." };
  }
}

export async function listProjectCompletionsAction(projectId: string): Promise<CompletionRecord[]> {
  if (isDemoMode()) return demoCompletions();
  const actorUserId = await getCurrentUser();
  return (await listProjectCompletions(actorUserId, String(projectId))) ?? [];
}
