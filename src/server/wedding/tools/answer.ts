import "server-only";

import type { Household, Person, Wedding, WeddingDayPart } from "@/lib/wedding/tools/wedding";
import { opLog } from "@/server/operational-log";
import { findLinkWith, type FoundLink } from "./links";
import { toRows, toWedding } from "./rows";
import { changed, mended, wrong } from "./rules";
import { readHouseholdWith, readStoredWith, writeStoredWith, type Reader, type ToolsDatabase } from "./stored";

/**
 * A guest's answer, made here the way the tools make it on the screen:
 * `CHANGE.send`, then `settle`, on the whole wedding, in one transaction. So
 * the news for the couple, the counts, the chairs and the price of dinner are
 * right in the rows at once, and an open page hears of it.
 *
 *   familyByLink(database, secret)            what a page for this household may show
 *   answerByLink(database, secret, decide)    their answer. `decide` gets the family as it is saved now, and says what to change
 *
 * Whoever calls has asked the limiter first, and checked the answer: here it
 * is taken as it is. The rules leave out whatever is for nobody in the household.
 */

const DAY = ["couple", "called", "host", "day", "place", "where", "at", "eveningAt", "replyBy", "meals", "today"] as const;
const PERSON = ["id", "first", "last", "child", "plusOf", "reply", "diet", "allergy", "ate", "needs"] as const;
const HOUSEHOLD = ["id", "name", "invited", "note"] as const;

/**
 * The day, and the people of one household. Named field by field, so that
 * nothing new ever slips out to a guest: not what the couple wrote about them,
 * not who looks after them, not how the couple call them.
 */
export type Family = Readonly<{
  day: Pick<WeddingDayPart, (typeof DAY)[number]>;
  /** The day the venue wants the number has come. Which day that is stays with the couple. */
  late: boolean;
  household: Pick<Household, (typeof HOUSEHOLD)[number]> & {
    /** Whether anybody has answered yet, on their page or by telling the couple. */
    replied: boolean;
    people: Pick<Person, (typeof PERSON)[number]>[];
  };
}>;

/** What `CHANGE.send` takes, any part of it on its own. Each but the note goes by a person's id. */
export type Say = Readonly<{
  answers?: Readonly<Record<string, "yes" | "no">>;
  /** Null: they eat everything. */
  diets?: Readonly<Record<string, string | null>>;
  allergies?: Readonly<Record<string, string | null>>;
  needs?: Readonly<Record<string, string | null>>;
  /** Only somebody who comes as a guest of theirs can be named here. */
  names?: Readonly<Record<string, string | Readonly<{ first: string; last?: string }>>>;
  note?: string | null;
}>;

const only = <T extends object, K extends keyof T>(from: T, keys: readonly K[]): Pick<T, K> => Object.fromEntries(keys.map((k) => [k, from[k]])) as Pick<T, K>;
function familyOf(W: Wedding, householdId: string): Family | null {
  const h = W.people.households.find((x) => x.id === householdId);
  return h ? { day: only(W.day, DAY), late: W.day.finalBy !== null && W.day.today >= W.day.finalBy, household: { ...only(h, HOUSEHOLD), replied: h.people.some((p) => p.reply !== null), people: h.people.map((p) => only(p, PERSON)) } } : null;
}

/** The family behind a link, or null when the link doesn't open. */
export async function familyByLink(database: Reader, secret: string): Promise<Family | null> {
  const found = await findLinkWith(database, secret);
  const stored = found && (await readHouseholdWith(database, found.workspaceId, found.householdId));
  return stored ? familyOf(toWedding(stored.rows, stored.context), found.householdId) : null;
}

/** The wedding with their answer in it, settled and whole. Null when there was nothing new in it. */
export function answered(W: Wedding, householdId: string, say: Say): Wedding | null {
  const h = W.people.households.find((x) => x.id === householdId);
  if (!h) return null;
  // Somebody with a link has been asked, whether or not anybody pressed the button for it.
  const N = changed((!h.sent && changed(W, "invited", householdId)) || W, "send", householdId, say);
  return N && (wrong(N).length ? mended(N, W) : N);
}

type Decide<T> = (family: Family) => Readonly<{ say: Say | null; value: T }>;
type Answered<T> = Readonly<{ value: T; family: Family; changed: boolean }>;

/**
 * The same inside a transaction the caller has, for a household it has proved.
 * `alone`: only this household is read and written. What follows from it for
 * the chairs and the bills is then worked out when the wedding is next opened.
 */
export async function answerWith<T>(tx: Reader & Pick<ToolsDatabase, "insert" | "delete">, { workspaceId, householdId }: FoundLink, decide: Decide<T>, alone = false): Promise<Answered<T> | null> {
  const now = Math.floor(Date.now() / 1000);
  const stored = await (alone ? readHouseholdWith(tx, workspaceId, householdId, now) : readStoredWith(tx, workspaceId, null, now));
  const W = stored && toWedding(stored.rows, stored.context);
  const family = W && familyOf(W, householdId);
  if (!family) return null;
  const { say, value } = decide(family);
  const N = say && answered(W, householdId, say);
  if (!N) return { value, family, changed: false };
  const is = toRows(N, stored.rows, stored.context, { at: now, by: "link" });
  const settings = alone ? stored.rows.settings ?? { ...is.settings!, more: null } : is.settings;
  await writeStoredWith(tx, stored, { ...is, settings }, null, { now });
  return { value, family: familyOf(N, householdId)!, changed: true };
}

export type LinkAnswer<T> = (Readonly<{ ok: true }> & Answered<T>) | Readonly<{ ok: false; reason: "not-found" | "unavailable" }>;

/** The database is busy, or it can't be reached. Then no other way in would be any better, and their page tries again. */
function isAway(error: unknown): boolean {
  const { code, cause } = (error ?? {}) as { code?: unknown; cause?: unknown };
  return typeof code === "string" ? !/CONSTRAINT|TOOBIG|RANGE|MISMATCH/.test(code) : cause ? isAway(cause) : false;
}

/** An error that belongs to the caller: it changes nothing here, and comes out as it was thrown. */
class Theirs extends Error {
  constructor(readonly thrown: unknown) { super("decide"); }
}

/**
 * Their answer, in one transaction: the link, the wedding as it is now, what
 * `decide` makes of it, and the rows. What somebody else in the family said a
 * moment ago is in the family that `decide` gets, so there is nothing to try
 * again. When the rest of the wedding stands in its way, it goes in on its own:
 * a guest answers once.
 */
export async function answerByLink<T>(database: Pick<ToolsDatabase, "transaction">, secret: string, decide: Decide<T>): Promise<LinkAnswer<T>> {
  const mine: Decide<T> = (family) => {
    try {
      return decide(family);
    } catch (error) {
      throw new Theirs(error);
    }
  };
  for (const alone of [false, true]) {
    try {
      return await database.transaction(async (tx) => {
        const found = await findLinkWith(tx, secret);
        const done = found && (await answerWith(tx, found, mine, alone));
        return done ? { ok: true as const, ...done } : { ok: false as const, reason: "not-found" as const };
      }, { behavior: "immediate" });
    } catch (error) {
      if (error instanceof Theirs) throw error.thrown;
      // The error's name only: a message can carry what people typed.
      opLog("error", "wedding_reply", alone ? "An answer was not saved" : "An answer didn’t fit into its wedding", { failureKind: error instanceof Error ? error.name : "unknown" });
      if (isAway(error)) break;
    }
  }
  return { ok: false, reason: "unavailable" };
}
