import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { answer, apiSeat } from "@/server/venue-console/session";
import { openVenue } from "@/server/venue-console/open";

export const dynamic = "force-dynamic";

/** Everything the signed-in person may see of their venue. */
export async function GET() {
  const who = await apiSeat({ name: "venue-state", most: 60 });
  return who instanceof NextResponse ? who : answer(await openVenue(db, who.seat));
}
