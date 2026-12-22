import { and, eq, isNotNull } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/server/db/schema";
import { weddingGuests, weddingHouseholds, weddingSettings, workspaces } from "@/server/db/schema";
import { generateShareSecret, hashShareToken, isShareSecretShape, shareHashesEqual } from "@/server/share-token";
import { assertProjectNotDeleting } from "@/server/projects/project-deletion-fence";
import { DIETARY_MAX, NAME_MAX, cleanText, type Meal } from "@/lib/wedding/guests";
import {
  REPLY_GONE, REPLY_LIMIT, REPLY_NOTE_MAX, isReplyAnswer,
  type ReplyGuest, type ReplyPageData, type ReplyResult, type ReplySubmission,
} from "@/lib/wedding/reply";
import { GuestListError, isWeddingWorkspace } from "@/server/wedding/guests";
import { readWeddingPartnersWith } from "@/server/wedding/settings";

/**
 * Wedding tools: the guest reply link, server side (19 Dec 2026).
 *
 * A household's link carries a 256-bit secret. Only its sha256 is stored, in
 * `wedding_households.reply_token_hash` under a unique index, exactly as
 * share links are (`src/server/share-token.ts`): reading the database does
 * not grant a reply. Turning a link off clears the hash, so a turned-off link
 * and a forged one fail the same way.
 *
 * Everything takes its database as an argument, so the contract tests run
 * it against a real schema.
 */

type Database = LibSQLDatabase<typeof schema>;
type Reader = Pick<Database, "select" | "insert" | "update" | "delete">;
type Writer = Pick<Database, "transaction">;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** A limiter answers whether one more attempt for this key is allowed. */
export type ReplyLimiter = (bucket: "view" | "send", key: string) => Promise<boolean>;

class ReplyRefused extends Error {
  constructor(readonly reason: "not-found" | "invalid", message: string) { super(message); }
}

/** Mints a new link for a household the caller has already authorized; the old one stops working. */
export async function mintReplyLinkWith(tx: Pick<Database, "update">, workspaceId: string, householdId: string): Promise<string> {
  const secret = generateShareSecret();
  const done = await tx.update(weddingHouseholds)
    .set({ replyTokenHash: hashShareToken(secret), replyLinkAt: nowSeconds(), updatedAt: nowSeconds() })
    .where(and(eq(weddingHouseholds.id, householdId), eq(weddingHouseholds.workspaceId, workspaceId)))
    .returning({ id: weddingHouseholds.id });
  if (!done.length) throw new GuestListError("not-found", "That household isn’t on this list.");
  return secret;
}

/** Turns a household's link off. Anyone holding it then sees the same page as a forged link. */
export async function turnOffReplyLinkWith(tx: Pick<Database, "update">, workspaceId: string, householdId: string): Promise<void> {
  await tx.update(weddingHouseholds)
    .set({ replyTokenHash: null, replyLinkAt: null, updatedAt: nowSeconds() })
    .where(and(eq(weddingHouseholds.id, householdId), eq(weddingHouseholds.workspaceId, workspaceId)));
}

type Found = Readonly<{ householdId: string; workspaceId: string; name: string; invitedTo: string; note: string | null; repliedAt: number | null }>;

/** Secret to household, or null. Archived Projects and Projects being deleted answer null. */
async function findHousehold(database: Reader, secret: string): Promise<Found | null> {
  if (!isShareSecretShape(secret)) return null;
  const wanted = hashShareToken(secret);
  const [row] = await database
    .select({
      householdId: weddingHouseholds.id, workspaceId: weddingHouseholds.workspaceId, name: weddingHouseholds.name,
      invitedTo: weddingHouseholds.invitedTo, note: weddingHouseholds.replyNote, repliedAt: weddingHouseholds.repliedAt,
      hash: weddingHouseholds.replyTokenHash, archivedAt: workspaces.archivedAt,
      contextType: workspaces.contextType, activeDomain: workspaces.activeDomain, templateId: workspaces.templateId,
    })
    .from(weddingHouseholds)
    .innerJoin(workspaces, eq(workspaces.id, weddingHouseholds.workspaceId))
    .where(and(eq(weddingHouseholds.replyTokenHash, wanted), isNotNull(weddingHouseholds.replyTokenHash)))
    .limit(1);
  if (!row?.hash || !shareHashesEqual(row.hash, wanted)) return null;
  if (row.archivedAt || !isWeddingWorkspace(row)) return null;
  try {
    await assertProjectNotDeleting(database as never, row.workspaceId);
  } catch {
    return null;
  }
  return { householdId: row.householdId, workspaceId: row.workspaceId, name: row.name, invitedTo: row.invitedTo, note: row.note, repliedAt: row.repliedAt };
}

async function householdGuests(database: Reader, found: Found) {
  return database.select().from(weddingGuests)
    .where(and(eq(weddingGuests.householdId, found.householdId), eq(weddingGuests.workspaceId, found.workspaceId)))
    .orderBy(weddingGuests.sortOrder, weddingGuests.createdAt, weddingGuests.id);
}

/** Everything the page shows, for one household, or null for any link that doesn't open. */
export async function readReplyPageWith(database: Reader, secret: string): Promise<ReplyPageData | null> {
  const found = await findHousehold(database, secret);
  if (!found) return null;
  const [guests, [settings], [project], partners] = await Promise.all([
    householdGuests(database, found),
    database.select().from(weddingSettings).where(eq(weddingSettings.workspaceId, found.workspaceId)).limit(1),
    database.select({ date: workspaces.primaryDate }).from(workspaces).where(eq(workspaces.id, found.workspaceId)).limit(1),
    readWeddingPartnersWith(database, found.workspaceId),
  ]);
  const byId = new Map(guests.map((g) => [g.id, g]));
  return {
    couple: partners.slice(0, 2).filter((p) => !p.unnamed).map((p) => p.name),
    date: project?.date ?? null,
    venue: settings?.venue ?? null,
    place: settings?.place ?? null,
    ceremonyTime: settings?.ceremonyTime ?? null,
    eveningTime: settings?.eveningTime ?? null,
    replyBy: settings?.replyBy ?? null,
    mealsOn: settings?.mealsOn ?? false,
    household: { name: found.name, invitedTo: found.invitedTo === "evening" ? "evening" : "day", note: found.note, replied: found.repliedAt !== null },
    guests: guests.map((g): ReplyGuest => ({
      id: g.id,
      firstName: g.firstName,
      lastName: g.lastName,
      guestOf: !g.firstName && g.plusOneOf ? (byId.get(g.plusOneOf)?.firstName ?? null) : null,
      isChild: g.isChild,
      rsvp: g.rsvp === "attending" || g.rsvp === "not_attending" ? g.rsvp : "awaiting",
      meal: (g.meal as Meal) ?? "not_provided",
      dietary: g.dietary,
    })),
  };
}

/**
 * A guest's reply. All or nothing: one guest id that isn't in this household
 * refuses the whole reply. Sending the same answers again changes nothing and
 * still answers ok, so a double tap or a retry on a slow line is harmless.
 */
export async function submitReplyWith(
  database: Writer,
  limiter: ReplyLimiter,
  client: string,
  secret: string,
  input: ReplySubmission,
): Promise<ReplyResult> {
  if (!isShareSecretShape(secret)) return { ok: false, reason: "not-found", message: REPLY_GONE };
  const linkKey = hashShareToken(secret).slice(0, 32);
  if (!(await limiter("send", `ip:${client}`)) || !(await limiter("send", `link:${linkKey}`))) {
    return { ok: false, reason: "limit", message: REPLY_LIMIT };
  }
  const answers = Array.isArray(input?.answers) ? input.answers : [];
  if (!answers.length || answers.length > 40 || !answers.every(isReplyAnswer)) {
    return { ok: false, reason: "invalid", message: "Choose an answer for everyone, then send." };
  }
  if (new Set(answers.map((a) => a.guestId)).size !== answers.length) {
    return { ok: false, reason: "invalid", message: "Choose an answer for everyone, then send." };
  }
  try {
    const changed = await database.transaction(async (tx: Tx) => {
      const found = await findHousehold(tx, secret);
      if (!found) throw new ReplyRefused("not-found", REPLY_GONE);
      const [settings] = await tx.select({ mealsOn: weddingSettings.mealsOn }).from(weddingSettings).where(eq(weddingSettings.workspaceId, found.workspaceId)).limit(1);
      const mealsOn = (settings?.mealsOn ?? false) && found.invitedTo === "day";
      const guests = new Map((await householdGuests(tx, found)).map((g) => [g.id, g]));
      // Ownership first: an id from any other household refuses everything.
      if (!answers.every((a) => guests.has(a.guestId))) throw new ReplyRefused("invalid", "That reply doesn’t match this invitation.");
      let touched = false;
      const now = nowSeconds();
      for (const answer of answers) {
        const guest = guests.get(answer.guestId)!;
        const next: Partial<typeof weddingGuests.$inferInsert> = {};
        if (guest.rsvp !== answer.rsvp) next.rsvp = answer.rsvp;
        if (answer.rsvp === "attending") {
          if (mealsOn && answer.meal !== undefined && answer.meal !== guest.meal) next.meal = answer.meal;
          if (answer.dietary !== undefined) {
            const dietary = cleanText(answer.dietary, DIETARY_MAX);
            if (dietary !== guest.dietary) next.dietary = dietary;
          }
        }
        if (!guest.firstName && guest.plusOneOf && answer.name) {
          const [first, ...rest] = (cleanText(answer.name, NAME_MAX * 2) ?? "").split(/\s+/);
          if (first) { next.firstName = first.slice(0, NAME_MAX); next.lastName = rest.join(" ").slice(0, NAME_MAX) || null; }
        }
        if (Object.keys(next).length) {
          touched = true;
          await tx.update(weddingGuests).set({ ...next, updatedAt: now })
            .where(and(eq(weddingGuests.id, guest.id), eq(weddingGuests.householdId, found.householdId), eq(weddingGuests.workspaceId, found.workspaceId)));
        }
      }
      const note = input.note === undefined ? found.note : cleanText(input.note, REPLY_NOTE_MAX);
      if (note !== found.note) touched = true;
      if (touched) {
        await tx.update(weddingHouseholds)
          .set({ replyVia: "link", repliedAt: now, replyNote: note, invitation: "sent", updatedAt: now })
          .where(and(eq(weddingHouseholds.id, found.householdId), eq(weddingHouseholds.workspaceId, found.workspaceId)));
      }
      return touched;
    }, { behavior: "immediate" });
    return { ok: true, changed };
  } catch (error) {
    if (error instanceof ReplyRefused) return { ok: false, reason: error.reason, message: error.message };
    return { ok: false, reason: "unavailable", message: "That didn’t send. Nothing was changed. Try again." };
  }
}

/** The page's own view limit, so the link can't be used to probe quickly. */
export async function replyViewAllowed(limiter: ReplyLimiter, client: string): Promise<boolean> {
  return limiter("view", `ip:${client}`);
}
