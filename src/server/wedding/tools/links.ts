import "server-only";

import { and, eq, isNotNull, or } from "drizzle-orm";
import { weddingHouseholds, workspaces } from "@/server/db/schema";
import { keyRingFromEnv, open, seal, SecretBoxError, type KeyRing } from "@/server/crypto/secret-box";
import { opLog } from "@/server/operational-log";
import { assertProjectNotDeleting, ProjectDeletionInProgressError } from "@/server/projects/project-deletion-fence";
import { generateShareSecret, hashShareToken, isShareSecretShape, shareHashesEqual } from "@/server/share-token";
import { GuestListError } from "@/server/wedding/guests";
import { raiseRevisionWith } from "@/server/wedding/revision";
import { provenWrite } from "@/server/wedding/write-guard";
import { APP_ORIGIN } from "@/lib/product-urls";
import { isWeddingWorkspace } from "@/lib/wedding/is-wedding";
import type { ToolsOpened } from "@/lib/wedding/tools/door";
import type { HouseholdRow, LinkColumns } from "./rows";
import type { Reader, ToolsDatabase } from "./stored";
import { unsaved, type Unsaved } from "./unsaved";

/**
 * A household's reply link: made with the household, and there to be copied
 * for as long as it works.
 *
 * The link is a 256-bit secret. A guest is only ever found by its sha256, as
 * with share links (`src/server/share-token.ts`), so reading the database
 * opens nothing. Beside it lies a sealed copy, as the Timeline keeps its links
 * (`src/modules/timeline/server/share-link-box.ts`), so that the couple can
 * send it again. A lost key only means that a link is shown when it is made
 * and never after: it goes on working.
 *
 * A secret leaves this file only inside an address, or as a return value. It
 * is never logged, and never stored unsealed.
 */

type LinkRow = Pick<HouseholdRow, "id" | "workspaceId" | "createdAt" | "invitation" | "lastReminder" | "more"> & LinkColumns;
type NewLink = LinkColumns & Pick<HouseholdRow, "more">;

/** Binds a copy to its own household, so it can't be opened as another's. */
const contextOf = ({ workspaceId, id }: Pick<LinkRow, "workspaceId" | "id">): string => `wedding_reply_link:${workspaceId.length}:${workspaceId}:${id}`;
const reasonOf = (error: unknown): string => (error instanceof SecretBoxError ? error.reason : "unknown");

/** The keys, or null when this server has none that can be used. */
export function keys(): KeyRing | null {
  try {
    return keyRingFromEnv();
  } catch (error) {
    opLog("warn", "wedding-reply-link", "links can’t be kept to be shown again", { reason: reasonOf(error) });
    return null;
  }
}

/** The secret of the link that works now, when a copy of it opens. A copy left behind by an older link is no copy of this one. */
const secretOf = (row: LinkRow, ring: KeyRing): string | null => keptSecret(row.replyTokenHash, row.replyTokenSealed, contextOf(row), ring);
/** The same for any kept link: the run sheet's are kept in the same way (`run-links.ts`). */
export function keptSecret(hash: string | null, sealed: string | null, context: string, ring: KeyRing): string | null {
  if (!hash || !sealed) return null;
  try {
    const secret = open(sealed, context, ring);
    return isShareSecretShape(secret) && shareHashesEqual(hashShareToken(secret), hash) ? secret : null;
  } catch (error) {
    opLog("warn", "wedding-reply-link", "a kept link did not open", { reason: reasonOf(error) });
    return null;
  }
}

const addressOf = (secret: string): string => `${APP_ORIGIN}/reply/${secret}`;
/** What a page is told of a link that was turned off. One that works and can't be shown is left out instead. */
export const OFF = "";
const NOT_THERE = "That household isn’t on this list.";

/**
 * The screens from before never kept the day on which a household was asked.
 * The tools take it for the day its link was made, or else the day it was put
 * on the list (`houseOf` in `rows.ts`). So before the link gets another day,
 * or loses it, that moment is written down as `asked`.
 * `old`: this is all there is in `more`, and the rest is still read as from a
 * household the tools have never written. When they do, it has a day of its own.
 */
function dayKept(row: LinkRow, link: LinkColumns): NewLink {
  const more = row.more === null ? null : (JSON.parse(row.more) as Record<string, unknown>);
  const asked = row.invitation === "sent" || row.lastReminder !== null;
  if (!asked || link.replyLinkAt === row.replyLinkAt || more?.sent || more?.asked) return { ...link, more: row.more };
  return { ...link, more: JSON.stringify({ ...(more ?? { old: true }), asked: row.replyLinkAt ?? row.createdAt }) };
}

/** `beside`: whatever link they have goes on working beside the new one, because somebody may have it already. Otherwise there is only the new one. */
function made(row: LinkRow, ring: KeyRing | null, now: number, beside: boolean): Readonly<{ secret: string; columns: NewLink }> {
  const secret = generateShareSecret();
  return {
    secret,
    columns: dayKept(row, {
      replyTokenHash: hashShareToken(secret), replyTokenSealed: ring ? seal(secret, contextOf(row), ring) : null, replyLinkOffAt: null,
      replyLinkAt: beside ? row.replyLinkAt ?? now : now,
      replyTokenHashBefore: beside ? row.replyTokenHash ?? row.replyTokenHashBefore : null,
    }),
  };
}

/** Nobody gets in with any link of theirs any more, and no new one is made by itself. */
const turnedOff = (row: LinkRow, now: number): NewLink => dayKept(row, { replyTokenHash: null, replyLinkAt: null, replyTokenSealed: null, replyTokenHashBefore: null, replyLinkOffAt: now });

/** Whether this household has no link that can be shown, and should have one. Without a key, one that was sent is left as it is. */
const wants = (row: LinkRow, ring: KeyRing | null): boolean => row.replyLinkOffAt === null && (row.replyTokenHash === null || (ring !== null && secretOf(row, ring) === null));

/** Whether any household still has to get its link. */
export function linksWanted(rows: readonly LinkRow[]): boolean {
  const ring = rows.length ? keys() : null;
  return rows.some((row) => wants(row, ring));
}

/** Every address that works and can be shown, and which are turned off. Nothing is made here, so nothing has to be written. */
export function keptLinks(rows: readonly LinkRow[]): Record<string, string> {
  const ring = rows.length ? keys() : null;
  const links: Record<string, string> = {};
  for (const row of rows) {
    const kept = ring && secretOf(row, ring);
    if (kept) links[row.id] = addressOf(kept);
    else if (row.replyLinkOffAt !== null) links[row.id] = OFF;
  }
  return links;
}

/**
 * A link for every household that has none, unless the couple turned it off.
 * Whoever calls this writes the rows, or the new links open nothing.
 * `links` has every address that can be shown, all of them with a key, and
 * without one those that were made just now, and which are turned off. The rest of the rows are the same objects.
 */
export function withLinks<Row extends LinkRow>(rows: readonly Row[], now: number): Readonly<{ rows: Row[]; links: Record<string, string>; fresh: string[] }> {
  const ring = rows.length ? keys() : null;
  const links: Record<string, string> = {};
  const fresh: string[] = [];
  const out = rows.map((row) => {
    const kept = ring && secretOf(row, ring);
    if (kept) links[row.id] = addressOf(kept);
    else if (row.replyLinkOffAt !== null) links[row.id] = OFF;
    if (kept || !wants(row, ring)) return row;
    const { secret, columns } = made(row, ring, now, true);
    links[row.id] = addressOf(secret);
    fresh.push(row.id);
    return { ...row, ...columns };
  });
  return { rows: out, links, fresh };
}

/**
 * A link for each that never had one, as when a household is new. The others that were there before are not looked at.
 * `links` has the address of every household that wasn't in `was`: one that is back on the list has the link it had, and a page that was opened in between doesn't know it.
 */
export function firstLinks<Row extends LinkRow>(rows: readonly Row[], was: readonly LinkRow[], now: number): Readonly<{ rows: readonly Row[]; links: Record<string, string> }> {
  const had = new Set(was.map((row) => row.id));
  const mine = rows.filter((row) => !had.has(row.id) || (row.replyTokenHash === null && row.replyLinkOffAt === null));
  if (!mine.length) return { rows, links: {} };
  const { rows: linked, links } = withLinks(mine, now);
  const by = new Map(linked.map((row) => [row.id, row]));
  return { rows: rows.map((row) => by.get(row.id) ?? row), links };
}

const nowSeconds = (): number => Math.floor(Date.now() / 1000);
const own = (workspaceId: string, householdId: string) => and(eq(weddingHouseholds.id, householdId), eq(weddingHouseholds.workspaceId, workspaceId));

/**
 * The link of a household the caller has already authorized, for whoever asks
 * for it: the one that works, when its copy opens, and otherwise a new one.
 * `anew`: a new one whatever there is, and every older one stops working.
 */
export async function replyLinkWith(tx: Pick<ToolsDatabase, "select" | "update">, workspaceId: string, householdId: string, anew = false): Promise<Readonly<{ secret: string; replaced: boolean }> | null> {
  const [row] = await tx.select().from(weddingHouseholds).where(own(workspaceId, householdId)).limit(1);
  if (!row) return null;
  const ring = keys();
  const kept = anew || !ring ? null : secretOf(row, ring);
  if (kept) return { secret: kept, replaced: false };
  const { secret, columns } = made(row, ring, nowSeconds(), false);
  await tx.update(weddingHouseholds).set({ ...columns, updatedAt: nowSeconds() }).where(own(workspaceId, householdId));
  return { secret, replaced: row.replyTokenHash !== null || row.replyTokenHashBefore !== null };
}

/** Turns a household's links off, all of them. Anyone holding one then sees the same page as a forged link. No new one is made by itself. */
export async function turnOffReplyLinkWith(tx: Pick<ToolsDatabase, "select" | "update">, workspaceId: string, householdId: string): Promise<void> {
  const [row] = await tx.select().from(weddingHouseholds).where(own(workspaceId, householdId)).limit(1);
  if (!row) return;
  await tx.update(weddingHouseholds).set({ ...turnedOff(row, nowSeconds()), updatedAt: nowSeconds() }).where(own(workspaceId, householdId));
}

export type LinkResult = Readonly<{ ok: true; rev: number; links: Readonly<Record<string, string>>; opened?: ToolsOpened }> | Unsaved;

/**
 * What the tools ask for: a household's link turned off, or a new one. Either
 * way every older one stops working. Like a save it is for those who plan this
 * wedding, and every open page hears of it. The answer has their link, and ""
 * says that it is off, as in every answer that has links.
 */
export async function linkWith(database: Pick<ToolsDatabase, "transaction">, actor: string, projectId: string, householdId: string, to: "off" | "new"): Promise<LinkResult> {
  if (typeof householdId !== "string" || (to !== "off" && to !== "new")) return unsaved({ reason: "invalid", message: NOT_THERE });
  const done = await provenWrite(database, actor, projectId, async (workspaceId, tx) => (await tx.select().from(weddingHouseholds).where(own(workspaceId, householdId)).limit(1))[0], async (workspaceId, tx, row) => {
    if (!row) throw new GuestListError("invalid", NOT_THERE);
    const now = nowSeconds();
    const { secret, columns } = to === "new" ? made(row, keys(), now, false) : { secret: null, columns: turnedOff(row, now) };
    const [rev] = await Promise.all([raiseRevisionWith(tx, workspaceId), tx.update(weddingHouseholds).set({ ...columns, updatedAt: now }).where(own(workspaceId, householdId))]);
    return { rev, links: { [householdId]: secret === null ? OFF : addressOf(secret) } };
  });
  return done.ok ? { ok: true, ...done.value } : unsaved(done);
}

/** What has to be known of a wedding to say whether a link into it still opens. */
export const LINKED = { archivedAt: workspaces.archivedAt, contextType: workspaces.contextType, activeDomain: workspaces.activeDomain, templateId: workspaces.templateId };

/** Not one that is archived or being deleted, or that is no wedding any more. A completed one does: that is only about its tasks. */
export async function opens(database: Reader, { workspaceId, ...project }: Readonly<{ workspaceId: string }> & Pick<typeof workspaces.$inferSelect, keyof typeof LINKED>): Promise<boolean> {
  if (project.archivedAt || !isWeddingWorkspace(project)) return false;
  try {
    await assertProjectNotDeleting(database as never, workspaceId);
    return true;
  } catch (error) {
    // Only the deletion itself is an answer. Anything else is a question that didn't get through, and whoever asks tries again: "gone" makes an open page throw away what somebody has written.
    if (error instanceof ProjectDeletionInProgressError) return false;
    throw error;
  }
}

export type FoundLink = Readonly<{ householdId: string; workspaceId: string }>;

/** Whose link this is, or null. A link that was turned off, a forged one, an archived wedding and one that is being deleted are all the same answer. */
export async function findLinkWith(database: Reader, secret: string): Promise<FoundLink | null> {
  if (!isShareSecretShape(secret)) return null;
  const wanted = hashShareToken(secret);
  const [row] = await database
    .select({
      householdId: weddingHouseholds.id, workspaceId: weddingHouseholds.workspaceId, hash: weddingHouseholds.replyTokenHash, before: weddingHouseholds.replyTokenHashBefore, ...LINKED,
    })
    .from(weddingHouseholds)
    .innerJoin(workspaces, eq(workspaces.id, weddingHouseholds.workspaceId))
    .where(or(
      and(eq(weddingHouseholds.replyTokenHash, wanted), isNotNull(weddingHouseholds.replyTokenHash)),
      and(eq(weddingHouseholds.replyTokenHashBefore, wanted), isNotNull(weddingHouseholds.replyTokenHashBefore)),
    ))
    .limit(1);
  if (!row || ![row.hash, row.before].some((hash) => hash !== null && shareHashesEqual(hash, wanted))) return null;
  return (await opens(database, row)) ? { householdId: row.householdId, workspaceId: row.workspaceId } : null;
}
