/**
 * What a venue may change about its seal, and what it may not. The wax, the
 * indigo, the light and the way a line is cut belong to every venue. The
 * device, the border and the words are the venue's own.
 */
import type { SealBorder, SealLayer, SealMark, SealSpec } from "@/lib/venue-console/types";
import { along, line } from "./engrave";
import { gates, heron, house, key, oakSprig, rose } from "./devices";

export const MARKS: SealMark[] = [
  { id: "oak", name: "Oak and acorns" },
  { id: "house", name: "The house" },
  { id: "rose", name: "The rose" },
  { id: "heron", name: "The heron" },
  { id: "gates", name: "The gates" },
  { id: "key", name: "The key" },
];
export const BORDERS: { id: SealBorder; label: string }[] = [
  { id: "line", label: "Line" },
  { id: "pearls", label: "Pearls" },
  { id: "laurel", label: "Laurel" },
  { id: "name", label: "Your name" },
];
/** The letter a venue is known by: the G of The Glen, not its T. */
export const initialOf = (venue: string) =>
  venue
    .replace(/^the\s+/i, "")
    .match(/\p{L}/u)?.[0]
    ?.toUpperCase() ?? "&";
export const letters = (text: string): SealMark => ({ id: "letters", name: "Letters", text });
/** Until a venue chooses its own, its initial closes the envelope. */
export const firstSeal = (venue: string): SealSpec => ({
  mark: letters(initialOf(venue)),
  border: "line",
  line: "",
  name: venue,
});
export const SIGNAL_SEAL: SealSpec = {
  mark: { id: "amp", name: "Ampersand", text: "&" },
  border: "laurel",
  line: "",
  name: "Signal Studio",
};

const DRAW: Record<string, () => SealLayer[]> = { oak: oakSprig, house, rose, heron, gates, key };
const SIZE: Record<string, number> = { oak: 1.12, house: 0.95, rose: 1, heron: 1.02, gates: 1.1, key: 1.02 };
const drawn = new Map<string, SealLayer[]>();
export const layersOf = (m: SealMark): SealLayer[] => {
  if (m.art) return m.art;
  if (!DRAW[m.id]) return [];
  if (!drawn.has(m.id)) drawn.set(m.id, DRAW[m.id]!());
  return drawn.get(m.id)!;
};
export const sizeOf = (m: SealMark) => SIZE[m.id] ?? 1;

const SAFE = /^[MLHVCSQTAZ0-9 ,.\-\n]+$/;
/** What comes back from Claude is data. Anything but plain path geometry is thrown away. */
export function readMarks(text: string): SealMark[] {
  const from = text.indexOf("{"),
    to = text.lastIndexOf("}");
  if (from < 0 || to < from) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(from, to + 1));
  } catch {
    return [];
  }
  const list = (raw as { marks?: unknown }).marks;
  if (!Array.isArray(list)) return [];
  return list.slice(0, 3).flatMap((m, i): SealMark[] => {
    const o = m as { name?: unknown; why?: unknown; parts?: unknown };
    if (!Array.isArray(o?.parts)) return [];
    const pts: [number, number][] = [];
    const art = o.parts.slice(0, 60).flatMap((p): SealLayer[] => {
      const q = p as { as?: unknown; d?: unknown; w?: unknown; twin?: unknown };
      if (typeof q?.d !== "string" || q.d.length > 3000 || !SAFE.test(q.d) || !/^\s*M/.test(q.d)) return [];
      const run = along(q.d, 2).flat();
      if (!run.length || run.some(([x, y]) => !Number.isFinite(x + y) || x < -20 || x > 120 || y < -20 || y > 120))
        return [];
      const twin = q.twin === true;
      if (q.as !== "clear") pts.push(...run, ...(twin ? run.map(([x, y]) => [100 - x, y] as [number, number]) : []));
      if (q.as === "line")
        return [{ d: line(q.d, Math.max(0.6, Math.min(3, Number(q.w) || 1.4)), [0.15, 0.15]), twin }];
      return [{ d: q.d.trim().endsWith("Z") ? q.d : `${q.d}Z`, clear: q.as === "clear", twin }];
    });
    if (!art.length || !pts.length) return [];
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2,
      y = (Math.min(...ys) + Math.max(...ys)) / 2;
    const r = Math.max(...pts.map((p) => Math.hypot(p[0] - x, p[1] - y)));
    if (r < 4) return [];
    return [
      {
        id: `claude-${Date.now()}-${i}`,
        name: String(o.name ?? "Your mark").slice(0, 40),
        why: String(o.why ?? "").slice(0, 140),
        art,
        fit: { x, y, k: 34 / r },
      },
    ];
  });
}
