import { MEAL_VALUES, type Meal, type Rsvp } from "@/lib/wedding/guests";

/**
 * Wedding tools: the guest reply page (19 Dec 2026).
 *
 * What a guest sees on their own link, and what they may send back. The page
 * is built from this shape only, so nothing outside it can reach a guest:
 * one household's own people, the couple's first names, the day's details.
 * Never another household, never money, never contact details.
 */

export type ReplyGuest = Readonly<{
  id: string;
  firstName: string | null;
  lastName: string | null;
  /** "Guest of Theo": set for an unnamed plus-one, so the page can ask for a name. */
  guestOf: string | null;
  isChild: boolean;
  rsvp: Rsvp;
  meal: Meal;
  dietary: string | null;
}>;

export type ReplyPageData = Readonly<{
  /** The couple's first names, owner first. */
  couple: readonly string[];
  date: string | null;
  venue: string | null;
  place: string | null;
  ceremonyTime: string | null;
  eveningTime: string | null;
  replyBy: string | null;
  mealsOn: boolean;
  household: Readonly<{ name: string; invitedTo: "day" | "evening"; note: string | null; replied: boolean }>;
  guests: readonly ReplyGuest[];
}>;

export type ReplyAnswer = Readonly<{
  guestId: string;
  rsvp: Exclude<Rsvp, "awaiting">;
  meal?: Meal;
  dietary?: string | null;
  /** Only for an unnamed plus-one: the name their host typed. */
  name?: string | null;
}>;

export type ReplySubmission = Readonly<{ answers: readonly ReplyAnswer[]; note?: string | null }>;

export type ReplyResult =
  | Readonly<{ ok: true; changed: boolean }>
  | Readonly<{ ok: false; reason: "not-found" | "invalid" | "limit" | "unavailable" | "preview"; message: string }>;

export const REPLY_NOTE_MAX = 500;
export const REPLY_GONE = "This link isn’t working. Ask the couple for a new one.";
export const REPLY_LIMIT = "Too many tries in a short time. Wait a few minutes and try again.";

/** Shape check only; ownership is proved on the server against the household. */
export function isReplyAnswer(value: unknown): value is ReplyAnswer {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.guestId !== "string" || v.guestId.length > 80) return false;
  if (v.rsvp !== "attending" && v.rsvp !== "not_attending") return false;
  if (v.meal !== undefined && !(MEAL_VALUES as readonly unknown[]).includes(v.meal)) return false;
  if (v.dietary !== undefined && v.dietary !== null && typeof v.dietary !== "string") return false;
  if (v.name !== undefined && v.name !== null && typeof v.name !== "string") return false;
  return true;
}

/** "Saturday 12 June 2027", in the guest's reading order. */
export function replyDateLine(date: string | null): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** The same shape from a household on the couple's own list: the preview and the sample page use it. */
export function replyDataFromHousehold(
  household: Readonly<{ name: string; invitedTo: "day" | "evening"; guests: readonly Readonly<{ id: string; firstName: string | null; lastName: string | null; plusOneOf: string | null; isChild: boolean; rsvp: Rsvp; meal: Meal; dietary: string | null }>[]; meta?: Readonly<{ replyNote: string | null; repliedAt: number | null }> }>,
  day: Readonly<{ couple: readonly string[]; date: string | null; venue: string | null; place: string | null; ceremonyTime: string | null; eveningTime: string | null; replyBy: string | null; mealsOn: boolean }>,
): ReplyPageData {
  const byId = new Map(household.guests.map((g) => [g.id, g]));
  return {
    ...day,
    household: { name: household.name, invitedTo: household.invitedTo, note: household.meta?.replyNote ?? null, replied: Boolean(household.meta?.repliedAt) },
    guests: household.guests.map((g) => ({
      id: g.id, firstName: g.firstName, lastName: g.lastName, isChild: g.isChild, rsvp: g.rsvp, meal: g.meal, dietary: g.dietary,
      guestOf: !g.firstName && g.plusOneOf ? (byId.get(g.plusOneOf)?.firstName ?? null) : null,
    })),
  };
}
