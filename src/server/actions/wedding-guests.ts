"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { db } from "@/server/db";
import { getCurrentUser } from "@/server/auth";
import { isDemoMode } from "@/lib/access-mode";
import { runWeddingWrite, type WeddingTx } from "@/server/wedding/write-guard";
import { applyGuestOpsWith } from "@/server/wedding/guest-sync";
import { readWeddingPartnersWith, saveWeddingSettingsWith } from "@/server/wedding/settings";
import type { GuestOp } from "@/lib/wedding/guest-sync";
import type { MoneyOp } from "@/lib/wedding/money-sync";
import { applyMoneyOpsWith } from "@/server/wedding/money";
import { saveSeatingWith } from "@/server/wedding/seating";
import { replyLinkWith, turnOffReplyLinkWith } from "@/server/wedding/tools/links";
import { readCalendarPaymentsWith } from "@/server/wedding/calendar";
import { calendarPayments, type CalendarPayment } from "@/lib/wedding/calendar-payments";
import { MONEY_SAMPLE } from "@/lib/wedding/suite-demo";
import type { SavedPlan, SeatingSaveResult } from "@/lib/wedding/seating";
import type { WeddingSettings, WeddingSettingsPatch } from "@/lib/wedding/settings";
import {
  addGuestWith,
  addHouseholdWith,
  deleteGuestWith,
  deleteHouseholdWith,
  importHouseholdsWith,
  setHouseholdRsvpWith,
  updateGuestWith,
  updateHouseholdWith,
  GuestListError,
  type GuestPatch,
  type HouseholdPatch,
} from "@/server/wedding/guests";
import { groupImport, parseGuestImport, type NewHouseholdInput, type Rsvp } from "@/lib/wedding/guests";

/**
 * Wedding tools: guest list writes (12 Oct 2026).
 *
 * Every action takes the Project id the page rendered and proves it inside
 * the writer transaction through `runWeddingWrite` (ADR 0001 §9, object
 * operation): membership, the `createOrEditTasks` capability, an archived
 * Project refused, a Project being deleted refused, and the Project must be
 * a wedding. Every statement
 * inside also carries the Project id, so an id from another Project matches
 * nothing. Demo and Review touch no database and answer `preview` first.
 */

export type WeddingGuestResult<T = undefined> =
  | Readonly<{ ok: true; value: T }>
  | Readonly<{ ok: false; reason: "preview" | "unavailable" | "invalid" | "not-found" | "limit"; message: string }>;

const PREVIEW = "This is a sample guest list, so changes aren’t saved.";

async function withGuestListWrite<T>(projectId: string, write: (workspaceId: string, actorUserId: string, tx: WeddingTx) => Promise<T>): Promise<WeddingGuestResult<T>> {
  if (isDemoMode()) return { ok: false, reason: "preview", message: PREVIEW };
  let actorUserId: string;
  try {
    actorUserId = await getCurrentUser();
  } catch {
    return { ok: false, reason: "unavailable", message: "That didn’t save. Nothing was changed. Try again." };
  }
  const result = await runWeddingWrite(db, actorUserId, projectId, (ws, tx) => write(ws, actorUserId, tx));
  if (result.ok) {
    try {
      revalidatePath(WEDDING_PAGES, "layout");
    } catch {
      // Outside a request (tests), there is no cache to refresh.
    }
  }
  return result;
}

/** Saves one change from the Guests screen, or its Undo, all or nothing. */
export async function syncGuestListAction(projectId: string, ops: readonly GuestOp[]): Promise<WeddingGuestResult<{ applied: number }>> {
  return withGuestListWrite(projectId, async (ws, actor, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return applyGuestOpsWith(tx, { workspaceId: ws, actorUserId: actor, memberIds: new Set(partners.map((p) => p.id)) }, ops);
  });
}

/** Saves one change on the Money screen, or its Undo, all or nothing. */
export async function syncMoneyAction(projectId: string, ops: readonly MoneyOp[]): Promise<WeddingGuestResult<{ applied: number }>> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return applyMoneyOpsWith(tx, { workspaceId: ws, memberIds: new Set(partners.map((p) => p.id)) }, ops);
  });
}

/** Meal choices, dinner places, the reply-by date, the day's details and the budget. The currency is chosen in Settings. */
export async function saveWeddingSettingsAction(projectId: string, patch: WeddingSettingsPatch): Promise<WeddingGuestResult<WeddingSettings>> {
  return withGuestListWrite(projectId, (ws, _actor, tx) => saveWeddingSettingsWith(tx, ws, patch));
}

export async function addHouseholdAction(projectId: string, input: NewHouseholdInput): Promise<WeddingGuestResult<string>> {
  return withGuestListWrite(projectId, (ws, actor, tx) => addHouseholdWith(tx, ws, actor, input));
}

export async function updateHouseholdAction(projectId: string, householdId: string, patch: HouseholdPatch): Promise<WeddingGuestResult> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await updateHouseholdWith(tx, ws, householdId, patch); return undefined; });
}

export async function deleteHouseholdAction(projectId: string, householdId: string): Promise<WeddingGuestResult> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await deleteHouseholdWith(tx, ws, householdId); return undefined; });
}

export async function setHouseholdRsvpAction(projectId: string, householdId: string, rsvp: Rsvp): Promise<WeddingGuestResult> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await setHouseholdRsvpWith(tx, ws, householdId, rsvp); return undefined; });
}

export async function addGuestAction(
  projectId: string,
  householdId: string,
  input: Readonly<{ firstName?: string | null; lastName?: string | null; isChild?: boolean; plusOneOf?: string | null }>,
): Promise<WeddingGuestResult<string>> {
  return withGuestListWrite(projectId, (ws, _actor, tx) => addGuestWith(tx, ws, householdId, input));
}

export async function updateGuestAction(projectId: string, guestId: string, patch: GuestPatch): Promise<WeddingGuestResult> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await updateGuestWith(tx, ws, guestId, patch); return undefined; });
}

export async function deleteGuestAction(projectId: string, guestId: string): Promise<WeddingGuestResult> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await deleteGuestWith(tx, ws, guestId); return undefined; });
}

/** The server re-reads the pasted text itself; a client's grouping is never trusted. */
export async function importGuestsAction(projectId: string, text: string): Promise<WeddingGuestResult<{ households: number; guests: number }>> {
  if (typeof text !== "string" || text.length > 200_000) {
    return { ok: false, reason: "invalid", message: "That list is too long to read in one go." };
  }
  const groups = groupImport(parseGuestImport(text).rows);
  return withGuestListWrite(projectId, (ws, actor, tx) => importHouseholdsWith(tx, ws, actor, groups));
}

/**
 * Makes a household's reply link and hands its secret back once, for the
 * couple to send. Every older one stops working, also one that the new tools
 * made, and the screen says so.
 */
export async function makeReplyLinkAction(projectId: string, householdId: string): Promise<WeddingGuestResult<{ secret: string }>> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => {
    const link = await replyLinkWith(tx, ws, String(householdId), true);
    if (!link) throw new GuestListError("not-found", "That household isn’t on this list.");
    return { secret: link.secret };
  });
}

/** Turns a household's reply link off. Anyone holding it then sees "This link isn’t working". */
export async function turnOffReplyLinkAction(projectId: string, householdId: string): Promise<WeddingGuestResult<null>> {
  return withGuestListWrite(projectId, async (ws, _actor, tx) => { await turnOffReplyLinkWith(tx, ws, String(householdId)); return null; });
}

/**
 * Saves the whole seating plan, replacing what was there, if it was made
 * from the latest revision. If the other partner saved first, nothing is
 * written and the answer carries the latest plan for the screen to show.
 */
export async function saveSeatingAction(projectId: string, plan: SavedPlan, expectedRevision: number): Promise<SeatingSaveResult> {
  const result = await withGuestListWrite(projectId, async (ws, actor, tx) => {
    const partners = await readWeddingPartnersWith(tx, ws);
    return saveSeatingWith(tx, { workspaceId: ws, memberIds: new Set(partners.map((p) => p.id)), actorUserId: actor }, plan, expectedRevision);
  });
  if (!result.ok) return result;
  if (!result.value.saved) return { ok: false, reason: "stale", message: "Your partner changed the plan. Showing the latest.", latest: result.value.latest };
  return { ok: true, value: { revision: result.value.revision } };
}

/**
 * The Calendar's payment entries: each unpaid payment's due date, read-only,
 * derived from the payments (no table of its own). Demo shows the sample
 * couple's. Anything that cannot be read is no entries, never an error.
 */
export async function loadCalendarPaymentsAction(projectId: string): Promise<readonly CalendarPayment[]> {
  if (isDemoMode()) {
    return calendarPayments("EUR", MONEY_SAMPLE.costs.flatMap((cost) => cost.payments.map((p) => ({ id: p.id, costId: cost.id, cost: cost.name, label: p.label, amount: p.amount, due: p.due, paid: p.paid }))));
  }
  try {
    return await readCalendarPaymentsWith(db, await getCurrentUser(), projectId);
  } catch {
    return [];
  }
}
