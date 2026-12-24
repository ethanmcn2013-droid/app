import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import type { AddressQuery } from "@/lib/projects/old-addresses";
import type { OpenWedding } from "@/server/projects/wedding-route";

/**
 * What the person may do on a Tasks view, from the verified project. This
 * only decides which controls to show; every server action re-authorises
 * on its own. Review mode can preview the view-only state with
 * ?preview=view-only; nothing else can widen or narrow it.
 */
export function tasksViewCapabilities(wedding: OpenWedding, query: AddressQuery): { canEdit: boolean; canManage: boolean } {
  const { capabilities, completedAt } = wedding.project;
  const previewViewOnly = isDemoMode() && query.preview === "view-only";
  const canEdit = !previewViewOnly && capabilities.createOrEditTasks !== false;
  // A completed Project is read-only for tasks, but its owners still manage
  // it: reopening is how they get the board back (Project Finale).
  const completed = wedding.kind === "ready" && completedAt != null;
  return { canEdit, canManage: !previewViewOnly && (canEdit || completed) && capabilities.manageProject !== false };
}
