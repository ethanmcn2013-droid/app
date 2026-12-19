import type { Guest, Household, HouseholdMeta } from "@/lib/wedding/guests";

/**
 * Wedding tools: one save path for the guest list (19 Dec 2026).
 *
 * The Guests screen changes its list in place and keeps an Undo for every
 * change. Rather than teach each control its own server call, the screen
 * hands the list before and after a change to `diffGuestLists`, which says
 * exactly what moved as a short list of operations. Undo is the same diff
 * run the other way, so a saved change and its Undo travel the same road.
 *
 * Ids are made on the device (`wh-` and `wg-` plus a random UUID) so a new
 * household can be changed again, or undone, before the first save returns.
 * The server checks their shape and that every id belongs to the Project.
 */

export type SyncMeta = Pick<HouseholdMeta, "lookingAfter" | "lastReminder" | "replyVia">;
export type SyncHousehold = Household & Readonly<{ sync?: SyncMeta }>;

export type HouseholdFields = Readonly<{
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  groupLabel: string | null;
  invitedTo: Household["invitedTo"];
  invitation: Household["invitation"];
  notes: string | null;
  lookingAfter: string | null;
  lastReminder: string | null;
  replyVia: string | null;
}>;

export type GuestFields = Readonly<{
  firstName: string | null;
  lastName: string | null;
  rsvp: Guest["rsvp"];
  meal: Guest["meal"];
  dietary: string | null;
  isChild: boolean;
  plusOneOf: string | null;
  sortOrder: number;
}>;

export type GuestOp =
  | Readonly<{ kind: "addHousehold"; id: string; fields: HouseholdFields; guests: readonly (GuestFields & { id: string })[] }>
  | Readonly<{ kind: "updateHousehold"; id: string; patch: Partial<HouseholdFields> }>
  | Readonly<{ kind: "deleteHousehold"; id: string }>
  | Readonly<{ kind: "addGuest"; id: string; householdId: string; fields: GuestFields }>
  | Readonly<{ kind: "updateGuest"; id: string; patch: Partial<GuestFields> }>
  | Readonly<{ kind: "deleteGuest"; id: string }>;

export const SYNC_ID = /^w[hg]-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export const MAX_SYNC_OPS = 400;

export const newHouseholdId = (): string => `wh-${crypto.randomUUID()}`;
export const newGuestId = (): string => `wg-${crypto.randomUUID()}`;

export function householdFields(h: SyncHousehold): HouseholdFields {
  return {
    name: h.name, email: h.email, phone: h.phone, address: h.address, groupLabel: h.groupLabel,
    invitedTo: h.invitedTo, invitation: h.invitation, notes: h.notes,
    lookingAfter: h.sync?.lookingAfter ?? null, lastReminder: h.sync?.lastReminder ?? null, replyVia: h.sync?.replyVia ?? null,
  };
}

export function guestFields(g: Guest, sortOrder: number): GuestFields {
  return {
    firstName: g.firstName, lastName: g.lastName, rsvp: g.rsvp, meal: g.meal, dietary: g.dietary,
    isChild: g.isChild, plusOneOf: g.plusOneOf, sortOrder,
  };
}

function changed<T extends Record<string, unknown>>(before: T, after: T): Partial<T> | null {
  const out: Partial<T> = {};
  let any = false;
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (before[key] !== after[key]) { out[key] = after[key]; any = true; }
  }
  return any ? out : null;
}

/** Everything that differs between two versions of the list, households first. */
export function diffGuestLists(before: readonly SyncHousehold[], after: readonly SyncHousehold[]): GuestOp[] {
  const ops: GuestOp[] = [];
  const was = new Map(before.map((h) => [h.id, h]));
  const now = new Map(after.map((h) => [h.id, h]));
  for (const h of before) if (!now.has(h.id)) ops.push({ kind: "deleteHousehold", id: h.id });
  for (const h of after) {
    const old = was.get(h.id);
    if (!old) {
      ops.push({ kind: "addHousehold", id: h.id, fields: householdFields(h), guests: h.guests.map((g, i) => ({ id: g.id, ...guestFields(g, i) })) });
      continue;
    }
    if (old === h) continue;
    const patch = changed(householdFields(old), householdFields(h));
    if (patch) ops.push({ kind: "updateHousehold", id: h.id, patch });
    const oldGuests = new Map(old.guests.map((g, i) => [g.id, guestFields(g, i)]));
    const newIds = new Set(h.guests.map((g) => g.id));
    for (const g of old.guests) if (!newIds.has(g.id)) ops.push({ kind: "deleteGuest", id: g.id });
    h.guests.forEach((g, i) => {
      const fields = guestFields(g, i);
      const prior = oldGuests.get(g.id);
      if (!prior) { ops.push({ kind: "addGuest", id: g.id, householdId: h.id, fields }); return; }
      const guestPatch = changed(prior, fields);
      if (guestPatch) ops.push({ kind: "updateGuest", id: g.id, patch: guestPatch });
    });
  }
  return ops;
}
