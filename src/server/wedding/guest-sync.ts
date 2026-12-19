import "server-only";

import { and, count, eq, inArray } from "drizzle-orm";
import type { db } from "@/server/db";
import { weddingGuests, weddingHouseholds, weddingSeats } from "@/server/db/schema";
import {
  ADDRESS_MAX, DIETARY_MAX, GROUP_MAX, GUEST_LIMIT, HOUSEHOLD_NAME_MAX, INVITED_TO_VALUES, MEAL_VALUES, NAME_MAX, NOTES_MAX, RSVP_VALUES,
  cleanEmail, cleanText,
} from "@/lib/wedding/guests";
import { MAX_SYNC_OPS, SYNC_ID, type GuestFields, type GuestOp, type HouseholdFields } from "@/lib/wedding/guest-sync";
import { GuestListError, newReplyCode } from "@/server/wedding/guests";

/**
 * Applies the Guests screen's operations inside the guarded transaction
 * (19 Dec 2026). Every statement carries the proven Project id. An id made on
 * the device must have the `wh-`/`wg-` UUID shape; an id that belongs to
 * another Project matches nothing and refuses the whole batch, so a batch is
 * all or nothing.
 */

type Executor = Pick<typeof db, "select" | "insert" | "update" | "delete">;

const nowSeconds = () => Math.floor(Date.now() / 1000);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const oneOf = <T extends string>(values: readonly T[], value: unknown, what: string): T => {
  if (typeof value === "string" && (values as readonly string[]).includes(value)) return value as T;
  throw new GuestListError("invalid", `That ${what} isn’t one we know.`);
};

function checkId(id: unknown, prefix: "wh" | "wg"): string {
  if (typeof id !== "string" || !SYNC_ID.test(id) || !id.startsWith(`${prefix}-`)) {
    // Ids that existed before device ids (wh-/wg- plus a server UUID) share the shape; anything else is refused.
    throw new GuestListError("invalid", "That change couldn’t be read.");
  }
  return id;
}

type Context = Readonly<{ workspaceId: string; actorUserId: string; memberIds: ReadonlySet<string> }>;

function cleanHousehold(patch: Partial<HouseholdFields>, ctx: Context) {
  const out: Partial<typeof weddingHouseholds.$inferInsert> = {};
  if (patch.name !== undefined) {
    const name = cleanText(patch.name, HOUSEHOLD_NAME_MAX);
    if (!name) throw new GuestListError("invalid", "A household needs a name.");
    out.name = name;
  }
  if (patch.email !== undefined) {
    const email = cleanEmail(patch.email);
    if (email === "invalid") throw new GuestListError("invalid", "That email address doesn’t look right.");
    out.email = email;
  }
  if (patch.phone !== undefined) out.phone = cleanText(patch.phone, 40);
  if (patch.address !== undefined) out.address = cleanText(patch.address, ADDRESS_MAX);
  if (patch.groupLabel !== undefined) out.groupLabel = cleanText(patch.groupLabel, GROUP_MAX);
  if (patch.notes !== undefined) out.notes = cleanText(patch.notes, NOTES_MAX);
  if (patch.invitedTo !== undefined) out.invitedTo = oneOf(INVITED_TO_VALUES, patch.invitedTo, "invitation");
  if (patch.invitation !== undefined) out.invitation = oneOf(["not_sent", "sent"] as const, patch.invitation, "invitation");
  if (patch.lookingAfter !== undefined) {
    if (patch.lookingAfter !== null && !ctx.memberIds.has(patch.lookingAfter)) throw new GuestListError("invalid", "Only someone planning this wedding can look after a household.");
    out.lookingAfter = patch.lookingAfter;
  }
  if (patch.lastReminder !== undefined) {
    if (patch.lastReminder !== null && !ISO_DATE.test(patch.lastReminder)) throw new GuestListError("invalid", "That date doesn’t look right.");
    out.lastReminder = patch.lastReminder;
  }
  if (patch.replyVia !== undefined) {
    // The couple records replies as themselves; "link" only ever comes back through Undo of a guest's own reply.
    const via = patch.replyVia;
    if (via !== null && via !== "link" && !ctx.memberIds.has(via)) throw new GuestListError("invalid", "That change couldn’t be read.");
    out.replyVia = via === null || via === "link" ? via : ctx.actorUserId;
  }
  return out;
}

function cleanGuest(patch: Partial<GuestFields>) {
  const out: Partial<typeof weddingGuests.$inferInsert> = {};
  if (patch.firstName !== undefined) out.firstName = cleanText(patch.firstName, NAME_MAX);
  if (patch.lastName !== undefined) out.lastName = cleanText(patch.lastName, NAME_MAX);
  if (patch.rsvp !== undefined) out.rsvp = oneOf(RSVP_VALUES, patch.rsvp, "reply");
  if (patch.meal !== undefined) out.meal = oneOf(MEAL_VALUES, patch.meal, "meal");
  if (patch.dietary !== undefined) out.dietary = cleanText(patch.dietary, DIETARY_MAX);
  if (patch.isChild !== undefined) out.isChild = patch.isChild === true;
  if (patch.sortOrder !== undefined) out.sortOrder = Number.isInteger(patch.sortOrder) ? Math.max(0, Math.min(patch.sortOrder, 1000)) : 0;
  return out;
}

async function ownedHousehold(ex: Executor, ctx: Context, id: string): Promise<boolean> {
  const [row] = await ex.select({ id: weddingHouseholds.id }).from(weddingHouseholds)
    .where(and(eq(weddingHouseholds.id, id), eq(weddingHouseholds.workspaceId, ctx.workspaceId))).limit(1);
  return Boolean(row);
}

async function plusOneHost(ex: Executor, ctx: Context, householdId: string, host: string | null | undefined): Promise<string | null> {
  if (!host) return null;
  const [row] = await ex.select({ id: weddingGuests.id }).from(weddingGuests)
    .where(and(eq(weddingGuests.id, host), eq(weddingGuests.householdId, householdId), eq(weddingGuests.workspaceId, ctx.workspaceId))).limit(1);
  if (!row) throw new GuestListError("not-found", "That guest isn’t on this list.");
  return row.id;
}

async function insertGuest(ex: Executor, ctx: Context, householdId: string, id: string, fields: GuestFields, now: number) {
  const clean = cleanGuest(fields);
  const plusOneOf = await plusOneHost(ex, ctx, householdId, fields.plusOneOf);
  if (!clean.firstName && !plusOneOf) throw new GuestListError("invalid", "Add the guest’s first name.");
  await ex.insert(weddingGuests).values({
    id, workspaceId: ctx.workspaceId, householdId,
    firstName: clean.firstName ?? null, lastName: clean.lastName ?? null,
    rsvp: clean.rsvp ?? "awaiting", meal: clean.meal ?? "not_provided", dietary: clean.dietary ?? null,
    isChild: clean.isChild ?? false, plusOneOf, sortOrder: clean.sortOrder ?? 0, createdAt: now, updatedAt: now,
  });
}

export async function applyGuestOpsWith(ex: Executor, ctx: Context, ops: readonly GuestOp[]): Promise<{ applied: number }> {
  if (!Array.isArray(ops) || ops.length === 0) return { applied: 0 };
  if (ops.length > MAX_SYNC_OPS) throw new GuestListError("invalid", "That was too many changes at once.");
  const now = nowSeconds();
  const ws = ctx.workspaceId;
  for (const op of ops) {
    switch (op?.kind) {
      case "addHousehold": {
        const id = checkId(op.id, "wh");
        const fields = cleanHousehold(op.fields, ctx);
        if (!fields.name) throw new GuestListError("invalid", "A household needs a name.");
        if (!Array.isArray(op.guests) || op.guests.length === 0) throw new GuestListError("invalid", "Add at least one guest’s first name.");
        await ex.insert(weddingHouseholds).values({
          id, workspaceId: ws, name: fields.name, email: fields.email ?? null, phone: fields.phone ?? null, address: fields.address ?? null,
          groupLabel: fields.groupLabel ?? null, invitedTo: fields.invitedTo ?? "day", invitation: fields.invitation ?? "not_sent",
          notes: fields.notes ?? null, lookingAfter: fields.lookingAfter ?? null, lastReminder: fields.lastReminder ?? null,
          replyVia: fields.replyVia ?? null, replyCode: newReplyCode(), createdBy: ctx.actorUserId, createdAt: now, updatedAt: now,
        });
        // Named people first, so an unnamed plus-one can point at its host.
        const ordered = [...op.guests].sort((a, b) => Number(Boolean(a.plusOneOf)) - Number(Boolean(b.plusOneOf)));
        for (const guest of ordered) await insertGuest(ex, ctx, id, checkId(guest.id, "wg"), guest, now);
        break;
      }
      case "updateHousehold": {
        const id = checkId(op.id, "wh");
        const set = cleanHousehold(op.patch ?? {}, ctx);
        const done = await ex.update(weddingHouseholds).set({ ...set, updatedAt: now })
          .where(and(eq(weddingHouseholds.id, id), eq(weddingHouseholds.workspaceId, ws))).returning({ id: weddingHouseholds.id });
        if (done.length === 0) throw new GuestListError("not-found", "That household isn’t on this list.");
        break;
      }
      case "deleteHousehold": {
        const id = checkId(op.id, "wh");
        const guests = await ex.select({ id: weddingGuests.id }).from(weddingGuests)
          .where(and(eq(weddingGuests.householdId, id), eq(weddingGuests.workspaceId, ws)));
        const done = await ex.delete(weddingHouseholds)
          .where(and(eq(weddingHouseholds.id, id), eq(weddingHouseholds.workspaceId, ws))).returning({ id: weddingHouseholds.id });
        if (done.length === 0) throw new GuestListError("not-found", "That household isn’t on this list.");
        if (guests.length) await ex.delete(weddingSeats).where(and(inArray(weddingSeats.guestId, guests.map((g) => g.id)), eq(weddingSeats.workspaceId, ws)));
        await ex.delete(weddingGuests).where(and(eq(weddingGuests.householdId, id), eq(weddingGuests.workspaceId, ws)));
        break;
      }
      case "addGuest": {
        const id = checkId(op.id, "wg");
        const household = checkId(op.householdId, "wh");
        if (!(await ownedHousehold(ex, ctx, household))) throw new GuestListError("not-found", "That household isn’t on this list.");
        await insertGuest(ex, ctx, household, id, op.fields, now);
        break;
      }
      case "updateGuest": {
        const id = checkId(op.id, "wg");
        const set = cleanGuest(op.patch ?? {});
        if ("firstName" in set && !set.firstName) {
          const [current] = await ex.select({ plusOneOf: weddingGuests.plusOneOf }).from(weddingGuests)
            .where(and(eq(weddingGuests.id, id), eq(weddingGuests.workspaceId, ws))).limit(1);
          if (current && !current.plusOneOf) throw new GuestListError("invalid", "A guest needs a first name.");
        }
        const done = await ex.update(weddingGuests).set({ ...set, updatedAt: now })
          .where(and(eq(weddingGuests.id, id), eq(weddingGuests.workspaceId, ws))).returning({ id: weddingGuests.id });
        if (done.length === 0) throw new GuestListError("not-found", "That guest isn’t on this list.");
        break;
      }
      case "deleteGuest": {
        const id = checkId(op.id, "wg");
        const done = await ex.delete(weddingGuests)
          .where(and(eq(weddingGuests.id, id), eq(weddingGuests.workspaceId, ws))).returning({ id: weddingGuests.id });
        if (done.length === 0) throw new GuestListError("not-found", "That guest isn’t on this list.");
        await ex.delete(weddingSeats).where(and(eq(weddingSeats.guestId, id), eq(weddingSeats.workspaceId, ws)));
        await ex.update(weddingGuests).set({ plusOneOf: null }).where(and(eq(weddingGuests.plusOneOf, id), eq(weddingGuests.workspaceId, ws)));
        break;
      }
      default:
        throw new GuestListError("invalid", "That change couldn’t be read.");
    }
  }
  const [total] = await ex.select({ n: count() }).from(weddingGuests).where(eq(weddingGuests.workspaceId, ws));
  if (Number(total?.n ?? 0) > GUEST_LIMIT) throw new GuestListError("limit", `A guest list holds up to ${GUEST_LIMIT} people.`);
  return { applied: ops.length };
}
