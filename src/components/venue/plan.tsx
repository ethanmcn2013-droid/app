"use client";

import {
  memo,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useLayoutEffect,
} from "react";
import { moves } from "./wrapper";
import {
  chairs,
  ITEM_LABEL,
  numbered,
  size,
  type Item,
  type Plan,
  type Room,
  type Table,
} from "@/lib/venue-console/room";

/** Metres to drawing units. */
export const U = 40;
export const PAD = 0.7;
export const viewBox = (room: Room) => `${-PAD * U} ${-PAD * U} ${(room.w + PAD * 2) * U} ${(room.h + PAD * 2) * U}`;

export function Fixtures({
  room,
  on,
  onDown,
}: {
  room: Room;
  on?: number;
  onDown?: (e: PointerEvent, i: number) => void;
}) {
  return (
    <g className={onDown ? "fx fixtures" : "fx"}>
      {room.fixtures.map((f, i) => {
        const w = f.w * U,
          x = f.x * U,
          y = f.y * U;
        const rot = f.wall === "n" ? 0 : f.wall === "s" ? 180 : f.wall === "e" ? 90 : -90;
        const grab = {
          className: "fixture",
          "data-on": on === i || undefined,
          onPointerDown: onDown ? (e: PointerEvent) => onDown(e, i) : undefined,
        };
        if (f.kind === "pillar")
          return (
            <g key={i} {...grab}>
              <circle cx={x} cy={y} r={w / 2} className="fx-solid" />
              {onDown ? <circle cx={x} cy={y} r={w / 2 + 16} className="hit" /> : null}
            </g>
          );
        return (
          <g key={i} {...grab} transform={`translate(${x} ${y}) rotate(${rot})`}>
            {f.kind === "window" ? (
              <>
                <rect x={-w / 2} y={-5} width={w} height={10} className="fx-gap" />
                <path d={`M${-w / 2} -4H${w / 2}M${-w / 2} 4H${w / 2}M0 -4V4`} className="fx-line" />
              </>
            ) : null}
            {f.kind === "door" ? (
              <>
                <rect x={-w / 2} y={-5} width={w} height={10} className="fx-gap" />
                <path
                  d={`M${-w / 2} 0V${w / 2}A${w / 2} ${w / 2} 0 0 0 0 0M${w / 2} 0V${w / 2}A${w / 2} ${w / 2} 0 0 1 0 0`}
                  className="fx-line"
                />
              </>
            ) : null}
            {f.kind === "fire" ? (
              <path d={`M${-w / 2} 0V16H${-w / 4}V8H${w / 4}V16H${w / 2}V0`} className="fx-solid" />
            ) : null}
            {onDown ? <rect x={-w / 2 - 6} y={-22} width={w + 12} height={50} className="hit" /> : null}
          </g>
        );
      })}
    </g>
  );
}

/** Lettering is set in screen pixels, not shrunk with the room. A label that cannot be 11px is left off. */
const fit = (want: number, room: number, chars: number, px: number) => {
  const s = Math.min(Math.max(want, 12 / px), room / (chars * 0.6));
  return s * px >= (chars <= 2 ? 9.5 : 10.9) ? s : 0;
};

function ItemShape({
  item,
  selected,
  px,
  ...rest
}: {
  item: Item;
  px: number;
  selected?: boolean;
  onPointerDown?: (e: PointerEvent) => void;
}) {
  const w = item.w * U,
    h = item.h * U;
  const word = ITEM_LABEL[item.kind],
    type = fit(Math.min(17, (w / word.length) * 1.35), w - 8, word.length, px);
  const lines: string[] = [];
  if (item.kind === "dance") {
    const a = Math.max(1, Math.round(item.w)),
      b = Math.max(1, Math.round(item.h));
    for (let i = 1; i < a; i++) lines.push(`M${-w / 2 + (i * w) / a} ${-h / 2}V${h / 2}`);
    for (let i = 1; i < b; i++) lines.push(`M${-w / 2} ${-h / 2 + (i * h) / b}H${w / 2}`);
  }
  return (
    <g
      className="item"
      data-kind={item.kind}
      data-selected={selected}
      style={{ transform: `translate(${item.x * U}px, ${item.y * U}px)` }}
      {...rest}
    >
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={item.kind === "cake" ? w / 2 : 5} />
      {lines.length ? <path d={lines.join("")} className="item-grid" /> : null}
      {type ? (
        <text dominantBaseline="central" textAnchor="middle" className="item-label" fontSize={type}>
          {word}
        </text>
      ) : null}
    </g>
  );
}

const TableShape = memo(function TableShape({
  table,
  n,
  selected,
  warn,
  thumb,
  sat,
  i,
  px,
  onPointerDown,
}: {
  table: Table;
  n: number;
  px: number;
  sat?: number;
  i?: number;
  selected?: boolean;
  warn?: boolean;
  thumb?: boolean;
  onPointerDown?: (e: PointerEvent, id: string) => void;
}) {
  const s = size(table),
    w = s.w * U,
    h = s.h * U;
  const upright = ((table.rot % 180) + 180) % 180;
  const turn = upright > 90 ? 180 : 0;
  const label =
    table.shape === "top"
      ? (table.name ?? "Top table")
      : table.name
        ? table.name.length > 10
          ? `${table.name.slice(0, 9)}…`
          : table.name
        : String(n);
  const across = table.shape === "long" && !table.name ? h : w;
  const type = thumb ? 0 : fit(table.shape === "top" ? 16 : table.name ? 13 : 21, across - 6, label.length, px);
  // A table that changes shape draws its chairs in first, and sets them out again when it is there.
  const seats = useRef<SVGGElement>(null);
  const was = useRef(table.shape);
  useLayoutEffect(() => {
    if (was.current === table.shape) return;
    was.current = table.shape;
    if (moves() && !thumb)
      seats.current?.animate(
        [{ opacity: 1 }, { opacity: 0, offset: 0.2 }, { opacity: 0, offset: 0.66 }, { opacity: 1 }],
        { duration: 410 },
      );
  }, [table.shape, thumb]);
  return (
    <g
      className="table"
      data-selected={selected}
      data-warn={warn}
      style={
        { transform: `translate(${table.x * U}px, ${table.y * U}px)`, "--i": Math.min(20, i ?? 0) } as CSSProperties
      }
      onPointerDown={onPointerDown ? (e) => onPointerDown(e, table.id) : undefined}
    >
      <g className="set">
        <g className="spin" style={{ transform: `rotate(${table.rot}deg)` }}>
          <g ref={seats}>
            {chairs(table).map((c, i) => (
              <circle
                key={i}
                data-empty={(sat !== undefined && i >= sat) || undefined}
                r={thumb ? 8 : 7.4}
                className="chair"
                style={{ cx: `${c.x * U}px`, cy: `${c.y * U}px` } as CSSProperties}
              />
            ))}
          </g>
          <rect
            className="cloth"
            style={
              {
                x: `${-w / 2}px`,
                y: `${-h / 2}px`,
                width: `${w}px`,
                height: `${h}px`,
                rx: `${table.shape === "round" ? w / 2 : 6}px`,
              } as CSSProperties
            }
          />
        </g>
      </g>
      {type ? (
        <g
          transform={table.shape === "round" || upright === 90 ? undefined : `rotate(${table.rot + turn})`}
          className="table-label"
        >
          <text
            className={table.shape === "top" ? "top" : table.name ? "named" : undefined}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={type}
          >
            {label}
          </text>
        </g>
      ) : null}
    </g>
  );
});

export function PlanDrawing({
  room,
  plan,
  selected,
  warn,
  thumb,
  onTable,
  onItem,
  children,
  className,
  label,
  guests,
  carry,
}: {
  room: Room;
  plan: Plan;
  selected?: ReadonlySet<string>;
  warn?: ReadonlySet<string>;
  thumb?: boolean;
  className?: string;
  label?: string;
  guests?: number;
  carry?: string;
  onTable?: (e: PointerEvent, id: string) => void;
  onItem?: (e: PointerEvent, id: string) => void;
  children?: ReactNode;
}) {
  const ns = numbered(plan.tables);
  let left = guests ?? 0;
  const sat = new Map<string, number>();
  if (guests !== undefined)
    for (const t of [...plan.tables].sort(
      (a, b) => Number(b.shape === "top") - Number(a.shape === "top") || a.no - b.no,
    )) {
      const n = Math.min(left, t.seats);
      sat.set(t.id, n);
      left -= n;
    }
  // Tables that are taken away fade where they stood, while the others set off.
  const before = useRef(plan.tables);
  const [gone, setGone] = useState<Table[]>([]);
  useLayoutEffect(() => {
    const now = new Set(plan.tables.map((t) => t.id));
    const left = before.current.filter((t) => !now.has(t.id));
    before.current = plan.tables;
    if (!left.length || thumb || !moves()) return;
    setGone(left);
    const t = setTimeout(() => setGone([]), 170);
    return () => clearTimeout(t);
  }, [plan.tables, thumb]);
  const el = useRef<SVGSVGElement>(null);
  const [px, setPx] = useState(1);
  useEffect(() => {
    if (thumb || !el.current) return;
    const s = el.current,
      see = () => {
        const m = s.getScreenCTM();
        if (m && m.a) setPx((was) => (Math.abs(was - m.a) / was > 0.02 ? m.a : was));
      };
    see();
    const o = new ResizeObserver(see);
    o.observe(s);
    return () => o.disconnect();
  }, [thumb, room.w, room.h]);
  return (
    <svg
      ref={el}
      data-carry={carry}
      className={`plan ${thumb ? "plan-thumb" : ""} ${className ?? ""}`}
      viewBox={viewBox(room)}
      role="img"
      aria-label={label ?? `${room.name}, ${plan.tables.length} tables`}
    >
      <rect width={room.w * U} height={room.h * U} className="floor" rx="3" />
      <Fixtures room={room} />
      {plan.items.map((i) => (
        <ItemShape
          key={i.id}
          px={thumb ? 0 : px}
          item={i}
          selected={selected?.has(i.id)}
          onPointerDown={onItem ? (e) => onItem(e, i.id) : undefined}
        />
      ))}
      {gone.length ? (
        <g className="leaving" aria-hidden="true">
          {gone.map((t) => (
            <TableShape key={`${t.id}-gone`} px={px} table={t} n={t.no} />
          ))}
        </g>
      ) : null}
      {plan.tables.map((t, i) => (
        <TableShape
          key={t.id}
          px={px}
          i={i}
          sat={sat.get(t.id)}
          table={t}
          n={ns.get(t.id)!}
          selected={selected?.has(t.id)}
          warn={warn?.has(t.id)}
          thumb={thumb}
          onPointerDown={onTable}
        />
      ))}
      {children}
    </svg>
  );
}
