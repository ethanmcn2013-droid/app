import "server-only";

/**
 * The one way out of the Timeline for the picture on Home: the dates that are
 * shown on a wedding's plan, each with its first photo. The module gate allows
 * only `src/server/home/home-picture.ts` to reach it.
 *
 * Owner only. A Timeline belongs to one person, so the plan is looked for among
 * those this reader owns, here and not by whoever calls. Everybody else gets an
 * empty list, the same one as for a wedding without a Timeline: nobody learns
 * that there is one. Hidden and cancelled dates never leave, and of a date only
 * its title, its day, whether it is done and its first photo: no notes, no
 * places, no guests and no shared pages.
 *
 * Read-only, and it sets nothing up: a Timeline nobody has opened stays so.
 */

import { and, asc, eq } from "drizzle-orm";
import { isDemoMode } from "@/lib/access-mode";
import type { HomeMoment } from "@/lib/home/picture";
import { ownerPhotoUrl, type OwnerDatePhotoSet } from "@/modules/timeline/lib/date-photo";
import type { db } from "./db/timeline-client";
import { projects, workspaces } from "./db/timeline-schema";
import { effectiveDatesForWith, type LiveDateRow } from "./dates-port";

type Reads = Readonly<{
  database: Pick<typeof db, "select">;
  photosForPlan: (workspaceSlug: string, planSlug: string) => Promise<ReadonlyMap<string, OwnerDatePhotoSet>>;
}>;

export type HomeMomentsAsk = Readonly<{
  /** Whose Home it is, by the id the Timeline knows its owner by. */
  readerClerkId: string;
  projectId: string;
  /** The milestones on the board, which the plan shows as its own dates. */
  milestones: readonly LiveDateRow[];
  /** The day of the wedding, as the project has it. */
  weddingDay: string | null;
  today: string;
}>;

const NO_PHOTOS: ReadonlyMap<string, OwnerDatePhotoSet> = new Map();

export async function homeMomentsWith({ database, photosForPlan }: Reads, { readerClerkId, projectId, milestones, weddingDay, today }: HomeMomentsAsk): Promise<readonly HomeMoment[]> {
  if (!readerClerkId || !projectId) return [];
  const plan = database
    .select({ workspaceSlug: projects.workspaceSlug, planSlug: projects.slug, belongsTo: workspaces.suiteWorkspaceId })
    .from(projects)
    .innerJoin(workspaces, eq(workspaces.slug, projects.workspaceSlug))
    .where(and(eq(workspaces.ownerUserId, readerClerkId), eq(projects.sourceTasksWorkspaceId, projectId)))
    .orderBy(asc(projects.workspaceSlug), asc(projects.sortOrder), asc(projects.slug))
    // The plan the dates below come from: the wedding's own Timeline first.
    .then((own) => own.find((row) => row.belongsTo === projectId) ?? own[0] ?? null);
  const [found, dates, photos] = await Promise.all([
    plan,
    effectiveDatesForWith(database, readerClerkId, new Map([[projectId, milestones]]), new Map([[projectId, { activeDomain: "wedding" }]])),
    // A photo that can't be read keeps nobody from their dates.
    plan.then((own) => (own ? photosForPlan(own.workspaceSlug, own.planSlug) : NO_PHOTOS)).catch(() => NO_PHOTOS),
  ]);
  const shown = dates.get(projectId);
  if (!found || !shown) return [];
  // As in src/server/projects/project-dates.ts: the wedding day follows the project, unless they moved it on the Timeline and the project hasn't changed since.
  const theirs = shown.bigDayMoved && (!shown.bigDaySavedFor || shown.bigDaySavedFor.slice(0, 10) === weddingDay);
  return shown.dates
    .flatMap((row, order) => {
      const date = (row.bigDay && weddingDay && !theirs ? weddingDay : row.date)?.slice(0, 10);
      if (!date) return [];
      const photo = photos.get(row.id)?.[0];
      const moment: HomeMoment = {
        // One that is a task on the board has the task's id, so nothing stands on Home twice.
        id: row.taskId ?? row.id, title: row.title, date, done: row.done || (shown.passedIsDone && date < today), bigDay: row.bigDay,
        photo: photo ? { large: ownerPhotoUrl(photo, "large"), small: ownerPhotoUrl(photo, "small"), width: photo.width, height: photo.height } : null,
      };
      return [{ moment, order }];
    })
    .sort((a, b) => a.moment.date.localeCompare(b.moment.date) || a.order - b.order)
    .map(({ moment }) => moment);
}

/** The same for the page. The demo has no Timeline to read. */
export async function homeMoments(ask: HomeMomentsAsk): Promise<readonly HomeMoment[]> {
  if (isDemoMode()) return [];
  const [{ db: database }, { photosForPlan }] = await Promise.all([import("./db/timeline-client"), import("./date-photos")]);
  return homeMomentsWith({ database, photosForPlan }, ask);
}
