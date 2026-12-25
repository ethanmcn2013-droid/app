import "server-only";

import { eq } from "drizzle-orm";
import { weddingRun, weddingRunLinks, weddingSettings, workspaces } from "@/server/db/schema";
import { seal, type KeyRing } from "@/server/crypto/secret-box";
import { generateShareSecret, hashShareToken, isShareSecretShape, shareHashesEqual } from "@/server/share-token";
import { GuestListError } from "@/server/wedding/guests";
import { raiseRevisionWith } from "@/server/wedding/revision";
import { provenWrite } from "@/server/wedding/write-guard";
import { APP_ORIGIN, WEDDING_DAY_PATH } from "@/lib/product-urls";
import { keptSecret, keys, LINKED, OFF, opens, type LinkResult } from "./links";
import { givenIn, holderAt, placeOfHolder, type RowContext, type RunLinkRow, type WeddingRows } from "./rows";
import { readStoredWith, type Reader, type ToolsDatabase } from "./stored";
import { unsaved } from "./unsaved";

/**
 * The link to the run sheet: one for each person the couple give it to, made
 * with the save that does, and there to be copied for as long as it works. It
 * is kept as a household's reply link is (`links.ts`): found by its sha256
 * only, with a sealed copy beside it.
 *
 * It opens for as long as the sheet is given to that person. Taken away from
 * them it is as good as a forged one. Its row stays, so that with Undo the
 * same link works again.
 */

/** Among the links of a wedding they stand as "run:" and the id of whoever has it. */
export const RUN = "run:";
const NOT_GIVEN = "The run sheet isn’t with them any more.";

/** Binds a copy to its own wedding and person, so it can't be opened as another's. */
const contextOf = ({ workspaceId, personId }: Pick<RunLinkRow, "workspaceId" | "personId">): string => `wedding_run_link:${workspaceId.length}:${workspaceId}:${personId}`;
const addressOf = (secret: string): string => `${APP_ORIGIN}${WEDDING_DAY_PATH}/${secret}`;

function made(who: Pick<RunLinkRow, "workspaceId" | "personId">, ring: KeyRing | null, now: number): Readonly<{ secret: string; row: RunLinkRow }> {
  const secret = generateShareSecret();
  return { secret, row: { ...who, tokenHash: hashShareToken(secret), tokenSealed: ring ? seal(secret, contextOf(who), ring) : null, madeAt: now, offAt: null, openedAt: null } };
}

/** The address of everybody who has the sheet now, where it can be shown, and which are turned off. */
export function keptRunLinks({ run, runLinks }: Pick<WeddingRows, "run" | "runLinks">, c: RowContext): Record<string, string> {
  const given = new Set(givenIn(run)), rows = runLinks.filter((row) => given.has(row.personId));
  const ring = rows.length ? keys() : null;
  const links: Record<string, string> = {};
  for (const row of rows) {
    const kept = ring && keptSecret(row.tokenHash, row.tokenSealed, contextOf(row), ring);
    if (kept) links[RUN + holderAt(c, row.personId)] = addressOf(kept);
    else if (row.offAt !== null) links[RUN + holderAt(c, row.personId)] = OFF;
  }
  return links;
}

/** When each of these links was last opened, null for not yet. */
export function openedIn({ run, runLinks }: Pick<WeddingRows, "run" | "runLinks">, c: RowContext): Record<string, number | null> {
  const given = new Set(givenIn(run));
  return Object.fromEntries(runLinks.filter((row) => given.has(row.personId)).map((row) => [RUN + holderAt(c, row.personId), row.openedAt]));
}

/** A link for everybody who has the sheet and never had one. `links` is about whoever was given it just now: somebody who has it back has the link they had. */
export function firstRunLinks(rows: WeddingRows, was: WeddingRows, c: RowContext, now: number): Readonly<{ rows: WeddingRows; links: Record<string, string> }> {
  const had = new Set(givenIn(was.run)), known = new Set(rows.runLinks.map((row) => row.personId));
  const news = givenIn(rows.run).filter((id) => !had.has(id) || !known.has(id));
  if (!news.length) return { rows, links: {} };
  const ring = keys(), first = news.filter((id) => !known.has(id)).map((personId) => made({ workspaceId: c.workspaceId, personId }, ring, now));
  const linked = first.length ? { ...rows, runLinks: [...rows.runLinks, ...first.map((x) => x.row)] } : rows;
  const kept = keptRunLinks({ ...linked, runLinks: linked.runLinks.filter((row) => news.includes(row.personId)) }, c);
  // Without a key it is shown this once and never after.
  return { rows: linked, links: { ...kept, ...Object.fromEntries(first.map((x) => [RUN + holderAt(c, x.row.personId), addressOf(x.secret)])) } };
}

/** Turned off, or a new one: what `linkWith` does for a household. Either way every older one stops working. */
export async function runLinkWith(database: Pick<ToolsDatabase, "transaction">, actor: string, projectId: string, whose: string, to: unknown): Promise<LinkResult> {
  if (to !== "off" && to !== "new") return unsaved({ reason: "invalid", message: NOT_GIVEN });
  const now = Math.floor(Date.now() / 1000);
  const done = await provenWrite(database, actor, projectId, (ws, tx) => readStoredWith(tx, ws, actor, now), async (workspaceId, tx, stored) => {
    const personId = stored && placeOfHolder(stored.context, whose.slice(RUN.length));
    if (!stored || !personId || !givenIn(stored.rows.run).includes(personId)) throw new GuestListError("invalid", NOT_GIVEN);
    const old = stored.rows.runLinks.find((row) => row.personId === personId);
    const { secret, row } = to === "new" ? made({ workspaceId, personId }, keys(), now)
      : { secret: null, row: { workspaceId, personId, tokenHash: null, tokenSealed: null, madeAt: old?.madeAt ?? now, offAt: now, openedAt: old?.openedAt ?? null } };
    const [rev] = await Promise.all([raiseRevisionWith(tx, workspaceId), tx.insert(weddingRunLinks).values(row).onConflictDoUpdate({ target: [weddingRunLinks.workspaceId, weddingRunLinks.personId], set: row })]);
    return { rev, links: { [whose]: secret === null ? OFF : addressOf(secret) }, opened: { [whose]: row.openedAt } };
  });
  return done.ok ? { ok: true, ...done.value } : unsaved(done);
}

/** `rev`: the wedding's newest. With that alone a page that asks can be told that there is nothing new. */
export type FoundRunLink = Pick<RunLinkRow, "workspaceId" | "personId" | "openedAt"> & Readonly<{ rev: number }>;

/** Whose link this is, or null. One that was turned off, one whose sheet was taken away, a forged one, an archived wedding and one that is being deleted are all the same answer. */
export async function findRunLinkWith(database: Reader, secret: string): Promise<FoundRunLink | null> {
  if (!isShareSecretShape(secret)) return null;
  const wanted = hashShareToken(secret);
  const [row] = await database
    .select({ workspaceId: weddingRunLinks.workspaceId, personId: weddingRunLinks.personId, openedAt: weddingRunLinks.openedAt, hash: weddingRunLinks.tokenHash, more: weddingRun.more, rev: weddingSettings.revision, ...LINKED })
    .from(weddingRunLinks)
    .innerJoin(workspaces, eq(workspaces.id, weddingRunLinks.workspaceId))
    .innerJoin(weddingRun, eq(weddingRun.workspaceId, weddingRunLinks.workspaceId))
    .innerJoin(weddingSettings, eq(weddingSettings.workspaceId, weddingRunLinks.workspaceId))
    .where(eq(weddingRunLinks.tokenHash, wanted))
    .limit(1);
  if (!row?.hash || !shareHashesEqual(row.hash, wanted) || !givenIn(row).includes(row.personId) || !(await opens(database, row))) return null;
  return { workspaceId: row.workspaceId, personId: row.personId, openedAt: row.openedAt, rev: row.rev };
}
