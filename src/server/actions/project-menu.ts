"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { renameProject } from "@/server/projects/service";
import { setProjectColorWith } from "@/server/projects/project-appearance";
import { isDemoMode } from "@/lib/access-mode";
import { parseProjectColorIndex } from "@/lib/projects/project-appearance";
import { parseProjectId } from "@/lib/projects/project-ref";
import { proveProjectCapability } from "@/server/actions/project-authz";

export async function renameProjectFromMenuAction(projectId: string, name: string) {
  if (typeof name !== "string" || !name.trim() || name.trim().length > 80) throw new Error("Use a project name between 1 and 80 characters.");
  if (!isDemoMode()) {
    const actorUserId = await getCurrentUser();
    const id = parseProjectId(projectId);
    // Renaming is a manage action on a live Project: an archived one must be restored first.
    if (!id || !(await proveProjectCapability(actorUserId, id, "manageProject", "enforce")).ok) {
      throw new Error("Restore this project before renaming it.");
    }
    await renameProject({ actorUserId, projectId, name });
  }
  revalidatePath(WEDDING_PAGES, "layout");
  return { ok: true as const };
}
export async function setProjectColorAction(projectId: string, color: unknown) {
  if (isDemoMode()) {
    const index = parseProjectColorIndex(color);
    if (index === null) throw new Error("Choose a project colour from the palette.");
    return { ok: true as const, colorIndex: index };
  }
  const result = await setProjectColorWith(db, await getCurrentUser(), projectId, color);
  revalidatePath(WEDDING_PAGES, "layout");
  return result;
}
