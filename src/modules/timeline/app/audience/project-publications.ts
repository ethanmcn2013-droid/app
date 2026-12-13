/**
 * Which publications belong to a project, and which one is its page, decided
 * in one place.
 *
 * The plan page, Preview, the shared-timelines manager and the server that
 * writes to the shared page all ask this. They must mean the same page, or a
 * date saved on the Timeline would update one the owner is not looking at.
 *
 * Structural types, not the server type: keeping this free of `server-only`
 * imports means every surface can share the selection without dragging a
 * server module behind it.
 */

export type ProjectScopedPublication = Readonly<{
  projectSlug: string | null;
  lastUpdatedAt: Date;
  createdAt?: Date;
  state?: "draft" | "published" | "unpublished";
  items: ReadonlyArray<Readonly<{ sourceRelation: string }>>;
}>;

const PLAN_PREFIX = "plan:";

/** What a new page stores as its source, so it names its plan outright. */
export function planPageSource(projectSlug: string): string {
  return `${PLAN_PREFIX}${projectSlug}`;
}

/**
 * The plan a publication belongs to. Older pages do not say, so they are
 * claimed by the plan whose dates they copied; null when none of those dates
 * is on a plan any more.
 */
export function publicationProjectSlug(
  sourceObjectId: string | null,
  sourceRelations: readonly string[],
  planOfNode: ReadonlyMap<string, string>,
): string | null {
  if (sourceObjectId?.startsWith(PLAN_PREFIX)) return sourceObjectId.slice(PLAN_PREFIX.length) || null;
  for (const nodeId of sourceRelations) {
    const slug = planOfNode.get(nodeId);
    if (slug) return slug;
  }
  return null;
}

export function publicationsForProject<T extends ProjectScopedPublication>(
  publications: readonly T[],
  projectSlug: string,
  projectSourceIds: ReadonlySet<string>,
): T[] {
  return publications.filter(
    (publication) =>
      publication.projectSlug === projectSlug ||
      // Publications minted before publications carried a project slug. They
      // are claimed by the project whose milestones they copied.
      (publication.projectSlug === null &&
        publication.items.some((item) =>
          projectSourceIds.has(item.sourceRelation),
        )),
  );
}

/**
 * A plan's page: its newest publication. A draft that was never shared does
 * not stand in front of a page guests already have.
 */
export function currentPublication<
  T extends Pick<ProjectScopedPublication, "createdAt" | "lastUpdatedAt" | "state">,
>(publications: readonly T[]): T | undefined {
  const live = publications.some((publication) => publication.state === "published");
  const made = (publication: T) => (publication.createdAt ?? publication.lastUpdatedAt).getTime();
  return publications
    .filter((publication) => !live || publication.state !== "draft")
    .sort(
      (left, right) =>
        made(right) - made(left) || right.lastUpdatedAt.getTime() - left.lastUpdatedAt.getTime(),
    )[0];
}

/** The project's page, or undefined when it has none. */
export function latestPublicationForProject<T extends ProjectScopedPublication>(
  publications: readonly T[],
  projectSlug: string,
  projectSourceIds: ReadonlySet<string>,
): T | undefined {
  return currentPublication(publicationsForProject(publications, projectSlug, projectSourceIds));
}
