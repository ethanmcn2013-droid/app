import type { SavedPlan, SavedTable } from "@/lib/wedding/seating";
import type { Snapshot } from "./types";

type SeatPlan = Pick<SavedPlan, "tables" | "at">;
const numbered = (n: number) => `Table ${n}`;

/**
 * A venue's published room, as the couple's own tables. People keep their
 * place at the table with the same number, up to the places it has; the top
 * table is matched with theirs whatever its number. Anyone left over goes back
 * to "still to seat", and `left` says who, so the screen can say how many
 * before anything is changed.
 */
export function roomToSeating(room: Pick<Snapshot, "plan" | "room">, mine: SeatPlan): { plan: SeatPlan; kept: number; left: string[] } {
  const share = (n: number, of: number) => Math.min(0.98, Math.max(0.02, n / of));
  const used = new Set<number>();
  // Seating numbers from 1 and never twice. A venue's top table can be 0.
  const free = (want: number) => { let n = want; if (n < 1 || used.has(n)) { n = 1; while (used.has(n)) n++; } used.add(n); return n; };
  const venue = [...room.plan.tables].sort((a, b) => Number(a.no < 1) - Number(b.no < 1) || a.no - b.no);
  const top = venue.find((t) => t.shape === "top") ?? null;
  const tables = venue.map((t, i): SavedTable => {
    const number = free(t.no);
    return {
      id: `v${i + 1}`, number, name: (t.name?.trim() || (t === top ? "Top table" : numbered(number))).slice(0, 40), shape: t.shape === "round" ? "round" : "long",
      places: t.seats, x: share(t.x, room.room.w), y: share(t.y, room.room.h), ...(t.shape === "top" ? { oneSide: true } : {}),
    };
  });
  const topId = top ? tables[venue.indexOf(top)]!.id : null, myTop = mine.tables.find((t) => t.oneSide) ?? null;
  const at: Record<string, string[]> = Object.fromEntries(tables.map((t) => [t.id, []]));
  const left: string[] = [];
  let kept = 0;
  for (const table of mine.tables) {
    const same = table === myTop && topId ? topId : tables.find((t) => t.number === table.number && t.id !== (myTop ? topId : null))?.id;
    const seats = same ? tables.find((t) => t.id === same)!.places : 0;
    for (const person of mine.at[table.id] ?? []) {
      if (same && at[same]!.length < seats) { at[same]!.push(person); kept++; } else left.push(person);
    }
  }
  return { plan: { tables, at }, kept, left };
}
