import type { SavedPlan, SavedTable, SeatRule, SeatingSaveResult, SeatingState } from "./seating";

/**
 * Wedding tools: when two partners edit the seating plan at once (21 Dec 2026).
 *
 * The server refuses a save made from an older revision and answers with the
 * latest plan, which the screen then shows. Undo on that notice puts this
 * person's change back on top of the latest plan: `rebaseSeating` replays
 * what changed between the plan they started from (`base`) and the plan they
 * tried to save (`mine`) onto the plan now showing (`onto`). Anything the
 * other partner changed that this person did not touch is kept.
 *
 * `createSeatingSaver` is the screen's save queue: one save in flight at a
 * time, each naming the revision it was made from, so a person's own quick
 * changes never collide with each other.
 */

const pairKey = (rule: Pick<SeatRule, "a" | "b">) => [rule.a, rule.b].sort().join("|");
const sameList = (a: readonly string[] = [], b: readonly string[] = []) => a.length === b.length && a.every((id, i) => id === b[i]);
const TABLE_FIELDS = ["number", "name", "shape", "places", "x", "y", "oneSide"] as const satisfies readonly (keyof SavedTable)[];

function locations(plan: SavedPlan): Map<string, string> {
  const where = new Map<string, string>();
  for (const [tableId, people] of Object.entries(plan.at)) for (const person of people) where.set(person, tableId);
  return where;
}

/** The plan a person tried to save, replayed on top of the latest one. */
export function rebaseSeating(onto: SavedPlan, base: SavedPlan, mine: SavedPlan): SavedPlan {
  const baseTables = new Map(base.tables.map((t) => [t.id, t]));
  const mineTables = new Map(mine.tables.map((t) => [t.id, t]));
  const ontoIds = new Set(onto.tables.map((t) => t.id));
  const seatsChanged = (id: string) => !sameList(base.at[id], mine.at[id]);

  // Tables: theirs, less the ones I removed, with the fields I changed; then the ones I added or worked on that they removed.
  const tables: SavedTable[] = [];
  for (const table of onto.tables) {
    if (baseTables.has(table.id) && !mineTables.has(table.id)) continue;
    const before = baseTables.get(table.id);
    const after = mineTables.get(table.id);
    if (!after) { tables.push(table); continue; }
    const merged: Record<string, unknown> = { ...table };
    for (const field of TABLE_FIELDS) if (!before || after[field] !== before[field]) merged[field] = after[field];
    tables.push(merged as SavedTable);
  }
  for (const table of mine.tables) {
    if (ontoIds.has(table.id)) continue;
    const before = baseTables.get(table.id);
    const changed = !before || seatsChanged(table.id) || TABLE_FIELDS.some((field) => table[field] !== before[field]);
    if (changed) tables.push(table);
  }
  const kept = new Set(tables.map((t) => t.id));

  // Seats: theirs, except that everyone I moved goes where I put them, and a table I rearranged keeps my order.
  const from = locations(base);
  const to = locations(mine);
  const moved = new Set<string>();
  for (const person of new Set([...from.keys(), ...to.keys()])) if (from.get(person) !== to.get(person)) moved.add(person);
  const at: Record<string, string[]> = {};
  for (const id of kept) at[id] = (onto.at[id] ?? []).filter((person) => !moved.has(person));
  for (const id of kept) {
    if (!mineTables.has(id) || !seatsChanged(id)) continue;
    const here = new Set(at[id]);
    const ordered = (mine.at[id] ?? []).filter((person) => moved.has(person) || here.has(person));
    const placed = new Set(ordered);
    at[id] = [...ordered, ...at[id]!.filter((person) => !placed.has(person))];
  }

  // Rules: theirs, less the pairs I removed or changed, plus the rules I made.
  const baseRules = new Map(base.rules.map((r) => [pairKey(r), r]));
  const mineRules = new Map(mine.rules.map((r) => [pairKey(r), r]));
  const mineChanged = mine.rules.filter((r) => baseRules.get(pairKey(r))?.kind !== r.kind);
  const touched = new Set([...mineChanged.map(pairKey), ...[...baseRules.keys()].filter((key) => !mineRules.has(key))]);
  const rules = [...onto.rules.filter((r) => !touched.has(pairKey(r))), ...mineChanged];

  return { tables, at, rules };
}

/** A stable fingerprint of a plan, to tell whether there is anything new to save. */
export const planKey = (plan: SavedPlan): string =>
  JSON.stringify([plan.tables, plan.tables.map((t) => plan.at[t.id] ?? []), plan.rules.map((r) => [r.kind, r.a, r.b])]);

export type StaleSave = Readonly<{
  latest: SeatingState;
  /** The plan this person tried to save, including anything changed while that save was on its way. */
  mine: SavedPlan;
  /** The plan they started from: the last one the server took from them, or the last one it sent. */
  base: SavedPlan;
}>;

export type SeatingSaver = Readonly<{
  /** Saves this plan as soon as nothing else is on its way. A plan the server already holds is not sent. */
  push: (plan: SavedPlan) => void;
  /** The revision the next save is made from. */
  revision: () => number;
}>;

export function createSeatingSaver(options: Readonly<{
  revision: number;
  base: SavedPlan;
  send: (plan: SavedPlan, expectedRevision: number) => Promise<SeatingSaveResult>;
  /** The other partner saved first. Returns the plan now showing, which the server holds. */
  onStale: (stale: StaleSave) => SavedPlan;
  onProblem: (message: string) => void;
}>): SeatingSaver {
  let revision = options.revision;
  let held = planKey(options.base);
  let base = options.base;
  let pending: SavedPlan | null = null;
  let inFlight = false;

  const pump = () => {
    if (inFlight || !pending) return;
    const plan = pending;
    pending = null;
    if (planKey(plan) === held) return;
    inFlight = true;
    options.send(plan, revision).then(
      (result) => {
        inFlight = false;
        if (result.ok) {
          revision = result.value.revision;
          base = plan;
          held = planKey(plan);
        } else if (result.reason === "stale") {
          const mine = pending ?? plan;
          pending = null;
          const before = base;
          revision = result.latest.revision;
          base = options.onStale({ latest: result.latest, mine, base: before });
          held = planKey(base);
        } else {
          options.onProblem(result.message);
        }
        pump();
      },
      () => {
        inFlight = false;
        options.onProblem("The plan didn’t save. Check your connection; your next change will try again.");
      },
    );
  };

  return {
    push: (plan) => { pending = plan; pump(); },
    revision: () => revision,
  };
}

/** The notice when the other partner saved first. `name` is theirs, or null when it was this person in another window. */
export function staleNotice(name: string | null, self: boolean): string {
  if (self) return "You changed the plan in another window. Showing the latest.";
  return `${name ?? "Your partner"} changed the plan. Showing the latest.`;
}
