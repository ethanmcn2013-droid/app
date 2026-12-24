"use server";

import { isDemoMode } from "@/lib/access-mode";
import { parseProjectId } from "@/lib/projects/project-ref";
import { proveProjectCapability } from "@/server/actions/project-authz";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { renameProject } from "@/server/projects/service";
import { readProjectName } from "@/server/projects/wedding-name";

/**
 * The answer to "What should we call your wedding?", from the gift card and
 * the last step of sign-up. It only fills in a missing name: a wedding that
 * was named after the question was drawn keeps that name, and it comes back.
 */
export async function nameWeddingAction(projectId: string, name: string): Promise<{ name: string }> {
  const answer = typeof name === "string" ? name.trim() : "";
  if (!answer || answer.length > 80) throw new Error("Use a name between 1 and 80 characters.");
  if (isDemoMode()) return { name: answer };

  const actorUserId = await getCurrentUser();
  const id = parseProjectId(projectId);
  if (!id || !(await proveProjectCapability(actorUserId, id, "manageProject", "enforce")).ok) {
    throw new Error("This project is unavailable.");
  }
  const project = await readProjectName(db, id);
  if (project && !project.hasNoName) return { name: project.stored };
  await renameProject({ actorUserId, projectId: id, name: answer, refresh: false });
  return { name: answer };
}
