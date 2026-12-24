"use server";

import { isDemoMode } from "@/lib/access-mode";
import { NotClean } from "@/lib/venue-console/clean";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { answerRoomWith, chooseRoomWith, readCoupleVenue, sendCountWith, type CoupleVenue, type VenueRoomChoice } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import { GuestListError } from "@/server/wedding/guests";
import { runWeddingWrite, type WeddingTx, type WeddingWriteResult } from "@/server/wedding/write-guard";

/**
 * The three things a couple can tell the venue that gave them their plan. Each
 * is proved to be their own wedding by the same guard as every other save, and
 * each happens only when they press a button that says what will be sent.
 */
const CHANGED = "Your venue has just changed this. Open the page again to see the latest.";
/** `venue` is how it stands now. It comes with a no that a newer room is the reason for, and the tools show it at once. */
type Told<T> = WeddingWriteResult<T> & Readonly<{ venue?: CoupleVenue }>;
type Seen = { id: string; version: number };
async function tell<T>(projectId: string, write: (tx: WeddingTx, workspaceId: string) => Promise<T | null>, seen?: Seen): Promise<Told<T>> {
  if (isDemoMode() || !consoleOpen()) return { ok: false, reason: "unavailable", message: "That can’t be sent just now." };
  let actor: string;
  try { actor = await getCurrentUser(); } catch { return { ok: false, reason: "unavailable", message: "Sign in again to carry on." }; }
  const said = await runWeddingWrite(db, actor, projectId, async (workspaceId, tx) => {
    try {
      const done = await write(tx, workspaceId);
      if (done === null) throw new GuestListError("invalid", CHANGED);
      return done;
    } catch (error) {
      if (error instanceof NotClean) throw new GuestListError("invalid", "Enter a number from 1 to 2,000.");
      throw error;
    }
  });
  // Only a write that was proved to be theirs can end like this, so they may see the room there is instead.
  const venue = !said.ok && said.message === CHANGED && seen ? await readCoupleVenue(db, projectId).catch(() => null) : null;
  if (said.ok || !seen || !venue) return said;
  const offered = [venue.changed, ...venue.choices].some((room) => room?.id === seen.id);
  return { ...said, venue, message: offered ? `${venue.venue} has just changed this room.` : `${venue.venue} doesn’t offer this room any more.` };
}
const text = (v: unknown) => (typeof v === "string" ? v : "");

const room = (seen: unknown): Seen => {
  const { id, version } = (seen ?? {}) as Partial<Seen>;
  return { id: text(id), version: Number(version) };
};

export async function chooseVenueRoomAction(projectId: string, seen: Seen): Promise<Told<VenueRoomChoice>> {
  return tell(projectId, (tx, ws) => chooseRoomWith(tx, ws, room(seen)), room(seen));
}
export async function answerVenueRoomAction(projectId: string, yes: boolean, seen: Seen): Promise<Told<VenueRoomChoice | "kept">> {
  return tell(projectId, (tx, ws) => answerRoomWith(tx, ws, yes === true, room(seen)), room(seen));
}
export async function sendFinalNumberAction(projectId: string, n: number): Promise<WeddingWriteResult<{ n: number; on: string }>> {
  return tell(projectId, (tx, ws) => sendCountWith(tx, ws, n));
}
