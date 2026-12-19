import { eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/server/db/schema";
import { weddingTables } from "@/server/db/schema";
import { WEDDING_GUESTS_APP_PATH, WEDDING_MONEY_APP_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";
import { formatMoney, type WeddingCurrency } from "@/lib/wedding/settings";
import type { Household } from "@/lib/wedding/guests";
import { readGuestListWith, readWeddingProjectWith } from "@/server/wedding/guests";
import { readUpcomingPaymentsWith } from "@/server/wedding/money";
import { readSeatingWith } from "@/server/wedding/seating";
import { readWeddingSettingsWith } from "@/server/wedding/settings";

/**
 * Wedding tools: the one small wedding card on Home (19 Dec 2026). A
 * countdown and at most three next steps, in the order they matter: a
 * payment coming due, replies to chase, invitations to send, guests still to
 * seat. Home stays Home; this is a card on it, never a wedding-first page.
 */

type Executor = Pick<LibSQLDatabase<typeof schema>, "select" | "insert" | "update" | "delete">;

export type HomeWeddingStep = Readonly<{ text: string; href: string }>;
export type HomeWedding = Readonly<{ projectId: string; projectName: string; date: string | null; daysToGo: number | null; steps: readonly HomeWeddingStep[] }>;

const DAY = 86_400_000;
const shortDate = (iso: string) => new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(" ", "\u00a0");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function daysBetween(today: string, date: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
}

/** The steps from a guest list, a payment and a plan. Pure, so the sample and the real card agree. */
export function weddingSteps(input: Readonly<{
  workspaceId: string;
  today: string;
  households: readonly Household[];
  payment: Readonly<{ label: string; cost: string; amountCents: number; due: string }> | null;
  currency: WeddingCurrency;
  seated: ReadonlySet<string> | null;
}>): HomeWeddingStep[] {
  const q = `?workspaceId=${encodeURIComponent(input.workspaceId)}`;
  const steps: HomeWeddingStep[] = [];
  if (input.payment) {
    const days = daysBetween(input.today, input.payment.due);
    const when = days < 0 ? `was due ${shortDate(input.payment.due)}` : days === 0 ? "is due today" : `is due ${shortDate(input.payment.due)}`;
    steps.push({ text: `${formatMoney(input.currency)(input.payment.amountCents / 100)} for ${input.payment.cost} ${when}`, href: `${WEDDING_MONEY_APP_PATH}${q}` });
  }
  const invited = input.households.filter((h) => h.invitation === "sent" || h.guests.some((g) => g.rsvp !== "awaiting"));
  const waiting = invited.filter((h) => h.guests.some((g) => g.rsvp === "awaiting"));
  if (waiting.length) steps.push({ text: `${plural(waiting.length, "household", "households")} still to reply`, href: `${WEDDING_GUESTS_APP_PATH}${q}&tab=replies` });
  const notInvited = input.households.length - invited.length;
  if (notInvited > 0) steps.push({ text: `${plural(notInvited, "household", "households")} not invited yet`, href: `${WEDDING_GUESTS_APP_PATH}${q}&tab=replies` });
  if (input.seated) {
    const coming = input.households.filter((h) => h.invitedTo === "day").flatMap((h) => h.guests).filter((g) => g.rsvp === "attending");
    const left = coming.filter((g) => !input.seated!.has(g.id)).length;
    if (left > 0) steps.push({ text: `${plural(left, "guest", "guests")} coming to dinner still ${left === 1 ? "needs" : "need"} a table`, href: `${WEDDING_SEATING_APP_PATH}${q}` });
  }
  return steps.slice(0, 3);
}

export async function readHomeWeddingWith(ex: Executor, workspaceId: string, projectName: string, today: string): Promise<HomeWedding | null> {
  const project = await readWeddingProjectWith(ex, workspaceId);
  if (!project.isWedding) return null;
  const [list, settings, [payment], [anyTable]] = await Promise.all([
    readGuestListWith(ex, workspaceId),
    readWeddingSettingsWith(ex, workspaceId),
    readUpcomingPaymentsWith(ex, [workspaceId], 1),
    ex.select({ id: weddingTables.id }).from(weddingTables).where(eq(weddingTables.workspaceId, workspaceId)).limit(1),
  ]);
  const seated = anyTable ? new Set(Object.values((await readSeatingWith(ex, workspaceId)).at).flat()) : null;
  return {
    projectId: workspaceId,
    projectName,
    date: project.date,
    daysToGo: project.date ? daysBetween(today, project.date) : null,
    steps: weddingSteps({
      workspaceId, today, households: list.households, currency: settings.currency, seated,
      payment: payment?.due ? { label: payment.label, cost: payment.cost, amountCents: payment.amountCents, due: payment.due } : null,
    }),
  };
}
