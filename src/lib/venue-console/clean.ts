import type { Fixture, Item, Plan, Room, Table } from "./room";
import type { SealLayer, SealSpec } from "./types";

/**
 * Everything a browser sends the console is rebuilt here, field by field, so
 * nothing unknown reaches the database or a couple's screen. A value that does
 * not fit throws; nothing is quietly guessed.
 */
export class NotClean extends Error {}
const no = (what: string): never => { throw new NotClean(what); };
type Bag = Record<string, unknown>;
export const bag = (v: unknown): Bag => (v && typeof v === "object" && !Array.isArray(v) ? (v as Bag) : no("shape"));
export const list = (v: unknown, most: number): unknown[] => (Array.isArray(v) && v.length <= most ? v : no("list"));
/** Words a person typed: trimmed, on one line unless `lines`, without control characters. */
export const words = (v: unknown, most: number, least = 0, lines = false): string => {
  if (typeof v !== "string") return no("words");
  const t = v.replace(lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/g : /[\u0000-\u001f\u007f]+/g, lines ? "" : " ").trim();
  return t.length >= least && t.length <= most ? t : no("words");
};
export const id = (v: unknown): string => (typeof v === "string" && /^[A-Za-z0-9_-]{3,48}$/.test(v) ? v : no("id"));
const short = (v: unknown): string => (typeof v === "string" && /^[A-Za-z0-9_-]{1,48}$/.test(v) ? v : no("id"));
export const num = (v: unknown, lo: number, hi: number): number => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : no("number"));
export const whole = (v: unknown, lo: number, hi: number): number => (Number.isInteger(num(v, lo, hi)) ? (v as number) : no("number"));
const oneOf = <T extends string>(v: unknown, all: readonly T[]): T => (all.includes(v as T) ? (v as T) : no("choice"));
export const day = (v: unknown): string => {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return no("day");
  const t = Date.parse(`${v}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v && v >= "2020-01-01" && v < "2100-01-01" ? v : no("day");
};
export const email = (v: unknown): string => {
  const e = words(v, 254).toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) ? e : no("email");
};
const unique = <T extends { id: string }>(all: T[]): T[] => (new Set(all.map((x) => x.id)).size === all.length ? all : no("twice"));

export function cleanRoom(v: unknown): Room {
  const r = bag(v), w = num(r.w, 3, 100), h = num(r.h, 3, 100);
  return {
    id: id(r.id), name: words(r.name, 60, 1), w, h,
    fixtures: list(r.fixtures, 60).map((x): Fixture => {
      const f = bag(x);
      return { kind: oneOf(f.kind, ["door", "window", "pillar", "fire"]), x: num(f.x, -1, w + 1), y: num(f.y, -1, h + 1), w: num(f.w, 0.1, 100), ...(f.wall === undefined ? {} : { wall: oneOf(f.wall, ["n", "s", "e", "w"] as const) }) };
    }),
  };
}

export function cleanPlan(v: unknown): Plan {
  const p = bag(v);
  return {
    tables: unique(list(p.tables, 80).map((x): Table => {
      const t = bag(x);
      return {
        id: short(t.id), shape: oneOf(t.shape, ["round", "long", "top"]), seats: whole(t.seats, 1, 60), x: num(t.x, -5, 105), y: num(t.y, -5, 105),
        rot: num(t.rot, -720, 720), no: whole(t.no, 0, 999), ...(t.name === undefined ? {} : { name: words(t.name, 40) }), ...(t.across === undefined ? {} : { across: num(t.across, 0, 40) }),
      };
    })),
    items: unique(list(p.items, 40).map((x): Item => {
      const i = bag(x);
      return { id: short(i.id), kind: oneOf(i.kind, ["dance", "band", "bar", "cake"]), x: num(i.x, -5, 105), y: num(i.y, -5, 105), w: num(i.w, 0.1, 60), h: num(i.h, 0.1, 60) };
    })),
  };
}

const PATH = /^[MLHVCSQTAZmlhvcsqtaz0-9 ,.\-\n]+$/;
export function cleanSeal(v: unknown, venue: string): SealSpec {
  const s = bag(v), m = bag(s.mark);
  let drawn = 0;
  return {
    border: oneOf(s.border, ["line", "pearls", "laurel", "name"]), line: words(s.line, 22), name: venue,
    mark: {
      id: short(m.id), name: words(m.name, 40),
      ...(m.why === undefined ? {} : { why: words(m.why, 140) }),
      ...(m.text === undefined ? {} : { text: /^[\p{L}&]{1,3}$/u.test(String(m.text)) ? String(m.text) : no("letters") }),
      ...(m.art === undefined ? {} : { art: list(m.art, 400).map((x): SealLayer => {
        const l = bag(x);
        if (typeof l.d === "string" && (drawn += l.d.length) > 150_000) return no("size");
        return { d: typeof l.d === "string" && l.d.length <= 20_000 && PATH.test(l.d) ? l.d : no("path"), ...(l.clear === true ? { clear: true } : {}), ...(l.twin === true ? { twin: true } : {}) };
      }) }),
      ...(m.fit === undefined ? {} : { fit: { x: num(bag(m.fit).x, -200, 300), y: num(bag(m.fit).y, -200, 300), k: num(bag(m.fit).k, 0.001, 100) } }),
    },
  };
}
