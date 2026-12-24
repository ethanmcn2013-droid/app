import "server-only";

import { createHash } from "node:crypto";
import { pullWeddingToolsAction, saveWeddingToolsAction } from "@/server/actions/wedding-tools";
import { db } from "@/server/db";
import type { ToolsDoor } from "@/lib/wedding/tools/door";
import { openWith } from "./save";

/**
 * What a page of Guests, Money or Seating gives the tools: the wedding, and
 * the way to save it. Null when this person may not see it, or it is no
 * wedding. The page has proved the project already, and here it is proved again.
 *
 * `keep` is the name under which their browser keeps what isn't saved yet and
 * what they can undo: another one for each wedding and each person.
 */
export async function openWeddingTools(actorUserId: string, projectId: string): Promise<Readonly<{ keep: string; door: ToolsDoor }> | null> {
  const first = await openWith(db, actorUserId, projectId);
  return first && {
    keep: createHash("sha256").update(`${actorUserId} ${projectId}`).digest("hex").slice(0, 24),
    door: { first, save: saveWeddingToolsAction.bind(null, projectId), pull: pullWeddingToolsAction.bind(null, projectId) },
  };
}
