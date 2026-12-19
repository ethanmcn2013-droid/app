import "server-only";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
import type { db } from "@/server/db";
import { weddingCosts, weddingPayments } from "@/server/db/schema";
import { authorizeStoredProject } from "@/server/actions/project-authz";
import { readWeddingProjectWith } from "@/server/wedding/guests";
import { readWeddingSettingsWith } from "@/server/wedding/settings";
import { calendarPayments, type CalendarPayment } from "@/lib/wedding/calendar-payments";

/**
 * The Calendar's payment entries for one Project (19 Dec 2026).
 *
 * Read-only. Membership is proved first (the `open` capability, as the
 * Calendar itself needs), then the Project must be a wedding. Only then are
 * its unpaid, dated payments read, every select filtered to the proved id. A
 * stranger, a malformed id or a Project that is not a wedding all get an empty
 * list, so the answer never says whether a Project exists.
 */
type Database = typeof db;

export async function readCalendarPaymentsWith(database: Database, actorUserId: string, projectId: string): Promise<CalendarPayment[]> {
  const grant = await authorizeStoredProject({ storedProjectId: projectId, capability: "open", actorUserId, archivePolicy: "defer", executor: database });
  if (!grant.ok) return [];
  const ws = grant.projectId;
  const project = await readWeddingProjectWith(database, ws);
  if (!project.isWedding) return [];
  const [settings, rows] = await Promise.all([
    readWeddingSettingsWith(database, ws),
    database
      .select({ id: weddingPayments.id, costId: weddingPayments.costId, cost: weddingCosts.name, label: weddingPayments.label, amountCents: weddingPayments.amountCents, due: weddingPayments.due, paid: weddingPayments.paid })
      .from(weddingPayments)
      .innerJoin(weddingCosts, and(eq(weddingCosts.id, weddingPayments.costId), eq(weddingCosts.workspaceId, ws)))
      .where(and(eq(weddingPayments.workspaceId, ws), isNull(weddingPayments.paid), isNotNull(weddingPayments.due))),
  ]);
  return calendarPayments(ws, settings.currency, rows.map((row) => ({ ...row, amount: row.amountCents / 100 })));
}
