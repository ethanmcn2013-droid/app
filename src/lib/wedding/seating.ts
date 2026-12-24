/**
 * Wedding tools: the saved seating plan (19 Dec 2026).
 *
 * The plan as it travels between the Seating screen and the database: the
 * tables, who sits at each in order around it, and the couple's "seat with"
 * and "keep apart" rules. A person is a guest id, or one of COUPLE_SEATS for
 * the couple, who are never on their own guest list.
 */

export type SavedTable = Readonly<{
  id: string;
  number: number;
  name: string;
  shape: "round" | "long";
  places: number;
  x: number;
  y: number;
  oneSide?: boolean;
}>;

export type SeatRule = Readonly<{ id: string; kind: "together" | "apart"; a: string; b: string }>;

export type SavedPlan = Readonly<{
  tables: readonly SavedTable[];
  at: Readonly<Record<string, readonly string[]>>;
  rules: readonly SeatRule[];
}>;

/**
 * The plan as the server holds it (21 Dec 2026): its revision, and the
 * member who made the latest save. Every save names the revision it was
 * made from; a save from an older revision is refused and answered with
 * this, so two partners editing at once never lose a change in silence.
 */
export type SeatingState = Readonly<{ plan: SavedPlan; revision: number; by: string | null }>;

/** A seating save: the new revision, or refused as stale with the latest plan. */
export type SeatingSaveResult =
  | Readonly<{ ok: true; value: { revision: number } }>
  | Readonly<{ ok: false; reason: "stale"; message: string; latest: SeatingState }>
  | Readonly<{ ok: false; reason: "preview" | "unavailable" | "invalid" | "not-found" | "limit"; message: string }>;

export const TABLES_MAX = 80;
export const TABLE_NAME_MAX = 40;
export const RULES_MAX = 300;

/**
 * The couple's two places. There are always two and they are nobody's account:
 * one of the couple may never sign up, and a helper's account is not one of
 * them. The first is for the name their wedding says first.
 */
export const COUPLE_SEATS = ["couple-1", "couple-2"] as const;
export const isCoupleSeat = (id: string): boolean => (COUPLE_SEATS as readonly string[]).includes(id);

/** Until 24 December 2026 a place was saved under an account, as `couple:<user id>`. Those plans still open, and a window left open since then still saves that way. */
export const COUPLE_PREFIX = "couple:";

/**
 * A saved plan as the screen opens it, with both of the couple at a table and
 * anyone who is no longer coming to dinner let go. A plan saved under accounts
 * keeps every place, its order and its rules. If it has only one of the couple,
 * because only one had an account, the other gets the place beside them.
 *
 * `keptBy` is the account each of the couple's places was saved under. Opening
 * a plan saves nothing: the next change does.
 */
export function openPlan(saved: SavedPlan, keptBy: readonly (string | undefined)[], coming: (guestId: string) => boolean): SavedPlan {
  const ids = new Set([...Object.values(saved.at).flat(), ...saved.rules.flatMap((rule) => [rule.a, rule.b])]);
  // An account still in the wedding has its own place. One saved under an account that has left is whichever place is over.
  const seatOf = new Map<string, string>();
  COUPLE_SEATS.forEach((seat, i) => {
    const was = `${COUPLE_PREFIX}${keptBy[i]}`;
    if (ids.has(was) && !ids.has(seat)) seatOf.set(was, seat);
  });
  const over = COUPLE_SEATS.filter((seat) => !ids.has(seat) && ![...seatOf.values()].includes(seat));
  for (const id of ids) {
    if (id.startsWith(COUPLE_PREFIX) && !seatOf.has(id) && over.length) seatOf.set(id, over.shift()!);
  }
  const now = (id: string) => seatOf.get(id) ?? id;
  const known = (id: string) => isCoupleSeat(id) || coming(id);

  const at: Record<string, string[]> = {};
  for (const table of saved.tables) at[table.id] = (saved.at[table.id] ?? []).map(now).filter(known);
  const rules = saved.rules.map((rule) => ({ ...rule, a: now(rule.a), b: now(rule.b) })).filter((rule) => known(rule.a) && known(rule.b));

  const seated = new Set(Object.values(at).flat());
  const missing = COUPLE_SEATS.filter((seat) => !seated.has(seat));
  const theirs = saved.tables.find((table) => at[table.id]!.some(isCoupleSeat)) ?? saved.tables[0];
  if (!theirs || missing.length === 0) return { tables: saved.tables, at, rules };
  const here = at[theirs.id]!;
  here.splice(here.findIndex(isCoupleSeat) + 1, 0, ...missing);
  // A full table grows, as it does for an Undo: everyone already there keeps their place.
  const tables = saved.tables.map((table) => (table === theirs ? { ...table, places: Math.max(table.places, here.length) } : table));
  return { tables, at, rules };
}

/** The rule for a pair, whichever way round it was made. */
export function ruleFor(rules: readonly SeatRule[], a: string, b: string): SeatRule | undefined {
  return rules.find((r) => (r.a === a && r.b === b) || (r.a === b && r.b === a));
}

export type RuleConflict = Readonly<{ rule: SeatRule; kind: "apart-together" | "together-apart" }>;

/** Rules the plan breaks: a keep-apart pair at one table, or a seat-with pair at two (both seated). */
export function brokenRules(rules: readonly SeatRule[], seats: ReadonlyMap<string, string>): RuleConflict[] {
  const out: RuleConflict[] = [];
  for (const rule of rules) {
    const ta = seats.get(rule.a);
    const tb = seats.get(rule.b);
    if (!ta || !tb) continue;
    if (rule.kind === "apart" && ta === tb) out.push({ rule, kind: "apart-together" });
    if (rule.kind === "together" && ta !== tb) out.push({ rule, kind: "together-apart" });
  }
  return out;
}
