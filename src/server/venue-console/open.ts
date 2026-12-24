import "server-only";
import { and, eq, isNull, ne, or } from "drizzle-orm";
import { organisationMembers } from "@/server/db/schema";
import { irishDay } from "@/lib/venue-console/days";
import type { VenueState } from "@/lib/venue-console/types";
import type { Seat, VenueDb } from "./access";
import { noticeStarts } from "./plans";
import { readVenue } from "./snapshot";

/** Opening the console: notices plans couples have started since, notes the day, then reads the venue. */
export async function openVenue(db: VenueDb, seat: Seat, now = Date.now()): Promise<VenueState> {
  const today = irishDay(now), { organisation, member } = seat;
  await Promise.all([
    noticeStarts(db, organisation),
    member.lastSeenOn === today ? null : db.update(organisationMembers).set({ lastSeenOn: today })
      .where(and(eq(organisationMembers.organisationId, organisation.id), eq(organisationMembers.id, member.id), or(isNull(organisationMembers.lastSeenOn), ne(organisationMembers.lastSeenOn, today)))),
  ]);
  return readVenue(db, seat, now);
}
