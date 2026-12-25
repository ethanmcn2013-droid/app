import "server-only";

import { createHash } from "node:crypto";
import { answerVenueRoomAction, chooseVenueRoomAction, sendFinalNumberAction } from "@/server/actions/wedding-venue";
import { db } from "@/server/db";
import { maySetWeddingDate } from "@/server/db/sponsored-wedding-date";
import { readCoupleVenue } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import { TOOLS_ADDRESS, type ToolsDoor } from "@/lib/wedding/tools/door";
import { keptMark, markOf } from "./kept-mark";
import type { ToolsHead } from "@/components/app/wedding/tools/ground";
import type { ToolsVenue } from "@wedding-tools/host/open.mjs";
import { headOf } from "./head";
import { openWith } from "./save";

/**
 * What a page of Guests, Money or Seating gives the tools: the wedding, and
 * the way to save it. Null when this person may not see it, or it is no
 * wedding. The page has proved the project already, and here it is proved again.
 *
 * `keep` is the name under which their browser keeps what isn't saved yet and
 * what they can undo: another one for each wedding and each person, and it
 * begins with whose it is (`kept-mark.ts`).
 */
export async function openWeddingTools(actorUserId: string, projectId: string): Promise<Readonly<{ keep: string; door: ToolsDoor; venue: ToolsVenue | null; setDate: boolean; head: ToolsHead }> | null> {
  const [first, venue, person, setDate] = await Promise.all([
    openWith(db, actorUserId, projectId),
    consoleOpen() ? venueOf(projectId) : null,
    keptMark(),
    // Not being able to say never keeps them from their wedding.
    maySetWeddingDate(db, { projectId, actorUserId }).catch(() => false),
  ]);
  if (!first) return null;
  // Somebody who may only look has nothing to say to the venue.
  const theirs = first.can.edit ? venue : null;
  return {
    keep: `${person ?? markOf(actorUserId)}-${createHash("sha256").update(`${actorUserId} ${projectId}`).digest("hex").slice(0, 24)}`,
    door: { first, at: TOOLS_ADDRESS, project: projectId },
    venue: theirs,
    setDate,
    head: headOf(first.W, { venue: theirs?.venue, shut: !first.can.edit }),
  };
}

/**
 * The venue that gave the couple their plan, and the three things they can
 * tell it (`wedding-tools/core/venue.js`). All three pages bring it along:
 * from any of them Seating opens without asking the server again.
 */
async function venueOf(projectId: string) {
  // A venue that can't be read never keeps the couple from their own plan.
  const read = await readCoupleVenue(db, projectId).catch(() => null);
  if (!read) return null;
  const { venue, choices, chosen, changed, asked, sent } = read;
  return {
    venue: { venue, choices, chosen, changed, asked, sent },
    door: { choose: chooseVenueRoomAction.bind(null, projectId), answer: answerVenueRoomAction.bind(null, projectId), send: sendFinalNumberAction.bind(null, projectId) },
  };
}
