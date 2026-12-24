/**
 * Rooms and layouts, in metres. Pure. A published layout becomes the couple's
 * Seating plan: each table maps to a `SavedTable` (src/lib/wedding/seating.ts),
 * with x and y as a share of the room. Rotation, the room's outline and the
 * fixed items are what Seating would have to learn.
 */
export type Shape = "round" | "long" | "top";
export type Table = { id: string; shape: Shape; seats: number; x: number; y: number; rot: number; no: number; name?: string; across?: number };
export type ItemKind = "dance" | "band" | "bar" | "cake";
export type Item = { id: string; kind: ItemKind; x: number; y: number; w: number; h: number };
export type Fixture = { kind: "door" | "window" | "pillar" | "fire"; x: number; y: number; w: number; wall?: "n" | "s" | "e" | "w" };
export type Room = { id: string; name: string; w: number; h: number; fixtures: Fixture[] };
export type Plan = { tables: Table[]; items: Item[] };
export type Style = "rounds" | "longs" | "mixed";

export const ITEM_LABEL: Record<ItemKind, string> = { dance: "Dance floor", band: "Band", bar: "Bar", cake: "Cake" };
export const GAP = 1.5;
const SEAT = 0.62;

export const uid = () => Math.random().toString(36).slice(2, 9);

/** `across` is the table itself: taking a chair away does not make a smaller table. */
export function size(t: Pick<Table, "shape" | "seats" | "across">): { w: number; h: number } {
  if (t.shape === "round") { const d = t.seats <= 6 ? 1.35 : t.seats <= 8 ? 1.5 : t.seats <= 10 ? 1.8 : 2; const w = Math.max(d, t.across ?? 0); return { w, h: w }; }
  if (t.shape === "top") return { w: Math.max(1.8, t.seats * 0.66), h: 0.8 };
  return { w: Math.max(1.4, Math.ceil(t.seats / 2) * SEAT, t.across ?? 0), h: 0.9 };
}

/** Chairs from the table's centre, before it is turned. */
export function chairs(t: Table): { x: number; y: number }[] {
  const s = size(t);
  if (t.shape === "round") {
    const r = s.w / 2 + 0.27;
    return Array.from({ length: t.seats }, (_, i) => { const a = (i / t.seats) * Math.PI * 2 - Math.PI / 2; return { x: Math.cos(a) * r, y: Math.sin(a) * r }; });
  }
  const line = (n: number, y: number) => Array.from({ length: n }, (_, i) => ({ x: -s.w / 2 + (s.w / n) * (i + 0.5), y }));
  if (t.shape === "top") return line(t.seats, -s.h / 2 - 0.27);
  const a = Math.ceil(t.seats / 2);
  return [...line(a, -s.h / 2 - 0.27), ...line(t.seats - a, s.h / 2 + 0.27)];
}

type Box = { x: number; y: number; w: number; h: number; rot: number; r?: number };
export const boxOf = (t: Table): Box => { const s = size(t); return { x: t.x, y: t.y, ...s, rot: t.rot, r: t.shape === "round" ? s.w / 2 : undefined }; };
const pointToBox = (px: number, py: number, b: Box) => {
  const a = (-b.rot * Math.PI) / 180, dx = px - b.x, dy = py - b.y;
  const lx = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) - b.w / 2, ly = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) - b.h / 2;
  return Math.hypot(Math.max(lx, 0), Math.max(ly, 0)) + Math.min(Math.max(lx, ly), 0);
};
const edge = (b: Box) => {
  const a = (b.rot * Math.PI) / 180, pts: [number, number][] = [];
  for (let i = 0; i <= 8; i++) { const k = i / 8 - 0.5; pts.push([k * b.w, -b.h / 2], [k * b.w, b.h / 2], [-b.w / 2, k * b.h], [b.w / 2, k * b.h]); }
  return pts.map(([x, y]) => [b.x + x * Math.cos(a) - y * Math.sin(a), b.y + x * Math.sin(a) + y * Math.cos(a)] as const);
};
/** Clear floor between two tables' edges. Below zero when they overlap. */
export function gap(a: Box, b: Box): number {
  if (a.r && b.r) return Math.hypot(a.x - b.x, a.y - b.y) - a.r - b.r;
  if (a.r) return pointToBox(a.x, a.y, b) - a.r;
  if (b.r) return pointToBox(b.x, b.y, a) - b.r;
  return Math.min(...edge(a).map(([x, y]) => pointToBox(x, y, b)), ...edge(b).map(([x, y]) => pointToBox(x, y, a)));
}

/** The floor a door needs kept clear, so nobody is seated in the way in. */
export const doorways = (room: Room): Box[] => room.fixtures.filter((f) => f.kind === "door").map((f) => { const d = 1.5, side = f.wall === "e" || f.wall === "w"; return { x: f.wall === "e" ? f.x - d / 2 : f.wall === "w" ? f.x + d / 2 : f.x, y: f.wall === "s" ? f.y - d / 2 : f.wall === "n" ? f.y + d / 2 : f.y, w: side ? d : f.w, h: side ? f.w : d, rot: 0 }; });

/** How far a table reaches each way once it is turned, chairs and all. */
export function reach(t: Table): { l: number; r: number; u: number; d: number } {
  const a = (t.rot * Math.PI) / 180, s = size(t); const pts = chairs(t).map((c) => ({ ...c, r: 0.2 }));
  if (t.shape === "round") pts.push({ x: 0, y: 0, r: s.w / 2 }); else for (const x of [-1, 1]) for (const y of [-1, 1]) pts.push({ x: (x * s.w) / 2, y: (y * s.h) / 2, r: 0 });
  const p = pts.map((c) => ({ x: c.x * Math.cos(a) - c.y * Math.sin(a), y: c.x * Math.sin(a) + c.y * Math.cos(a), r: c.r }));
  return { l: Math.max(...p.map((c) => c.r - c.x)), r: Math.max(...p.map((c) => c.r + c.x)), u: Math.max(...p.map((c) => c.r - c.y)), d: Math.max(...p.map((c) => c.r + c.y)) };
}
export const reachOf = (o: Table | Item) => ("shape" in o ? reach(o) : { l: o.w / 2, r: o.w / 2, u: o.h / 2, d: o.h / 2 });
/** The nearest place inside the walls. */
export const inside = <T extends Table | Item>(o: T, room: Room): T => { const e = reachOf(o); const c = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v))); return { ...o, x: c(o.x, e.l, room.w - e.r), y: c(o.y, e.u, room.h - e.d) }; };

/** From the edge of a table to the bar, the band or the cake: a chair, and someone passing behind it. */
export const SERVE = 1.1;
export type Tight = { a: string; b: string; metres: number; from: [number, number]; to: [number, number]; says?: string };
export function tightSpots(plan: Plan, room: Room): Tight[] {
  const out: Tight[] = [];
  for (const t of plan.tables) for (const d of doorways(room)) { const g = gap(boxOf(t), d); if (g < 0.5) out.push({ a: t.id, b: "door", metres: Math.max(0, g), from: [t.x, t.y], to: [d.x, d.y], says: "Blocks the door" }); }
  for (const i of plan.items) for (const d of doorways(room)) if (gap({ x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 }, d) < 0) out.push({ a: i.id, b: "door", metres: 0, from: [i.x, i.y], to: [d.x, d.y], says: "Blocks the door" });
  for (const o of [...plan.tables, ...plan.items]) { const e = reachOf(o), k = 0.02; if (o.x - e.l < -k || o.x + e.r > room.w + k || o.y - e.u < -k || o.y + e.d > room.h + k) out.push({ a: o.id, b: "wall", metres: 0, from: [o.x, o.y], to: [o.x, o.y], says: "Through the wall" }); }
  for (const f of room.fixtures) if (f.kind === "pillar" || f.kind === "fire") { const b: Box = f.kind === "pillar" ? { x: f.x, y: f.y, w: f.w, h: f.w, rot: 0, r: f.w / 2 } : { x: f.x, y: f.y, w: f.wall === "e" || f.wall === "w" ? 0.8 : f.w, h: f.wall === "e" || f.wall === "w" ? f.w : 0.8, rot: 0 }; for (const t of [...plan.tables, ...plan.items]) if (gap("shape" in t ? boxOf(t) : { ...t, rot: 0 }, b) < ("shape" in t ? 0.5 : 0)) out.push({ a: t.id, b: `f${f.x}`, metres: 0, from: [t.x, t.y], to: [f.x, f.y], says: f.kind === "pillar" ? "Too near a pillar" : "Too near the fire" }); }
  const all = [...plan.tables.map((t) => ({ id: t.id, box: boxOf(t) })), ...plan.items.map((i) => ({ id: i.id, box: { x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 } as Box }))];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const item = i >= plan.tables.length || j >= plan.tables.length; const both = i >= plan.tables.length && j >= plan.tables.length;
    const g = gap(all[i]!.box, all[j]!.box);
    if (g < (both ? 0 : item ? (plan.items[Math.max(i, j) - plan.tables.length]!.kind === "dance" ? 0.55 : SERVE) : GAP - 0.02)) out.push({ a: all[i]!.id, b: all[j]!.id, metres: Math.max(0, g), from: [all[i]!.box.x, all[i]!.box.y], to: [all[j]!.box.x, all[j]!.box.y] });
  }
  return out;
}

/** Move anything that stands on a pillar, a fireplace or a doorway to the nearest clear floor. */
export function clearOf(items: Item[], room: Room): Item[] {
  const as = (i: Item): Box => ({ x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 }); const doors = doorways(room);
  const hard: Box[] = room.fixtures.flatMap((f): Box[] => (f.kind === "pillar" ? [{ x: f.x, y: f.y, w: f.w, h: f.w, rot: 0, r: f.w / 2 }] : f.kind === "fire" ? [{ x: f.x, y: f.y, w: f.wall === "e" || f.wall === "w" ? 0.8 : f.w, h: f.wall === "e" || f.wall === "w" ? f.w : 0.8, rot: 0 }] : []));
  const bad = (i: Item) => hard.some((b) => gap(as(i), b) < 0.1) || doors.some((d) => gap(as(i), d) < 0); const top: Box = { x: room.w / 2, y: 1.75, w: room.w > 20 ? 6.6 : 5.3, h: 0.8, rot: 0 }; const out: Item[] = [];
  items.forEach((i, n) => {
    if (!bad(i)) { out.push(i); return; } const rest = [...out, ...items.slice(n + 1)]; let best: Item | null = null, far = 1e9;
    for (let x = i.w / 2 + 0.3; x <= room.w - i.w / 2 - 0.3; x += 0.25) for (let y = i.h / 2 + 0.3; y <= room.h - i.h / 2 - 0.3; y += 0.25) { const at = { ...i, x, y }, d = Math.hypot(x - i.x, y - i.y); if (d < far && !bad(at) && gap(as(at), top) >= 0.6 && rest.every((o) => gap(as(at), as(o)) >= 0.3)) { best = at; far = d; } }
    out.push(best ?? i);
  });
  return out;
}

export const seatsIn = (plan: Plan) => plan.tables.reduce((n, t) => n + t.seats, 0);

/** A number stays with its table until someone asks to renumber: it ends up on cards and kitchen sheets. */
export const numbered = (tables: readonly Table[]) => new Map(tables.map((t) => [t.id, t.no]));
export const nextNumber = (tables: readonly Table[]) => tables.reduce((n, t) => Math.max(n, t.no), 0) + 1;
export const renumber = (tables: readonly Table[]) => { const ns = inOrder(tables); return tables.map((t) => ({ ...t, no: ns.get(t.id)! })); };
/** From the top table, then along each row. */
export function inOrder(tables: readonly Table[]): Map<string, number> {
  const order = [...tables].sort((a, b) => Number(b.shape === "top") - Number(a.shape === "top") || Math.round(a.y / 1.6) - Math.round(b.y / 1.6) || a.x - b.x);
  return new Map(order.map((t, i) => [t.id, i + 1]));
}

/** Lay the room out for a number of guests, evenly about its middle. Items stay where they are. */
export function arrange(room: Room, items: Item[], style: Style, guests: number): Table[] {
  const cx = room.w / 2;
  const topSeats = room.w > 20 ? 10 : 8;
  const top: Table = { id: "top", shape: "top", seats: topSeats, x: cx, y: 1.75, rot: 0, no: 1, name: "Top table" };
  const blocked = [boxOf(top), ...items.map((i) => ({ x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 }) as Box), ...room.fixtures.filter((f) => f.kind === "pillar").map((f) => ({ x: f.x, y: f.y, w: f.w, h: f.w, rot: 0 }) as Box)];
  const doors = doorways(room);
  const place = (proto: Omit<Table, "id" | "x" | "y" | "no">, xs: number[], ys: number[]) =>
    ys.flatMap((y) => xs.map((x): Table => ({ ...proto, id: uid(), no: 0, x, y }))).filter((t) => blocked.every((b, i) => gap(boxOf(t), b) >= (i === 0 ? GAP + 0.01 : items[i - 1] && items[i - 1]!.kind !== "dance" ? SERVE + 0.01 : 0.65)) && doors.every((d) => gap(boxOf(t), d) >= 0.5));
  const spread = (step: number, half: number, off: number) => { const n = Math.floor((room.w / 2 - half - 0.75) / step + 1); return Array.from({ length: n * 2 + 2 }, (_, i) => (i - n + off) * step).filter((x) => Math.abs(x) + half + 0.75 <= room.w / 2 + 0.001).map((x) => cx + x); };
  const rounds = (off: number) => {
    const d = 1.8, step = d + 1.5, ys: number[] = [];
    for (let y = room.h - 0.75 - d / 2; y > 2.4; y -= step) ys.push(y);
    return place({ shape: "round", seats: 10, rot: 0 }, spread(step, d / 2, off), ys);
  };
  const longs = (off: number, apart = 2.9) => {
    const seats = room.h > 11 ? 16 : 12, len = size({ shape: "long", seats }).w, ys: number[] = [];
    for (let y = room.h - 1 - len / 2; y - len / 2 > 1.4; y -= len + 1.6) ys.push(y);
    return place({ shape: "long", seats, rot: 90 }, spread(apart, 0.45, off), ys);
  };
  const poolOf = (off: number, apart = 2.9): Table[] => { if (style === "rounds") return rounds(off); if (style === "longs") return longs(off, apart); const l = longs(off, apart).filter((t) => t.y > room.h / 2 && Math.abs(t.x - cx) < 6.2); return [...l, ...rounds(0).filter((r) => l.every((t) => gap(boxOf(t), boxOf(r)) >= GAP))]; };
  const fill = (pool: Table[]) => {
  // Fill in mirrored pairs, nearest the middle first, so the room always looks set and never half set.
  // A table whose twin is blocked goes in last.
  const twinOf = (l: Table) => pool.find((t) => t !== l && Math.abs(t.x + l.x - 2 * cx) < 0.01 && Math.abs(t.y - l.y) < 0.01 && t.shape === l.shape);
  const score = (t: Table) => (Math.abs(t.x - cx) > 0.01 && !twinOf(t) ? 100 : 0) + Math.hypot(t.x - cx, (t.y - room.h * 0.56) * 1.15);
  const left = pool.filter((t) => t.x < cx - 0.01 || (t.x > cx + 0.01 && !twinOf(t))).sort((a, b) => score(a) - score(b));
  const mid = pool.filter((t) => Math.abs(t.x - cx) <= 0.01).sort((a, b) => score(a) - score(b));
  const chosen: Table[] = []; let seats = topSeats;
  const add = (t: Table) => { chosen.push(t); seats += t.seats; };
  while (seats < guests && (left.length || mid.length)) {
    const l = left[0], m = mid[0];
    if (m && (!l || score(m) <= score(l) || guests - seats <= m.seats)) add(mid.shift()!);
    else if (l) { left.shift(); add(l); const twin = twinOf(l); if (twin) add(twin); }
  }
  return { chosen, seats, odd: chosen.filter((t) => Math.abs(t.x - cx) > 0.01 && !chosen.some((u) => u !== t && Math.abs(t.x + u.x - 2 * cx) < 0.01 && Math.abs(t.y - u.y) < 0.01)).length };
  };
  // Try the room with a table on the middle line and with an aisle there. Seat everyone first, then prefer the one that is the same on both sides.
  const tries = [fill(poolOf(0)), fill(poolOf(0.5)), ...(style === "rounds" ? [] : [fill(poolOf(0, 2.5)), fill(poolOf(0.5, 2.5))])]; const cost = (x: (typeof tries)[number]) => Math.max(0, guests - x.seats) * 1000 + x.odd * 10;
  const best = tries.reduce((a, b) => (cost(b) < cost(a) ? b : a));
  const chosen = best.chosen;
  // Take the spare chairs away a whole row at a time, then in mirrored pairs, so tables that face each other always match.
  const rows = [...new Set(chosen.map((t) => t.y))].sort((p, q) => q - p); const trim = (set: Table[]) => { const step = set[0]!.shape === "long" ? 2 : 1, min = step === 2 ? 8 : 7; const cost = set.reduce((n, t) => n + (t.shape === "long" ? 2 : 1), 0); if (cost > over || set.some((t) => t.seats - (t.shape === "long" ? 2 : 1) < min)) return false; for (const t of set) { const i = chosen.indexOf(t); const cutTo = { ...t, across: size(t).w, seats: t.seats - (t.shape === "long" ? 2 : 1) }; chosen[i] = cutTo; } over -= cost; return true; };
  let over = best.seats - guests; for (let again = true; again && over > 0; ) { again = false; for (const y of rows) for (const kind of ["long", "round"]) { const set = chosen.filter((t) => t.y === y && t.shape === kind); if (set.length && trim(set)) again = true; } }
  for (let again = true; again && over > 0; ) { again = false; for (const y of rows) { const row = chosen.filter((t) => t.y === y).sort((p, q) => Math.abs(q.x - cx) - Math.abs(p.x - cx)); const far = row[0]; if (!far) continue; const set = row.filter((t) => t.shape === far.shape && Math.abs(Math.abs(t.x - cx) - Math.abs(far.x - cx)) < 0.01); if (trim(set)) again = true; } }
  const all = [top, ...chosen]; const ns = inOrder(all);
  // Stable ids by number, so one arrangement can travel into the next.
  return all.map((t) => (t.id === "top" ? t : { ...t, id: `t${ns.get(t.id)}`, no: ns.get(t.id)! }));
}
export const mostGuests = (room: Room, items: Item[], style: Style) => seatsIn({ tables: arrange(room, items, style, 9999), items: [] });

/** Every table that stays is carried to its nearest new place, changing shape on the way if it has to. Only the surplus goes and only the extra arrive. */
export function settleInto(old: readonly Table[], next: readonly Table[], keep?: readonly Table[]): Table[] {
  const got = new Map<string, Table>(); const isTop = (t: Table) => t.shape === "top";
  // `keep` is a room a couple already has: its tables hold on to their numbers and names, and only what is new gets a new number.
  for (const from of keep ? [keep, old.filter((t) => !keep.some((k) => k.id === t.id))] : [old]) {
    const free = new Set(from.map((t) => t.id)); const pairs = next.filter((n) => !got.has(n.id)).flatMap((n) => from.filter((o) => isTop(o) === isTop(n)).map((o) => ({ n, o, d: Math.hypot(n.x - o.x, n.y - o.y) + (n.shape === o.shape ? 0 : 0.5) }))).sort((a, b) => a.d - b.d);
    for (const { n, o } of pairs) if (!got.has(n.id) && free.has(o.id)) { got.set(n.id, o); free.delete(o.id); }
  }
  const out = next.map((n) => { const o = got.get(n.id); return { ...n, id: o?.id ?? uid(), name: n.name ?? o?.name }; }); if (!keep) return out;
  const theirs = new Map(keep.map((t) => [t.id, t.no])); const used = new Set(keep.map((t) => t.no)); let no = 1;
  return [...out].sort((a, b) => a.no - b.no).map((t) => { const was = theirs.get(t.id); if (was !== undefined) return { ...t, no: was }; while (used.has(no)) no++; used.add(no); return { ...t, no }; });
}
/** What is different between two plans, in words. */
export function differences(a: Plan, b: Plan): { says: string[]; ids: Set<string> } {
  const says: string[] = [], ids = new Set<string>(); const n = (k: number) => `${k} table${k === 1 ? "" : "s"}`;
  const add = b.tables.filter((t) => !a.tables.some((x) => x.id === t.id)), gone = a.tables.filter((t) => !b.tables.some((x) => x.id === t.id)); let moved = 0, seated = 0;
  for (const t of b.tables) { const o = a.tables.find((x) => x.id === t.id); if (!o) continue; if (Math.hypot(o.x - t.x, o.y - t.y) > 0.04 || o.rot !== t.rot) { moved++; ids.add(t.id); } else if (o.seats !== t.seats) { seated++; ids.add(t.id); } }
  add.forEach((t) => ids.add(t.id)); if (add.length) says.push(`${n(add.length)} added`); if (gone.length) says.push(`${n(gone.length)} taken out`); if (moved) says.push(`${n(moved)} moved`); if (seated) says.push(`Seats changed at ${n(seated)}`);
  for (const i of b.items) { const o = a.items.find((x) => x.id === i.id), l = ITEM_LABEL[i.kind]; if (!o) { says.push(`${l} added`); ids.add(i.id); } else { const far = Math.hypot(o.x - i.x, o.y - i.y) > 0.04, turned = Math.abs(o.w - i.h) < 0.01 && Math.abs(o.h - i.w) < 0.01 && Math.abs(o.w - i.w) > 0.01, sized = !turned && (o.w !== i.w || o.h !== i.h); if (far || turned || sized) { ids.add(i.id); says.push(`${l} ${[far && "moved", turned && "turned", sized && "resized"].filter(Boolean).join(" and ")}`); } } }
  for (const i of a.items) if (!b.items.some((x) => x.id === i.id)) says.push(`${ITEM_LABEL[i.kind]} taken out`);
  return { says, ids };
}
