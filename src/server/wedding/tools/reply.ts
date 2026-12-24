import { makeReply, type GuestDiet, type GuestPerson, type GuestPlan, type GuestSay, type GuestSeen } from "@wedding-tools/made/reply";
import { hashShareToken, isShareSecretShape } from "@/server/share-token";
import type { ReplyLimiter } from "@/server/wedding/reply-limits";
import { answerByLink, type Family } from "./answer";

/**
 * Wedding tools: the page a guest opens, server side.
 *
 * `guestPlan` is all that leaves: one family's own people, whose wedding it is
 * and the day. `readSay` is all that comes in, checked to the letter. How an
 * answer gets into the rows is in `answer.ts`, and the page itself is made by
 * wedding-tools/reply, out of the demo's own parts.
 */

/* ---------- what leaves ---------- */

/** Field by field, so nothing new in a wedding can ever slip out to a guest by itself. */
export function guestPlan({ day, late, household }: Family): GuestPlan {
  return {
    couple: [day.couple[0], day.couple[1]],
    called: day.called,
    host: day.host,
    day: day.day,
    place: day.place,
    where: day.where,
    at: day.at,
    eveningAt: day.eveningAt,
    replyBy: day.replyBy,
    today: day.today,
    late,
    invited: household.invited,
    note: household.note,
    people: household.people.map((p): GuestPerson => ({
      id: p.id, first: p.first, last: p.last, child: p.child, plusOf: p.plusOf, reply: p.reply, diet: p.diet, allergy: p.allergy, ate: p.ate,
    })),
  };
}

/* ---------- what comes in ---------- */

const DIETS: readonly GuestDiet[] = ["vegetarian", "vegan", "pescatarian", "halal"];
const isDiet = (value: unknown): value is GuestDiet => (DIETS as readonly unknown[]).includes(value);

/** PEOPLE: as many as the tools keep in one household (check.ts). */
const NAME = 120, ALLERGY = 300, NOTE = 500, PEOPLE = 60;
/** What a page can have had on its screen: the rows may hold more than a guest can write. */
const SHOWN = 1000;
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
  if (topics.length > PEOPLE * 4 + 1) return null;
  if (!topics.every(([topic, values]) => /^(?:w|[adln]:.{1,80})$/.test(topic) && Array.isArray(values) && values.length <= 60 && values.every((v) => isText(v, SHOWN)))) return null;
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

/** What of an answer goes into the rows, on top of how the family stands at this moment. */
export function weighed(plan: GuestPlan, input: unknown): Readonly<{ say: GuestSay | null; w: GuestPlan; kept: readonly string[]; not?: "invalid" | "over" }> {
  const nothing = { say: null, w: plan, kept: [] };
  if (isOver(plan)) return { ...nothing, not: "over" };
  const read = readSay(input, plan.people);
  if (!read) return { ...nothing, not: "invalid" };
  const sent = makeReply().send(plan, read.say, read.seen);
  return { say: sent.changed ? sent.say : null, w: sent.w, kept: sent.kept };
}

/**
 * What a guest's phone sends. The limits come first, as they always did, then
 * the link, then the check. All of it is weighed inside the transaction that
 * writes it, so the same answer twice changes nothing, and what the page
 * hadn't seen is never written over.
 */
export async function sendGuestSay(database: Parameters<typeof answerByLink>[0], limiter: ReplyLimiter, client: string, secret: string, input: unknown): Promise<GuestResult> {
  if (!isShareSecretShape(secret)) return { ok: false, why: "gone" };
  if (!(await limiter("send", `ip:${client}`)) || !(await limiter("send", `link:${hashShareToken(secret).slice(0, 32)}`))) return { ok: false, why: "limit" };
  const done = await answerByLink(database, secret, (family) => {
    const { say, kept, not } = weighed(guestPlan(family), input);
    return { say, value: { kept, not } };
  });
  if (!done.ok) return { ok: false, why: done.reason === "not-found" ? "gone" : "unavailable" };
  const plan = guestPlan(done.family), { kept, not } = done.value;
  return not ? { ok: false, why: not, plan } : { ok: true, plan, kept, changed: done.changed };
}
