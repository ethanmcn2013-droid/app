import "server-only";

import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, inArray, isNull, ne, or, sql } from "drizzle-orm";
import {
  calendarDateInTimeZone,
  generateAudienceToken,
  hashAudienceToken,
  hashesEqual,
  isAudienceTokenShape,
} from "@/modules/timeline/lib/audience-timeline";
import { keyRingFromEnv, open, seal, SecretBoxError } from "@/server/crypto/secret-box";
import { opLog } from "@/server/operational-log";
import type { db } from "./db/timeline-client";
import { audienceShares, timelineShareLinks } from "./db/timeline-schema";
import { liveShareSchemaAvailable, withLiveShareSchema } from "./live-share-schema";

/**
 * Share links: making them, and keeping a sealed copy the owner can copy
 * again. Guests always resolve by hash, so a lost key or a missing table only
 * means a link is shown once, as it always was. It never breaks a page.
 *
 * A raw token leaves this file only as a return value. It is never logged and
 * never stored unsealed.
 */

/** The database, or a transaction on it. */
export type ShareExecutor = Pick<typeof db, "select" | "insert" | "update" | "delete" | "run">;

/** Binds a sealed link to its own share, so it cannot be opened as another. */
export function shareLinkContext(shareId: string): string {
  return `timeline_share_link:${shareId}`;
}

/** Whether this server has a key that can seal a copy. */
export function shareLinkKeyAvailable(): boolean {
  try {
    keyRingFromEnv();
    return true;
  } catch {
    return false;
  }
}

/** Whether a link can be copied again after it is made. */
export async function shareLinksCanBeCopied(executor: Pick<ShareExecutor, "run">): Promise<boolean> {
  return shareLinkKeyAvailable() && (await liveShareSchemaAvailable(executor));
}

/** The page's links that work right now, newest first. */
export async function workingShares(executor: Pick<ShareExecutor, "select">, publicationId: string, now: Date) {
  return executor
    .select({ id: audienceShares.id, tokenHash: audienceShares.tokenHash, expiresAt: audienceShares.expiresAt })
    .from(audienceShares)
    .where(
      and(
        eq(audienceShares.publicationId, publicationId),
        eq(audienceShares.state, "active"),
        or(isNull(audienceShares.expiresAt), gt(audienceShares.expiresAt, now)),
      ),
    )
    .orderBy(desc(audienceShares.version));
}

/** The last whole day a link works. It is stored as the midnight that ends it. */
export function linkEndDay(expiresAt: Date | null | undefined, timezone: string): string | null {
  return expiresAt ? calendarDateInTimeZone(new Date(expiresAt.getTime() - 1), timezone) : null;
}

/**
 * Followers belong to the link they followed from, and only a working link is
 * ever written to. So a replaced link hands its followers to the new one.
 * Someone who followed through two links keeps one place: the confirmed one.
 */
async function carryFollowers(
  tx: ShareExecutor,
  publicationId: string,
  fromHashes: readonly string[],
  toHash: string,
): Promise<void> {
  if (fromHashes.length === 0) return;
  const { rows } = await tx.run(
    sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'timeline_guest_subscriptions'`,
  );
  if (rows.length === 0) return;
  const hashes = sql.join(fromHashes.map((hash) => sql`${hash}`), sql`, `);
  for (const state of ["confirmed", "pending", "unsubscribed"]) {
    await tx.run(sql`
      UPDATE OR IGNORE timeline_guest_subscriptions SET share_token_hash = ${toHash}
      WHERE publication_id = ${publicationId} AND state = ${state} AND share_token_hash IN (${hashes})
    `);
  }
}

/** A link that has stopped has no use for its copy. */
export async function forgetStoppedLinks(tx: ShareExecutor, publicationId: string): Promise<void> {
  if (!(await liveShareSchemaAvailable(tx))) return;
  const stopped = await tx
    .select({ id: audienceShares.id })
    .from(audienceShares)
    .where(and(eq(audienceShares.publicationId, publicationId), ne(audienceShares.state, "active")));
  if (stopped.length === 0) return;
  await tx.delete(timelineShareLinks).where(inArray(timelineShareLinks.shareId, stopped.map((share) => share.id)));
}

export type MintedShare = Readonly<{ shareId: string; rawToken: string; canCopyAgain: boolean }>;

/**
 * Make a link, inside the caller's transaction.
 *
 * `replace`: every current link stops and its followers move to the new one.
 * Without it the new link is an extra, and older ones keep working.
 */
export async function mintShare(
  tx: ShareExecutor,
  input: Readonly<{
    publicationId: string;
    expiresAt: Date | null;
    now: Date;
    replace: boolean;
    /** Links switched off with the page at this moment: their followers come back with it. */
    returningSince?: Date | null;
  }>,
): Promise<MintedShare> {
  const { publicationId, expiresAt, now, replace, returningSince } = input;
  const shares = await tx
    .select({
      id: audienceShares.id,
      tokenHash: audienceShares.tokenHash,
      state: audienceShares.state,
      version: audienceShares.version,
      revokedAt: audienceShares.revokedAt,
    })
    .from(audienceShares)
    .where(eq(audienceShares.publicationId, publicationId));
  const shareId = randomUUID();
  const rawToken = generateAudienceToken();
  const tokenHash = hashAudienceToken(rawToken);

  const replaced = replace ? shares.filter((share) => share.state === "active") : [];
  if (replaced.length > 0) {
    const ids = replaced.map((share) => share.id);
    await tx
      .update(audienceShares)
      .set({ state: "rotated", rotatedAt: now })
      .where(and(eq(audienceShares.publicationId, publicationId), inArray(audienceShares.id, ids)));
  }
  await tx.insert(audienceShares).values({
    id: shareId,
    publicationId,
    tokenHash,
    state: "active",
    version: Math.max(0, ...shares.map((share) => share.version)) + 1,
    expiresAt,
    createdAt: now,
  });
  const returning = returningSince
    ? shares.filter((share) => share.state === "revoked" && share.revokedAt?.getTime() === returningSince.getTime())
    : [];
  await carryFollowers(tx, publicationId, [...replaced, ...returning].map((share) => share.tokenHash), tokenHash);

  await forgetStoppedLinks(tx, publicationId);

  const sealedToken = (await liveShareSchemaAvailable(tx)) ? sealOrNull(rawToken, shareId) : null;
  if (sealedToken) await tx.insert(timelineShareLinks).values({ shareId, sealedToken, createdAt: now });
  return { shareId, rawToken, canCopyAgain: sealedToken !== null };
}

const reasonOf = (error: unknown) => (error instanceof SecretBoxError ? error.reason : "unknown");

/** Null without a usable key: the link still works, and is shown once. */
function sealOrNull(rawToken: string, shareId: string): string | null {
  try {
    return seal(rawToken, shareLinkContext(shareId));
  } catch (error) {
    opLog("warn", "timeline-share-link", "link made without a copy", { reason: reasonOf(error) });
    return null;
  }
}

export type OpenedShareLink =
  | Readonly<{ status: "link"; rawToken: string }>
  /** Links work, but none has a copy that opens: made before copies were kept, or sealed with a lost key. */
  | Readonly<{ status: "no-copy" }>
  | Readonly<{ status: "no-link" }>
  /** Before the migration, or without a key: a link can only be shown when it is made. */
  | Readonly<{ status: "unavailable" }>;

/** The newest working link with a copy that opens. The caller must have proved the owner. */
export async function openShareLink(
  executor: ShareExecutor,
  publicationId: string,
  now = new Date(),
): Promise<OpenedShareLink> {
  const shares = await workingShares(executor, publicationId, now);
  if (shares.length === 0) return { status: "no-link" };
  if (!shareLinkKeyAvailable()) return { status: "unavailable" };
  const copies = await withLiveShareSchema(
    async () =>
      await executor
        .select({ shareId: timelineShareLinks.shareId, sealedToken: timelineShareLinks.sealedToken })
        .from(timelineShareLinks)
        .where(inArray(timelineShareLinks.shareId, shares.map((share) => share.id))),
    executor,
  );
  if (copies.status === "unavailable") return copies;
  for (const share of shares) {
    const copy = copies.value.find((row) => row.shareId === share.id);
    if (!copy) continue;
    try {
      const rawToken = open(copy.sealedToken, shareLinkContext(share.id));
      if (isAudienceTokenShape(rawToken) && hashesEqual(hashAudienceToken(rawToken), share.tokenHash)) {
        return { status: "link", rawToken };
      }
    } catch (error) {
      opLog("warn", "timeline-share-link", "a kept link did not open", { reason: reasonOf(error) });
    }
  }
  return { status: "no-copy" };
}
