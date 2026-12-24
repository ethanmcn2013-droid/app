import "server-only";

/**
 * The wedding an address names, for every signed-in page.
 *
 * `/{wedding}/{page}` says where to look and nothing more. This finds it among
 * the reader's own projects, then runs the membership check every route runs
 * (`route-authz.ts`). Missing, forbidden, deleted and mistyped are one answer,
 * null, so a page can't tell them apart either. The last wedding chosen is
 * never used in place of the one in the address.
 */

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { isDemoMode } from "@/lib/access-mode";
import type { UserId } from "@/lib/data";
import { queryString, type AddressQuery } from "@/lib/projects/old-addresses";
import type { ProjectId } from "@/lib/projects/project-ref";
import { chooseWedding, parseWeddingSegment, weddingSegment, weddingUrl } from "@/lib/projects/wedding-address";
import { demoMemberWorkspaces, listMyWorkspacesForUser } from "@/server/projects/member-workspaces";
import { resolveProjectForRouteWithActor, routeActor, type RouteProjectDecision } from "@/server/projects/route-authz";

/** A wedding the reader may open, proved for this request. Archived ones open read-only. */
export type OpenWedding = Extract<RouteProjectDecision, { kind: "ready" | "archived" }> & Readonly<{ actorUserId: UserId }>;

export type WeddingParams<More = unknown> = Promise<{ wedding: string } & More>;
export type PageQuery = Promise<AddressQuery>;
export type WeddingPageProps<More = unknown> = Readonly<{ params: WeddingParams<More>; searchParams: PageQuery }>;

/** Shared by the layout, the page and the overlay of one render, and gone after it. */
export const findWedding = cache(async (segment: string): Promise<OpenWedding | null> => {
  const asked = parseWeddingSegment(segment);
  if (!asked) return null;
  const own = isDemoMode() ? demoMemberWorkspaces() : await listMyWorkspacesForUser(await routeActor());
  const found = chooseWedding(asked, own);
  return found ? proveWedding(found.id) : null;
});

async function proveWedding(id: string): Promise<OpenWedding | null> {
  const { actorUserId, decision } = await resolveProjectForRouteWithActor(id);
  return decision.kind === "ready" || decision.kind === "archived" ? { ...decision, actorUserId } : null;
}

/**
 * The first line of every page under a wedding. Null is the one neutral
 * refusal, and the page shows `ProjectUnavailable`.
 *
 * `page` is the page's own path, such as `/tasks/list`. A full ID, or a name
 * that has changed, forwards to the address with the current name.
 */
export async function openWedding({ page, params, searchParams }: WeddingPageProps & { page: string }): Promise<OpenWedding | null> {
  const { wedding: segment } = await params;
  const asked = parseWeddingSegment(segment);
  if (!asked) notFound();
  const wedding = await findWedding(segment);
  if (!wedding) return null;
  const current = weddingSegment(wedding.project);
  if (segment !== current && (asked.kind === "id" || (await isPageLoad()))) {
    redirect(weddingUrl(current, page) + queryString(await searchParams));
  }
  return wedding;
}

/**
 * Only a page load may bring a changed name up to date. A new first part draws
 * everything under it again, so doing it on a refresh or after an action would
 * throw away a half-typed form.
 */
async function isPageLoad(): Promise<boolean> {
  return ((await headers()).get("accept") ?? "").includes("text/html");
}

/**
 * Where an address that names a project by its ID goes. One the reader can't
 * open keeps its ID, and the page there says it isn't available, the same as
 * for an ID nobody has.
 */
export async function namedAddress(id: ProjectId, page: string): Promise<string> {
  return weddingUrl((await proveWedding(id))?.project ?? { id }, page);
}
