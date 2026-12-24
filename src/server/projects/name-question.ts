import "server-only";

import { eq } from "drizzle-orm";
import type { ProjectId } from "@/lib/projects/project-ref";
import { UNNAMED_WEDDING_NAME } from "@/lib/projects/wedding-address";
import { proveProjectCapability } from "@/server/actions/project-authz";
import { db } from "@/server/db";
import { users } from "@/server/db/schema";
import { readProjectName } from "@/server/projects/wedding-name";

/** "What should we call your wedding?", with what the answer can start from. */
export type NameQuestion = Readonly<{ firstName: string | null }>;

/**
 * What a project goes by in a link, and the question to ask about it. Null for
 * the question once somebody has named it, or when it isn't this person's to name.
 */
export async function askForName(
  projectId: ProjectId,
  actorUserId: string,
  database: Pick<typeof db, "select"> = db,
): Promise<Readonly<{ name: string | undefined; question: NameQuestion | null }>> {
  const project = await readProjectName(database, projectId);
  if (!project?.hasNoName) return { name: project?.stored, question: null };
  const name = UNNAMED_WEDDING_NAME;
  if (!(await proveProjectCapability(actorUserId, projectId, "manageProject", "enforce", database)).ok) {
    return { name, question: null };
  }
  const [me] = await database.select({ name: users.name }).from(users).where(eq(users.id, actorUserId)).limit(1);
  const [first = ""] = me?.name?.trim().split(/\s+/) ?? [];
  return { name, question: { firstName: first && !first.includes("@") ? first : null } };
}
