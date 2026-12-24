import "server-only";

import { WEDDING_BEING_DELETED, type WeddingWriteFailure } from "@/server/wedding/write-guard";
import type { SaveResult } from "@/lib/wedding/tools/door";

/** Why nothing was saved, in the words the tools say it in. */
export type Unsaved = Extract<SaveResult, { ok: false }>;

export const LOOK = "That wasn’t saved. This wedding can only be looked at.";

export function unsaved({ reason, message }: Readonly<{ reason: WeddingWriteFailure; message: string }>): Unsaved {
  if (reason === "unavailable") return { ok: false, why: "away", message: "Not saved yet." };
  if (reason === "not-found") return { ok: false, why: "denied", message: message === WEDDING_BEING_DELETED ? message : LOOK };
  return { ok: false, why: "refused", message };
}
