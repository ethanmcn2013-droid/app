import { MEAL_LABEL, type Household, type Meal } from "@/lib/wedding/guests";
import { SEATING_SAMPLE, personFirstName, personName, type SeatTable } from "@/lib/wedding/suite-demo";
import type { SeatRule } from "@/lib/wedding/seating";

/** The couple as Seating places them: never on the guest list. */
export type CouplePerson = Readonly<{ id: string; firstName: string }>;

/** The sample's keep-apart pair, as a rule. */
export const SAMPLE_RULES: readonly SeatRule[] = SEATING_SAMPLE.keepApart.map(([a, b], i) => ({ id: `sample-rule-${i}`, kind: "apart", a, b }));

/**
 * Seating (design pass, 14 Dec 2026): the plan and everything read from it.
 * Pure. A plan is the tables plus, for each table, the people at it in their
 * order around the table. Anyone for dinner who is at no table is still to seat.
 */

export type Person = Readonly<{
  id: string;
  householdId: string;
  householdName: string;
  /** What a table shows: a first name, or "Conor’s guest" for a plus-one with no name yet. */
  first: string;
  /** The full name, the same in every tool and on every copy. */
  full: string;
  /** What lists sort by: the surname, or the household's name when there is none. The same as the Guests venue list. */
  surname: string;
  /** No reply yet. They can be seated and carry a question mark. */
  waiting: boolean;
  /** Their invitation has not gone out, so there is no reply to wait for yet. Always also `waiting`. */
  notInvited: boolean;
  meal: Meal;
  dietary: string | null;
  isChild: boolean;
  /** Step-free, High chair. */
  need: string | null;
  unnamedPlusOne: boolean;
  couple: boolean;
}>;

/** A table in the plan. A long table can seat along one side only, facing the room, as a top table does. */
export type PlanTable = SeatTable & Readonly<{ oneSide?: boolean }>;

export type Plan = Readonly<{
  tables: readonly PlanTable[];
  /** Table id to the people at it, in order around the table. */
  at: Readonly<Record<string, readonly string[]>>;
}>;

export type RailHousehold = Readonly<{
  id: string;
  name: string;
  /** Members for dinner who are still to seat. */
  people: readonly Person[];
  /** Everyone in the household who is for dinner. */
  size: number;
  waiting: boolean;
  /** No invitation has gone out to them yet. */
  notInvited: boolean;
}>;

const COUPLE_HOUSEHOLD = "couple";

/** Dinner guests only: whole-day households, minus anyone who is not coming. Plus the couple. */
export function buildPeople(households: readonly Household[], couple: readonly CouplePerson[] = SEATING_SAMPLE.couple): Map<string, Person> {
  const people = new Map<string, Person>();
  for (const partner of couple) {
    people.set(partner.id, {
      id: partner.id, householdId: COUPLE_HOUSEHOLD, householdName: "The couple", first: partner.firstName, full: partner.firstName, surname: partner.firstName,
      waiting: false, notInvited: false, meal: "not_provided", dietary: null, isChild: false, need: null, unnamedPlusOne: false, couple: true,
    });
  }
  for (const household of households) {
    if (household.invitedTo !== "day") continue;
    const notInvited = household.invitation === "not_sent" && household.guests.every((guest) => guest.rsvp === "awaiting");
    for (const guest of household.guests) {
      if (guest.rsvp === "not_attending") continue;
      people.set(guest.id, {
        id: guest.id,
        householdId: household.id,
        householdName: household.name,
        first: personFirstName(guest, household.guests),
        full: personName(guest, household.guests),
        surname: guest.lastName?.trim() || household.name,
        waiting: guest.rsvp === "awaiting",
        notInvited,
        meal: guest.meal,
        dietary: guest.dietary?.trim() || null,
        isChild: guest.isChild,
        need: SEATING_SAMPLE.needs[guest.id] ?? null,
        unnamedPlusOne: !guest.firstName?.trim() && !guest.lastName?.trim(),
        couple: false,
      });
    }
  }
  return people;
}

export const guestsOnly = (people: Map<string, Person>): Person[] => [...people.values()].filter((p) => !p.couple);

/**
 * The sample plan. The top table seats along one side, facing the room, with
 * the couple in the middle and a household on either hand.
 */
export function samplePlan(people: Map<string, Person>): Plan {
  const at: Record<string, string[]> = {};
  for (const table of SEATING_SAMPLE.tables) at[table.id] = [];
  for (const [guestId, tableId] of Object.entries(SEATING_SAMPLE.seats)) {
    if (people.has(guestId) && at[tableId]) at[tableId].push(guestId);
  }
  const coupleTables = new Set<string>(SEATING_SAMPLE.couple.map((partner) => partner.tableId));
  for (const tableId of coupleTables) {
    const list = at[tableId];
    if (list) list.splice(Math.floor(list.length / 2), 0, ...SEATING_SAMPLE.couple.filter((c) => c.tableId === tableId).map((c) => c.id));
  }
  const marked: PlanTable[] = SEATING_SAMPLE.tables.map((table) => (table.shape === "long" && coupleTables.has(table.id) ? { ...table, oneSide: true } : table));
  // The room opens tidy: the top table at the head, the others in one level row with even gaps.
  const rest = marked.filter((table) => !isOneSide(table)).sort((a, b) => a.x - b.x);
  const oneRow = rest.length > 0 && rest.length <= 4 && Math.max(...rest.map((t) => t.y)) - Math.min(...rest.map((t) => t.y)) < 0.12;
  const tables = oneRow
    ? marked.map((table) => {
        const index = rest.indexOf(table);
        return index < 0 ? { ...table, x: 0.5, y: 0.2 } : { ...table, x: (index + 0.5) / rest.length, y: 0.72 };
      })
    : marked;
  return { tables, at };
}

/** How the round tables are spread: columns and rows for a given count. */
function gridFor(count: number): { cols: number; rows: number } {
  if (count <= 0) return { cols: 1, rows: 0 };
  const cols = count <= 3 ? count : Math.ceil(Math.sqrt(count * 1.6));
  return { cols, rows: Math.ceil(count / cols) };
}

/** Numbered, empty tables from the first visit card. The couple take two places at table 1. */
export function setUpPlan(count: number, places: number, shape: SeatTable["shape"], topTable: boolean, coupleIds: readonly string[] = SEATING_SAMPLE.couple.map((c) => c.id)): Plan {
  const tables: PlanTable[] = [];
  const rest = topTable ? count - 1 : count;
  const { cols, rows } = gridFor(rest);
  const top = topTable ? 0.42 : 0.2;
  if (topTable) tables.push({ id: "t1", number: 1, name: "Top table", shape: "long", oneSide: true, places, x: 0.5, y: 0.16 });
  for (let i = 0; i < rest; i++) {
    const row = Math.floor(i / cols);
    const inRow = row === rows - 1 ? rest - row * cols : cols;
    const col = i - row * cols;
    const number = tables.length + 1;
    tables.push({
      id: `t${number}`, number, name: `Table ${number}`, shape, places,
      x: (col + 0.5) / inRow * (inRow / cols) + (1 - inRow / cols) / 2,
      y: rows <= 1 ? (topTable ? 0.66 : 0.5) : top + (row / (rows - 1)) * (0.86 - top),
    });
  }
  const at: Record<string, string[]> = {};
  for (const table of tables) at[table.id] = [];
  if (tables[0]) at[tables[0].id] = [...coupleIds];
  return { tables, at };
}

/**
 * The floor the tables are placed on, before it is fitted to the screen: wide
 * enough that neighbouring tables keep their names apart. It depends only on
 * how many tables there are, so nothing shifts while a table is being dragged.
 */
export function floorSize(plan: Plan): { width: number; height: number } {
  const hasLong = plan.tables.some((t) => t.shape === "long");
  const { cols, rows } = gridFor(plan.tables.length - (hasLong ? 1 : 0));
  const rowsHeight = Math.ceil(((rows - 1) * 212) / (hasLong ? 0.44 : 0.66));
  return { width: Math.max(620, cols * 262), height: Math.max(hasLong ? 420 : 340, Math.ceil(rowsHeight * 1.12)) };
}

export function seatMap(plan: Plan): Map<string, string> {
  const map = new Map<string, string>();
  for (const [tableId, ids] of Object.entries(plan.at)) for (const id of ids) map.set(id, tableId);
  return map;
}

export const occupants = (plan: Plan, tableId: string): readonly string[] => plan.at[tableId] ?? [];
export const freePlaces = (plan: Plan, table: PlanTable): number => Math.max(0, table.places - occupants(plan, table.id).length);
export const tableLabel = (table: SeatTable): string => table.name;
/** "Table 2", unless the table's own name already says so. */
export const numberLabel = (table: SeatTable): string | null => (table.name === `Table ${table.number}` ? null : `Table ${table.number}`);

export const placesFree = (n: number): string => (n === 1 ? "1 place free" : `${n} places free`);
export const peopleCount = (n: number): string => (n === 1 ? "1 person" : `${n} people`);
export const guestCount = (n: number): string => (n === 1 ? "1 guest" : `${n} guests`);

/** "Mara & Finn Wedding" gives ["Mara", "Finn"]. */
export function coupleNames(projectName: string): [string, string] | null {
  const parts = projectName.replace(/\b(wedding|the)\b/gi, "").split(/\s*(?:&|\band\b|\+)\s*/i).map((part) => part.trim()).filter(Boolean);
  return parts.length === 2 ? [parts[0]!, parts[1]!] : null;
}

/** "Kevin", "Kevin and Conor", "Kevin, Conor and Aoife". */
export function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// ── Moves ────────────────────────────────────────────────────────────────

export type MoveRecord = Readonly<{
  /** Where each moved person was: a table and a position in it, or null for still to seat. */
  from: Readonly<Record<string, { tableId: string; index: number } | null>>;
  /** Places the move added to a table, to take back on undo. */
  added: { tableId: string; places: number } | null;
}>;

/** Seats people at a table (or takes them off, with `to` null). Returns the new plan and how to undo it. */
export function movePeople(plan: Plan, ids: readonly string[], to: string | null, addPlaces = 0): { plan: Plan; record: MoveRecord } {
  const moving = new Set(ids);
  const from: Record<string, { tableId: string; index: number } | null> = {};
  for (const id of ids) from[id] = null;
  const at: Record<string, readonly string[]> = {};
  for (const [tableId, list] of Object.entries(plan.at)) {
    list.forEach((id, index) => { if (moving.has(id)) from[id] = { tableId, index }; });
    at[tableId] = list.filter((id) => !moving.has(id));
  }
  if (to) at[to] = [...(at[to] ?? []), ...ids];
  const tables = to && addPlaces ? plan.tables.map((t) => (t.id === to ? { ...t, places: t.places + addPlaces } : t)) : plan.tables;
  return { plan: { tables, at }, record: { from, added: to && addPlaces ? { tableId: to, places: addPlaces } : null } };
}

/** Puts the people in a record back where they were. Later moves by other people stay. */
export function undoMove(plan: Plan, record: MoveRecord): Plan {
  const ids = new Set(Object.keys(record.from));
  const at: Record<string, string[]> = {};
  for (const [tableId, list] of Object.entries(plan.at)) at[tableId] = list.filter((id) => !ids.has(id));
  const back = Object.entries(record.from)
    .filter((entry): entry is [string, { tableId: string; index: number }] => entry[1] !== null)
    .sort((a, b) => a[1].index - b[1].index);
  for (const [id, where] of back) at[where.tableId]?.splice(Math.min(where.index, at[where.tableId]!.length), 0, id);
  const tables = plan.tables.map((table) => {
    const seated = at[table.id]?.length ?? 0;
    const places = record.added?.tableId === table.id ? table.places - record.added.places : table.places;
    return { ...table, places: Math.max(places, seated) };
  });
  return { tables, at };
}

// ── What the plan says ───────────────────────────────────────────────────

export type BrokenPair = Readonly<{ a: Person; b: Person; table: PlanTable }>;

export function brokenPairs(plan: Plan, people: Map<string, Person>, rules: readonly SeatRule[] = SAMPLE_RULES): BrokenPair[] {
  const seats = seatMap(plan);
  const out: BrokenPair[] = [];
  for (const { a: first, b: second } of rules.filter((rule) => rule.kind === "apart")) {
    const tableId = seats.get(first);
    const a = people.get(first);
    const b = people.get(second);
    const table = plan.tables.find((t) => t.id === tableId);
    if (a && b && table && seats.get(second) === tableId) out.push({ a, b, table });
  }
  return out;
}

/** True when the couple have asked for at least one pair to be kept apart. */
export const hasKeepApart = (people: Map<string, Person>, rules: readonly SeatRule[] = SAMPLE_RULES): boolean =>
  rules.some((rule) => rule.kind === "apart" && people.has(rule.a) && people.has(rule.b));

/** A pair the couple want together, seated at two different tables. */
export type SplitPair = Readonly<{ a: Person; b: Person; tableA: PlanTable; tableB: PlanTable }>;

export function splitPairs(plan: Plan, people: Map<string, Person>, rules: readonly SeatRule[]): SplitPair[] {
  const seats = seatMap(plan);
  const out: SplitPair[] = [];
  for (const rule of rules) {
    if (rule.kind !== "together") continue;
    const a = people.get(rule.a), b = people.get(rule.b);
    const tableA = plan.tables.find((t) => t.id === seats.get(rule.a));
    const tableB = plan.tables.find((t) => t.id === seats.get(rule.b));
    if (a && b && tableA && tableB && tableA !== tableB) out.push({ a, b, tableA, tableB });
  }
  return out;
}

export const splitLine = (pair: SplitPair): string => `${pair.a.first} is at ${pair.tableA.name} and ${pair.b.first} at ${pair.tableB.name}.`;

export const brokenLine = (pair: BrokenPair): string => `${pair.a.first} and ${pair.b.first} are both at ${pair.table.name}.`;

export function railHouseholds(households: readonly Household[], people: Map<string, Person>, seats: Map<string, string>): RailHousehold[] {
  const out: RailHousehold[] = [];
  for (const household of households) {
    const members = household.guests.map((g) => people.get(g.id)).filter((p): p is Person => Boolean(p));
    const left = members.filter((p) => !seats.has(p.id));
    if (left.length) out.push({ id: household.id, name: household.name, people: left, size: members.length, waiting: left.every((p) => p.waiting), notInvited: left.every((p) => p.notInvited) });
  }
  return out;
}

/** "Hazel, table 2", or just "Table 2" when that is the table's name. */
export const tableWhere = (table: SeatTable): string => {
  const number = numberLabel(table);
  return number ? `${table.name}, ${number.toLowerCase()}` : table.name;
};

/** An allergy or coeliac disease can hurt someone: the kitchen reads these first. The same test Guests uses. */
export const isAllergy = (need: string): boolean => /allerg|coeliac|celiac|anaphyla/i.test(need);

export type NeedNote = Readonly<{ kind: "allergy" | "other"; text: string }>;

/**
 * What a name's mark stands for: the dietary need and the access need, in words.
 * An allergy is its own, stronger mark; every other dietary or access need shares the quieter one.
 */
export function needNote(person: Person): NeedNote | null {
  const parts = [person.dietary, person.need].filter((part): part is string => Boolean(part)).map((part) => part.trim().replace(/\.$/, ""));
  if (parts.length === 0) return null;
  return { kind: person.dietary && isAllergy(person.dietary) ? "allergy" : "other", text: parts.join(". ") };
}

/** Allergies and coeliac first, then every other need, each group by surname: the order of the Guests venue list. */
export const byNeed = (a: Person, b: Person): number =>
  Number(isAllergy(b.dietary ?? "")) - Number(isAllergy(a.dietary ?? ""))
  || a.surname.localeCompare(b.surname, "en-IE")
  || a.full.localeCompare(b.full, "en-IE");

/** A table with room for six or more and only one or two people at it: worth a second look before the plan goes out. */
export function nearlyEmpty(plan: Plan, people: Map<string, Person>): { table: PlanTable; persons: Person[] }[] {
  return plan.tables
    .map((table) => ({ table, persons: occupants(plan, table.id).map((id) => people.get(id)).filter((p): p is Person => Boolean(p)) }))
    .filter(({ table, persons }) => table.places >= 6 && persons.length >= 1 && persons.length <= 2);
}

/** People the plan has at two places at once, and tables with more people than places: the only things that stop a plan being right. */
export function planFaults(plan: Plan, people: Map<string, Person>): { twice: Person[]; over: { table: PlanTable; by: number }[] } {
  const seen = new Set<string>();
  const twice = new Set<string>();
  for (const list of Object.values(plan.at)) for (const id of list) { if (seen.has(id)) twice.add(id); seen.add(id); }
  return {
    twice: [...twice].map((id) => people.get(id)).filter((p): p is Person => Boolean(p)),
    over: plan.tables.map((table) => ({ table, by: occupants(plan, table.id).length - table.places })).filter((entry) => entry.by > 0),
  };
}

export const mealLabel = (meal: Meal): string => (meal === "not_provided" ? "No meal chosen yet" : MEAL_LABEL[meal]);

/** A long table with places on the far side only: everyone faces the room. */
export const isOneSide = (table: PlanTable): boolean => table.shape === "long" && table.oneSide === true;

/** "the top table", "Hazel". */
export const tableInSentence = (table: SeatTable): string => (table.name === "Top table" ? "the top table" : table.name);

const MEAL_ORDER: readonly Meal[] = ["no_preference", "vegetarian", "vegan", "pescatarian", "child", "not_provided"];

/** Meals for a group of people, most usual first, skipping what nobody has. */
export function mealCounts(persons: readonly Person[]): { meal: Meal; label: string; count: number }[] {
  return MEAL_ORDER
    .map((meal) => ({ meal, label: mealLabel(meal), count: persons.filter((p) => p.meal === meal).length }))
    .filter((entry) => entry.count > 0);
}

/** "4 no preference · 1 vegetarian" */
export const mealsAtAGlance = (persons: readonly Person[]): string =>
  mealCounts(persons).map((entry) => `${entry.count} ${entry.label.toLocaleLowerCase("en-IE")}`).join(" · ");

const LONG_DATE = new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/** "Friday 25 September 2026" for the guest sign. */
export const signDate = (iso: string | null): string | null => (iso ? LONG_DATE.format(new Date(`${iso}T00:00:00Z`)).replace(",", "") : null);

/** Typed and curly apostrophes find each other, so "conor's guest" finds "Conor’s guest". */
const plain = (text: string): string => text.replace(/[’‘`]/g, "'").toLocaleLowerCase("en-IE");

export const matches = (person: Person, query: string): boolean => {
  const q = plain(query.trim());
  return !q || plain(`${person.full} ${person.householdName}`).includes(q);
};
