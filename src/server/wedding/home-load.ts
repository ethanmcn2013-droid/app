import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_PRIMARY_PROJECT } from "@/lib/review-suite-fixture";
import { db } from "@/server/db";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { readFiguresWith, sampleFigures } from "./figures";
import { homeWedding, type HomeWedding } from "./home";

/** Home's wedding card for the project the page has opened, or null when it is no wedding. */
export async function loadHomeWedding({ actorUserId, workspaceId, name }: Pick<OpenWedding, "actorUserId" | "workspaceId" | "name">): Promise<HomeWedding | null> {
  const project = { id: workspaceId, name };
  // The demo's tools hold one wedding, whichever project is open, and the card says whose it is.
  if (isDemoMode()) return { ...homeWedding(await sampleFigures(), project), projectName: REVIEW_PRIMARY_PROJECT.name };
  const figures = await readFiguresWith(db, workspaceId, actorUserId);
  return figures && homeWedding(figures, project);
}
