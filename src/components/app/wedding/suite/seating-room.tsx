"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import { brokenLine, floorSize, freePlaces, guestCount, isOneSide, matches, needNote, numberLabel, placesFree, type Person, type PlanTable } from "./seating-model";
import { AllergyMark, Marks, NeedMark, ShortPopover, Tick, personsAt, tableState, type SeatingApi } from "./seating-parts";
import s from "./seating.module.css";

/**
 * The room: tables only, on a calm floor. The tables are fitted to the frame
 * whenever its size changes: rows and columns are spread so the margin at each
 * edge matches the gap between tables, and everything is scaled down when the
 * frame is small, but never past the point where a name stops being easy to read.
 *
 * When the couple's own arrangement does not fit at that size (a table's panel
 * has opened beside the room, or the window is small), the room is laid out
 * again for the frame it has: the top table at the head, shortened to fit with
 * every place kept, and the other tables wrapped into rows beneath it, a little
 * smaller if they must be. Only when that does not fit either does the room
 * keep the names readable and scroll.
 *
 * Every place is a small seat on a ring tight to its table, and each name sits
 * just outside its own seat.
 *
 * The names never leave. A table's panel opens as a column beside the room, as
 * it does in Guests and Money. Carrying someone to the edge of a scrolling
 * room scrolls it.
 */

type Anchor = "left" | "right" | "above" | "below";
/** Where a name is anchored (x, y) and where its seat is drawn (sx, sy), from the table's centre. */
type Spot = Readonly<{ x: number; y: number; anchor: Anchor; sx: number; sy: number }>;
/** padX, padT and padB: the room a table keeps for names of usual length, across, above and below its centre. */
type Shape = Readonly<{ width: number; height: number; spots: Spot[]; padX: number; padT: number; padB: number; below: number }>;
/** How a table is drawn: at full size, or smaller, with a long table no longer than `longCap`. */
type Draw = Readonly<{ size: number; longCap: number | null }>;
const FULL: Draw = { size: 1, longCap: null };

/** How far a name of usual length reaches past its place. Longer names are measured. */
const NAME_REACH = 50;
/** Clear space between a table's edge and the names around it. */
const NAME_GAP = 14;
/** One line of names, and the least room between two names on the same side. */
const LINE = 20;
/** Space kept clear around the tables inside the frame, and the least it may shrink to before anything else gives. */
const FIT_PAD = 12;
const FIT_PAD_MIN = 6;
/** The margin a room laid out again keeps on every side when it can: it gives up some table size for it, never the size of a name. */
const FIT_PAD_ROOMY = 16;
/** The smallest tables that margin is worth. */
const ROOMY_SIZE_MIN = 0.8;
/** A seat is drawn this far out from the table's edge, between the table and the name. */
const SEAT_OUT = 8;
/** The least clear space between one table's names and the next table's. */
const TABLE_GAP = 10;
/** Clear space kept around the open table when a scrolling room brings it into view. */
const PAN_PAD = 16;
/** Names are 13px; this keeps them at 12px or more. */
const MIN_SCALE = 12 / 13;
/** The foot of the room is the legend's. Tables are centred in what is left above it. */
const LEGEND = 38;
/** The most a gap between two rows or columns is stretched to use a large frame. */
const GAP_MAX = 132;
/** How close to a scrolling room's edge a carried name starts to scroll it. */
const EDGE = 56;
/** The least room a place keeps along a shortened long table: its names step back in turn to stay clear. */
const PLACE_MIN = 36;
/** The sizes a fitted room tries for its tables, and the sizes it tries for its names. */
const SIZES = [1, 0.9, 0.8, 0.72] as const;
const SCALES = [1, 0.96, MIN_SCALE] as const;
/**
 * A room this wide (a 1920 screen, the panel closed) draws its tables and names up to this much larger
 * when they still fit: a plan made for the width it has, not a 1440 plan floating in it. Names reach 15px.
 */
const WIDE_FRAME = 1000;
const WIDE_SCALE = 1.16;
/** The most a fitted room opens the gap between two rows or two tables to use spare room. */
const SPREAD_MAX = 44;

/** Where each place sits, measured from the table's centre. */
function shapeOf(table: PlanTable, draw: Draw = FULL): Shape {
  const places = table.places;
  if (table.shape === "long") {
    const height = draw.size < 1 ? 54 : 62;
    const edge = height / 2 + NAME_GAP;
    const seat = height / 2 + SEAT_OUT;
    const spots: Spot[] = [];
    /** A long table is as long as its places ask, unless the room has less to give: then it shortens, and keeps them all. */
    const long = (natural: number, along: number) => (draw.longCap === null ? natural : Math.max(Math.min(natural, draw.longCap), Math.max(160, along * PLACE_MIN)));
    if (isOneSide(table)) {
      // Everyone on the far side, facing the room.
      const width = long(Math.max(240, places * 66), places);
      for (let i = 0; i < places; i++) { const x = -width / 2 + (width / places) * (i + 0.5); spots.push({ x, y: -edge, anchor: "above", sx: x, sy: -seat }); }
      // Nobody sits on the near side, so the table keeps no room for names there.
      return { width, height, spots, padX: width / 2 + 24, padT: edge + LINE * 2, padB: height / 2 + 6, below: height / 2 + 12 };
    }
    const top = Math.ceil(places / 2);
    const bottom = places - top;
    const width = long(Math.max(240, top * 96), top);
    for (let i = 0; i < top; i++) { const x = -width / 2 + (width / top) * (i + 0.5); spots.push({ x, y: -edge, anchor: "above", sx: x, sy: -seat }); }
    for (let i = 0; i < bottom; i++) { const x = -width / 2 + (width / bottom) * (i + 0.5); spots.push({ x, y: edge, anchor: "below", sx: x, sy: seat }); }
    return { width, height, spots, padX: width / 2 + 24, padT: edge + LINE * 2, padB: edge + LINE * 2, below: edge + LINE + 8 };
  }
  // Eight places make a table 120 across: large enough to read as a table, not a marker.
  const radius = Math.max(40, Math.round(Math.max(48, 36 + places * 3) * draw.size));
  const reach = radius + NAME_GAP;
  const raw = Array.from({ length: places }, (_, i) => {
    const angle = (-90 + (360 / places) * i) * (Math.PI / 180);
    return { cos: Math.cos(angle), sin: Math.sin(angle) };
  });
  const y = raw.map((p) => p.sin * reach);
  // Names down each side keep a full line between them, however many places there are.
  for (const side of [1, -1]) {
    const order = raw.map((p, i) => ({ i, cos: p.cos })).filter((p) => p.cos * side > 0.3).map((p) => p.i).sort((a, b) => y[a]! - y[b]!);
    if (order.length < 2) continue;
    const before = order.reduce((sum, i) => sum + y[i]!, 0) / order.length;
    for (let k = 1; k < order.length; k++) y[order[k]!] = Math.max(y[order[k]!]!, y[order[k - 1]!]! + LINE);
    const shift = before - order.reduce((sum, i) => sum + y[i]!, 0) / order.length;
    for (const i of order) y[i] = y[i]! + shift;
  }
  const sideY = raw.map((p, i) => (Math.abs(p.cos) > 0.3 ? y[i]! : null)).filter((v): v is number => v !== null);
  const highest = sideY.length ? Math.min(...sideY) : 0;
  const lowest = sideY.length ? Math.max(...sideY) : 0;
  const spots: Spot[] = raw.map((p, i) => {
    // The seat stays at its true place around the table, whatever its name has to do to stay clear.
    const seat = { sx: p.cos * (radius + SEAT_OUT), sy: p.sin * (radius + SEAT_OUT) };
    if (p.cos > 0.3 || p.cos < -0.3) {
      const out = Math.sqrt(Math.max(reach * reach - y[i]! * y[i]!, 144));
      return { x: p.cos > 0 ? out : -out, y: y[i]!, anchor: p.cos > 0 ? "right" : "left", ...seat };
    }
    // The name at the head or foot sits clear of the names beside it.
    return p.sin < 0
      ? { x: p.cos * reach, y: Math.min(-reach, highest - LINE / 2 - 4), anchor: "above", ...seat }
      : { x: p.cos * reach, y: Math.max(reach, lowest + LINE / 2 + 4), anchor: "below", ...seat };
  });
  const tall = Math.max(...spots.map((spot) => Math.abs(spot.y) + (spot.anchor === "above" || spot.anchor === "below" ? LINE : LINE / 2)));
  return { width: radius * 2, height: radius * 2, spots, padX: Math.max(...spots.map((spot) => Math.abs(spot.x))) + NAME_REACH, padT: tall + 2, padB: tall + 2, below: tall + 6 };
}

/** A fair guess at how wide a name is at the room's type size, to decide which names step back a line. */
const nameWidth = (person: Person): number => person.first.length * 7.1 + 10 + (person.waiting ? 11 : 0) + (needNote(person) ? 17 : 0);

/**
 * Which place each person takes, and how many lines their name steps away
 * from the table. Along a straight edge with room to spare every name sits on
 * one line. When two would meet, the whole side steps in turn, near and far,
 * so it reads as a pattern and not as one name out of place.
 */
function placePeople(table: PlanTable, shape: Shape, persons: readonly Person[], widths: ReadonlyMap<string, number>): { seat: number; lift: number }[] {
  // On a one-sided table the people sit in the middle, with free places at both ends.
  const offset = isOneSide(table) ? Math.max(0, Math.floor((shape.spots.length - persons.length) / 2)) : 0;
  const out = persons.map((_, index) => ({ seat: offset + index, lift: 0 }));
  if (table.shape !== "long") return out;
  // As wide as each name was last measured, or a fair guess before it has been drawn.
  const wide = (index: number) => widths.get(persons[index]!.id) ?? nameWidth(persons[index]!);
  for (const anchor of ["above", "below"] as const) {
    const side = out.map((where, index) => ({ where, index, spot: shape.spots[where.seat] })).filter((one) => one.spot?.anchor === anchor);
    const meet = (a: (typeof side)[number], b: (typeof side)[number]) => (wide(a.index) + wide(b.index)) / 2 + 2 > Math.abs(a.spot!.x - b.spot!.x);
    if (!side.some((one, k) => k > 0 && meet(side[k - 1]!, one))) continue;
    side.forEach((one, k) => { one.where.lift = k % 2; });
    // Names too long even for that take the first line, of three, where they are clear.
    if (!side.some((one, k) => k > 1 && meet(side[k - 2]!, one))) continue;
    const last = new Map<number, (typeof side)[number]>();
    for (const one of side) {
      one.where.lift = [0, 1, 2].find((line) => { const prior = last.get(line); return !prior || !meet(prior, one); }) ?? one.where.lift;
      last.set(one.where.lift, one);
    }
  }
  return out;
}

const at = (spot: Spot, lift = 0): CSSProperties => ({
  left: spot.x,
  top: spot.y + (spot.anchor === "above" ? -lift * LINE : spot.anchor === "below" ? lift * LINE : 0),
});

function TableNode({
  api, table, position, scale, draw, widths, arrange, moving, onGrab,
}: {
  api: SeatingApi;
  table: PlanTable;
  /** The table's centre inside the room, in screen pixels. */
  position: { x: number; y: number };
  scale: number;
  draw: Draw;
  /** How wide each name was last measured. */
  widths: ReadonlyMap<string, number>;
  /** Tables can be dragged about only while the room shows the couple's own arrangement. */
  arrange: boolean;
  moving: boolean;
  onGrab: (event: ReactPointerEvent<HTMLButtonElement>, table: PlanTable) => void;
}) {
  const shape = shapeOf(table, draw);
  const persons = personsAt(api, table.id);
  const placed = placePeople(table, shape, persons, widths);
  const taken = new Set(placed.map((p) => p.seat));
  const state = tableState(api, table);
  const over = api.drag?.over === table.id;
  const free = freePlaces(api.plan, table);
  const showFree = state === "fit" || (over && state === "short");
  const broken = api.broken.filter((pair) => pair.table.id === table.id);
  const searching = api.query.trim().length > 0;
  const number = numberLabel(table);
  const oneSide = isOneSide(table);
  const who = persons.map((p) => {
    const notes = [p.notInvited ? "not invited yet" : p.waiting ? "no reply yet" : null, needNote(p)?.text.toLowerCase() ?? null].filter(Boolean);
    return p.first + (notes.length ? ` (${notes.join("; ")})` : "");
  }).join(", ");
  // The couple's own long table says who is at it, not only how many: "Mara, Finn and 4 guests".
  const pair = persons.filter((p) => p.couple).map((p) => p.first);
  const others = persons.length - pair.length;
  const whoLine = table.shape === "long" && pair.length
    ? `${others ? `${pair.join(", ")} and ${guestCount(others)}` : pair.join(" and ")} · ${free ? `${free} free` : "full"}`
    : null;
  // Every place taken: the table reads as complete, not as a warning.
  const full = persons.length >= table.places;
  const more = persons.length > shape.spots.length;
  return (
    <div
      className={s.table}
      style={{ left: position.x, top: position.y, transform: scale === 1 ? undefined : `scale(${scale})` }}
      data-drop={table.id}
      data-table={table.id}
      data-shape={table.shape}
      data-one-side={oneSide}
      data-state={state}
      data-over={over}
      data-full={full}
      data-selected={api.selected === table.id}
      data-asking={api.ask?.tableId === table.id}
      data-arrange={arrange}
      data-moving={moving}
    >
      <button
        type="button"
        className={s.disc}
        style={{ width: shape.width, height: shape.height }}
        data-drop-centre
        data-table-open
        onPointerDown={(event) => onGrab(event, table)}
        onClick={() => { if (!api.wasDrag()) api.select(table.id); }}
        aria-label={`${table.name}, ${number ? `${number.toLowerCase()}, ` : ""}${persons.length} of ${table.places} places taken${oneSide ? ", along one side facing the room" : ""}${who ? `: ${who}` : ""}. Open this table.`}
        aria-pressed={api.selected === table.id}
      >
        {number && table.shape === "round" ? <span className={s.discNumber}>{number}</span> : null}
        <span className={s.discName}>{table.name}</span>
        <span className={s.discCount} data-free={showFree} data-full={full && !showFree}>
          {showFree
            ? (free ? placesFree(free) : "No places free")
            : (
              <>
                {number && table.shape === "long" ? `${number} · ` : ""}
                {full ? <Tick /> : null}
                {whoLine ?? <>{persons.length} of {table.places}</>}
              </>
            )}
        </span>
      </button>
      {/* One seat for every place, tight to the table: filled when someone sits there. */}
      {shape.spots.map((spot, index) => (
        <i key={`seat-${index}`} className={s.seat} data-taken={taken.has(index)} style={{ left: spot.sx, top: spot.sy }} aria-hidden="true" />
      ))}
      {persons.map((person, index) => {
        const where = placed[index];
        const spot = where ? shape.spots[where.seat] : undefined;
        if (!where || !spot) return null;
        const lifted = api.drag?.fromTable === table.id && api.drag.ids.includes(person.id);
        return (
          <span
            key={person.id}
            className={s.seatName}
            style={at(spot, where.lift)}
            data-fit
            data-name={person.id}
            data-anchor={spot.anchor}
            data-couple={person.couple}
            data-landed={api.landed.has(person.id)}
            data-lifted={lifted}
            data-match={searching ? matches(person, api.query) : undefined}
            title={person.couple ? undefined : person.full}
            onPointerDown={person.couple ? undefined : (event) => api.begin(event, { ids: [person.id], label: person.full, fromTable: table.id })}
            onClick={() => { if (!api.wasDrag()) api.select(table.id); }}
          >
            {person.first}<Marks person={person} />
          </span>
        );
      })}
      {/* More people than places can only happen for a moment, after a table is made smaller. */}
      {more ? (
        <span className={s.tableOver} data-fit data-under="0" data-anchor="below" style={{ top: shape.below }}>and {persons.length - shape.spots.length} more</span>
      ) : null}
      {broken.map((pair, index) => (
        <p key={`${pair.a.id}-${pair.b.id}`} className={s.tableWarn} data-fit data-under={index + (more ? 1 : 0)} data-anchor="below" style={{ top: shape.below + (index + (more ? 1 : 0)) * 22 }}>
          <ShellIcon.alert size={14} />{brokenLine(pair)}
        </p>
      ))}
      <ShortPopover api={api} table={table} />
    </div>
  );
}

/** names: the couple's own arrangement, fitted. fitted: laid out again for a frame it would not fit. scroll: at the smallest readable size, larger than the frame. */
type Mode = "names" | "fitted" | "scroll";
/** A table at (u, v) on the plan is drawn at (x + u * kx, y + v * ky), at `scale`. */
type Fit = Readonly<{ mode: Mode; kx: number; ky: number; scale: number; x: number; y: number; width: number; height: number }>;
/** How far a table and its names reach from its centre. */
type Reach = Readonly<{ l: number; t: number; r: number; b: number }>;
type Item = Readonly<{ u: number; v: number; full: Reach }>;
/** Where every table is drawn, how, and how far each reaches. */
type Layout = Fit & Readonly<{
  draw: Draw;
  at: Readonly<Record<string, { x: number; y: number }>>;
  reach: Readonly<Record<string, Reach>>;
  /** How wide each name measured when this was worked out: the room is drawn from the same figures. */
  widths: ReadonlyMap<string, number>;
}>;
const NO_WIDTHS: ReadonlyMap<string, number> = new Map();

/** Names are one line: 18px and a pixel of padding above and below. */
const LABEL = 20;

/**
 * How far one table and its names reach, in its own units, drawn a given way.
 * Worked out from where each name is anchored and how wide it was last
 * measured, so any way of drawing the table can be weighed before it is shown.
 * `keep` also holds the room a table keeps for names of usual length, so the
 * couple's own arrangement does not shift each time someone sits down.
 */
function reachFor(
  table: PlanTable, draw: Draw, persons: readonly Person[], widths: ReadonlyMap<string, number>, under: readonly number[], keep: boolean,
): Reach {
  const shape = shapeOf(table, draw);
  let l = shape.width / 2 + 2, r = l, t = shape.height / 2 + 2, b = t;
  const take = (x: number, y: number, w: number, h: number) => { l = Math.max(l, -x); t = Math.max(t, -y); r = Math.max(r, x + w); b = Math.max(b, y + h); };
  for (const spot of shape.spots) take(spot.sx - 6, spot.sy - 6, 12, 12);
  if (keep) take(-shape.padX, -shape.padT, shape.padX * 2, shape.padT + shape.padB);
  placePeople(table, shape, persons, widths).forEach((where, index) => {
    const spot = shape.spots[where.seat];
    const person = persons[index];
    if (!spot || !person) return;
    const w = widths.get(person.id) ?? nameWidth(person);
    if (spot.anchor === "right") take(spot.x, spot.y - LABEL / 2, w, LABEL);
    else if (spot.anchor === "left") take(spot.x - w, spot.y - LABEL / 2, w, LABEL);
    else if (spot.anchor === "above") take(spot.x - w / 2, spot.y - where.lift * LINE - LABEL, w, LABEL);
    else take(spot.x - w / 2, spot.y + where.lift * LINE, w, LABEL);
  });
  under.forEach((w, index) => take(-w / 2, shape.below + index * 22, w, LABEL));
  return { l, t, r, b };
}

type Box = Readonly<{ l: number; t: number; r: number; b: number }>;

/** The box around every table when the plan is drawn `kx` wide and `ky` tall and each table at `scale`. */
function boxOf(items: readonly Item[], kx: number, ky: number, scale: number): Box {
  let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
  for (const item of items) {
    const reach = item.full;
    l = Math.min(l, item.u * kx - reach.l * scale);
    r = Math.max(r, item.u * kx + reach.r * scale);
    t = Math.min(t, item.v * ky - reach.t * scale);
    b = Math.max(b, item.v * ky + reach.b * scale);
  }
  return { l, t, r, b };
}

/**
 * The least the plan can be drawn, across and down, so that no table's names
 * meet the next table's. Each pair is kept clear either side to side or top
 * to bottom, whichever asks less of the frame.
 */
function leastSpan(items: readonly Item[], availW: number, availH: number, cap: { width: number; height: number }): { kx: number; ky: number } {
  const across: { x: number; y: number }[] = [];
  const down: { x: number; y: number }[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i]!;
      const b = items[j]!;
      const du = Math.abs(a.u - b.u);
      const dv = Math.abs(a.v - b.v);
      const x = du > 0.01 ? ((a.u < b.u ? a.full.r + b.full.l : a.full.l + b.full.r) + TABLE_GAP) / du : Infinity;
      const y = dv > 0.01 ? ((a.v < b.v ? a.full.b + b.full.t : a.full.t + b.full.b) + TABLE_GAP) / dv : Infinity;
      if (!Number.isFinite(x) && !Number.isFinite(y)) continue;
      (x / availW <= y / availH ? across : down).push({ x, y });
    }
  }
  // A pair already clear one way asks nothing of the other.
  let kx = Math.max(240, ...across.map((pair) => pair.x));
  const ky = Math.max(150, ...down.filter((pair) => pair.x > kx).map((pair) => pair.y));
  kx = Math.max(240, ...across.filter((pair) => pair.y > ky).map((pair) => pair.x));
  return { kx: Math.min(kx, cap.width), ky: Math.min(ky, cap.height) };
}

/** How many separate rows or columns the tables make. */
function groups(values: readonly number[], within: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  let count = sorted.length ? 1 : 0;
  for (let i = 1; i < sorted.length; i++) if (sorted[i]! - sorted[i - 1]! > within) count++;
  return count;
}

/**
 * Stretches the plan along one axis to use a frame with room to spare. The spare room is shared so
 * that each edge keeps twice what is added between rows or columns: the tables stay one group.
 */
function evenly(span: number, free: number, count: number, extent: number): number {
  if (free <= 0 || count < 2 || extent <= 0) return span;
  const gaps = count - 1;
  return span + Math.min((free * gaps) / (gaps + 4), GAP_MAX * gaps) / extent;
}

/** The couple's own arrangement, spread to the frame: fitted when it can be read, larger than the frame when it cannot. */
function fitRoom(items: readonly Item[], availW: number, frameH: number, cap: { width: number; height: number }, most = 1): Fit {
  const availH = Math.max(160, frameH - LEGEND);
  const least = leastSpan(items, availW, availH, cap);
  const natural = boxOf(items, least.kx, least.ky, 1);
  const boxW = natural.r - natural.l;
  const boxH = natural.b - natural.t;
  const roomy = Math.min(most, (availW - FIT_PAD * 2) / boxW, (availH - FIT_PAD * 2) / boxH);
  const tight = Math.min((availW - FIT_PAD_MIN * 2) / boxW, (availH - FIT_PAD_MIN * 2) / boxH);
  // Everything fits at a readable size, giving up some of the margin first if it must.
  const fitted = roomy >= MIN_SCALE ? roomy : tight >= MIN_SCALE ? MIN_SCALE : 0;
  const mode: Mode = fitted ? "names" : "scroll";
  const scale = fitted || MIN_SCALE;
  const pad = fitted ? 0 : FIT_PAD;
  const us = items.map((item) => item.u);
  const vs = items.map((item) => item.v);
  const first = boxOf(items, least.kx * scale, least.ky * scale, scale);
  const kx = evenly(least.kx * scale, availW - pad * 2 - (first.r - first.l), groups(us, 0.05), Math.max(...us) - Math.min(...us));
  const ky = evenly(least.ky * scale, availH - pad * 2 - (first.b - first.t), groups(vs, 0.09), Math.max(...vs) - Math.min(...vs));
  const box = boxOf(items, kx, ky, scale);
  const width = Math.max(availW, Math.ceil(box.r - box.l + pad * 2));
  const above = Math.max(availH, Math.ceil(box.b - box.t + pad * 2));
  return { mode, kx, ky, scale, x: (width - (box.r - box.l)) / 2 - box.l, y: (above - (box.b - box.t)) / 2 - box.t, width, height: above + (frameH - availH) };
}

/**
 * The room laid out again for a frame the couple's own arrangement does not
 * fit. Tables that face the room (a top table) take a row each at the head,
 * no longer than the frame; the rest follow in rows, in the order they stand
 * in the plan. Of every way that fits it takes the one that keeps names and
 * tables largest, and prefers fewer rows. When no such way fits, the rows are
 * packed instead, widest tables first, each row still left to right as in the
 * plan. Nothing fits: null.
 */
function fitRows(
  tables: readonly PlanTable[], reachAt: (table: PlanTable, draw: Draw) => Reach, widths: ReadonlyMap<string, number>,
  availW: number, frameH: number, kx: number, ky: number,
): Layout | null {
  const availH = Math.max(160, frameH - LEGEND);
  const heads = tables.filter((table) => isOneSide(table));
  const rest = tables.filter((table) => !isOneSide(table)).sort((a, b) => Math.round(a.y * 4) - Math.round(b.y * 4) || a.x - b.x);
  type Row = { tables: PlanTable[]; reach: Reach[]; width: number; t: number; b: number };
  type Found = { score: number; scale: number; draw: Draw; rows: Row[]; height: number; pad: number };
  const across = (reach: readonly Reach[]) => reach.reduce((sum, one) => sum + one.l + one.r, 0) + TABLE_GAP * (reach.length - 1);
  const search = (packed: boolean, pad: number, leastScale = 0): Found | null => {
    let best: Found | null = null;
    for (const scale of SCALES) {
      if (scale < leastScale) continue;
      const W = (availW - pad * 2) / scale;
      const H = (availH - pad * 2) / scale;
      for (const size of SIZES) {
        if (best && best.score >= scale * (0.5 + 0.5 * size) + 0.001) continue;
        // A long table gives up length until it and its end names are inside the frame.
        let longCap = Math.floor(W - 16);
        for (let pass = 0; pass < 4; pass++) {
          const over = Math.max(0, ...tables.filter((table) => table.shape === "long").map((table) => { const reach = reachAt(table, { size, longCap }); return reach.l + reach.r - W; }));
          if (over <= 0) break;
          longCap = Math.floor(longCap - over - 1);
        }
        const draw: Draw = { size, longCap };
        const reaches = new Map(tables.map((table) => [table.id, reachAt(table, draw)]));
        const spanOf = (table: PlanTable) => { const reach = reaches.get(table.id)!; return reach.l + reach.r; };
        const ways: PlanTable[][][] = [];
        if (packed) {
          // Widest first, each into the first row with room for it.
          const bins: PlanTable[][] = [];
          for (const table of [...rest].sort((a, b) => spanOf(b) - spanOf(a))) {
            const home = bins.find((bin) => bin.reduce((sum, one) => sum + spanOf(one) + TABLE_GAP, 0) + spanOf(table) <= W);
            if (home) home.push(table); else bins.push([table]);
          }
          ways.push(bins.map((bin) => bin.sort((a, b) => a.x - b.x)));
        } else {
          for (let cols = Math.max(1, rest.length); cols >= 1; cols--) ways.push(Array.from({ length: Math.ceil(rest.length / cols) }, (_, i) => rest.slice(i * cols, i * cols + cols)));
        }
        for (const way of ways) {
          const rows: Row[] = [...heads.map((table) => [table]), ...way].map((list) => {
            const reach = list.map((table) => reaches.get(table.id)!);
            return { tables: list, reach, width: across(reach), t: Math.max(...reach.map((one) => one.t)), b: Math.max(...reach.map((one) => one.b)) };
          });
          const score = scale * (0.5 + 0.5 * size) - rows.length * 0.0001;
          const height = rows.reduce((sum, row) => sum + row.t + row.b, 0) + TABLE_GAP * (rows.length - 1);
          if ((!best || score > best.score) && Math.max(...rows.map((row) => row.width)) <= W && height <= H) best = { score, scale, draw, rows, height, pad };
        }
      }
    }
    return best;
  };
  const tight = search(false, FIT_PAD_MIN) ?? search(true, FIT_PAD_MIN);
  if (!tight) return null;
  // A comfortable margin on every side is worth a step or two of table size, while the names stay as large and the tables stay a fair size.
  const roomy = search(false, FIT_PAD_ROOMY, tight.scale) ?? search(true, FIT_PAD_ROOMY, tight.scale);
  const best = roomy && roomy.draw.size >= ROOMY_SIZE_MIN ? roomy : tight;
  const { scale, draw, rows, pad } = best;
  // Spare room opens the gaps a little and the rest is shared between the edges: the tables stay one group, in the middle.
  const openY = Math.min(SPREAD_MAX, Math.max(0, availH - pad * 2 - best.height * scale) / (rows.length + 1));
  const at: Record<string, { x: number; y: number }> = {};
  const reach: Record<string, Reach> = {};
  let y = (availH - best.height * scale - openY * (rows.length - 1)) / 2;
  for (const row of rows) {
    const openX = Math.min(SPREAD_MAX, Math.max(0, availW - pad * 2 - row.width * scale) / (row.tables.length + 1));
    let x = (availW - row.width * scale - openX * (row.tables.length - 1)) / 2;
    row.tables.forEach((table, index) => {
      const own = row.reach[index]!;
      at[table.id] = { x: x + own.l * scale, y: y + row.t * scale };
      reach[table.id] = own;
      x += (own.l + own.r + TABLE_GAP) * scale + openX;
    });
    y += (row.t + row.b + TABLE_GAP) * scale + openY;
  }
  return { mode: "fitted", scale, draw, at, reach, widths, kx, ky, x: 0, y: 0, width: availW, height: frameH };
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const near = (a: number, b: number, by: number) => Math.abs(a - b) < by;

const sameLayout = (a: Layout, b: Layout): boolean =>
  a.mode === b.mode && near(a.scale, b.scale, 0.002) && a.draw.size === b.draw.size && a.draw.longCap === b.draw.longCap
  && near(a.kx, b.kx, 0.5) && near(a.ky, b.ky, 0.5) && near(a.width, b.width, 1) && near(a.height, b.height, 1)
  && a.widths.size === b.widths.size && [...a.widths].every(([id, w]) => b.widths.get(id) === w)
  && Object.keys(a.at).length === Object.keys(b.at).length
  && Object.entries(a.at).every(([id, one]) => { const other = b.at[id]; return other !== undefined && near(one.x, other.x, 0.5) && near(one.y, other.y, 0.5); });

export function Room({ api, finished, onMoveTable }: {
  api: SeatingApi;
  /** Everyone who is coming has a place: every table's edge settles, once. */
  finished: boolean;
  onMoveTable: (tableId: string, x: number, y: number) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState<{ id: string; x: number; y: number } | null>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [frameSize, setFrameSize] = useState("");
  const [animate, setAnimate] = useState(false);
  const movedRef = useRef(false);
  const size = floorSize(api.plan);
  const moving = nudge !== null;
  const selected = api.selected;
  const carrying = api.drag !== null;
  const ready = layout !== null;

  // The frame changes size when the panel opens or closes and when the window does.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setFrameSize(`${frame.clientWidth}x${frame.clientHeight}`));
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  // Once the room has first been drawn, a new layout is moved to, not jumped to.
  useEffect(() => {
    if (!ready || reducedMotion()) return;
    const raf = window.requestAnimationFrame(() => setAnimate(true));
    return () => window.cancelAnimationFrame(raf);
  }, [ready]);

  // Lay the tables out whenever the frame or the plan changes. It settles in one or two passes, and
  // holds still while a table is being dragged, so the floor does not move under the pointer.
  const tables = api.plan.tables;
  const seated = api.plan.at;
  const people = api.people;
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const area = areaRef.current;
    if (!frame || !area || moving || tables.length === 0) return;
    // Names are measured as they are set, before any scale, so a name still settling in does not change the answer.
    const widths = new Map<string, number>();
    for (const label of area.querySelectorAll<HTMLElement>("[data-name]")) widths.set(label.dataset.name ?? "", label.offsetWidth);
    const under = new Map<string, number[]>();
    for (const label of area.querySelectorAll<HTMLElement>("[data-under]")) {
      const id = label.closest<HTMLElement>("[data-table]")?.dataset.table ?? "";
      under.set(id, [...(under.get(id) ?? []), label.offsetWidth]);
    }
    const persons = new Map(tables.map((table) => [table.id, (seated[table.id] ?? []).map((id) => people.get(id)).filter((p): p is Person => Boolean(p))]));
    const reachAt = (table: PlanTable, draw: Draw, keep: boolean) => reachFor(table, draw, persons.get(table.id) ?? [], widths, under.get(table.id) ?? [], keep);
    const own = tables.map((table) => reachAt(table, FULL, true));
    const fit = fitRoom(tables.map((table, index) => ({ u: table.x, v: table.y, full: own[index]! })), Math.max(200, frame.clientWidth), frame.clientHeight, { width: size.width * 2.4, height: size.height * 2.4 }, frame.clientWidth >= WIDE_FRAME ? WIDE_SCALE : 1);
    const asDrawn = (): Layout => ({
      ...fit,
      draw: FULL,
      widths,
      at: Object.fromEntries(tables.map((table) => [table.id, { x: fit.x + table.x * fit.kx, y: fit.y + table.y * fit.ky }])),
      reach: Object.fromEntries(tables.map((table, index) => [table.id, own[index]!])),
    });
    // The couple's own arrangement when it fits; the room laid out again when it does not; a scrolling room last.
    const next = fit.mode === "names"
      ? asDrawn()
      : fitRows(tables, (table, draw) => reachAt(table, draw, false), widths, Math.max(200, frame.clientWidth), frame.clientHeight, fit.kx, fit.ky) ?? asDrawn();
    setLayout((current) => (current && sameLayout(current, next) ? current : next));
  }, [moving, tables, seated, people, size.width, size.height, frameSize, selected, layout]);

  // When the room is larger than its frame, open on the middle.
  const scrolls = layout ? `${layout.mode} ${layout.width}x${layout.height}` : "";
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame || !layout) return;
    if (frame.scrollWidth <= frame.clientWidth && frame.scrollHeight <= frame.clientHeight) return;
    frame.scrollTo({ left: (layout.width - frame.clientWidth) / 2, top: (layout.height - frame.clientHeight) / 2 });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the fitted size changes, not on every small move of the fit
  }, [scrolls, frameSize]);

  // A scrolling room brings the open table into view, names and all.
  useLayoutEffect(() => {
    const frame = frameRef.current;
    const table = tables.find((t) => t.id === selected);
    const centre = table ? layout?.at[table.id] : undefined;
    const reach = table ? layout?.reach[table.id] : undefined;
    if (!frame || !layout || !centre || !reach) return;
    if (frame.scrollWidth <= frame.clientWidth && frame.scrollHeight <= frame.clientHeight) return;
    const along = (middle: number, before: number, after: number, view: number, now: number) => {
      const from = middle - before * layout.scale - PAN_PAD;
      const to = middle + after * layout.scale + PAN_PAD;
      if (to - from >= view) return middle - view / 2;
      return from < now ? from : to > now + view ? to - view : now;
    };
    frame.scrollTo({
      left: along(centre.x, reach.l, reach.r, frame.clientWidth, frame.scrollLeft),
      top: along(centre.y, reach.t, reach.b, frame.clientHeight, frame.scrollTop),
      behavior: reducedMotion() ? "auto" : "smooth",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the open table or the fitted size changes, not on every table nudge
  }, [selected, scrolls, frameSize]);

  // Carrying someone to the left or right edge of a scrolling room scrolls it, so every table can be reached.
  useEffect(() => {
    const frame = frameRef.current;
    if (!carrying || !frame) return;
    let point: { x: number; y: number } | null = null;
    let raf = 0;
    const onMove = (event: PointerEvent) => { point = { x: event.clientX, y: event.clientY }; };
    const step = () => {
      if (point && frame.scrollWidth > frame.clientWidth + 1) {
        const box = frame.getBoundingClientRect();
        const left = point.x - box.left;
        const right = box.right - point.x;
        if (point.y > box.top && point.y < box.bottom) {
          if (left >= 0 && left < EDGE) frame.scrollLeft -= Math.ceil(((EDGE - left) / EDGE) * 12);
          else if (right >= 0 && right < EDGE) frame.scrollLeft += Math.ceil(((EDGE - right) / EDGE) * 12);
        }
      }
      raf = window.requestAnimationFrame(step);
    };
    window.addEventListener("pointermove", onMove);
    raf = window.requestAnimationFrame(step);
    return () => { window.removeEventListener("pointermove", onMove); window.cancelAnimationFrame(raf); };
  }, [carrying]);

  // The couple arrange the tables themselves only while the room shows their own arrangement.
  const arrange = layout !== null && layout.mode !== "fitted";

  /** Tables can be dragged to arrange the room roughly. A press without travel opens the table. */
  const grab = (event: ReactPointerEvent<HTMLButtonElement>, table: PlanTable) => {
    if (event.button !== 0 || api.drag || !layout || !arrange) return;
    // Table centres are drawn spread by the fit, so pointer travel is turned back into the plan's own units.
    const floor = { width: layout.kx, height: layout.ky };
    const handle = event.currentTarget;
    const pointerId = event.pointerId;
    const start = { x: event.clientX, y: event.clientY };
    let active = false;
    let next = { x: table.x, y: table.y };
    movedRef.current = false;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      const dx = e.clientX - start.x;
      const dy = e.clientY - start.y;
      if (!active) {
        if (Math.hypot(dx, dy) < 5) return;
        active = true;
        movedRef.current = true;
        try { handle.setPointerCapture(pointerId); } catch { /* the pointer is already gone */ }
      }
      next = {
        x: Math.min(1, Math.max(0, table.x + dx / floor.width)),
        y: Math.min(1, Math.max(0, table.y + dy / floor.height)),
      };
      setNudge({ id: table.id, ...next });
    };
    const end = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      if (active) {
        if (e.type === "pointerup") onMoveTable(table.id, next.x, next.y);
        setNudge(null);
        window.setTimeout(() => { movedRef.current = false; }, 0);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
  };

  const roomApi: SeatingApi = { ...api, wasDrag: () => api.wasDrag() || movedRef.current };

  return (
    <div className={s.roomWrap}>
      <div
        ref={frameRef}
        className={`${s.room} thin-scroll`}
        data-dragging={carrying}
        data-open={selected !== null}
        data-finished={finished}
        role="group"
        aria-label="The room"
      >
        <div
          ref={areaRef}
          className={s.roomArea}
          data-ready={ready}
          data-animate={animate}
          data-mode={layout?.mode}
          data-scale={layout?.scale}
          style={layout ? { width: layout.width, height: layout.height } : undefined}
        >
          {api.plan.tables.map((table) => {
            const held = nudge?.id === table.id ? nudge : null;
            const position = layout
              ? (held ? { x: layout.x + held.x * layout.kx, y: layout.y + held.y * layout.ky } : layout.at[table.id] ?? { x: layout.x + table.x * layout.kx, y: layout.y + table.y * layout.ky })
              : { x: table.x * size.width, y: table.y * size.height };
            return (
              <TableNode
                key={table.id}
                api={roomApi}
                table={table}
                position={position}
                scale={layout?.scale ?? 1}
                draw={layout?.draw ?? FULL}
                widths={layout?.widths ?? NO_WIDTHS}
                arrange={arrange}
                moving={held !== null}
                onGrab={grab}
              />
            );
          })}
        </div>
      </div>
      <RoomLegend />
    </div>
  );
}

/** One quiet line inside the room's bottom corner: the three marks the names carry, each named for exactly what it marks. */
function RoomLegend() {
  return (
    <p className={s.roomLegend}>
      <span><span className={s.need} data-need="allergy"><AllergyMark /></span>allergy</span>
      <span><span className={s.need} data-need="other"><NeedMark /></span>other dietary or access need</span>
      <span><span className={s.q} aria-hidden="true">?</span>no reply yet</span>
    </p>
  );
}
