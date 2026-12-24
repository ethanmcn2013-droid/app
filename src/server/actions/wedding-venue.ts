"use server";

import { isDemoMode } from "@/lib/access-mode";
import { NotClean } from "@/lib/venue-console/clean";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { answerRoomWith, chooseRoomWith, sendCountWith, type VenueRoomChoice } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import { GuestListError } from "@/server/wedding/guests";
import { runWeddingWrite, type WeddingTx, type WeddingWriteResult } from "@/server/wedding/write-guard";

/**
 * The three things a couple can tell the venue that gave them their plan. Each
 * is proved to be their own wedding by the same guard as every other save, and
 * each happens only when they press a button that says what will be sent.
 */
const CHANGED = "Your venue has just changed this. Open the page again to see the latest.";
async function tell<T>(projectId: string, write: (tx: WeddingTx, workspaceId: string) => Promise<T | null>): Promise<WeddingWriteResult<T>> {
  if (isDemoMode() || !consoleOpen()) return { ok: false, reason: "unavailable", message: "That can’t be sent just now." };
  let actor: string;
  try { actor = await getCurrentUser(); } catch { return { ok: false, reason: "unavailable", message: "Sign in again to carry on." }; }
  return runWeddingWrite(db, actor, projectId, async (workspaceId, tx) => {
    try {
      const done = await write(tx, workspaceId);
      if (done === null) throw new GuestListError("invalid", CHANGED);
      return done;
    } catch (error) {
      if (error instanceof NotClean) throw new GuestListError("invalid", "Enter a number from 1 to 2,000.");
      throw error;
    }
  });
}
const text = (v: unknown) => (typeof v === "string" ? v : "");

export async function chooseVenueRoomAction(projectId: string, seen: { id: string; version: number }): Promise<WeddingWriteResult<VenueRoomChoice>> {
  return tell(projectId, (tx, ws) => chooseRoomWith(tx, ws, { id: text(seen?.id), version: Number(seen?.version) }));
}
export async function answerVenueRoomAction(projectId: string, yes: boolean, seen: { id: string; version: number }): Promise<WeddingWriteResult<VenueRoomChoice | "kept">> {
  return tell(projectId, (tx, ws) => answerRoomWith(tx, ws, yes === true, { id: text(seen?.id), version: Number(seen?.version) }));
}
export async function sendFinalNumberAction(projectId: string, n: number): Promise<WeddingWriteResult<{ n: number; on: string }>> {
  return tell(projectId, (tx, ws) => sendCountWith(tx, ws, n));
}
