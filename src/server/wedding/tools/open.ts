import "server-only";

import { createHash } from "node:crypto";
import { pullWeddingToolsAction, saveWeddingToolsAction } from "@/server/actions/wedding-tools";
import { answerVenueRoomAction, chooseVenueRoomAction, sendFinalNumberAction } from "@/server/actions/wedding-venue";
import { db } from "@/server/db";
import { readCoupleVenue } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import type { ToolsDoor } from "@/lib/wedding/tools/door";
import type { ToolsVenue } from "@wedding-tools/host/open.mjs";
import { openWith } from "./save";

/**
 * What a page of Guests, Money or Seating gives the tools: the wedding, and
 * the way to save it. Null when this person may not see it, or it is no
 * wedding. The page has proved the project already, and here it is proved again.
 *
 * `keep` is the name under which their browser keeps what isn't saved yet and
 * what they can undo: another one for each wedding and each person.
 */
export async function openWeddingTools(actorUserId: string, projectId: string): Promise<Readonly<{ keep: string; door: ToolsDoor; venue: ToolsVenue | null }> | null> {
  const [first, venue] = await Promise.all([openWith(db, actorUserId, projectId), consoleOpen() ? venueOf(projectId) : null]);
  return first && {
    keep: createHash("sha256").update(`${actorUserId} ${projectId}`).digest("hex").slice(0, 24),
    door: { first, save: saveWeddingToolsAction.bind(null, projectId), pull: pullWeddingToolsAction.bind(null, projectId) },
    // Somebody who may only look has nothing to say to the venue.
    venue: first.can.edit ? venue : null,
  };
}

/**
 * The venue that gave the couple their plan, and the three things they can
 * tell it (`wedding-tools/core/venue.js`). All three pages bring it along:
 * from any of them Seating opens without asking the server again.
 */
async function venueOf(projectId: string): Promise<ToolsVenue | null> {
  // A venue that can't be read never keeps the couple from their own plan.
  const read = await readCoupleVenue(db, projectId).catch(() => null);
  if (!read) return null;
  const { venue, choices, chosen, changed, asked, sent } = read;
  return {
    venue: { venue, choices, chosen, changed, asked, sent },
    door: { choose: chooseVenueRoomAction.bind(null, projectId), answer: answerVenueRoomAction.bind(null, projectId), send: sendFinalNumberAction.bind(null, projectId) },
  };
}
