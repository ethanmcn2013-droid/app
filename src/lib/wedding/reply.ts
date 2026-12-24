import type { Couple } from "@/lib/wedding/couple";
import { DIETARY_MAX, type Meal, type Rsvp } from "@/lib/wedding/guests";

/**
 * Wedding tools: the guest reply page (19 Dec 2026).
 *
 * What a guest sees on their own link, and what they may send back. The page
 * is built from this shape only, so nothing outside it can reach a guest:
 * one household's own people, what the couple call their wedding, the day's details.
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
  /** From the wedding's own name, never from who is helping to plan it. */
  couple: Couple;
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
  /** What the page showed for this guest when it was opened, so an answer nobody touched is never written back. */
  seen?: ReplySeen;
}>;

export type ReplySeen = Readonly<{ rsvp: Rsvp; meal: Meal; dietary: string | null }>;

export type ReplySubmission = Readonly<{
  answers: readonly ReplyAnswer[];
  note?: string | null;
  /** The note the page showed when it was opened. */
  seenNote?: string | null;
}>;

export type ReplyResult =
  | Readonly<{ ok: true; changed: boolean }>
  /** Someone answered the same question since the page was opened. Nothing was saved; `latest` is what is. */
  | Readonly<{ ok: false; reason: "changed"; message: string; latest: ReplyPageData }>
  | Readonly<{ ok: false; reason: "not-found" | "invalid" | "limit" | "unavailable" | "preview"; message: string }>;

export const REPLY_NOTE_MAX = 500;

/** What a guest has on screen for one person. */
export type ReplyDraft = Readonly<{ rsvp: Rsvp; meal: Meal; dietary: string; name: string }>;

export const draftsFrom = (page: ReplyPageData): Record<string, ReplyDraft> =>
  Object.fromEntries(page.guests.map((g) => [g.id, { rsvp: g.rsvp, meal: g.meal, dietary: g.dietary ?? "", name: "" }]));

/** Two people's words side by side, so neither is lost. The saved words win only when both don't fit. */
function bothTexts(mine: string, seen: string | null, latest: string | null, join: string, max: number): string {
  const typed = mine.trim(), saved = latest ?? "";
  if (typed === (seen ?? "") || !typed || saved.includes(typed)) return saved;
  if (saved === (seen ?? "") || typed.includes(saved)) return typed;
  const both = `${saved}${join}${typed}`;
  return both.length <= max ? both : saved;
}

/** The page after a clash: the latest answers, with what this guest typed kept beside them. */
export function mergeDrafts(opened: ReplyPageData, latest: ReplyPageData, drafts: Readonly<Record<string, ReplyDraft>>, note: string): Readonly<{ drafts: Record<string, ReplyDraft>; note: string }> {
  const was = new Map(opened.guests.map((g) => [g.id, g]));
  const merged = draftsFrom(latest);
  for (const g of latest.guests) {
    const before = was.get(g.id), mine = drafts[g.id];
    if (!before || !mine) continue;
    merged[g.id] = {
      rsvp: g.rsvp === before.rsvp ? mine.rsvp : g.rsvp,
      meal: g.meal === before.meal ? mine.meal : g.meal,
      dietary: bothTexts(mine.dietary, before.dietary, g.dietary, ", ", DIETARY_MAX),
      name: g.firstName ? "" : mine.name,
    };
  }
  return { drafts: merged, note: bothTexts(note, opened.household.note, latest.household.note, " ", REPLY_NOTE_MAX) };
}

/** "Saturday 12 June 2027", in the guest's reading order. */
export function replyDateLine(date: string | null): string | null {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** The same shape from a household on the couple's own list: the preview and the sample page use it. */
export function replyDataFromHousehold(
  household: Readonly<{ name: string; invitedTo: "day" | "evening"; guests: readonly Readonly<{ id: string; firstName: string | null; lastName: string | null; plusOneOf: string | null; isChild: boolean; rsvp: Rsvp; meal: Meal; dietary: string | null }>[]; meta?: Readonly<{ replyNote: string | null; repliedAt: number | null }> }>,
  day: Readonly<{ couple: Couple; date: string | null; venue: string | null; place: string | null; ceremonyTime: string | null; eveningTime: string | null; replyBy: string | null; mealsOn: boolean }>,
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
