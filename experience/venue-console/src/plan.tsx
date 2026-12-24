import { memo, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { chairs, ITEM_LABEL, numbered, size, type Item, type Plan, type Room, type Table } from "./room";

/** Metres to drawing units. */
export const U = 40;
export const PAD = 0.7;
export const viewBox = (room: Room) => `${-PAD * U} ${-PAD * U} ${(room.w + PAD * 2) * U} ${(room.h + PAD * 2) * U}`;

export function Fixtures({ room, on, onDown }: { room: Room; on?: number; onDown?: (e: PointerEvent, i: number) => void }) {
  return (
    <g className={onDown ? "fx fixtures" : "fx"}>
      {room.fixtures.map((f, i) => {
        const w = f.w * U, x = f.x * U, y = f.y * U;
        const rot = f.wall === "n" ? 0 : f.wall === "s" ? 180 : f.wall === "e" ? 90 : -90;
        const grab = { className: "fixture", "data-on": on === i || undefined, onPointerDown: onDown ? (e: PointerEvent) => onDown(e, i) : undefined };
        if (f.kind === "pillar") return <g key={i} {...grab}><circle cx={x} cy={y} r={w / 2} className="fx-solid" />{onDown ? <circle cx={x} cy={y} r={w / 2 + 16} className="hit" /> : null}</g>;
        return (
          <g key={i} {...grab} transform={`translate(${x} ${y}) rotate(${rot})`}>
            {f.kind === "window" ? <><rect x={-w / 2} y={-5} width={w} height={10} className="fx-gap" /><path d={`M${-w / 2} -4H${w / 2}M${-w / 2} 4H${w / 2}M0 -4V4`} className="fx-line" /></> : null}
            {f.kind === "door" ? <><rect x={-w / 2} y={-5} width={w} height={10} className="fx-gap" /><path d={`M${-w / 2} 0V${w / 2}A${w / 2} ${w / 2} 0 0 0 0 0M${w / 2} 0V${w / 2}A${w / 2} ${w / 2} 0 0 1 0 0`} className="fx-line" /></> : null}
            {f.kind === "fire" ? <path d={`M${-w / 2} 0V16H${-w / 4}V8H${w / 4}V16H${w / 2}V0`} className="fx-solid" /> : null}
            {onDown ? <rect x={-w / 2 - 6} y={-22} width={w + 12} height={50} className="hit" /> : null}
          </g>
        );
      })}
    </g>
  );
}

function ItemShape({ item, selected, ...rest }: { item: Item; selected?: boolean; onPointerDown?: (e: PointerEvent) => void }) {
  const w = item.w * U, h = item.h * U; const lines: string[] = [];
  if (item.kind === "dance") { for (let i = 1; i < item.w; i++) lines.push(`M${-w / 2 + i * U} ${-h / 2}V${h / 2}`); for (let i = 1; i < item.h; i++) lines.push(`M${-w / 2} ${-h / 2 + i * U}H${w / 2}`); }
  return (
    <g className="item" data-kind={item.kind} data-selected={selected} style={{ transform: `translate(${item.x * U}px, ${item.y * U}px)` }} {...rest}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={item.kind === "cake" ? w / 2 : 5} />
      {lines.length ? <path d={lines.join("")} className="item-grid" /> : null}
      <text dominantBaseline="central" textAnchor="middle" className="item-label" fontSize={Math.min(17, (w / ITEM_LABEL[item.kind].length) * 1.35)}>{ITEM_LABEL[item.kind]}</text>
    </g>
  );
}

const TableShape = memo(function TableShape({ table, n, selected, warn, thumb, sat, i, onPointerDown }: { table: Table; n: number; sat?: number; i?: number; selected?: boolean; warn?: boolean; thumb?: boolean; onPointerDown?: (e: PointerEvent, id: string) => void }) {
  const s = size(table), w = s.w * U, h = s.h * U; const upright = ((table.rot % 180) + 180) % 180; const turn = upright > 90 ? 180 : 0;
  return (
    <g className="table" data-selected={selected} data-warn={warn} style={{ transform: `translate(${table.x * U}px, ${table.y * U}px)`, "--i": Math.min(20, i ?? 0) } as CSSProperties} onPointerDown={onPointerDown ? (e) => onPointerDown(e, table.id) : undefined}>
      <g className="set"><g transform={`rotate(${table.rot})`}>
        {chairs(table).map((c, i) => <circle key={i} data-empty={(sat !== undefined && i >= sat) || undefined} cx={c.x * U} cy={c.y * U} r={thumb ? 8 : 7.4} className="chair" />)}
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={table.shape === "round" ? w / 2 : 6} className="cloth" />
      </g></g>
      {thumb ? null : (
        <g transform={table.shape === "round" || upright === 90 ? undefined : `rotate(${table.rot + turn})`} className="table-label">
          {table.shape === "top"
            ? <text className="top" textAnchor="middle" dominantBaseline="central" fontSize="16">{table.name ?? "Top table"}</text>
            : <><text className={table.name ? "named" : undefined} textAnchor="middle" dominantBaseline="central" fontSize={table.name ? 13 : 21}>{table.name ? (table.name.length > 10 ? `${table.name.slice(0, 9)}…` : table.name) : n}</text></>}
        </g>
      )}
    </g>
  );
});

export function PlanDrawing({ room, plan, selected, warn, thumb, onTable, onItem, children, className, label, guests, carry }: {
  room: Room; plan: Plan; selected?: ReadonlySet<string>; warn?: ReadonlySet<string>; thumb?: boolean; className?: string; label?: string; guests?: number; carry?: string;
  onTable?: (e: PointerEvent, id: string) => void; onItem?: (e: PointerEvent, id: string) => void; children?: ReactNode;
}) {
  const ns = numbered(plan.tables); let left = guests ?? 0; const sat = new Map<string, number>();
  if (guests !== undefined) for (const t of [...plan.tables].sort((a, b) => Number(b.shape === "top") - Number(a.shape === "top") || a.no - b.no)) { const n = Math.min(left, t.seats); sat.set(t.id, n); left -= n; }
  return (
    <svg data-carry={carry} className={`plan ${thumb ? "plan-thumb" : ""} ${className ?? ""}`} viewBox={viewBox(room)} role="img" aria-label={label ?? `${room.name}, ${plan.tables.length} tables`}>
      <rect width={room.w * U} height={room.h * U} className="floor" rx="3" />
      <Fixtures room={room} />
      {plan.items.map((i) => <ItemShape key={i.id} item={i} selected={selected?.has(i.id)} onPointerDown={onItem ? (e) => onItem(e, i.id) : undefined} />)}
      {plan.tables.map((t, i) => <TableShape key={t.id} i={i} sat={sat.get(t.id)} table={t} n={ns.get(t.id)!} selected={selected?.has(t.id)} warn={warn?.has(t.id)} thumb={thumb} onPointerDown={onTable} />)}
      {children}
    </svg>
  );
}
