/**
 * Wedding tools: the saved seating plan (19 Dec 2026).
 *
 * The plan as it travels between the Seating screen and the database: the
 * tables, who sits at each in order around it, and the couple's "seat with"
 * and "keep apart" rules. A person is a guest id, or `couple:<user id>` for
 * one of the couple, who are members rather than guests.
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
export const COUPLE_PREFIX = "couple:";

export const coupleSeatId = (userId: string) => `${COUPLE_PREFIX}${userId}`;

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
