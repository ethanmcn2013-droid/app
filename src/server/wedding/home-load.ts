import "server-only";

import { db } from "@/server/db";
import { isDemoMode } from "@/lib/access-mode";
import { REVIEW_SUITE_FIXTURE } from "@/lib/review-suite-fixture";
import { DEMO_GUEST_LIST } from "@/server/wedding/guests-demo";
import { daysBetween, readHomeWeddingWith, weddingSteps, type HomeWedding } from "@/server/wedding/home";

/** The Home wedding card for the open Project: the sample in demo and review, the real wedding otherwise. */
export async function loadHomeWedding(workspaceId: string, projectName: string): Promise<HomeWedding | null> {
  if (isDemoMode()) {
    const today = REVIEW_SUITE_FIXTURE.reviewToday;
    const date = REVIEW_SUITE_FIXTURE.primaryDate.date;
    return {
      projectId: workspaceId, projectName, date, daysToGo: daysBetween(today, date),
      steps: weddingSteps({ wedding: { id: workspaceId, name: projectName }, today, households: DEMO_GUEST_LIST.households, currency: "EUR", seated: null, payment: { label: "Balance", cost: "The Orchard", amountCents: 450_000, due: "2026-08-01" } }),
    };
  }
  return readHomeWeddingWith(db, workspaceId, projectName, new Date().toISOString().slice(0, 10));
}
