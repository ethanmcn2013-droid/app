import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_PRIMARY_PROJECT } from "@/lib/review-suite-fixture";
import { db } from "@/server/db";
import { maySetWeddingDate } from "@/server/db/sponsored-wedding-date";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { readFiguresWith, sampleFigures } from "./figures";
import { homeWedding, type HomeWedding } from "./home";

/** Whether the person looking can set the date on the open project's page. Home leads nobody there who only reads it. */
export async function maySetOpenDate({ actorUserId, workspaceId }: Pick<OpenWedding, "actorUserId" | "workspaceId">): Promise<boolean> {
  return isDemoMode() || maySetWeddingDate(db, { projectId: workspaceId, actorUserId });
}

/** Home's wedding card for the project the page has opened, or null when it is no wedding. */
export async function loadHomeWedding({ actorUserId, workspaceId, name }: Pick<OpenWedding, "actorUserId" | "workspaceId" | "name">): Promise<HomeWedding | null> {
  const project = { id: workspaceId, name };
  // The demo's tools hold one wedding, whichever project is open, and the card says whose it is.
  if (isDemoMode()) return { ...homeWedding(await sampleFigures(), project, { setDate: true }), projectName: REVIEW_PRIMARY_PROJECT.name };
  const figures = await readFiguresWith(db, workspaceId, actorUserId);
  if (!figures) return null;
  // Only a wedding without a date asks for one, and only somebody who can set it.
  const setDate = figures.day === null && await maySetOpenDate({ actorUserId, workspaceId });
  return homeWedding(figures, project, { setDate });
}
