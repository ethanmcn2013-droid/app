/** What the page a guest opens is made of (wedding-tools/reply). The text beside each word is in wedding-tools/reply/plan.js. */

export type GuestDiet = "vegetarian" | "vegan" | "pescatarian" | "halal";
export type GuestAnswer = "yes" | "no";

export type GuestPerson = Readonly<{
  id: string;
  first: string;
  last: string;
  child: boolean;
  /** Whom they come with, when they are somebody's guest or child. */
  plusOf: string | null;
  reply: GuestAnswer | null;
  diet: GuestDiet | null;
  allergy: string | null;
  /** They have said something about food, even that they eat everything. */
  ate: boolean;
  needs: string | null;
}>;

/** All that a guest's phone is ever given: one family and the day. */
export type GuestPlan = Readonly<{
  /** Both names, or two empty ones. Then at most one of `called` and `host` is known. */
  couple: readonly [string, string];
  called: string | null;
  host: string | null;
  day: string | null;
  place: string;
  where: string;
  at: string;
  eveningAt: string;
  replyBy: string | null;
  today: string;
  /** The couple's own last day has come. The day itself stays with them. */
  late: boolean;
  invited: "day" | "evening";
  note: string | null;
  people: readonly GuestPerson[];
  /** In a sample nothing is saved, so the page keeps what was said itself. */
  sample?: true;
}>;

/** One answer, or several at once. What `CHANGE.send` in wedding-tools/guests/changes.js takes. */
export type GuestSay = Readonly<{
  answers?: Readonly<Record<string, GuestAnswer>>;
  note?: string | null;
  diets?: Readonly<Record<string, GuestDiet | null>>;
  allergies?: Readonly<Record<string, string | null>>;
  needs?: Readonly<Record<string, string | null>>;
  names?: Readonly<Record<string, string>>;
}>;

/** What the page has had on its screen about each thing it now says, by topic: `a:id`, `d:id`, `l:id`, `x:id`, `n:id` and `w`. */
export type GuestSeen = Readonly<Record<string, readonly string[]>>;

export type GuestPageMaker = Readonly<{
  /** The whole document for one family. `head` stands before the styles: the title, the card that messages show, the icons. */
  screen(plan: GuestPlan, head?: string): string;
  sorry(why: "gone" | "limited" | "broken", head?: string): string;
  /** `say`: what of it still counts. `kept`: the topics somebody else has answered in the meantime. `w`: the plan with `say` in it. */
  send(plan: GuestPlan, say: GuestSay, seen: GuestSeen): Readonly<{ say: GuestSay; kept: readonly string[]; w: GuestPlan; changed: boolean }>;
  /** The day as a file for their calendar, or null while there is no day. */
  calendar(plan: GuestPlan): Readonly<{ name: string; text: string }> | null;
}>;

/** A new one for every request, so nothing of one family can be left in it for the next. */
export function makeReply(): GuestPageMaker;

/** For demo mode: a family of the tools' own sample wedding, by the word at the end of its link. Null for any other word. */
export function samplePlan(code: string): GuestPlan | null;
