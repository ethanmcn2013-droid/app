import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/server/db";
import { workspaceMembers, workspaces } from "@/server/db/schema";
import { getCurrentUser } from "@/server/auth";
import { MY_WORK_APP_PATH } from "@/lib/product-urls";
import { parseProjectId } from "@/lib/projects/project-ref";
import { weddingUrl, type WeddingRef } from "@/lib/projects/wedding-address";

export const dynamic = "force-dynamic";

/**
 * Forward an older suite link. Nothing writes one now: a wedding is in the
 * path (docs/SUITE_URL_AND_NAMING_CONTRACT.md). The URL does not authorize
 * access: membership is proved here before the caller is sent anywhere, and
 * proved again by the destination. This handler writes no cookie at all; see
 * D-028 at the redirect below.
 */
export async function GET(request: NextRequest) {
  const actorUserId = await getCurrentUser();
  const workspaceId = parseProjectId(request.nextUrl.searchParams.get("workspaceId"));
  const planningPeriodId = request.nextUrl.searchParams.get("planningPeriodId");
  const version = request.nextUrl.searchParams.get("contextVersion");
  const response = myTasks(request, null);

  // A period ID has the same shape as a project's.
  if (version !== "2" || !workspaceId || (planningPeriodId !== null && !parseProjectId(planningPeriodId))) {
    return response;
  }

  const membershipPredicate = planningPeriodId
    ? and(
        eq(workspaceMembers.userId, actorUserId),
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaces.planningPeriodId, planningPeriodId),
      )
    : and(
        eq(workspaceMembers.userId, actorUserId),
        eq(workspaceMembers.workspaceId, workspaceId),
      );

  const [membership] = await db
    .select({ id: workspaces.id, name: workspaces.name })
    .from(workspaceMembers)
    .innerJoin(workspaces, eq(workspaces.id, workspaceMembers.workspaceId))
    .where(membershipPredicate)
    .limit(1);
  if (!membership) return response;

  // D-021 writer #1, decided 2026-08-17 (docs/wave/DECISIONS.md D-028).
  //
  // Following a contextual link is NAVIGATION, not selection. This handler used
  // to write the last-active Project cookie, which made someone else's link —
  // a digest email, a shared URL, a cross-product jump — silently rewrite where
  // your next bare entry lands. Glance at a notification about Project B, close
  // the tab, open /app tomorrow, and you are in B. ADR 0001 §4 says only an
  // explicit Project selection may move that preference, and a link you were
  // handed is not a choice you made.
  //
  // So the Project travels in the address instead. The destination resolves it
  // through the resolver's explicit never-substitute branch and reauthorizes it
  // there; the browser's preference is left exactly as the person last set it.
  // Removing the write WITHOUT carrying the id would have been the worse bug —
  // the link would have quietly landed back in the ambient Project, which is
  // the substitution this whole programme exists to remove.
  const authorizedTarget = myTasks(request, membership);
  return authorizedTarget;
}

/** My tasks on that wedding, or at the bare address: the last one chosen. */
function myTasks(request: NextRequest, wedding: WeddingRef | null): NextResponse {
  const response = NextResponse.redirect(new URL(weddingUrl(wedding, MY_WORK_APP_PATH), request.url), 303);
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
