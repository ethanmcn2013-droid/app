import "server-only";

import { ProjectDriveMemberRemovalError } from "@/server/connections/project-drive-member-removal";
import { ProjectDriveMemberRoleError } from "@/server/connections/project-drive-member-role";
import { ProjectDriveProjectDeletionError } from "@/server/connections/project-drive-project-deletion";
import { ProjectDeletionInProgressError } from "@/server/projects/project-deletion-fence";
import { ActionRefusal, type Answered } from "@/lib/action-refusal";

const WRITTEN_FOR_PEOPLE = [
  ActionRefusal,
  ProjectDriveMemberRemovalError,
  ProjectDriveMemberRoleError,
  ProjectDriveProjectDeletionError,
  ProjectDeletionInProgressError,
];

/**
 * Hands a refusal back as an answer. A live build replaces the text of a
 * thrown error before it reaches the browser, so a sentence written for the
 * person has to be returned. Anything else still throws: it is a fault, its
 * text may hold data, and the error reports need to see it.
 */
export async function answered<T extends { ok: true }>(work: () => Promise<T>): Promise<Answered<T>> {
  try {
    return await work();
  } catch (error) {
    if (WRITTEN_FOR_PEOPLE.some((kind) => error instanceof kind)) return { ok: false, message: (error as Error).message };
    throw error;
  }
}
