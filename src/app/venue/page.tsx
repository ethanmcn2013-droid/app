import { notFound, redirect } from "next/navigation";
import { NoVenue, OpenConsole } from "@/components/venue-entry/client";
import { VENUE_SIGN_IN } from "@/lib/venue-console/addresses";
import { db } from "@/server/db";
import { isClerkConfigured } from "@/server/auth";
import { maySetUpVenues } from "@/server/venue-console/operator";
import { openVenue } from "@/server/venue-console/open";
import { fillable } from "@/server/venue-console/sample-season";
import { consoleOpen, venueSeat } from "@/server/venue-console/session";

/** The console. Its pages after this one are in the part of the address after `#`, so nothing in them reaches a log. */
export default async function VenuePage() {
  if (!consoleOpen()) notFound();
  const { userId, seat } = await venueSeat();
  if (!userId) redirect(VENUE_SIGN_IN);
  if (!seat) return <NoVenue clerk={isClerkConfigured()} setUp={await maySetUpVenues(userId)} />;
  const venue = await openVenue(db, seat);
  // Asked only for an empty test venue, so a real one never waits for the answer.
  const mayFill = fillable(seat) && !venue.couples.length && (await maySetUpVenues(userId));
  return <OpenConsole initial={venue} clerk={isClerkConfigured()} mayFill={mayFill} />;
}
