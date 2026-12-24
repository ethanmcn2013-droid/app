import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { db } from "@/server/db";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { readFiguresWith, sampleFigures } from "./figures";
import { homeWedding, type HomeWedding } from "./home";

/** Home's wedding card for the project the page has opened, or null when it is no wedding. The demo has its sample. */
export async function loadHomeWedding({ actorUserId, workspaceId, name }: Pick<OpenWedding, "actorUserId" | "workspaceId" | "name">): Promise<HomeWedding | null> {
  const figures = isDemoMode() ? await sampleFigures() : await readFiguresWith(db, workspaceId, actorUserId);
  return figures && homeWedding(figures, { id: workspaceId, name });
}
