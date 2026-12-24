import "server-only";

/**
 * Whether anyone has named a wedding yet, decided here and nowhere else.
 *
 * Sign-up has to call a first project something: "Personal"
 * (`db/ensure-user.ts`), or its owner's own name when the account webhook makes
 * it (`db/clerk-user-provision.ts`). Nobody chose either, so neither is shown.
 * The wedding is "Your wedding" until someone says what to call it, on the gift
 * card, at the end of sign-up or from the sidebar.
 */

import { eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { SIGN_UP_PROJECT_NAME, UNNAMED_WEDDING_NAME } from "@/lib/projects/wedding-address";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import * as schema from "@/server/db/schema";
import { users, workspaces } from "@/server/db/schema";

type Reader = Pick<LibSQLDatabase<typeof schema>, "select">;

/** What the rule needs besides a project's ID and stored name. */
export type NamingFacts = Readonly<{
  contextType: string | null;
  activeDomain: string | null;
  templateId: string | null;
  ownerClerkId: string | null;
  ownerName: string | null;
}>;

/** The same, as columns. The query joins `users` on the project's owner. */
export const NAMING_COLUMNS = {
  contextType: workspaces.contextType,
  activeDomain: workspaces.activeDomain,
  templateId: workspaces.templateId,
  ownerClerkId: users.clerkId,
  ownerName: users.name,
};

/** Those five alone, from a row that has more. */
export function namingFacts({ contextType, activeDomain, templateId, ownerClerkId, ownerName }: NamingFacts): NamingFacts {
  return { contextType, activeDomain, templateId, ownerClerkId, ownerName };
}

type StoredName = Readonly<{ id: string; name: string }>;

/** The ID both ways of signing up give someone's first project. */
function firstProjectId(clerkUserId: string): string {
  return `ws-${clerkUserId.replace(/^user_/, "").slice(0, 12).toLowerCase()}`;
}

/** Still called what sign-up called it. */
export function hasNoName(project: StoredName, facts: Pick<NamingFacts, "ownerClerkId" | "ownerName">): boolean {
  const name = project.name.trim();
  if (!name || name === SIGN_UP_PROJECT_NAME) return true;
  return facts.ownerClerkId !== null && project.id === firstProjectId(facts.ownerClerkId) && name === facts.ownerName?.trim();
}

/** A wedding still called what sign-up called it. Another kind of project keeps the name it has. */
export function isUnnamedWedding(project: StoredName, facts: NamingFacts): boolean {
  return isWeddingWorkspace(facts) && hasNoName(project, facts);
}

/** What the people in a project see it called. */
export function shownProjectName(project: StoredName & NamingFacts): string {
  return isUnnamedWedding(project, project) ? UNNAMED_WEDDING_NAME : project.name;
}

/** One project's name, and its owner's. `shown` is null for a wedding nobody has named, and nobody else is told what it is stored as. */
export async function readProjectName(
  database: Reader,
  projectId: string,
): Promise<Readonly<{ stored: string; hasNoName: boolean; shown: string | null; ownerName: string | null }> | null> {
  const [row] = await database
    .select({ id: workspaces.id, name: workspaces.name, ...NAMING_COLUMNS })
    .from(workspaces)
    .leftJoin(users, eq(users.id, workspaces.ownerUserId))
    .where(eq(workspaces.id, projectId))
    .limit(1);
  if (!row) return null;
  return { stored: row.name, hasNoName: hasNoName(row, row), shown: isUnnamedWedding(row, row) ? null : row.name, ownerName: row.ownerName };
}
