import { makeReply, type GuestDiet, type GuestPerson, type GuestPlan, type GuestSay, type GuestSeen } from "@wedding-tools/made/reply";
import { calendarDateInTimeZone } from "@/lib/planning/dates";
import type { ReplyAnswer, ReplyPageData, ReplySubmission } from "@/lib/wedding/reply";
import type { Meal } from "@/lib/wedding/guests";
import { hashShareToken, isShareSecretShape } from "@/server/share-token";
import { readReplyPageWith, submitReplyWith, type ReplyLimiter } from "@/server/wedding/reply";

/**
 * Wedding tools: the page a guest opens, server side.
 *
 * `guestPlan` is all that leaves: one family's own people, whose wedding it is
 * and the day. `readSay` is all that comes in, checked to the letter. The page
 * itself is made by wedding-tools/reply, out of the demo's own parts.
 *
 * Everything takes its database as an argument, as `reply.ts` does.
 */

type Reader = Parameters<typeof readReplyPageWith>[0];
type Database = Reader & Parameters<typeof submitReplyWith>[0];

/** "Today" is the day in Ireland, where these weddings are. */
export const guestToday = (now = new Date()): string => calendarDateInTimeZone(now, "Europe/Dublin");

/* ---------- what leaves ---------- */

const DIETS: readonly GuestDiet[] = ["vegetarian", "vegan", "pescatarian", "halal"];
const isDiet = (value: unknown): value is GuestDiet => (DIETS as readonly unknown[]).includes(value);

/** One diet with a value of its own in `meal`, or written in front of the rest: "Halal, no nuts". */
function food(meal: Meal, dietary: string | null): Pick<GuestPerson, "diet" | "allergy" | "ate"> {
  const ate = meal !== "not_provided" || dietary !== null;
  if (isDiet(meal)) return { diet: meal, allergy: dietary, ate };
  const [, word, rest = ""] = /^(vegetarian|vegan|pescatarian|halal)(?:, ?([^]*))?$/i.exec(dietary ?? "") ?? [];
  return word ? { diet: word.toLowerCase() as GuestDiet, allergy: rest || null, ate } : { diet: null, allergy: dietary, ate };
}

/** Field by field, so nothing new in the rows can ever slip out to a guest by itself. */
export function guestPlan(page: ReplyPageData, today: string): GuestPlan {
  const { couple, household } = page;
  return {
    couple: couple.names ? [couple.names[0], couple.names[1]] : ["", ""],
    called: couple.called,
    host: couple.host,
    day: page.date,
    place: page.venue ?? "",
    where: page.place ?? "",
    at: page.ceremonyTime ?? "",
    eveningAt: page.eveningTime ?? "",
    replyBy: page.replyBy,
    today,
    late: false,
    invited: household.invitedTo,
    note: household.note,
    people: page.guests.map((g): GuestPerson => ({
      id: g.id,
      first: g.firstName ?? g.lastName ?? "",
      last: (g.firstName && g.lastName) || "",
      child: g.isChild,
      plusOf: g.guestOf === null ? null : (page.guests.find((host) => host.id !== g.id && host.firstName === g.guestOf)?.id ?? null),
      reply: g.rsvp === "attending" ? "yes" : g.rsvp === "not_attending" ? "no" : null,
      ...food(g.meal, g.dietary),
      needs: null,
    })),
  };
}

/* ---------- what comes in ---------- */

const NAME = 120, ALLERGY = 300, NEEDS = 120, NOTE = 500, PEOPLE = 40;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
const isText = (value: unknown, most: number): value is string => typeof value === "string" && [...value].length <= most;

/** An answer as the page sends it, or null when anything at all in it isn't what the page can say. */
export function readSay(input: unknown, people: readonly Pick<GuestPerson, "id">[]): Readonly<{ say: GuestSay; seen: GuestSeen }> | null {
  if (!isRecord(input) || !isRecord(input.say) || !isRecord(input.seen) || Object.keys(input).length !== 2) return null;
  const { say, seen } = input;
  const ids = new Set(people.map((p) => p.id));
  const words = (most: number) => (value: unknown) => value === null || isText(value, most);
  const known: Record<string, (value: unknown) => boolean> = {
    answers: (value) => value === "yes" || value === "no",
    diets: (value) => value === null || isDiet(value),
    allergies: words(ALLERGY),
    needs: words(NEEDS),
    // Only somebody's guest can be named here. CHANGE.send leaves a name for anyone else alone, and one that arrives twice is that.
    names: (value) => isText(value, NAME) && value.trim() !== "",
  };
  let said = 0;
  for (const [key, value] of Object.entries(say)) {
    if (key === "note") {
      if (value !== null && !isText(value, NOTE)) return null;
      said += 1;
      continue;
    }
    const fits = Object.hasOwn(known, key) ? known[key] : null;
    if (!fits || !isRecord(value)) return null;
    const entries = Object.entries(value);
    if (!entries.length || entries.length > PEOPLE || !entries.every(([id, v]) => ids.has(id) && fits(v))) return null;
    said += entries.length;
  }
  if (!said) return null;
  const topics = Object.entries(seen);
  if (topics.length > PEOPLE * 5 + 1) return null;
  if (!topics.every(([topic, values]) => /^(?:w|[adlxn]:.{1,80})$/.test(topic) && Array.isArray(values) && values.length <= 60 && values.every((v) => isText(v, NOTE)))) return null;
  return { say: say as GuestSay, seen: seen as GuestSeen };
}

/* ---------- an answer ---------- */

export type GuestResult =
  /** `kept`: what somebody else had said about the same in the meantime. It stands, and `plan` has it. */
  | Readonly<{ ok: true; plan: GuestPlan; kept: readonly string[]; changed: boolean }>
  /** `invalid`: something in it doesn't fit this family, such as somebody the couple have taken off the list since. `over`: the day has been. Nothing was saved, and `plan` is how it stands. */
  | Readonly<{ ok: false; why: "invalid" | "over"; plan: GuestPlan }>
  | Readonly<{ ok: false; why: "gone" | "limit" | "unavailable" }>;

export const isOver = (plan: Pick<GuestPlan, "day" | "today">): boolean => plan.day !== null && plan.today > plan.day;

/**
 * What a guest's phone sends. The limits come first, as they always did, then
 * the link, then the check. The same answer twice changes nothing, and what
 * the page hadn't seen is never written over.
 */
export async function sendGuestSay(database: Database, limiter: ReplyLimiter, client: string, secret: string, input: unknown, today: string): Promise<GuestResult> {
  if (!isShareSecretShape(secret)) return { ok: false, why: "gone" };
  if (!(await limiter("send", `ip:${client}`)) || !(await limiter("send", `link:${hashShareToken(secret).slice(0, 32)}`))) return { ok: false, why: "limit" };
  for (let round = 0; round < 3; round += 1) {
    const page = await readReplyPageWith(database, secret);
    if (!page) return { ok: false, why: "gone" };
    const plan = guestPlan(page, today);
    if (isOver(plan)) return { ok: false, why: "over", plan };
    const read = readSay(input, plan.people);
    if (!read) return { ok: false, why: "invalid", plan };
    const sent = makeReply().send(plan, read.say, read.seen);
    if (!sent.changed) return { ok: true, plan: sent.w, kept: sent.kept, changed: false };
    const result = await submitReplyWith(database, async () => true, client, secret, inOldForm(page, plan, sent.w));
    if (result.ok) {
      // Read once more: an answer to another question may have come in between. Ours goes on top, because today's rows can't hold all of it.
      const now = await readReplyPageWith(database, secret);
      return now ? { ok: true, plan: makeReply().send(guestPlan(now, today), read.say, read.seen).w, kept: sent.kept, changed: result.changed } : { ok: false, why: "gone" };
    }
    if (result.reason === "not-found") return { ok: false, why: "gone" };
    if (result.reason !== "changed") return { ok: false, why: "unavailable" };
    // Somebody else's answer came in between the reading and the writing: once more, on top of theirs.
  }
  return { ok: false, why: "unavailable" };
}

/* ---------- until the rows hold what the demo holds ---------- */

/**
 * The same answer in today's words, for `submitReplyWith`. A diet has a value
 * in `meal` only when the couple offer a choice, and halal never has one, so
 * otherwise it goes in front of the allergy, where `food` finds it again.
 */
function inOldForm(page: ReplyPageData, was: GuestPlan, is: GuestPlan): ReplySubmission {
  const meals = page.mealsOn && page.household.invitedTo === "day";
  const answers = is.people.flatMap((p, i): ReplyAnswer[] => {
    const row = page.guests[i]!, before = was.people[i]!;
    if (!p.reply) return [];
    const seen = { rsvp: row.rsvp, meal: row.meal, dietary: row.dietary };
    const named = p.first !== before.first || p.last !== before.last ? { name: [p.first, p.last].filter(Boolean).join(" ") } : {};
    const eats = p.diet !== before.diet || p.allergy !== before.allergy || p.ate !== before.ate;
    if (!eats) return [{ guestId: p.id, rsvp: p.reply === "yes" ? "attending" : "not_attending", ...named, seen }];
    const own = meals && p.diet !== "halal" ? p.diet : null;
    const word = p.diet && !own ? p.diet[0]!.toUpperCase() + p.diet.slice(1) : null;
    return [{
      guestId: p.id, rsvp: p.reply === "yes" ? "attending" : "not_attending", ...named, seen,
      ...(meals && { meal: own ?? (row.meal === "child" ? "child" : "no_preference") }),
      dietary: [word, p.allergy].filter(Boolean).join(", ") || null,
    }];
  });
  return { answers, ...(is.note !== was.note && { note: is.note, seenNote: was.note }) };
}
