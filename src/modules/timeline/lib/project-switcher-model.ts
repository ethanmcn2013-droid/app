import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";

export type ProjectSwitcherOption = Readonly<{
  slug: string;
  name: string;
}>;

/**
 * A timeline's page under its wedding. The wedding's own timeline is
 * `/timeline`, so only another one is named. One that belongs to no wedding
 * yet opens under the wedding the reader is in.
 */
export function timelineUrl(
  wedding: WeddingRef | string | null,
  planSlug: string | null = null,
  view?: "share",
): string {
  const page = planSlug ? `/timeline/${encodeURIComponent(planSlug)}` : "/timeline";
  return weddingUrl(wedding, view === "share" ? `${page}?share=open` : page);
}

/** Every timeline the reader runs, on one page. */
export function allTimelinesUrl(wedding: WeddingRef | string | null): string {
  return weddingUrl(wedding, "/timeline?scope=all");
}

/** Links to a wedding's timelines by short name. The first is the wedding's own. */
export function timelineLinks(
  wedding: WeddingRef,
  plans: ReadonlyArray<Readonly<{ slug: string }>>,
): (planSlug: string | null, view?: "share") => string {
  return (planSlug, view) => timelineUrl(wedding, planSlug === plans[0]?.slug ? null : planSlug, view);
}

export function toAuthorizedProjectOptions(
  projects: ReadonlyArray<
    Readonly<{ workspaceSlug: string; slug: string; name: string }>
  >,
  authorizedWorkspaceSlug: string,
): ProjectSwitcherOption[] {
  return projects
    .filter((project) => project.workspaceSlug === authorizedWorkspaceSlug)
    .map((project) => ({ slug: project.slug, name: project.name }));
}
