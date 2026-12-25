import "server-only";

/**
 * What the sidebar shows of the wedding in the address before the page has
 * said it: its name, its colour, and that it is one, so that they are in the
 * first picture and don't turn up one by one.
 *
 * It is found and proved for this reader as the page does it, in the same
 * query (`findWedding`), so nothing is shown here that the page would refuse.
 * The shell waits a moment for it, and goes out without it when it is slow
 * (layout.tsx of the signed-in pages). Read-only. Null in the demo, whose data isn't in a database.
 */

import { isDemoMode } from "@/lib/access-mode";
import { parseProjectColorIndex, projectColorMetaKey, type ProjectColorIndex } from "@/lib/projects/project-appearance";
import type { ProjectSummary } from "@/lib/projects/project-ref";
import { db } from "@/server/db";
import { readProjectMetaWith } from "@/server/db/wedding-day";
import { findWedding } from "@/server/projects/wedding-route";
import { readWeddingIdsWith } from "@/server/wedding/guests";

export type SidebarFirst = Readonly<{
  /** The part of the address this was read for. Under another one it says nothing. */
  segment: string;
  project: ProjectSummary;
  color: ProjectColorIndex | null;
  wedding: boolean;
}>;

export function readSidebarFirst(segment: string): Promise<SidebarFirst | null> | null {
  return isDemoMode() ? null : read(segment);
}

async function read(segment: string): Promise<SidebarFirst | null> {
  try {
    const found = await findWedding(segment);
    if (!found) return null;
    const id = found.workspaceId, key = projectColorMetaKey(id);
    const [weddings, rows] = await Promise.all([readWeddingIdsWith(db, [id]), readProjectMetaWith(db, [id], [key])]);
    return { segment, project: found.project, color: parseProjectColorIndex(rows.find((row) => row.key === key)?.value), wedding: weddings.length > 0 };
  } catch {
    // The page reads the same and says what is wrong. The sidebar hears it there.
    return null;
  }
}
