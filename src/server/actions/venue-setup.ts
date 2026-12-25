"use server";
import { APP_ORIGIN } from "@/lib/product-urls";
import { NotClean, whole, words } from "@/lib/venue-console/clean";
import { irishDay, plus } from "@/lib/venue-console/days";
import { weddingName } from "@/lib/projects/wedding-address";
import type { VenueState } from "@/lib/venue-console/types";
import { getCurrentUserOrNull } from "@/server/auth";
import { db } from "@/server/db";
import { opLog } from "@/server/operational-log";
import { VenueRefusal } from "@/server/venue-console/access";
import { openVenue } from "@/server/venue-console/open";
import { maySetUpVenues } from "@/server/venue-console/operator";
import { provisionVenue, VenueExists } from "@/server/venue-console/provision";
import { fillTestVenue } from "@/server/venue-console/sample-season";
import { consoleOpen, venueSeat } from "@/server/venue-console/session";

export type SetUp = { name: string; owner: string; allowance: number; kind: "test" | "pilot" | "standard"; again?: boolean };
/** Sets up a venue for a year and gives the owner's link, once. A name already set up is refused until they say it is the same venue. */
export async function setUpVenueAction(input: SetUp): Promise<{ ok: true; link: string; again: boolean } | { ok: false; message: string; exists?: boolean }> {
  if (!consoleOpen() || !(await maySetUpVenues(await getCurrentUserOrNull()))) return { ok: false, message: "You can’t set up a venue." };
  try {
    const name = words(input?.name, 160, 2), now = Date.now();
    const made = await provisionVenue(db, {
      name, slug: weddingName(name), owner: String(input.owner ?? ""), allowance: whole(input.allowance, 1, 10_000),
      kind: input.kind === "standard" ? "standard" : "pilot", environment: input.kind === "test" ? "internal_test" : "production", endsOn: plus(irishDay(now), 365), again: input.again === true,
    }, now);
    return { ok: true, again: made.again, link: `${process.env.NODE_ENV === "production" ? APP_ORIGIN : ""}${made.path}` };
  } catch (error) {
    if (error instanceof NotClean) return { ok: false, message: "Check the name, the email and the number of plans." };
    if (error instanceof VenueExists) return error.same
      ? { ok: false, exists: true, message: "A venue with this name is already set up. If this is a different business, add its town to the name. If it is the same one, you can make a new owner’s link. Its plans and kind stay as they are." }
      : { ok: false, message: "Another venue’s name is too close to this one. Add the town to tell them apart." };
    opLog("error", "venue_console", "Set-up failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return { ok: false, message: "That did not save. Nothing was changed. Try again." };
  }
}

export type FilledVenue = { ok: true; venue: VenueState } | { ok: false; message: string };
/** Fills the caller's own test venue with a sample season, once. It takes nothing from the browser: `fillTestVenue` proves the venue, the role and that it is empty. */
export async function fillTestVenueAction(): Promise<FilledVenue> {
  if (!consoleOpen()) return { ok: false, message: "You can’t fill this venue." };
  const userId = await getCurrentUserOrNull();
  try { await fillTestVenue(db, { userId, operator: await maySetUpVenues(userId) }); } catch (error) {
    if (error instanceof VenueRefusal) return { ok: false, message: error.message };
    opLog("error", "venue_console", "Filling a test venue failed", { failureKind: error instanceof Error ? error.name : "unknown" });
    return { ok: false, message: "That did not save. Nothing was changed. Try again." };
  }
  return { ok: true, venue: await openVenue(db, (await venueSeat()).seat!) };
}
