import "server-only";

import { createHash } from "node:crypto";
import type {
  weddingCosts, weddingGuests, weddingHouseholds, weddingPayments, weddingQuotes, weddingRun, weddingRunLinks, weddingSeatRules, weddingSeats, weddingSettings, weddingSources, weddingTables,
} from "@/server/db/schema";
import { couplePlaces, type Couple } from "@/lib/wedding/couple";
import { COUPLE_PREFIX, COUPLE_SEATS } from "@/lib/wedding/seating";
import type {
  Before, Came, Cost, Diet, Eats, Gift, Giver, Household, InvitedTo, MoneyPart, Pay, PeoplePart, Person, PutAside, Quote, Reply, RoomPart, RunGiven, RunLive, RunPart, RunThing, Share, Table, Told, Wedding, WeddingDayPart,
} from "@/lib/wedding/tools/wedding";
import type { Step } from "@/lib/wedding/tools/door";
import { addDays, alike, apply, diff, G, isDay, M, mended, moneyFor, PAIR, roomOf, settle, wrong } from "./rules";

/**
 * One wedding out of its rows, and back.
 *
 *   toWedding(rows, context)      the wedding as the tools hold it: settled and whole, whoever wrote the rows
 *   toRows(W, rows, context, now) the rows of that wedding. A row that already says it is the same object as before
 *
 * A column says what it always said, and Home, Calendar, the venue and the old
 * screens go on reading it. `more` has only what no column can say. When the
 * two disagree somebody wrote the column later, from a page that knows no
 * `more`, so the column wins. Where that matters `more` carries `at`, a short
 * sum of the columns it was written beside.
 *
 * A row without any `more` was never written by the tools. Everything they
 * want to know is then worked out from the columns.
 *
 * `README.md` in `src/lib/wedding/tools` has the whole list, field by field.
 */

export type SettingsRow = typeof weddingSettings.$inferSelect;
export type HouseholdRow = typeof weddingHouseholds.$inferSelect;
export type GuestRow = typeof weddingGuests.$inferSelect;
export type CostRow = typeof weddingCosts.$inferSelect;
export type PaymentRow = typeof weddingPayments.$inferSelect;
export type QuoteRow = typeof weddingQuotes.$inferSelect;
export type SourceRow = typeof weddingSources.$inferSelect;
export type TableRow = typeof weddingTables.$inferSelect;
export type SeatRow = typeof weddingSeats.$inferSelect;
export type RuleRow = typeof weddingSeatRules.$inferSelect;
export type RunRow = typeof weddingRun.$inferSelect;
export type RunLinkRow = typeof weddingRunLinks.$inferSelect;

/** A household's reply link (`links.ts`). */
const LINK = ["replyTokenHash", "replyLinkAt", "replyTokenSealed", "replyTokenHashBefore", "replyLinkOffAt"] as const;
export type LinkColumns = Pick<HouseholdRow, (typeof LINK)[number]>;

export type WeddingRows = Readonly<{
  settings: SettingsRow | null;
  households: readonly HouseholdRow[];
  guests: readonly GuestRow[];
  costs: readonly CostRow[];
  payments: readonly PaymentRow[];
  quotes: readonly QuoteRow[];
  sources: readonly SourceRow[];
  tables: readonly TableRow[];
  seats: readonly SeatRow[];
  rules: readonly RuleRow[];
  run: RunRow | null;
  /** Who has a link to the run sheet (`run-links.ts`). The wedding doesn't know them, so they are only carried along. */
  runLinks: readonly RunLinkRow[];
}>;
export const NO_ROWS: WeddingRows = { settings: null, households: [], guests: [], costs: [], payments: [], quotes: [], sources: [], tables: [], seats: [], rules: [], run: null, runLinks: [] };

/** What the rows don't say about the wedding. */
export type RowContext = Readonly<{
  workspaceId: string;
  /** Today where the reader is. */
  today: string;
  /** A moment in seconds, as a day where the reader is. */
  dayOf(seconds: number): string;
  /** The wedding's one date (`wedding-day.ts`). */
  day: string | null;
  couple: Couple;
  /** ISO code of the project's currency. */
  cur: string;
  /** The people planning it, owner first. */
  accounts: readonly Readonly<{ id: string; name: string | null }>[];
}>;

/** When and by whom the rows are written. */
export type Written = Readonly<{ at: number; by: string; id?: () => string }>;

/* ---------- small things ---------- */

type More = Record<string, unknown>;
const isMap = (x: unknown): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x);
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const words = (x: unknown): string | null => (typeof x === "string" && x ? x : null);
const ids = (x: unknown): string[] => list(x).filter((id): id is string => typeof id === "string");
const number = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) ? x : null);
const day = (x: unknown): string | null => (isDay(x) ? x : null);
const clean = (x: string | null, most: number): string | null => (x === null ? null : G.clean(x, most) || null);
const total = <T>(l: readonly T[], f: (x: T) => number): number => l.reduce((n, x) => n + f(x), 0);

const read = new WeakMap<object, { text: string; more: More | null }>();
/** What a row has besides its columns. Null when the tools have never written it. */
function moreOf(row: { more: string | null } | null): More | null {
  if (!row || row.more === null) return null;
  const had = read.get(row);
  if (had?.text === row.more) return had.more;
  let more: More | null = null;
  try {
    const value: unknown = JSON.parse(row.more);
    if (isMap(value)) more = value;
  } catch {
    // Not ours, so it says nothing.
  }
  read.set(row, { text: row.more, more });
  return more;
}
/** `more` as text, without what says nothing. */
const written = (more: More): string => JSON.stringify(more, (_, v: unknown) => (v === undefined ? undefined : v));

/** A short sum of some columns, to see later whether they still say the same. */
function sumOf(...columns: unknown[]): string {
  let n = 0x811c9dc5;
  for (const c of JSON.stringify(columns)) n = Math.imul(n ^ c.codePointAt(0)!, 0x01000193) >>> 0;
  return n.toString(36);
}
/** The thing itself, when it was kept whole because the columns and the rest could not say it, and nobody wrote the columns since. */
const whole = <T>(more: More | null, at: string): T | null => {
  const kept = more?.whole;
  return isMap(kept) && kept.at === at ? (kept.is as T) : null;
};
/** `row` when it says `thing`, and otherwise the row with the thing itself in it. Nothing is ever almost kept. */
function sure<Row extends { more: string | null }, T>(row: Row, thing: T, says: (row: Row) => T, at: string): Row {
  if (alike(says(row), thing)) return row;
  return { ...row, more: written({ ...moreOf(row), whole: { at, is: thing } }) };
}

/** A UUID that is the same each time for the same wedding: for what an old wedding has to have, and nobody has saved yet. */
export function namedId(prefix: string, workspaceId: string, what: string): string {
  const h = createHash("sha256").update(`${workspaceId} ${what}`).digest("hex");
  return `${prefix}${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const tableId = (ws: string, id: string): string => `${ws}~${id}`;
const shortId = (ws: string, id: string): string => (id.startsWith(`${ws}~`) ? id.slice(ws.length + 1) : id);

/* ---------- the couple's two places ---------- */

type Places = Readonly<{
  /** `couple-1` or `couple-2` for the first and the second name. */
  seats: readonly [string, string];
  /** Whose account each of the two is, when one is surely theirs. */
  accounts: readonly [string | null, string | null];
}>;
const letter = (name: string | null): string => (name ?? "").trim().normalize("NFD").replace(/\p{M}+/gu, "").charAt(0).toLowerCase();

/** The first and the second of the couple are the names in the wedding's name. In the rows they are places, which stay theirs when the wedding is called something else. */
function placesOf(c: RowContext): Places {
  const first = c.accounts.map((a) => a.name?.trim().split(/\s+/)[0] || null);
  const two = couplePlaces(c.couple, first);
  const names = c.couple.names;
  const turned = names !== null && two[0].name !== names[0] && two[1].name === names[0];
  const order = turned ? ([1, 0] as const) : ([0, 1] as const);
  const account = (i: 0 | 1): string | null => {
    const a = c.accounts[two[i].account];
    return a && (!names || (letter(a.name) !== "" && letter(a.name) === letter(two[i].name))) ? a.id : null;
  };
  return { seats: [COUPLE_SEATS[order[0]], COUPLE_SEATS[order[1]]], accounts: [account(order[0]), account(order[1])] };
}

/** Somebody as the rows name them. One of the couple is their place, and everybody else has an id of their own. */
const placed = (places: Places, id: string): string => places.seats[PAIR.indexOf(id as never)] ?? id;
/** And as the wedding names them. */
const unplaced = (places: Places, id: string): string => PAIR[places.seats.indexOf(id)] ?? id;
/** The same for whoever has a link to the run sheet, whose row says no more than that (`run-links.ts`). */
export const placeOfHolder = (c: RowContext, id: string): string => placed(placesOf(c), id);
export const holderAt = (c: RowContext, place: string): string => unplaced(placesOf(c), place);

/* ---------- order ---------- */

type Nr = Readonly<{ nr: number; id: string }>;
const before = (a: Nr, b: Nr): boolean => a.nr < b.nr || (a.nr === b.nr && a.id < b.id);
/** The longest run that already stands in the right order. */
function inPlace(keys: readonly (Nr | null)[]): Set<number> {
  const best: number[] = [];
  const from: number[] = [];
  keys.forEach((k, i) => {
    if (k === null) return;
    let a = 0;
    let z = best.length;
    while (a < z) {
      const m = (a + z) >> 1;
      if (before(keys[best[m]!]!, k)) a = m + 1;
      else z = m;
    }
    from[i] = a ? best[a - 1]! : -1;
    best[a] = i;
  });
  const out = new Set<number>();
  for (let i = best.at(-1) ?? -1; i >= 0; i = from[i]!) out.add(i);
  return out;
}
/** A number for each, going up. Those that are right keep theirs, a new one at the end gets `now`, and one that comes in between gets one in between. */
function numbered(keys: readonly (Nr | null)[], now: number): number[] {
  const stay = inPlace(keys);
  const out = keys.map((k, i) => (stay.has(i) ? k!.nr : NaN));
  for (let i = 0; i < out.length; i++) {
    if (!Number.isNaN(out[i]!)) continue;
    let z = i;
    while (z < out.length && Number.isNaN(out[z]!)) z++;
    const last = i ? out[i - 1]! : null;
    if (z === out.length) {
      const start = last === null ? now : Math.max(now, last + 0.01);
      for (let j = i; j < z; j++) out[j] = Math.round((start + (j - i) * 0.01) * 100) / 100;
    } else {
      const from = last ?? out[z]! - (z - i) - 1;
      const step = (out[z]! - from) / (z - i + 1);
      // Too close together for a number in between: all of them get a new one.
      if (step < 1e-4) return keys.map((_, j) => now + j * 0.01);
      for (let j = i; j < z; j++) out[j] = from + step * (j - i + 1);
    }
  }
  return out;
}
type Sorted = { sortOrder: number; createdAt: number; id: string };
const bySort = (a: Sorted, b: Sorted): number => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
/** `sort_order` for each of a list. What stands right keeps the number it has. */
function sorted(rows: readonly (Sorted | undefined)[]): number[] {
  const n = rows.findIndex((r) => !r);
  const had = (n < 0 ? rows : rows.slice(0, n)) as readonly Sorted[];
  if (rows.slice(had.length).every((r) => !r) && had.every((r, i) => !i || bySort(had[i - 1]!, r) < 0)) {
    const last = had.at(-1)?.sortOrder ?? -1;
    return rows.map((r, i) => r?.sortOrder ?? last + 1 + i - had.length);
  }
  return rows.map((_, i) => i);
}
/** Where a row stands that has no `sort_order`: when it was made, or `nr` when that isn't it. */
const nrOf = (row: { more: string | null; createdAt: number }): number => number(moreOf(row)?.nr) ?? row.createdAt;
const byNr = (a: { id: string; more: string | null; createdAt: number }, b: { id: string; more: string | null; createdAt: number }): number =>
  nrOf(a) - nrOf(b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/* ---------- what was taken off ---------- */

/**
 * A household's link is in its row and nowhere else. Taken off the list the
 * household loses that row, and Undo, Redo or Put back bring the same id
 * again, a moment later or after weeks. Then it is the same household, and the
 * link in somebody's phone has to open again.
 *
 * So until then the link waits in the settings, under that id (`more.links`):
 * it comes and goes in the same write as the rows, and that is the one row
 * every save reads anyway. The wedding doesn't have it, so no page is told,
 * and the export leaves it out (`wedding/exported.ts`). A link that waits opens
 * nothing: a guest is only ever found by a household's row.
 *
 * It goes with the settings, when the wedding is deleted or the account is
 * erased, and when so many others have been taken off since.
 */
const LATEST = 500;
type Waiting<T> = Readonly<Record<string, T>>;
const waitingIn = <T>(x: unknown): Waiting<T> => (isMap(x) ? (x as Waiting<T>) : {});
/** What waits from now on: without those that are back, and the ones that go now are the newest. */
function waiting<T>(had: Waiting<T>, back: ReadonlySet<string>, going: readonly (readonly [string, T])[]): Waiting<T> | undefined {
  const all = [...Object.entries(had).filter(([id]) => !back.has(id)), ...going].slice(-LATEST);
  return all.length ? Object.fromEntries(all) : undefined;
}
const linkOf = (r: Partial<LinkColumns> | undefined): LinkColumns => Object.fromEntries(LINK.map((k) => [k, r?.[k] ?? null])) as LinkColumns;
/** Only what there is of it. Nothing for a household that never had one. */
function linkSaid(r: HouseholdRow): Partial<LinkColumns> | null {
  const said = LINK.flatMap((k) => (r[k] === null ? [] : [[k, r[k]]]));
  return said.length ? Object.fromEntries(said) : null;
}

/* ---------- a guest ---------- */

const DIETS: readonly string[] = ["vegetarian", "vegan", "pescatarian", "halal"];
const COLUMN_DIETS: readonly string[] = ["vegetarian", "vegan", "pescatarian"];
const HALAL = /^halal\b[\s,;:.]*/i;
const guestSum = (r: GuestRow): string => sumOf(r.firstName, r.lastName, r.rsvp, r.meal, r.dietary, r.isChild, r.plusOneOf);

/** Food as the columns say it. `old`: the page from before put `child` there by itself, so it isn't something anybody said. */
function foodIn(r: Pick<GuestRow, "meal" | "dietary">, old: boolean): Pick<Person, "diet" | "allergy" | "ate"> {
  const text = clean(r.dietary, 400);
  const halal = !COLUMN_DIETS.includes(r.meal) && text !== null && HALAL.test(text);
  const diet = (COLUMN_DIETS.includes(r.meal) ? r.meal : halal ? "halal" : null) as Diet | null;
  const allergy = clean(halal ? text.replace(HALAL, "") : text, 300);
  return { diet, allergy, ate: diet !== null || allergy !== null || r.meal === "no_preference" || (r.meal === "child" && !old) };
}

/** `brings`: somebody is here as their guest. */
function personOf(r: GuestRow, h: HouseholdRow, brings: boolean, c: RowContext): Person {
  const more = moreOf(r);
  const kept = whole<Person>(more, guestSum(r));
  if (kept) return kept;
  const reply: Reply | null = r.rsvp === "attending" ? "yes" : r.rsvp === "not_attending" ? "no" : null;
  const other: Reply = reply === "yes" ? "no" : "yes";
  let said: Pick<Person, "how" | "on" | "before"> = { how: null, on: null, before: null };
  if (reply) {
    const same = more?.[reply];
    const was = more?.[other];
    if (isMap(same) && isDay(same.on)) {
      said = { how: same.how === "link" ? "link" : "told", on: same.on, before: isDay(same.before) ? { reply: other, on: same.before } : null };
    } else {
      // The old page: when is on the household, and on the guest when it has been changed since the tools wrote it.
      const on = notAfter(c.dayOf(!more && h.repliedAt ? h.repliedAt : r.updatedAt), c.today);
      const before: Before | null = isMap(was) && isDay(was.on) && was.on <= on ? { reply: other, on: was.on } : null;
      said = { how: !more && h.replyVia === "link" ? "link" : "told", on, before };
    }
  }
  const food = isMap(more?.food) && more.food.at === sumOf(r.meal, r.dietary)
    ? { diet: DIETS.includes(more.food.diet as string) ? (more.food.diet as Diet) : null, allergy: words(more.food.allergy), ate: more.food.ate === true }
    : foodIn(r, more === null && r.isChild);
  // For the screens from before, and for a family on its own page, a child's meal is the only way to say that somebody is a child.
  // It can't mean that of somebody who brings a guest or is one of two: that is a grown-up who would like one.
  const child = r.isChild || (r.meal === "child" && !brings && !more?.pair);
  let first = G.clean(r.firstName, 60);
  let last = G.clean(r.lastName, 60);
  if (!first && last) [first, last] = [last, ""];
  return {
    id: r.id, first, last, child, plusOf: r.plusOneOf, pair: words(more?.pair), reply, ...said, ...food,
    needs: words(more?.needs), short: words(more?.short),
  };
}

/** `old`: what the row says now. A name with a space too many in it stays as it was typed for as long as nobody types it again, and so does what they eat. */
function guestRow(p: Person, h: HouseholdRow, old: GuestRow | undefined, brings: boolean, sortOrder: number, c: RowContext, w: Written): GuestRow {
  const was = old ? personOf(old, h, brings, c) : null;
  if (old && was && old.householdId === h.id && old.sortOrder === sortOrder && alike(was, p)) return old;
  const keep = <K extends "firstName" | "lastName">(column: K, mine: string, before: string | undefined): string | null => (old && before === mine ? old[column] : mine || null);
  const meal = p.diet && COLUMN_DIETS.includes(p.diet) ? p.diet : p.diet === "halal" ? "no_preference" : p.ate ? (p.child ? "child" : "no_preference") : "not_provided";
  const dietary = p.diet === "halal" ? ["Halal", p.allergy].filter(Boolean).join(", ") : p.allergy;
  // A child's meal says more than what they eat, so it only stays with somebody it still says the right thing of.
  const sameFood = old && was && was.diet === p.diet && was.allergy === p.allergy && was.ate === p.ate && (old.meal !== "child" || (p.ate && was.child === p.child && was.pair === p.pair));
  const columns = {
    firstName: keep("firstName", p.first, was?.first), lastName: keep("lastName", p.last, was?.last),
    rsvp: p.reply === "yes" ? "attending" : p.reply === "no" ? "not_attending" : "awaiting",
    meal: sameFood ? old.meal : meal, dietary: sameFood ? old.dietary : dietary, isChild: p.child, plusOneOf: p.plusOf,
  };
  const more: More = {
    ...(p.reply && { [p.reply]: { how: p.how, on: p.on, before: p.before?.on } }),
    pair: p.pair ?? undefined, needs: p.needs ?? undefined, short: p.short ?? undefined,
  };
  if (!alike(foodIn(columns, false), { diet: p.diet, allergy: p.allergy, ate: p.ate })) more.food = { at: sumOf(columns.meal, columns.dietary), diet: p.diet, allergy: p.allergy, ate: p.ate };
  const row: GuestRow = {
    ...columns, id: p.id, workspaceId: c.workspaceId, householdId: h.id, sortOrder, createdAt: old?.createdAt ?? w.at, updatedAt: w.at, more: written(more),
  };
  return sure(row, p, (r) => personOf(r, h, brings, c), guestSum(row));
}

/* ---------- a household ---------- */

const LISTS = ["said", "food", "needs", "named"] as const;
/** What came from their page, without the lists that are empty. */
const short = (c: Came): More => ({ on: c.on, ...Object.fromEntries(LISTS.filter((k) => c[k].length).map((k) => [k, c[k]])), ...(c.note && { note: true }) });
const cameOf = (x: unknown): Came[] => list(x).filter(isMap).map((c) => ({ on: String(c.on), said: ids(c.said), food: ids(c.food), needs: ids(c.needs), named: ids(c.named), note: c.note === true }));
const notAfter = (a: string, b: string): string => (a > b ? b : a);
const householdSum = (r: HouseholdRow): string => sumOf(r.name, r.email, r.phone, r.address, r.groupLabel, r.invitedTo, r.invitation, r.notes, r.lookingAfter, r.lastReminder, r.replyNote);
type House = Omit<Household, "people">;
/** Texts of a household, and as how many letters of each the tools show. */
const TEXTS = { email: ["email", 254], phone: ["phone", 60], address: ["address", 500], group: ["groupLabel", 120], ours: ["notes", 1000], note: ["replyNote", 1000] } as const;

function houseOf(r: HouseholdRow, people: readonly Person[], c: RowContext, places: Places): House {
  const all = moreOf(r);
  // Only the day they were asked, kept by `links.ts`: the tools have never written this household.
  const more = all?.old === true ? null : all;
  const kept = whole<House>(more, householdSum(r));
  if (kept) return kept;
  const invited: InvitedTo = r.invitedTo === "evening" ? "evening" : "day";
  const last = day(r.lastReminder);
  let sent: string | null = null;
  let undated = false;
  if (r.invitation === "sent" && isDay(more?.sent)) {
    sent = more.sent;
    undated = more.undated === true;
  } else if (r.invitation === "sent" || (!more && last)) {
    // The old pages never kept the day. It is no later than the reminder, and the tools say that nobody knows it.
    sent = notAfter(notAfter(c.dayOf(number(all?.asked) ?? r.replyLinkAt ?? r.createdAt), last ?? c.today), c.today);
    undated = true;
  }
  const again = sent ? [...ids(more?.again).filter((d) => isDay(d) && d >= sent! && (!last || d <= last)), ...(last ? [last < sent ? sent : last] : [])] : [];
  let came: Came[] = cameOf(more?.came);
  if (!more && r.replyVia === "link" && r.repliedAt) {
    const said = people.filter((p) => p.reply).map((p) => p.id);
    const food = people.filter((p) => p.ate).map((p) => p.id);
    if (said.length || food.length || r.replyNote) came = [{ on: notAfter(c.dayOf(r.repliedAt), c.today), said, food, needs: [], named: [], note: clean(r.replyNote, 1000) !== null }];
  }
  const by = r.lookingAfter;
  const theirs = by ? places.accounts.indexOf(by) : -1;
  const care = theirs >= 0 ? theirs : by === null || !c.accounts.some((a) => a.id === by) ? places.seats.indexOf(String(more?.care)) : -1;
  const was = more?.was;
  return {
    id: r.id, name: G.clean(r.name, 120) || G.householdName(people), invited, sent,
    sentFor: sent ? (more?.for === "day" || more?.for === "evening" ? more.for : invited) : null, again, undated,
    care: care === 0 || care === 1 ? care : null,
    was: isMap(was) ? ({ to: was.to, said: isMap(was.said) ? was.said : {}, came: cameOf(was.came) } as PutAside) : null,
    answers: came.length, came,
    group: clean(r.groupLabel, 120), note: clean(r.replyNote, 1000), ours: clean(r.notes, 1000), email: clean(r.email, 254), phone: clean(r.phone, 60), address: clean(r.address, 500),
    ...(Array.isArray(more?.newIn) && { newIn: ids(more.newIn) }), ...(isDay(more?.fed) && { fed: more.fed }),
  };
}

/** `link`: the one it had, when it was off the list until now. */
function householdRow({ people, ...h }: Household, old: HouseholdRow | undefined, was: Household | undefined, link: Partial<LinkColumns> | undefined, nr: number, c: RowContext, places: Places, w: Written): HouseholdRow {
  const before = was && (({ people: _, ...rest }) => rest)(was);
  const answers = (l: readonly Person[]) => l.map((p) => [p.id, p.reply, p.how, p.on, p.diet, p.allergy, p.ate]);
  const answered = !was || !alike(answers(was.people), answers(people)) || was.note !== h.note || !alike(was.came, h.came);
  if (old && alike(before, h) && nrOf(old) === nr && !answered) return old;
  const texts = Object.fromEntries(Object.entries(TEXTS).map(([k, [column]]) => [column, old && before && before[k as keyof typeof TEXTS] === h[k as keyof typeof TEXTS] ? old[column] : h[k as keyof typeof TEXTS]])) as Pick<HouseholdRow, "email" | "phone" | "address" | "groupLabel" | "notes" | "replyNote">;
  // Somebody else in the planning looks after them. The tools know only the couple, so that stays until one of the two takes it over.
  const looksAfter = old && before && before.care === h.care ? old.lookingAfter : h.care === null ? null : places.accounts[h.care];
  let reply: Pick<HouseholdRow, "replyVia" | "repliedAt"> = { replyVia: old?.replyVia ?? null, repliedAt: old?.repliedAt ?? null };
  if (answered) {
    const last = [...people.filter((p) => p.reply).map((p) => ({ on: p.on!, how: p.how })), ...h.came.map((x) => ({ on: x.on, how: "link" as const }))].reduce<{ on: string; how: string | null } | null>((a, x) => (!a || x.on > a.on || (x.on === a.on && x.how === "link") ? x : a), null);
    reply = last ? { replyVia: last.how === "link" ? "link" : w.by, repliedAt: last.on === c.today || c.dayOf(w.at) === last.on ? w.at : Date.parse(`${last.on}T12:00:00Z`) / 1000 } : { replyVia: null, repliedAt: null };
  }
  const row: HouseholdRow = {
    id: h.id, workspaceId: c.workspaceId, ...texts, name: old && before?.name === h.name ? old.name : h.name,
    invitedTo: h.invited, invitation: h.sent ? "sent" : "not_sent", lookingAfter: looksAfter, lastReminder: h.again.at(-1) ?? null, ...reply,
    createdBy: old?.createdBy ?? w.by, createdAt: old?.createdAt ?? w.at, updatedAt: w.at,
    ...linkOf(old ?? link), more: null,
  };
  row.more = written({
    ...(h.sent && { sent: h.sent, for: h.sentFor }), undated: h.undated || undefined, again: h.again.length > 1 ? h.again.slice(0, -1) : undefined,
    was: h.was ? { to: h.was.to, said: h.was.said, came: h.was.came.map(short) } : undefined, came: h.came.length ? h.came.map(short) : undefined, newIn: h.newIn, fed: h.fed,
    // Without an account of their own, only this says which of the two it is.
    care: h.care !== null && (!looksAfter || looksAfter !== places.accounts[h.care]) ? places.seats[h.care] : undefined, nr: nr === row.createdAt ? undefined : nr,
  });
  return sure(row, h, (r) => houseOf(r, people, c, places), householdSum(row));
}

/* ---------- money ---------- */

const costSum = (r: CostRow): string => sumOf(r.state, r.amountCents, r.perAdultCents, r.perChildCents);
const costWhole = (r: CostRow): string => sumOf(r.name, r.category, r.state, r.amountCents, r.supplier, r.phone, r.email, r.hours, r.note, r.perAdultCents, r.perChildCents);
const paySum = (r: PaymentRow): string => sumOf(r.label, r.amountCents, r.due, r.paid);
const parts = (x: unknown): Share[] => list(x).filter(Array.isArray).map((y) => ({ from: String(y[0]), amount: number(y[1]) ?? 0 }));
const pairs = (l: readonly Share[]): [string, number][] => l.map((x) => [x.from, x.amount]);

function payOf(r: PaymentRow, own: string): Pay {
  const more = moreOf(r);
  const kept = whole<Pay>(more, paySum(r));
  if (kept) return kept;
  const rest = !r.paid && more?.rest === r.amountCents;
  const said = parts(more?.parts);
  return {
    id: r.id, label: r.label, amount: rest ? number(more?.was) ?? 0 : r.amountCents, due: day(r.due), paid: day(r.paid),
    parts: !r.paid || !r.amountCents ? [] : total(said, (x) => x.amount) === r.amountCents ? said : [{ from: own, amount: r.amountCents }],
    rest, ...(more && "how" in more && { how: more.how as string | null }), ...(more?.typed === true && { typed: true }), ...(words(more?.off) && { off: more!.off as string }), ...(number(more?.asked) !== null && { asked: more!.asked as number }),
    ...(Array.isArray(more?.gave) && { gave: { to: String(more.gave[0]), n: number(more.gave[1]) ?? 0 } }),
  };
}
/** `amount`: what it comes to now. What is left of a price is worked out, and Home and Calendar read it here. */
function paymentRow(p: Pay, costId: string, amount: number, own: string, old: PaymentRow | undefined, sortOrder: number, c: RowContext, w: Written): PaymentRow {
  if (old && old.costId === costId && old.sortOrder === sortOrder && old.amountCents === amount && moreOf(old) && alike(payOf(old, own), p)) return old;
  const more: More = {
    rest: p.rest ? amount : undefined, was: (p.rest && p.amount) || undefined, parts: p.paid && !alike(p.parts, [{ from: own, amount: p.amount }]) ? pairs(p.parts) : undefined,
    ...("how" in p && { how: p.how }), ...("typed" in p && { typed: p.typed }), off: p.off, asked: p.asked, gave: p.gave && [p.gave.to, p.gave.n],
  };
  const row: PaymentRow = {
    id: p.id, workspaceId: c.workspaceId, costId, label: p.label, amountCents: amount, due: p.due, paid: p.paid,
    recordedBy: old && old.paid === p.paid ? old.recordedBy : p.paid ? w.by : null, sortOrder, createdAt: old?.createdAt ?? w.at, updatedAt: w.at, more: written(more),
  };
  return sure(row, p, (r) => payOf(r, own), paySum(row));
}

const quoteSum = (r: QuoteRow): string => sumOf(r.supplier, r.amountCents, r.note);
const quoteOf = (r: QuoteRow): Quote => whole<Quote>(moreOf(r), quoteSum(r)) ?? { id: r.id, who: r.supplier, amount: r.amountCents, note: r.note };
function quoteRow(q: Quote, costId: string, old: QuoteRow | undefined, nr: number, c: RowContext, w: Written): QuoteRow {
  if (old && old.costId === costId && nrOf(old) === nr && alike(quoteOf(old), q)) return old;
  const createdAt = old?.createdAt ?? w.at;
  const row: QuoteRow = { id: q.id, workspaceId: c.workspaceId, costId, supplier: q.who, amountCents: q.amount, note: q.note, createdAt, more: nr === createdAt ? null : written({ nr }) };
  return sure(row, q, quoteOf, quoteSum(row));
}

/** The hours a supplier is there had a field of their own. The tools have one note, so they stand in front of it. */
const noteOf = (r: Pick<CostRow, "hours" | "note">): string | null => [r.hours?.trim(), r.note].filter(Boolean).join(". ") || null;
const headOf = (r: CostRow) => (r.perAdultCents !== null ? { adult: r.perAdultCents, child: r.perChildCents ?? 0 } : null);

/** Without the bills that follow the count: `typed` is how it was last typed, and is kept beside it. */
function costOf(r: CostRow, pays: Pay[], quotes: Quote[]): Cost {
  const more = moreOf(r);
  const kept = whole<Omit<Cost, "pays" | "quotes">>(more, costWhole(r));
  if (kept) return { ...kept, pays, quotes };
  const base = {
    id: r.id, name: (r.name.length === 120 && words(more?.name)) || r.name, group: r.category, who: r.supplier || null, phone: r.phone || null, email: r.email || null, note: noteOf(r),
    split: null, pays, quotes,
  };
  if (!more) {
    const state = r.state === "booked" ? "agreed" : "guess";
    const head = headOf(r);
    return { ...base, state, amount: head ? null : r.amountCents || (state === "agreed" ? 0 : null), guess: r.amountCents || null, head };
  }
  const now = more.at === costSum(r);
  const off = now && isMap(more.off) ? more.off : null;
  const each = more.each === true && now;
  const head = headOf(r);
  const state: Cost["state"] = off ? "cancelled" : r.state === "booked" ? "agreed" : r.state === "set_aside" ? "aside" : "guess";
  const open = more.open === true && now;
  const amount = now && "amount" in more ? number(more.amount) : (head && !each) || (each && !open) || (state === "guess" && r.amountCents === 0) ? null : r.amountCents;
  return {
    ...base, state, amount, guess: "plan" in more ? number(more.plan) : amount, head: each ? null : head,
    ...(more.about === true && { about: true }), ...(open && { open: true }), ...(each && { each: head! }), ...(words(more.usual) && { usual: more.usual as string }),
    ...(number(more.typed) !== null && { typed: more.typed as number }), ...(isMap(more.headWas) && { headWas: more.headWas as Cost["headWas"] }),
    ...(off && { kept: number(off.kept), refunded: words(off.refunded), ...(Array.isArray(off.backTo) && { backTo: parts(off.backTo) }) }),
    ...(!off && isMap(more.was) && { ...("kept" in more.was && { kept: null }), ...("refunded" in more.was && { refunded: null }), ...("backTo" in more.was && { backTo: [] }) }),
  };
}

/** What is lined up of a price, paid or not. */
const linedUp = (pays: readonly Pay[]): number => total(pays, (p) => (p.rest ? 0 : p.amount));
/**
 * The old page doesn't show a payment without a day. There so much of the
 * price "has no date yet", and giving it one makes a payment of its own. So
 * when more is lined up than something costs, what has no day gives way: first
 * the one that asks for just what is too much.
 */
function dated(pays: Pay[], price: number): Pay[] {
  let over = linedUp(pays) - price;
  const open = pays.filter((p) => !p.due && !p.paid && !p.rest && p.amount > 0);
  if (over <= 0 || !open.length) return pays;
  const same = open.find((p) => p.amount === over);
  const left = new Map((same ? [same] : open).map((p) => { const less = Math.min(over, p.amount); over -= less; return [p, p.amount - less]; }));
  return pays.flatMap((p) => { const amount = left.get(p) ?? p.amount; return amount === p.amount ? [p] : amount ? [{ ...p, amount }] : []; });
}

/**
 * On the old page the payments and the price never had to agree. Here they do:
 * what is lined up can make a cost more, never less, and what nobody lined up
 * is one more payment, without a day. What the tools wrote comes out as it is.
 */
function evened(r: CostRow, k: Cost): Cost {
  if (k.state === "cancelled" || (k.state !== "agreed" && !k.pays.length)) return k;
  const old = moreOf(r) === null;
  let out: Cost = k.state === "agreed" ? k : { ...k, state: "agreed", amount: k.head ? null : k.amount ?? 0, about: true };
  // What it came to when it was written. That is more than its price when more than the price was paid, and then it is as it should be.
  const price = r.amountCents;
  out = { ...out, pays: dated(out.pays, price) };
  const lined = linedUp(out.pays);
  if (out.open) return lined === out.amount || out.pays.some((p) => p.rest) ? out : { ...out, amount: lined };
  // More than each person comes to, too: then the sum is the price, and what it was for each is kept.
  if (lined > price) out = { ...out, amount: lined, head: null, ...(out.head && { headWas: out.head }) };
  const left = Math.max(price, lined) - lined;
  const rest = out.pays.find((p) => p.rest);
  if (rest || (!left && !old)) return out;
  const last = (a: Pay, b: Pay) => ((a.due ?? "9") < (b.due ?? "9") ? 1 : -1);
  // One that says no amount is what is left. When all of it is lined up, the last one is: it follows the price from now on, as it did in their heads.
  const open = out.pays.filter((p) => !p.paid && (left ? !p.amount : p.amount)).sort(last)[0];
  if (open) return { ...out, pays: out.pays.map((p) => (p === open ? { ...p, amount: 0, rest: true } : p)) };
  if (!left) return out;
  let n = 0;
  while (out.pays.some((p) => p.id === `${r.id}-s${n}`)) n++;
  return { ...out, pays: [...out.pays, { id: `${r.id}-s${n}`, label: out.pays.length ? "Last payment" : "In full", amount: 0, due: null, paid: null, parts: [], rest: true }] };
}

/** `handled`: who handled it when it was taken off. The tools don't show it, and it is theirs again when it comes back. */
function costRow(k: Cost, comes: number, typed: Cost | undefined, old: CostRow | undefined, handled: string | undefined, sortOrder: number, wasTyped: Cost | undefined, payments: readonly PaymentRow[], c: RowContext, w: Written): CostRow {
  const { pays: _p, quotes: _q, ...own } = k;
  const at1 = sumOf(comes, payments.map((p) => [p.id, p.label, p.amountCents, p.due, p.paid]));
  // What a row says of its cost depends on the payments beside it, so it is read with those there are now.
  const says = (r: CostRow) => (({ pays: _a, quotes: _b, ...rest }) => rest)(evened(r, costOf(r, k.pays, k.quotes)));
  if (old && old.sortOrder === sortOrder && old.amountCents === comes && moreOf(old) && alike(says(old), own) && alike(typed ?? null, wasTyped ?? null) && (!typed || moreOf(old)?.asTyped && (moreOf(old)!.asTyped as More).at === at1)) return old;
  const head = k.head ?? k.each ?? null;
  const cancelled = k.state === "cancelled";
  const sameNote = old && noteOf(old) === k.note;
  const row: CostRow = {
    id: k.id, workspaceId: c.workspaceId, name: k.name.slice(0, 120), category: k.group,
    state: k.state === "guess" ? "estimate" : k.state === "aside" ? "set_aside" : "booked", amountCents: comes,
    supplier: k.who, phone: k.phone, email: k.email, lookingAfter: old ? old.lookingAfter : handled ?? null, hours: sameNote ? old.hours : null, note: sameNote ? old.note : k.note,
    perAdultCents: head?.adult ?? null, perChildCents: head?.child ?? null, sortOrder, createdAt: old?.createdAt ?? w.at, updatedAt: w.at, more: null,
  };
  const more: More = {
    at: costSum(row), name: k.name.length > 120 ? k.name : undefined, about: k.about || undefined, open: k.open || undefined, each: k.each ? true : undefined, usual: k.usual,
    typed: k.typed, headWas: k.headWas,
    off: cancelled ? { kept: k.kept, refunded: k.refunded ?? undefined, backTo: k.backTo && pairs(k.backTo) } : undefined,
    was: !cancelled && ("kept" in k || "refunded" in k || "backTo" in k) ? { ...("kept" in k && { kept: null }), ...("refunded" in k && { refunded: null }), ...("backTo" in k && { backTo: null }) } : undefined,
    asTyped: typed && { at: at1, steps: diff(k, typed) },
  };
  row.more = written(more);
  let back = costOf(row, k.pays, k.quotes);
  if (back.amount !== k.amount) {
    row.more = written(Object.assign(more, { amount: k.amount }));
    back = costOf(row, k.pays, k.quotes);
  }
  if (back.guess !== k.guess) row.more = written(Object.assign(more, { plan: k.guess }));
  return sure(row, own, says, costWhole(row));
}
/** The bills as somebody typed them, before the count made something else of them. Only while cost and bills are as they were then. */
function typedOf(r: CostRow, k: Cost, payments: readonly PaymentRow[]): Cost | null {
  const kept = moreOf(r)?.asTyped;
  if (!isMap(kept) || kept.at !== sumOf(r.amountCents, payments.map((p) => [p.id, p.label, p.amountCents, p.due, p.paid]))) return null;
  return apply(k, list(kept.steps) as Step[]);
}

/**
 * Money held back for surprises. On the page from before it was a cost of a
 * kind of its own, and there could be several. In the tools it is one sum
 * beside the costs. It stays in those rows, whoever typed it, so both say the same.
 */
function heldBack(rows: WeddingRows): CostRow[] {
  const spent = new Set(rows.payments.map((p) => p.costId));
  return rows.costs.filter((r) => r.state === "set_aside" && moreOf(r) === null && !spent.has(r.id)).sort(bySort);
}
/** The rows of another sum: the first one takes it, and the others go. */
function heldRows(sum: number, was: CostRow[], last: number, c: RowContext, w: Written): CostRow[] {
  if (sum === total(was, (r) => r.amountCents)) return was;
  if (!sum) return [];
  if (was[0]) return [{ ...was[0], amountCents: sum, updatedAt: w.at }];
  return [{
    id: `wc-${(w.id ?? (() => crypto.randomUUID()))()}`, workspaceId: c.workspaceId, name: "Held back for surprises", category: "Just in case", state: "set_aside", amountCents: sum, supplier: null, phone: null, email: null, lookingAfter: null,
    hours: null, note: null, perAdultCents: null, perChildCents: null, sortOrder: last + 1, createdAt: w.at, updatedAt: w.at, more: null,
  }];
}

const sourceSum = (r: SourceRow): string => sumOf(r.promisedCents, r.arrivedCents, r.arrives);
/** What everybody gives, as the rows say it. */
const givenSum = (rows: readonly SourceRow[]): string => sumOf(rows.map((r) => [r.id, r.promisedCents] as const).sort(([a], [b]) => (a < b ? -1 : 1)));
const come = (x: unknown): Gift[] => list(x).filter(Array.isArray).map((g) => ({ id: String(g[0]), amount: number(g[1]) ?? 0, due: day(g[2]), on: null }));
/** What is still to come of `gives`. On the day they said, and without one for as much as they never spoke of. */
function toCome(r: SourceRow, gives: number): Gift[] {
  const left = gives - r.arrivedCents;
  const dated = day(r.arrives) ? Math.min(left, Math.max(0, r.promisedCents - r.arrivedCents)) : 0;
  return [["still to come", dated, r.arrives] as const, ["and the rest", left - dated, null] as const].flatMap(([what, amount, due]) => (amount > 0 ? [{ id: namedId("gi-", r.id, what), amount, due, on: null }] : []));
}
/** Without what is here: the tools work that out anew each time. */
const bare = (p: Giver): Giver => ({ ...p, gifts: p.gifts.filter((g) => !g.on) });
/** Somebody who gives something. */
function giverOf(r: SourceRow): Giver {
  const more = moreOf(r);
  const now = more?.at === sourceSum(r);
  return { id: r.id, name: r.name, promised: now && "said" in more ? number(more.said) : r.promisedCents || null, for: null, gifts: now ? come(more.come) : toCome(r, r.promisedCents) };
}
/**
 * The couple's own money. In the tools it is whatever nobody else gives
 * (`gives`), so on the page from before they may have typed more or less of
 * it. What they said had arrived is here, and the rest is still to come.
 */
function oursOf(r: SourceRow, gives: number): Giver {
  const more = moreOf(r);
  return { id: r.id, name: r.name, promised: null, for: null, gifts: more?.at === sourceSum(r) ? come(more.come) : toCome(r, gives) };
}
/** `touched`: somebody changed the budget, or what anybody gives. Until then what the couple typed for themselves on the page from before stays as it is, and after that `said` keeps it. */
function sourceRow(p: Giver, own: boolean, gives: number, touched: boolean, old: SourceRow | undefined, sortOrder: number, c: RowContext, w: Written): SourceRow {
  const { gifts: open } = bare(p);
  const was = moreOf(old ?? null);
  const right = old && (own && !was ? !touched : old.promisedCents === gives && (!was || own === (was.own === true)));
  if (right && old.sortOrder === sortOrder && alike(own ? oursOf(old, gives) : giverOf(old), bare(p))) return old;
  const dues = open.flatMap((g) => (g.due ? [g.due] : [])).sort();
  const row: SourceRow = {
    id: p.id, workspaceId: c.workspaceId, name: p.name, promisedCents: gives, arrivedCents: Math.max(0, gives - total(open, (g) => g.amount)), arrives: dues[0] ?? null,
    covers: old?.covers ?? null, coversCostId: old?.coversCostId ?? null, sortOrder, createdAt: old?.createdAt ?? w.at, updatedAt: w.at, more: null,
  };
  const said = own ? { said: was ? was.said : old?.promisedCents } : p.promised !== (gives || null) && { said: p.promised };
  row.more = written({ at: sourceSum(row), own: own || undefined, come: open.length ? open.map((g) => [g.id, g.amount, g.due]) : undefined, ...said });
  return row;
}

/* ---------- the room ---------- */

/** The room of the old plan, whose tables stood at a part of its width and height. */
const WIDE = 1580;
const HIGH = 760;
const near = (n: number): number => Math.round(n * 1e4) / 1e4;
const tableOf = (r: TableRow, w: number, h: number, seats: (string | null)[]): Table => {
  const more = moreOf(r);
  const at = Array.isArray(more?.xy) && more.xy[0] === sumOf(r.x, r.y) ? more.xy : null;
  return {
    id: shortId(r.workspaceId, r.id), name: r.name, cap: seats.length, shape: r.shape === "long" ? "long" : "round", sides: r.oneSide ? 1 : 2, rot: number(more?.rot) ?? 0,
    x: at ? number(at[1]) ?? 0 : near(r.x * w), y: at ? number(at[2]) ?? 0 : near(r.y * h), seats,
    ...(number(more?.no) !== null && { no: more!.no as number }), ...(words(more?.of) && { of: more!.of as string }), ...(number(more?.gap) !== null && { gap: more!.gap as number }),
  };
};
function tableRow(t: Table, i: number, of: number, w: number, h: number, old: TableRow | undefined, c: RowContext, by: Written): TableRow {
  // A room nobody has seen yet has no places. The old page needs some, so there the tables stand in rows.
  const across = Math.ceil(Math.sqrt(of * 2));
  const x = w ? t.x / w : (i % across + 0.5) / across;
  const y = h ? t.y / h : (Math.floor(i / across) + 0.5) / Math.ceil(of / across);
  const row: TableRow = {
    id: tableId(c.workspaceId, t.id), workspaceId: c.workspaceId, number: i + 1, name: t.name, shape: t.shape, places: t.cap, x, y, oneSide: t.sides === 1,
    createdAt: old?.createdAt ?? by.at, updatedAt: by.at, more: null,
  };
  const exact = near(x * w) === t.x && near(y * h) === t.y;
  row.more = written({ rot: t.rot || undefined, xy: exact ? undefined : [sumOf(x, y), t.x, t.y], no: t.no, of: t.of, gap: t.gap });
  const same = old && moreOf(old) && alike({ ...old, updatedAt: 0, more: moreOf(old) }, { ...row, updatedAt: 0, more: moreOf(row) });
  return same ? old : row;
}

/** Everybody on a chair, by place. Two on one chair, or one beyond the last: they get the next that is free, and a full table grows. */
function chairs(cap: number, sitting: readonly { id: string; at: number }[]): (string | null)[] {
  const seats: (string | null)[] = Array.from({ length: Math.max(1, Math.min(60, cap)) }, () => null);
  const over: string[] = [];
  for (const { id, at } of sitting) {
    if (Number.isInteger(at) && at >= 0 && at < seats.length && seats[at] === null) seats[at] = id;
    else over.push(id);
  }
  for (const id of over) {
    const free = seats.indexOf(null);
    if (free >= 0) seats[free] = id;
    else if (seats.length < 60) seats.push(id);
  }
  return seats;
}

/* ---------- the run sheet ---------- */

/** What there is while nobody has touched it. */
export const NO_RUN: RunPart = { list: [], given: [], live: { on: null, done: {}, late: null } };

const inJson = (text: string | null): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(text ?? "null");
    return isMap(value) ? value : {};
  } catch {
    return {};
  }
};
/** How late they are, among the presses. No thing has this for its id. */
export const LATE = "";
/**
 * When each thing was last pressed on the day, in seconds, whoever pressed it.
 * It stands beside `live` and the wedding doesn't have it: only the server asks,
 * when a press comes in that had to wait for a signal (`run-sheet.ts`).
 */
export const pressedIn = (r: Pick<RunRow, "live"> | null): Record<string, number> => {
  const { pressed } = inJson(r?.live ?? null);
  return isMap(pressed) ? (pressed as Record<string, number>) : {};
};
/** As many as there can be ticks. */
const PRESSES = 200;
function presses(r: RunRow | null, before: RunLive, live: RunLive, at: number): Record<string, number> | undefined {
  const same = live.on === before.on, was = same ? before : NO_RUN.live;
  const ids = Object.keys({ ...was.done, ...live.done }).filter((id) => was.done[id] !== live.done[id]);
  // Whoever said so may be forgotten in between. That is no press.
  if (was.late?.from !== live.late?.from || was.late?.by !== live.late?.by) ids.push(LATE);
  const all = [...Object.entries(same ? pressedIn(r) : {}).filter(([id]) => !ids.includes(id)), ...ids.map((id) => [id, at] as const)];
  return all.length ? Object.fromEntries(all.slice(-PRESSES)) : undefined;
}

/** Field by field, and whoever said so by the name that `named` gives them. */
const lateOf = (late: RunLive["late"], named: (id: string) => string): RunLive["late"] => late && { from: late.from, by: late.by, ...(late.who && { who: named(late.who) }) };

function runPart(r: RunRow | null, places: Places): RunPart {
  if (!r) return NO_RUN;
  const { list: things, given, without } = moreOf(r) ?? {};
  const { on, done, late } = inJson(r.live);
  return {
    list: (list(things) as RunThing[]).map((x) => (x.who ? { ...x, who: x.who.map((id) => unplaced(places, id)) } : x)),
    given: (list(given) as RunGiven[]).map((x) => ({ ...x, id: unplaced(places, x.id) })),
    live: { on: day(on), done: isMap(done) ? (done as Record<string, number>) : {}, late: isMap(late) ? lateOf(late as RunLive["late"], (id) => unplaced(places, id)) : null },
    ...(Array.isArray(without) && { without: without as RunPart["without"] }),
  };
}
/** Who has the run sheet, by the ids of their links. */
export const givenIn = (r: Pick<RunRow, "more"> | null): string[] => (list(moreOf(r)?.given) as RunGiven[]).map((x) => x.id);
/** `at`: when it was pressed, for what happened on the day. */
export function runRow(run: RunPart, r: RunRow | null, c: RowContext, w: Written, at = w.at): RunRow | null {
  const places = placesOf(c), { live: before, ...was } = runPart(r, places), { live, ...rest } = run;
  const typed = alike(rest, was), stood = alike(live, before);
  if (typed && stood) return r;
  const more = { ...rest, list: rest.list.map((x) => (x.who ? { ...x, who: x.who.map((id) => placed(places, id)) } : x)), given: rest.given.map((x) => ({ ...x, id: placed(places, x.id) })) };
  return {
    workspaceId: c.workspaceId, updatedBy: w.by, updatedAt: w.at,
    more: typed ? r?.more ?? null : written(more), live: stood ? r?.live ?? null : written({ ...live, late: lateOf(live.late, (id) => placed(places, id)), pressed: presses(r, before, live, at) }),
  };
}

/* ---------- the whole wedding ---------- */

type Raw = Readonly<{
  W: Wedding;
  /** In the wedding, and in no row yet: what every wedding starts with. It is written when somebody changes it. */
  virtual: Readonly<{ own: Giver | null; room: boolean }>;
  places: Places;
}>;
const raws = new WeakMap<WeddingRows, { c: RowContext; raw: Raw }>();

function rawOf(rows: WeddingRows, c: RowContext): Raw {
  const had = raws.get(rows);
  if (had && had.c === c) return had.raw;
  const raw = build(rows, c);
  raws.set(rows, { c, raw });
  return raw;
}

function build(rows: WeddingRows, c: RowContext): Raw {
  const places = placesOf(c);
  const s = rows.settings;
  const top = moreOf(s);
  const part = (k: string): More | null => (isMap(top?.[k]) ? (top![k] as More) : null);

  /* the people */
  const inHouse = new Map<string, GuestRow[]>();
  for (const g of [...rows.guests].sort(bySort)) inHouse.set(g.householdId, [...(inHouse.get(g.householdId) ?? []), g]);
  const hosts = new Set(rows.guests.map((g) => g.plusOneOf));
  const households: Household[] = [];
  for (const r of [...rows.households].sort(byNr)) {
    const people = (inHouse.get(r.id) ?? []).map((g) => personOf(g, r, hosts.has(g.id), c));
    if (people.length) households.push({ ...houseOf(r, people, c, places), people });
  }
  const here = new Set(households.flatMap((h) => h.people.map((p) => p.id)));
  const P = part("people");
  const eats = (x: unknown): Eats => (isMap(x) ? { diet: DIETS.includes(x.diet as string) ? (x.diet as Diet) : null, allergy: words(x.allergy) } : { diet: null, allergy: null });
  const byPlace = <T>(x: unknown, f: (v: unknown) => T): [T, T] => [f(isMap(x) ? x[places.seats[0]] : null), f(isMap(x) ? x[places.seats[1]] : null)];
  const told = P?.told;
  const people: PeoplePart = {
    // The old pages had no such moment: whoever has sent an invitation is asking.
    asking: P?.asking === true || rows.households.some((r) => r.invitation === "sent" && !moreOf(r)?.sent && inHouse.has(r.id)),
    looked: day(P?.looked),
    told: isMap(told) ? ({ ...told, us: byPlace(told.us, (v) => words(v) ?? "") } as Told) : null,
    apart: [...rows.rules].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1)).filter((r) => shownRule(r, here)).map((r) => [r.guestA, r.guestB]),
    off: list(P?.off) as PeoplePart["off"], us: byPlace(P?.us, eats), ids: { h: 0, p: 0 }, households,
  };

  /* the money */
  const Q = part("money");
  const sources = [...rows.sources].sort(bySort);
  // A row the tools have written says itself whose money it is. One from before has only its name.
  const first = sources.find((r) => moreOf(r)?.own === true) ?? sources.find((r) => !moreOf(r) && M.ownName({ couple: c.couple.names ?? ["", ""] }, r.name));
  const paid = rows.payments.some((p) => p.paid);
  // Where nobody ever typed a budget it is what everybody gives together, and its column stays empty (`settingsRow`).
  const shown = list(Q?.shown);
  const budget = s?.budgetCents ?? (Q && !shown.length ? null : shown[0] === givenSum(sources) ? number(shown[1]) : total(sources, (r) => r.promisedCents) || null);
  // Whatever is paid was somebody's money, and a budget is theirs before it is anybody else's.
  const virtual: Giver | null = !first && (sources.length || paid || budget !== null) ? { id: namedId("ws-", c.workspaceId, "our savings"), name: "Our savings", promised: null, for: null, gifts: [] } : null;
  const own = first?.id ?? virtual?.id ?? "";
  const pays = new Map<string, PaymentRow[]>();
  for (const p of [...rows.payments].sort(bySort)) pays.set(p.costId, [...(pays.get(p.costId) ?? []), p]);
  const quotes = new Map<string, Quote[]>();
  for (const q of [...rows.quotes].sort(byNr)) quotes.set(q.costId, [...(quotes.get(q.costId) ?? []), quoteOf(q)]);
  const typed: Record<string, Cost> = {};
  const held = heldBack(rows);
  const aside = total(held, (r) => r.amountCents);
  const costs = rows.costs.filter((r) => !held.includes(r)).sort(bySort).map((r) => {
    const its = pays.get(r.id) ?? [];
    const cost = evened(r, costOf(r, its.map((p) => payOf(p, own)), quotes.get(r.id) ?? []));
    const was = typedOf(r, cost, its);
    if (was) typed[r.id] = was;
    return cost;
  });
  const others = sources.filter((r) => r !== first).map(giverOf);
  const left = Math.max(0, (budget ?? 0) - total(others, (p) => M.givesOf({ costs } as never, p)));
  const about = number(Q?.about);
  const money: MoneyPart = {
    budget, guests: about === null ? {} : { about }, later: ids(Q?.later), people: [...(first ? [oursOf(first, left)] : virtual ? [virtual] : []), ...others], costs, m: 2,
    ...((Q ? Q.usual === true : !rows.costs.length && !sources.length && budget === null) && { usual: true }), ...(aside > 0 && { aside }),
    ...(Array.isArray(Q?.gone) && { gone: Q.gone as MoneyPart["gone"] }), ...(Object.keys(typed).length && { typed }),
  };

  /* the room */
  const R = part("room");
  const fresh = !R && !rows.tables.length;
  const { tables: _, ...plain } = roomOf();
  const w = R ? number(R.w) ?? 0 : WIDE;
  const h = R ? number(R.h) ?? 0 : HIGH;
  const theirs = coupleAt(rows, c, places);
  const at = new Map<string, { id: string; at: number }[]>();
  for (const seat of [...rows.seats].sort((a, b) => a.position - b.position || (a.personId < b.personId ? -1 : 1))) {
    const id = theirs.get(seat.personId) ?? (here.has(seat.personId) ? seat.personId : null);
    if (id) at.set(seat.tableId, [...(at.get(seat.tableId) ?? []), { id, at: seat.position }]);
  }
  const tables = [...rows.tables].sort((a, b) => a.number - b.number || (a.id < b.id ? -1 : 1)).map((r) => tableOf(r, w, h, chairs(r.places, at.get(r.id) ?? [])));
  if (!R && tables.length) seatBoth(tables);
  const room: RoomPart = fresh ? roomOf() : R
    ? ({ ...plain, dance: { on: false }, ...R, tables } as unknown as RoomPart)
    : { ...plain, tables, dance: { on: false }, w, h };

  return { W: { rev: 0, day: dayPart(s, part("day"), c), people, money, room, run: runPart(rows.run, places) }, virtual: { own: virtual, room: fresh }, places };
}

function dayPart(s: SettingsRow | null, more: More | null, c: RowContext): WeddingDayPart {
  return {
    couple: c.couple.names ? [...c.couple.names] : ["", ""], called: c.couple.called, host: c.couple.host, day: c.day,
    place: clean(s?.venue ?? null, 80) ?? "", where: clean(s?.place ?? null, 80) ?? "", at: clean(s?.ceremonyTime ?? null, 80) ?? "", eveningAt: clean(s?.eveningTime ?? null, 80) ?? "",
    replyBy: day(s?.replyBy), finalBy: day(more?.finalBy), seats: s?.dinnerPlaces ?? null, meals: s?.mealsOn ?? false, today: c.today, cur: c.cur,
  };
}

/** A pair the tools can show: two people on the list, kept apart. "Sit together", and a rule with one of the couple, have no place in them. The row stays. */
const shownRule = (r: RuleRow, here: ReadonlySet<string>): boolean => r.kind === "apart" && here.has(r.guestA) && here.has(r.guestB);

/** Which of the couple sits on a seat of the rows: by place, or by account in a plan from before 24 December 2026 (`openPlan`). */
function coupleAt(rows: WeddingRows, c: RowContext, places: Places): Map<string, string> {
  const out = new Map<string, string>();
  const sat = new Set(rows.seats.map((x) => x.personId));
  places.seats.forEach((seat, i) => { if (sat.has(seat)) out.set(seat, PAIR[i as 0 | 1]); });
  const two = couplePlaces(c.couple, c.accounts.map((a) => a.name?.trim().split(/\s+/)[0] || null));
  COUPLE_SEATS.forEach((seat, i) => {
    const was = `${COUPLE_PREFIX}${c.accounts[two[i as 0 | 1].account]?.id}`;
    const who = PAIR[places.seats.indexOf(seat) as 0 | 1];
    if (sat.has(was) && ![...out.values()].includes(who)) out.set(was, who);
  });
  for (const id of sat) if (id.startsWith(COUPLE_PREFIX) && !out.has(id)) { const left = PAIR.find((who) => ![...out.values()].includes(who)); if (left) out.set(id, left); }
  return out;
}
/** The old page always had both of them at a table, the second beside the first. */
function seatBoth(tables: Table[]): void {
  const sits = (t: Table) => t.seats.some((id) => PAIR.includes(id as never));
  const at = tables.find(sits) ?? tables[0]!;
  for (const who of PAIR) {
    if (tables.some((t) => t.seats.includes(who))) continue;
    const beside = at.seats.findIndex((id) => PAIR.includes(id as never));
    const free = [beside + 1, beside - 1].find((i) => i >= 0 && at.seats[i] === null) ?? at.seats.indexOf(null);
    if (free >= 0) at.seats[free] = who;
    else at.seats.splice(beside + 1, 0, who);
    at.cap = at.seats.length;
  }
}

/** The newest day anything happened on. Somebody further east may be a day ahead, and then so is the wedding. */
function todayIn(W: Wedding, today: string): string {
  let last = today;
  const see = (d: string | null | undefined) => { if (d && d > last) last = d; };
  for (const h of W.people.households) {
    see(h.sent);
    see(h.again.at(-1));
    see(h.fed);
    see(h.came.at(-1)?.on);
    for (const p of h.people) see(p.on);
  }
  for (const k of W.money.costs) for (const p of k.pays) see(p.paid);
  see(W.people.told?.on);
  see(W.people.looked);
  for (const x of W.people.off) see(x.on);
  const next = addDays(today, 1);
  return last > next ? next : last;
}
/** A day that hasn't come yet becomes today. Only a clock that was wrong ever wrote one. */
function notYet(W: Wedding, today: string): Wedding {
  const back = <T>(x: T): T => JSON.parse(JSON.stringify(x), (k, v: unknown) => ((k === "on" || k === "sent" || k === "paid" || k === "looked" || k === "fed") && isDay(v) && v > today ? today : k === "again" && Array.isArray(v) ? v.map((d) => (typeof d === "string" && d > today ? today : d)) : v)) as T;
  const seen = (d: string | null | undefined) => !!d && d > today;
  const late = W.people.households.some((h) => seen(h.sent) || seen(h.again.at(-1)) || seen(h.fed) || h.came.some((x) => seen(x.on)) || h.people.some((p) => seen(p.on)))
    || seen(W.people.told?.on) || seen(W.people.looked) || W.people.off.some((x) => seen(x.on)) || W.money.costs.some((k) => k.pays.some((p) => seen(p.paid)));
  return late ? { ...W, people: back(W.people), money: back(W.money) } : W;
}

/** The wedding in these rows: settled and whole. */
export function toWedding(rows: WeddingRows, c: RowContext): Wedding {
  const raw = rawOf(rows, c).W;
  const today = todayIn(raw, c.today);
  const W = notYet(today === c.today ? raw : { ...raw, day: { ...raw.day, today } }, today);
  try {
    const N = settle(W);
    if (!wrong(N).length) return N;
  } catch {
    // Its sums can't even be done. Then it needs mending as well.
  }
  return mended(W);
}

/** The rows that say `W`. `was` are the rows as they are, and whatever in them says the same already stays the same object. */
export function toRows(W: Wedding, was: WeddingRows, c: RowContext, w: Written): WeddingRows {
  const { W: old, virtual, places } = rawOf(was, c);
  const find = <R extends { id: string }>(rows: readonly R[]) => { const m = new Map(rows.map((r) => [r.id, r])); return (id: string) => m.get(id); };
  const newId = w.id ?? (() => crypto.randomUUID());

  /* the people */
  const houseRow = find(was.households);
  const guestWas = find(was.guests);
  const oldHouse = find(old.people.households);
  const l = W.people.households;
  const linksOff = waitingIn<Partial<LinkColumns>>(moreOf(was.settings)?.links);
  const nrs = numbered(l.map((h) => { const r = houseRow(h.id); return r && oldHouse(h.id) ? { nr: nrOf(r), id: r.id } : null; }), w.at);
  const households = l.map((h, i) => householdRow(h, houseRow(h.id), oldHouse(h.id), linksOff[h.id], nrs[i]!, c, places, w));
  const guests = l.flatMap((h, i) => {
    const its = h.people.map((p) => { const r = guestWas(p.id); return r && r.householdId === h.id ? r : undefined; });
    const order = sorted(its);
    const hosts = new Set(h.people.map((p) => p.plusOf));
    return h.people.map((p, k) => guestRow(p, households[i]!, guestWas(p.id), hosts.has(p.id), order[k]!, c, w));
  });
  const here = new Set(guests.map((g) => g.id));
  const inHouse = new Set(households.map((h) => h.id));
  const shownHouses = new Set(old.people.households.map((h) => h.id));
  const shownGuests = new Set(old.people.households.flatMap((h) => h.people.map((p) => p.id)));
  const links = waiting(linksOff, inHouse, was.households.flatMap((r) => { const said = shownHouses.has(r.id) && !inHouse.has(r.id) ? linkSaid(r) : null; return said ? [[r.id, said] as const] : []; }));

  /* the money */
  const S = moneyFor(W);
  const costWas = find(was.costs);
  const payWas = find(was.payments);
  const quoteWas = find(was.quotes);
  const handledOff = waitingIn<string>(moreOf(was.settings)?.handled);
  const own = W.money.people[0]?.id ?? "";
  const costOrder = sorted(W.money.costs.map((k) => costWas(k.id)));
  const payments: PaymentRow[] = [];
  const quotes: QuoteRow[] = [];
  const costs = W.money.costs.map((k, i) => {
    const payOrder = sorted(k.pays.map((p) => { const r = payWas(p.id); return r?.costId === k.id ? r : undefined; }));
    const its = k.pays.map((p, j) => paymentRow(p, k.id, M.payAmount(S, k, p), own, payWas(p.id), payOrder[j]!, c, w));
    payments.push(...its);
    const quoteNrs = numbered(k.quotes.map((q) => { const r = quoteWas(q.id); return r?.costId === k.id ? { nr: nrOf(r), id: r.id } : null; }), w.at);
    quotes.push(...k.quotes.map((q, j) => quoteRow(q, k.id, quoteWas(q.id), quoteNrs[j]!, c, w)));
    return costRow(k, M.costOf(S, k), W.money.typed?.[k.id], costWas(k.id), handledOff[k.id], costOrder[i]!, old.money.typed?.[k.id], its, c, w);
  });
  const inMoney = new Set(costs.map((r) => r.id));
  const held = heldRows(W.money.aside ?? 0, heldBack(was).filter((r) => !inMoney.has(r.id)), Math.max(-1, ...costs.map((r) => r.sortOrder)), c, w);
  const inCosts = new Set([...inMoney, ...held.map((r) => r.id)]);
  const handled = waiting(handledOff, inCosts, was.costs.flatMap((r) => (r.lookingAfter && !inCosts.has(r.id) ? [[r.id, r.lookingAfter] as const] : [])));
  // What a gift was meant for is only said while that is there: the page from before can't save one that points at nothing.
  const sourceWas = find(was.sources.map((r) => (r.coversCostId && !inCosts.has(r.coversCostId) ? { ...r, coversCostId: null, updatedAt: w.at } : r)));
  const others = total(W.money.people.slice(1), (p) => M.givesOf(S, p));
  const [us, ...them] = W.money.people;
  const touched = W.money.budget !== old.money.budget || !alike(W.money.people.map(bare), old.money.people);
  const unsaid = virtual.own && us?.id === virtual.own.id && alike(bare(us), virtual.own) && (them.length > 0 || W.money.budget !== null || payments.some((p) => p.paid));
  const theirOrder = sorted(them.map((p) => sourceWas(p.id)));
  const sources = [
    ...(us && !unsaid ? [sourceRow(us, true, Math.max(0, (W.money.budget ?? 0) - others), touched, sourceWas(us.id), sourceWas(us.id)?.sortOrder ?? 0, c, w)] : []),
    ...them.map((p, i) => sourceRow(p, false, M.givesOf(S, p), touched, sourceWas(p.id), theirOrder[i]!, c, w)),
  ];

  /* the room */
  const sameRoom = virtual.room && alike(W.room, old.room);
  const tableWas = find(was.tables);
  const R = W.room;
  const tables = sameRoom ? [] : R.tables.map((t, i) => tableRow(t, i, R.tables.length, R.w, R.h, tableWas(tableId(c.workspaceId, t.id)), c, w));
  const seatWas = new Map(was.seats.map((x) => [x.personId, x]));
  const seats = sameRoom ? [] : R.tables.flatMap((t) => t.seats.flatMap((id, position): SeatRow[] => {
    if (!id) return [];
    const pair = PAIR.indexOf(id as never);
    const personId = pair < 0 ? id : places.seats[pair as 0 | 1];
    const row = seatWas.get(personId);
    const at = tableId(c.workspaceId, t.id);
    return [row && row.tableId === at && row.position === position ? row : { workspaceId: c.workspaceId, personId, tableId: at, position }];
  }));

  /* who is kept apart */
  const pairOf = (a: string, b: string) => [a, b].sort().join(" ");
  const shown = was.rules.filter((r) => shownRule(r, shownGuests));
  const ruleWas = new Map(shown.map((r) => [pairOf(r.guestA, r.guestB), r]));
  const ruleNrs = numbered(W.people.apart.map(([a, b]) => { const r = ruleWas.get(pairOf(a, b)); return r ? { nr: r.createdAt, id: r.id } : null; }), w.at);
  const inOrder = ruleNrs.every((n, i) => Number.isInteger(n) && (!i || n > ruleNrs[i - 1]! || (n === ruleNrs[i - 1] && ruleWas.has(pairOf(...W.people.apart[i]!)) && ruleWas.has(pairOf(...W.people.apart[i - 1]!)))));
  const rules = W.people.apart.map(([a, b], i): RuleRow => {
    const row = ruleWas.get(pairOf(a, b));
    const createdAt = inOrder ? ruleNrs[i]! : w.at + i;
    if (row && row.guestA === a && row.guestB === b && row.createdAt === createdAt) return row;
    return { id: row?.id ?? `wr-${newId()}`, workspaceId: c.workspaceId, kind: "apart", guestA: a, guestB: b, createdAt };
  });

  return {
    settings: settingsRow(W, old, was.settings, sources, { links, handled }, sameRoom, c, places, w),
    households: [...households, ...was.households.filter((r) => !shownHouses.has(r.id) && !inHouse.has(r.id))],
    guests: [...guests, ...was.guests.filter((r) => !shownGuests.has(r.id) && !here.has(r.id))],
    costs: [...costs, ...held], payments, quotes: [...quotes, ...was.quotes.filter((q) => held.some((r) => r.id === q.costId))], sources, tables, seats,
    rules: [...rules, ...was.rules.filter((r) => !shown.includes(r))],
    run: runRow(W.run ?? NO_RUN, was.run, c, w), runLinks: was.runLinks,
  };
}

/** `off`: what waits for things that were taken off. */
function settingsRow(W: Wedding, old: Wedding, was: SettingsRow | null, sources: readonly SourceRow[], off: More, sameRoom: boolean, c: RowContext, places: Places, w: Written): SettingsRow {
  const text = (mine: string, before: string, column: "venue" | "place" | "ceremonyTime" | "eveningTime") => (was && mine === before ? was[column] : mine || null);
  const { households: _h, apart: _a, ids: _i, us, told, ...people } = W.people;
  const byPlace = <T>([a, b]: readonly [T, T]) => ({ [places.seats[0]]: a, [places.seats[1]]: b });
  const { budget, people: _p, costs: _c, typed: _t, aside: _s, m: _m, guests, ...money } = W.money;
  const { tables: _x, ...room } = W.room;
  // What everybody gives together, and nobody typed: the tools go on showing it, and the column doesn't say it.
  const untyped = budget !== null && budget === old.money.budget && (was?.budgetCents ?? null) === null;
  const more = {
    day: W.day.finalBy ? { finalBy: W.day.finalBy } : undefined,
    people: { ...people, off: people.off.length ? people.off : undefined, us: us.some((x) => x.diet || x.allergy) ? byPlace(us) : undefined, told: told ? { ...told, us: byPlace(told.us) } : undefined },
    money: { ...money, later: money.later.length ? money.later : undefined, about: guests.about, shown: untyped ? [givenSum(sources), budget] : undefined },
    room: sameRoom ? undefined : room, ...off,
  };
  const row: SettingsRow = {
    workspaceId: c.workspaceId, currency: was?.currency ?? "EUR", mealsOn: W.day.meals, dinnerPlaces: W.day.seats, replyBy: W.day.replyBy,
    venue: text(W.day.place, old.day.place, "venue"), place: text(W.day.where, old.day.where, "place"), ceremonyTime: text(W.day.at, old.day.at, "ceremonyTime"), eveningTime: text(W.day.eveningAt, old.day.eveningAt, "eveningTime"),
    budgetCents: untyped ? null : budget, updatedAt: w.at, seatingRevision: was?.seatingRevision ?? 0, seatingBy: was?.seatingBy ?? null, more: written(more), revision: was?.revision ?? 0, recentSaves: was?.recentSaves ?? null,
  };
  const same = was && moreOf(was) && alike({ ...was, updatedAt: 0, more: moreOf(was) }, { ...row, updatedAt: 0, more: moreOf(row) });
  return same ? was : row;
}
