import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import { between, short, show, TODAY, VENUE, type Layout } from "./data";
import { act, get, go, may, say, set, useStore } from "./store";
import { Fixtures, PlanDrawing, U, viewBox } from "./plan";
import { arrange, boxOf, doorways, gap, GAP, inside, ITEM_LABEL, mostGuests, nextNumber, numbered, reachOf, renumber, seatsIn, size, tightSpots, uid, type Fixture, type Item, type ItemKind, type Plan, type Room, type Shape, type Style, type Table } from "./room";
import { Dialog, Icon, Menu, Seg, Switch } from "./ui";

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const changed = (l: Layout) => !!l.published && (JSON.stringify(l.plan) !== JSON.stringify(l.published.plan) || JSON.stringify(get().rooms.find((r) => r.id === l.roomId)) !== JSON.stringify(l.published.room) || l.name !== l.published.name || l.note !== l.published.note || l.canMove !== l.published.canMove);
/** Someone who cannot draft sees only what has been published. */
const seen = (l: Layout): Layout => (may("draft") || !l.published ? l : { ...l, plan: l.published.plan, name: l.published.name, note: l.published.note, canMove: l.published.canMove });
const status = (l: Layout) => (l.published && !l.offered ? { k: "draft", t: "No longer offered" } : !l.published ? { k: "draft", t: "Draft" } : may("draft") && changed(l) ? { k: "changed", t: "Changes not published" } : { k: "live", t: `Published, version ${l.published.version}` });

export function Rooms() {
  const s = useStore(); const [room, setRoom] = useState<Room | "new" | null>(null); const live = s.layouts.filter((l) => l.offered).length;
  const add = (roomId: string) => { const r = get().rooms.find((x) => x.id === roomId)!; const id = `l${uid().slice(0, 5)}`; const items: Item[] = []; const l: Layout = { id, roomId, name: "New layout", note: "", canMove: true, plan: { items, tables: arrange(r, items, "rounds", Math.min(100, mostGuests(r, items, "rounds"))) }, published: null, versions: [], offered: false }; act((x) => ({ layouts: [...x.layouts, l] }), "started a layout"); go(`room-${id}`); };
  return (
    <div className="page">
      <header className="page-head"><div><h1>Couples choose from {plural(live, "layout")}</h1><p className="lead">Set the room out once. Each couple picks one and it becomes their seating plan.</p></div><div className="row"><button className="btn big" onClick={() => go("preview")}><Icon name="eye" />What couples see</button>{may("draft") ? <button className="btn big" onClick={() => setRoom("new")}><Icon name="plus" />Add a room</button> : null}</div></header>
      {s.rooms.map((r) => (
        <section key={r.id} className="room-sec" aria-label={r.name}>
          <div className="sec-head"><h2>{r.name}</h2><span>{r.w} by {r.h} metres{may("draft") ? <button className="link" onClick={() => setRoom(r)}>Edit room</button> : null}</span></div>
          <div className="layouts">
            {s.layouts.filter((l) => l.roomId === r.id && (l.offered || may("draft"))).map(seen).map((l) => { const st = status(l); const n = s.couples.filter((c) => c.layout?.id === l.id && c.date && c.date >= TODAY).length; return (
              <button key={l.id} className="layout" onClick={() => go(`room-${l.id}`)}>
                <PlanDrawing room={may("draft") ? r : l.published!.room} plan={l.plan} thumb /><span className="layout-text"><strong>{l.name}</strong><span>{plural(seatsIn(l.plan), "seat")}, {plural(l.plan.tables.length, "table")}</span><span className="state" data-state={st.k}><i />{st.t}</span>{l.published ? <em>{n ? `${plural(n, "couple")} ahead chose it` : "Nobody has chosen it yet"}</em> : null}</span>
              </button>); })}
            {may("draft") ? <button className="layout layout-new" onClick={() => add(r.id)}><Icon name="plus" size={20} />New layout for {r.name}</button> : null}
          </div>
        </section>))}
      {room ? <RoomForm room={room === "new" ? undefined : room} onClose={() => setRoom(null)} onDone={add} /> : null}
    </div>
  );
}

const FIX: { kind: Fixture["kind"]; label: string; w: number }[] = [{ kind: "door", label: "Door", w: 1.8 }, { kind: "window", label: "Window", w: 2 }, { kind: "pillar", label: "Pillar", w: 0.5 }, { kind: "fire", label: "Fireplace", w: 2 }];
/** Doors, windows and fireplaces live on the nearest wall. Pillars stand anywhere. */
const settle = (f: Fixture, w: number, h: number): Fixture => {
  if (f.kind === "pillar") return { ...f, x: Math.max(0.5, Math.min(w - 0.5, f.x)), y: Math.max(0.5, Math.min(h - 0.5, f.y)) };
  const d = [["n", f.y], ["s", h - f.y], ["w", f.x], ["e", w - f.x]] as ["n" | "s" | "e" | "w", number][]; const wall = d.sort((a, b) => a[1] - b[1])[0]![0]; const side = wall === "e" || wall === "w"; const along = (v: number, max: number) => Math.round(Math.max(f.w / 2 + 0.2, Math.min(max - f.w / 2 - 0.2, v)) * 10) / 10;
  return { ...f, wall, x: side ? (wall === "e" ? w : 0) : along(f.x, w), y: side ? along(f.y, h) : wall === "s" ? h : 0 };
};
function RoomForm({ room, onClose, onDone }: { room?: Room; onClose: () => void; onDone: (id: string) => void }) {
  const s = useStore(); const [name, setName] = useState(room?.name ?? ""); const [w, setW] = useState(room?.w ?? 16); const [h, setH] = useState(room?.h ?? 11); const [tried, setTried] = useState(false); const [on, setOn] = useState(-1); const [drag, setDrag] = useState(false); const [fx, setFx] = useState<Fixture[]>(room?.fixtures ?? [{ kind: "door", x: 8, y: 11, w: 1.8, wall: "s" }]); const box = useRef<HTMLDivElement>(null);
  const ok = w >= 6 && w <= 50 && h >= 6 && h <= 40; const W = ok ? w : 16, H = ok ? h : 11; const r: Room = { id: room?.id ?? "x", name, w: W, h: H, fixtures: fx }; const uses = s.layouts.filter((l) => l.roomId === room?.id); const held = uses.some((l) => l.offered || s.couples.some((c) => c.layout?.id === l.id));
  const size2 = (nw: number, nh: number) => { setW(nw); setH(nh); if (nw >= 6 && nw <= 50 && nh >= 6 && nh <= 40) setFx(fx.map((f) => settle({ ...f, x: (f.x / W) * nw, y: (f.y / H) * nh }, nw, nh))); };
  const put = (n: number, x: number, y: number) => setFx((l) => l.map((f, i) => (i === n ? settle({ ...f, x, y }, W, H) : f)));
  useEffect(() => { if (!drag) return; const mv = (e: PointerEvent) => { const m = box.current!.querySelector("svg")!.getScreenCTM()!; put(on, (e.clientX - m.e) / m.a / U, (e.clientY - m.f) / m.d / U); }; const up = () => setDrag(false); addEventListener("pointermove", mv); addEventListener("pointerup", up); return () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); }; });
  const key = (e: React.KeyboardEvent) => { const f = fx[on]; const n = e.key === "]" ? 1 : e.key === "[" ? -1 : 0; if (n && fx.length) { setOn((on + n + fx.length) % fx.length); return; } if (!f) return; const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (by) { e.preventDefault(); put(on, f.x + by[0]! * 0.2, f.y + by[1]! * 0.2); } if (e.key === "Delete" || e.key === "Backspace") { setFx(fx.filter((_, i) => i !== on)); setOn(-1); } };
  const save = () => { setTried(true); if (!name.trim() || !ok) return; const id = room?.id ?? `r${uid().slice(0, 5)}`; const next = { ...r, id, name: name.trim() }; act((x) => ({ rooms: room ? x.rooms.map((q) => (q.id === id ? next : q)) : [...x.rooms, next] }), `${room ? "changed" : "added"} ${name.trim()}`, room ? (() => { const off = uses.filter((l) => tightSpots(l.plan, next).length).map((l) => l.name); return `${name.trim()} saved. ${off.length ? `${off.join(" and ")} no longer fit${off.length > 1 ? "" : "s"}.` : "Every layout still fits."} Couples see it when you publish.`; })() : undefined); onClose(); if (!room) setTimeout(() => onDone(id)); };
  const cur = fx[on];
  return <Dialog title={room ? `Edit ${room.name}` : "Add a room"} wide onClose={onClose}><form className="dialog-body" noValidate onSubmit={(e) => { e.preventDefault(); save(); }}>
    <div className="room-form"><div><label>What do you call it?<input id="rn" data-autofocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} aria-invalid={tried && !name.trim()} /></label><div className="row"><label>Length in metres<input id="rw" type="number" min={6} max={50} step={0.5} value={w} onChange={(e) => size2(+e.target.value, h)} /></label><label>Width in metres<input id="rh" type="number" min={6} max={40} step={0.5} value={h} onChange={(e) => size2(w, +e.target.value)} /></label></div>{!ok ? <p className="err">Use 6 to 50 metres long and 6 to 40 wide.</p> : tried && !name.trim() ? <p className="err">Give the room a name.</p> : null}
      <div className="adds">{FIX.map((f) => <button type="button" key={f.kind} onClick={() => { setFx([...fx, settle({ kind: f.kind, w: f.w, x: f.kind === "pillar" ? W / 2 : W * 0.3, y: f.kind === "pillar" ? H / 2 : 0 }, W, H)]); setOn(fx.length); }}><Icon name="plus" />{f.label}</button>)}</div>
      {cur ? <div className="step"><span>{FIX.find((f) => f.kind === cur.kind)!.label}</span><Sizer v={cur.w} on={(v) => setFx(fx.map((f, i) => (i === on ? settle({ ...f, w: Math.min(v, Math.min(W, H) - 1) }, W, H) : f)))} /><button type="button" className="ib" aria-label="Remove it" onClick={() => { setFx(fx.filter((_, i) => i !== on)); setOn(-1); }}><Icon name="bin" /></button></div> : null}</div>
      <div ref={box} className="room-draw" tabIndex={0} role="application" aria-label="The room. Press ] for the next door, window or pillar, arrows to move it, Delete to remove it." onKeyDown={key}><svg className="plan" viewBox={viewBox(r)}><rect width={W * U} height={H * U} className="floor" rx="3" /><Fixtures room={r} on={on} onDown={(e, i) => { e.preventDefault(); setOn(i); setDrag(true); }} /><g className="dims"><text x={(W * U) / 2} y={(H * U) / 2 + 6} textAnchor="middle" fontSize="34">{W} by {H} m</text></g></svg><p className="fine">Drag doors, windows and pillars to where they really are.</p></div></div>
    <div className="row end">{room ? <button type="button" className="link danger left" disabled={held} title={held ? "Couples have layouts in this room" : undefined} onClick={() => { act((x) => ({ rooms: x.rooms.filter((q) => q.id !== room.id), layouts: x.layouts.filter((l) => l.roomId !== room.id) }), `deleted ${room.name}`, `${room.name} deleted.`); onClose(); }}>{held ? "In use, so it cannot be deleted" : "Delete this room"}</button> : null}<button type="button" className="btn" onClick={onClose}>Cancel</button><button className="btn primary">{room ? "Save room" : "Add room"}</button></div>
  </form></Dialog>;
}

type Drag = { mode: "move"; ids: Set<string>; x: number; y: number; from: Plan; moved: boolean; solo: string | null } | { mode: "box"; x: number; y: number; x2: number; y2: number };

export function Editor({ id }: { id: string }) {
  const s = useStore(); const layout = s.layouts.find((l) => l.id === id); const room = s.rooms.find((r) => r.id === layout?.roomId);
  if (!layout || !room || (!layout.offered && !may("draft"))) return <div className="page"><div className="empty-big"><h2>That layout is gone</h2><button className="btn" onClick={() => go("rooms")}>See your rooms</button></div></div>;
  return <EditorIn key={id} layout={seen(layout)} room={may("draft") ? room : layout.published!.room} />;
}

function EditorIn({ layout, room }: { layout: Layout; room: Room }) {
  const s = useStore(); const edit = may("draft"); const [sel, setSel] = useState<ReadonlySet<string>>(new Set()); const [drag, setDrag] = useState<Drag | null>(null); const [live, setLive] = useState<Plan | null>(null); const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  type Was = { plan: Plan; hand?: boolean; style: Style; guests: number }; const [past, setPast] = useState<Was[]>([]); const [next, setNext] = useState<Was[]>([]); const [publishing, setPublishing] = useState(false); const stage = useRef<HTMLDivElement>(null); const last = useRef({ key: "", at: 0 });
  const plan = live ?? (edit ? layout.plan : layout.published!.plan); const st = status(layout); const tight = useMemo(() => tightSpots(plan, room), [plan, room]); const seats = seatsIn(plan);
  const [style, setStyle] = useState<Style>(() => (plan.tables.some((t) => t.shape === "long") ? (plan.tables.some((t) => t.shape === "round") ? "mixed" : "longs") : "rounds")); const most = useMemo(() => mostGuests(room, plan.items, style), [room, plan.items, style]);
  const [guests, setGuests] = useState(seats); const shown = useRef({ style, guests }); useEffect(() => { shown.current = { style, guests }; }); const [zoom, setZoom] = useState(false);
  const patch = (p: Partial<Layout>) => set((x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, ...p } : l)) }));
  const here = (): Was => ({ plan: layout.plan, hand: layout.hand, style: shown.current.style, guests: shown.current.guests }); const back = (w: Was) => { patch({ plan: w.plan, hand: w.hand }); setStyle(w.style); setGuests(w.guests); last.current.key = ""; setSel(new Set()); };
  const commit = (p: Plan, key = "") => { const now = Date.now(); if (!key || key !== last.current.key || now - last.current.at > 900) setPast((h) => [...h.slice(-59), here()]); last.current = { key, at: now }; setNext([]); patch({ plan: p, hand: key !== "arrange" }); };
  const focus = () => stage.current?.focus({ preventScroll: true });
  const undo = () => { const p = past.at(-1); if (!p) return; setPast(past.slice(0, -1)); setNext([here(), ...next]); back(p); };
  const redo = () => { const p = next[0]; if (!p) return; setNext(next.slice(1)); setPast([...past, here()]); back(p); };
  const change = (f: (t: Table) => Table, key = "") => commit({ ...layout.plan, tables: layout.plan.tables.map((t) => (sel.has(t.id) ? inside(f(t), room) : t)) }, key);
  const remove = () => { commit({ tables: layout.plan.tables.filter((t) => !sel.has(t.id)), items: layout.plan.items.filter((i) => !sel.has(i.id)) }); setSel(new Set()); };
  const free = (w: number, h: number) => { const taken = [...layout.plan.tables.map(boxOf), ...layout.plan.items.map((i) => ({ x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 }))]; let best = { x: room.w / 2, y: room.h / 2, d: 1e9 }; for (let x = w / 2 + 0.6; x <= room.w - w / 2 - 0.6; x += 0.5) for (let y = h / 2 + 0.6; y <= room.h - h / 2 - 0.6; y += 0.5) { const d = Math.hypot(x - room.w / 2, y - room.h / 2); if (d < best.d && taken.every((b) => gap({ x, y, w, h, rot: 0 }, b) >= GAP) && doorways(room).every((b) => gap({ x, y, w, h, rot: 0 }, b) >= 0.5)) best = { x, y, d }; } return { x: best.x, y: best.y }; };
  const addTable = (shape: Shape) => { const t = { id: uid(), no: nextNumber(layout.plan.tables), shape, seats: shape === "round" ? 10 : shape === "top" ? 8 : 12, rot: 0, ...(shape === "top" ? { name: "Top table" } : {}) }; const at = free(size(t).w, size(t).h); commit({ ...layout.plan, tables: [...layout.plan.tables, { ...t, ...at }] }); setSel(new Set([t.id])); focus(); };
  const addItem = (kind: ItemKind) => { const d = { dance: [5, 4], band: [3, 2], bar: [3.2, 1], cake: [1, 1] }[kind] as [number, number]; const i: Item = { id: uid(), kind, w: d[0], h: d[1], ...free(d[0], d[1]) }; commit({ ...layout.plan, items: [...layout.plan.items, i] }); setSel(new Set([i.id])); focus(); };
  const twin = () => { const made = layout.plan.tables.filter((t) => sel.has(t.id)).map((t, n) => inside({ ...t, id: uid(), no: nextNumber(layout.plan.tables) + n, x: t.x + 0.8, y: t.y + 0.8, name: undefined }, room)); if (!made.length) return; commit({ ...layout.plan, tables: [...layout.plan.tables, ...made] }); setSel(new Set(made.map((t) => t.id))); };
  const lineUp = () => { const m = layout.plan.tables.filter((t) => sel.has(t.id)); const sx = Math.max(...m.map((t) => t.x)) - Math.min(...m.map((t) => t.x)), sy = Math.max(...m.map((t) => t.y)) - Math.min(...m.map((t) => t.y)); const across = sx >= sy; const k = across ? "x" : "y", o = across ? "y" : "x"; const order = [...m].sort((a, b) => a[k] - b[k]); const lo = order[0]![k], step = (order.at(-1)![k] - lo) / Math.max(1, order.length - 1), mean = m.reduce((n, t) => n + t[o], 0) / m.length; change((t) => ({ ...t, [k]: lo + step * order.findIndex((q) => q.id === t.id), [o]: mean })); };
  const setOut = (g: number, st2: Style) => { commit({ ...layout.plan, tables: arrange(room, layout.plan.items, st2, g) }, "arrange"); setSel(new Set()); };

  const at = (e: { clientX: number; clientY: number }) => { const svg = stage.current!.querySelector<SVGSVGElement>("svg.plan")!; const m = svg.getScreenCTM()!; return { x: (e.clientX - m.e) / m.a / U, y: (e.clientY - m.f) / m.d / U }; };
  const down = (e: RPE, idOf: string) => { if (!edit || e.button) return; e.stopPropagation(); const p = at(e); let ids = new Set(sel); let solo: string | null = null; if (e.shiftKey) { if (ids.has(idOf)) ids.delete(idOf); else ids.add(idOf); } else if (!ids.has(idOf)) ids = new Set([idOf]); else solo = idOf; setSel(ids); setDrag({ mode: "move", ids, ...p, from: layout.plan, moved: false, solo }); stage.current!.focus({ preventScroll: true, focusVisible: false } as FocusOptions); };
  const floor = (e: RPE) => { if (e.button) return; const p = at(e); if (!e.shiftKey) setSel(new Set()); if (edit && e.pointerType !== "touch") setDrag({ mode: "box", ...p, x2: p.x, y2: p.y }); };
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const p = at(e);
      if (drag.mode === "box") { const d = { ...drag, x2: p.x, y2: p.y }; const [a, b, c, z] = [Math.min(d.x, p.x), Math.max(d.x, p.x), Math.min(d.y, p.y), Math.max(d.y, p.y)]; setDrag(d); setSel(new Set(layout.plan.tables.filter((t) => t.x > a! && t.x < b! && t.y > c! && t.y < z!).map((t) => t.id))); return; }
      let dx = p.x - drag.x, dy = p.y - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 0.12) return; drag.moved = true;
      const mine = [...drag.from.tables, ...drag.from.items].filter((t) => drag.ids.has(t.id)); const others = drag.from.tables.filter((t) => !drag.ids.has(t.id)); const lead = mine[0]; if (!lead) return; const g: { x?: number; y?: number } = {};
      if (!e.altKey) { dx = Math.round((lead.x + dx) * 10) / 10 - lead.x; dy = Math.round((lead.y + dy) * 10) / 10 - lead.y; const nx = [...others.map((o) => o.x), room.w / 2].filter((x) => Math.abs(x - lead.x - dx) < 0.22).sort((a, b) => Math.abs(a - lead.x - dx) - Math.abs(b - lead.x - dx))[0], ny = others.map((o) => o.y).filter((y) => Math.abs(y - lead.y - dy) < 0.22).sort((a, b) => Math.abs(a - lead.y - dy) - Math.abs(b - lead.y - dy))[0]; if (nx !== undefined) { dx = nx - lead.x; g.x = nx; } if (ny !== undefined) { dy = ny - lead.y; g.y = ny; } }
      for (const t of mine) { const r = reachOf(t); dx = Math.max(r.l - t.x, Math.min(room.w - r.r - t.x, dx)); dy = Math.max(r.u - t.y, Math.min(room.h - r.d - t.y, dy)); }
      setGuides(g); const shift = <T extends { id: string; x: number; y: number }>(t: T): T => (drag.ids.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t); setLive({ tables: drag.from.tables.map(shift), items: drag.from.items.map(shift) });
    };
    const up = () => { if (drag.mode === "move") { if (live) commit(live); else if (drag.solo) setSel(new Set([drag.solo])); } setLive(null); setGuides({}); setDrag(null); };
    addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up); return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); };
  });
  const key = (e: React.KeyboardEvent) => {
    if (!edit) return; const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase();
    if (mod && k === "a") { e.preventDefault(); setSel(new Set(layout.plan.tables.map((t) => t.id))); return; }
    if (e.key === "Escape") { setSel(new Set()); return; }
    if (e.key === "]" || e.key === "[") { const order = [...[...numbered(layout.plan.tables)].sort((a, b) => a[1] - b[1]).map((x) => x[0]), ...layout.plan.items.map((i) => i.id)]; if (!order.length) return; const i = order.indexOf([...sel][0] ?? ""); setSel(new Set([order[(e.key === "]" ? i + 1 : Math.max(i, 0) - 1 + order.length) % order.length]!])); return; }
    if (e.key === "Enter" && sel.size) { e.preventDefault(); document.querySelector<HTMLElement>(".ed-side input, .ed-side .step button, .ed-side .acts button")?.focus(); return; }
    if (!sel.size) return;
    if (mod && k === "d") { e.preventDefault(); twin(); } else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); remove(); } else if (k === "r" && !mod) change((t) => ({ ...t, rot: (t.rot + (e.shiftKey ? 15 : 45)) % 360 }));
    const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key]; if (by) { e.preventDefault(); const n = e.shiftKey ? 1 : 0.1; const mv = <T extends { id: string; x: number; y: number }>(t: T): T => (sel.has(t.id) ? { ...t, x: t.x + by[0]! * n, y: t.y + by[1]! * n } : t); const kept = <T extends Table | Item>(t: T): T => (sel.has(t.id) ? inside(mv(t), room) : t); commit({ tables: layout.plan.tables.map(kept), items: layout.plan.items.map(kept) }, "nudge"); }
  };
  const undoKeys = (e: React.KeyboardEvent) => { const k = e.key.toLowerCase(); if (!edit || !(e.ctrlKey || e.metaKey) || (k !== "z" && k !== "y") || (e.target as HTMLElement).matches("textarea, input:not([type=range])")) return; e.preventDefault(); if (k === "y" || e.shiftKey) redo(); else undo(); };
  const picked = plan.tables.filter((t) => sel.has(t.id)); const one = picked.length === 1 ? picked[0]! : null; const item = !picked.length ? plan.items.find((i) => sel.has(i.id)) : undefined; const ns = numbered(plan.tables); const warn = new Set(tight.flatMap((t) => [t.a, t.b]));
  const dup = () => { const nid = `l${uid().slice(0, 5)}`; act((x) => ({ layouts: [...x.layouts, { ...structuredClone(layout), id: nid, name: `${layout.name} copy`, published: null, versions: [], offered: false, asked: undefined }] }), "copied a layout"); go(`room-${nid}`); };
  const using = s.couples.filter((c) => c.layout?.id === layout.id && c.date && c.date >= TODAY);
  return (
    <div className="editor" onKeyDown={undoKeys}>
      <header className="ed-bar">
        <button className="ib" aria-label="Back to rooms" onClick={() => go("rooms")}><Icon name="left" /></button>
        <input id="ln" className="ed-name" aria-label="Layout name" value={layout.name} readOnly={!edit} maxLength={32} onChange={(e) => patch({ name: e.target.value })} onBlur={() => { if (!layout.name.trim()) patch({ name: "Untitled layout" }); }} />
        <span className="state" data-state={st.k}><i />{st.t}</span>
        <span className="grow" />
        {edit ? <><button className="ib" aria-label="Undo" disabled={!past.length} onClick={undo}><Icon name="undo" /></button><button className="ib" aria-label="Redo" disabled={!next.length} onClick={redo}><Icon name="redo" /></button></> : null}
        <button className="btn" onClick={() => go(`preview-${layout.id}`)}><Icon name="eye" /><span>What couples see</span></button>
        {edit ? <Menu label="More for this layout" items={[{ label: "Make a copy", icon: "copy", run: dup }, layout.published ? { label: "Go back to the published version", icon: "undo", off: changed(layout) ? undefined : "Nothing has changed", run: () => { commit(structuredClone(layout.published!.plan)); patch({ name: layout.published!.name, note: layout.published!.note, canMove: layout.published!.canMove }); } } : null, layout.offered ? { label: "Stop offering it", icon: "close", off: may("publish") ? undefined : "An owner or manager can", run: () => act((x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, offered: false } : l)) }), `stopped offering ${layout.name}`, `New couples will not see it. ${plural(using.length, "couple")} who chose it keep it.`) } : { label: layout.published ? "Delete this layout" : "Delete the draft", icon: "bin", danger: true, off: s.couples.some((c) => c.layout?.id === layout.id) ? "Couples are using it" : undefined, run: () => { act((x) => ({ layouts: x.layouts.filter((l) => l.id !== layout.id) }), `deleted ${layout.name}`, `${layout.name} deleted.`); go("rooms"); } }].filter(Boolean) as never}><Icon name="more" /></Menu> : null}
        {may("publish") ? <button className="btn primary" disabled={layout.offered && !changed(layout)} onClick={() => { if (layout.published && !layout.offered && !changed(layout)) act((x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, offered: true } : l)) }), `offered ${layout.name} again`, "Couples can choose it again."); else setPublishing(true); }}>{layout.offered ? "Publish changes" : layout.published ? "Offer it again" : "Publish"}</button> : edit ? <button className="btn primary" disabled={!!layout.asked || (layout.offered && !changed(layout))} onClick={() => act((x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, asked: { who: x.me, on: TODAY } } : l)) }), `asked for ${layout.name} to be published`, "Owners and managers will see it on their home page.")}>{layout.asked ? (layout.asked.on === TODAY ? "Asked today" : "Asked") : "Ask to publish"}</button> : null}
      </header>
      <div className="ed-main">
        <div className="ed-stage" ref={stage} tabIndex={0} role="application" aria-label={`${layout.name} in ${room.name}. Press ] for the next table, arrows to move it, R to turn it, Enter for its settings, Delete to remove it.`} data-dragging={!!live} data-edit={edit} data-zoom={zoom} onKeyDown={key} onPointerDown={floor}>
          <button className="btn zoom" onPointerDown={(e) => e.stopPropagation()} onClick={() => setZoom(!zoom)}>{zoom ? "Whole room" : "Closer"}</button>
          <PlanDrawing room={room} plan={plan} selected={sel} warn={warn} onTable={down} onItem={down} label={`${room.name} with ${plural(plan.tables.length, "table")}`}>
            <g className="dims" aria-hidden="true"><text x={(room.w * U) / 2} y={(room.h + 0.45) * U} textAnchor="middle" fontSize="13">{room.w} m</text><text transform={`translate(${-0.35 * U} ${(room.h * U) / 2}) rotate(-90)`} textAnchor="middle" fontSize="13">{room.h} m</text></g>
            {guides.x !== undefined ? <path className="guide" d={`M${guides.x * U} 0V${room.h * U}`} /> : null}{guides.y !== undefined ? <path className="guide" d={`M0 ${guides.y * U}H${room.w * U}`} /> : null}
            {tight.slice(0, 8).map((t) => { const mx = ((t.from[0] + t.to[0]) / 2) * U, my = ((t.from[1] + t.to[1]) / 2) * U, w = t.says ? t.says.length * 7.4 + 14 : 54; return <g key={t.a + t.b} className="tight"><path d={`M${t.from[0] * U} ${t.from[1] * U}L${t.to[0] * U} ${t.to[1] * U}`} /><rect x={mx - w / 2} y={my - 12} width={w} height="24" rx="12" /><text x={mx} y={my} textAnchor="middle" dominantBaseline="central" fontSize="13">{t.says ?? `${t.metres.toFixed(1)} m`}</text></g>; })}
            {drag?.mode === "box" ? <rect className="marquee" x={Math.min(drag.x, drag.x2) * U} y={Math.min(drag.y, drag.y2) * U} width={Math.abs(drag.x2 - drag.x) * U} height={Math.abs(drag.y2 - drag.y) * U} /> : null}
          </PlanDrawing>
        </div>
        <aside className="ed-side" aria-label="Layout settings">
          <div className="ed-count"><strong>{seats}</strong><span>seats at {plural(plan.tables.length, "table")}</span></div>
          {picked.length || item ? (
            <section>
              <div className="sec-head"><h2>{one ? one.name ?? `Table ${ns.get(one.id)}` : item ? ITEM_LABEL[item.kind] : `${picked.length} tables`}</h2><button className="link" onClick={() => setSel(new Set())}>Done</button></div>
              {one ? <label>Name<input id="tn" value={one.name ?? ""} placeholder={`Table ${ns.get(one.id)}`} maxLength={40} onChange={(e) => change((t) => ({ ...t, name: e.target.value || undefined }), "name")} /></label> : null}
              {picked.length ? <div className="step"><span>Seats{picked.length > 1 ? " at each" : ""}</span><button className="ib" aria-label="One seat fewer" onClick={() => change((t) => ({ ...t, seats: Math.max(2, t.seats - 1) }), "seats")}>−</button><output>{new Set(picked.map((t) => t.seats)).size === 1 ? picked[0]!.seats : "Mixed"}</output><button className="ib" aria-label="One seat more" onClick={() => change((t) => ({ ...t, seats: Math.min(t.shape === "round" ? 12 : 24, t.seats + 1) }), "seats")}>+</button></div> : null}
              {item ? <><div className="step"><span>Length</span><Sizer v={item.w} on={(v) => commit({ ...layout.plan, items: layout.plan.items.map((i) => (i.id === item.id ? { ...i, w: v } : i)) }, "w")} /></div><div className="step"><span>Width</span><Sizer v={item.h} on={(v) => commit({ ...layout.plan, items: layout.plan.items.map((i) => (i.id === item.id ? { ...i, h: v } : i)) }, "h")} /></div></> : null}
              <div className="acts">{picked.length ? <><button className="btn" onClick={() => change((t) => ({ ...t, rot: (t.rot + 45) % 360 }))}><Icon name="turn" />Turn</button><button className="btn" onClick={twin}><Icon name="copy" />Copy</button></> : null}{picked.length > 1 ? <button className="btn" onClick={lineUp}>Line up</button> : null}<button className="btn" onClick={remove}><Icon name="bin" />Remove</button></div>
            </section>
          ) : edit ? (
            <>
              <section><h2>Set it out for me</h2>
                {layout.hand && layout.plan.tables.length ? <div className="callout"><p>You have moved things by hand. Setting the room out again replaces that.</p><div className="row"><button className="btn" onClick={() => { const g = Math.min(seats, most); setGuests(g); setOut(g, style); }}>Set it out again</button></div></div> : <>
                <Seg label="Style" value={style} onChange={(v) => { setStyle(v); const m = mostGuests(room, layout.plan.items, v); const g = Math.min(guests, m); setGuests(g); setOut(g, v); }} options={[{ id: "rounds", label: "Rounds" }, { id: "longs", label: "Longs" }, { id: "mixed", label: "Both" }]} />
                <label className="slide"><span>Guests<b>{Math.min(guests, most)}</b></span><input id="gs" type="range" min={20} max={most} value={Math.min(guests, most)} style={{ "--p": `${((Math.min(guests, most) - 20) / Math.max(1, most - 20)) * 100}%` } as React.CSSProperties} onChange={(e) => { const g = +e.target.value; setGuests(g); setOut(g, style); }} /><small>Up to {most} with {plan.items.length ? "everything that is in the room" : "nothing else in the room"}</small></label></>}
              </section>
              <section><h2>Add</h2><div className="adds">
                <button onClick={() => addTable("round")}><svg viewBox="0 0 40 28"><circle cx="20" cy="14" r="9" /></svg>Round</button><button onClick={() => addTable("long")}><svg viewBox="0 0 40 28"><rect x="6" y="9" width="28" height="10" rx="2" /></svg>Long</button><button onClick={() => addTable("top")}><svg viewBox="0 0 40 28"><rect x="6" y="12" width="28" height="8" rx="2" /><path d="M10 7h.01M16 7h.01M24 7h.01M30 7h.01" /></svg>Top table</button>
                {(["dance", "band", "bar", "cake"] as ItemKind[]).map((k) => <button key={k} onClick={() => addItem(k)}><svg viewBox="0 0 40 28"><rect className="dash" x={k === "cake" ? 13 : 8} y={k === "bar" ? 10 : 7} width={k === "cake" ? 14 : 24} height={k === "bar" ? 8 : 14} rx={k === "cake" ? 7 : 2} /></svg>{ITEM_LABEL[k]}</button>)}
              </div>{layout.hand ? <button className="link" onClick={() => commit({ ...layout.plan, tables: renumber(layout.plan.tables) })}>Renumber the tables</button> : null}</section>
              <section><h2>For couples</h2><label>A line about it<textarea id="nt" rows={3} maxLength={120} value={layout.note} onChange={(e) => patch({ note: e.target.value })} placeholder="What suits this layout?" /></label><Switch on={layout.canMove} label="They can move tables" note={layout.canMove ? "They start from yours and make it their own." : "They can seat guests, and the tables stay put."} onChange={(v) => patch({ canMove: v })} /></section>
            </>
          ) : <section><p>{layout.note}</p></section>}
          <section className="room-check" data-tight={!!tight.length}><h2>{tight.length ? `${plural(tight.length, "tight spot")}` : "Room to move"}</h2><p>{tight.some((t) => !t.says) || !tight.length ? "" : "These are marked in the room. "}{tight.length ? "People need about 1.5 m between tables to pull out a chair and pass." : "Doorways are clear, nothing overlaps, chairs are inside the walls, and tables are at least 1.5 m apart."} A guide, not a fire safety check.</p></section>
        </aside>
      </div>
      {publishing ? <Publish layout={layout} room={room} using={using.length} tight={tight.length} onClose={() => setPublishing(false)} /> : null}
    </div>
  );
}
const Sizer = ({ v, on }: { v: number; on: (v: number) => void }) => <><button className="ib" aria-label="Smaller" onClick={() => on(Math.max(0.6, +(v - 0.2).toFixed(1)))}>−</button><output>{v.toFixed(1)} m</output><button className="ib" aria-label="Bigger" onClick={() => on(Math.min(20, +(v + 0.2).toFixed(1)))}>+</button></>;

function Publish({ layout, room, using, tight, onClose }: { layout: Layout; room: Room; using: number; tight: number; onClose: () => void }) {
  const was = layout.published; const v = (was?.version ?? 0) + 1; const a = was?.plan.tables ?? [], b = layout.plan.tables; const add = b.filter((t) => !a.some((x) => x.id === t.id)).length, gone = a.filter((t) => !b.some((x) => x.id === t.id)).length, moved = b.filter((t) => { const o = a.find((x) => x.id === t.id); return o && (o.x !== t.x || o.y !== t.y || o.rot !== t.rot); }).length;
  const facts = was ? [JSON.stringify(was.room) !== JSON.stringify(room) && `${room.name} itself has changed`, add && `${plural(add, "table")} added`, gone && `${plural(gone, "table")} removed`, moved && `${plural(moved, "table")} moved`, seatsIn(was.plan) !== seatsIn(layout.plan) && `${seatsIn(was.plan)} seats become ${seatsIn(layout.plan)}`, was.name !== layout.name && `Now called ${layout.name}`, (was.note !== layout.note || was.canMove !== layout.canMove) && "What couples are told has changed"].filter(Boolean) : [`${plural(b.length, "table")}, ${seatsIn(layout.plan)} seats`];
  const send = () => { act((x) => ({ layouts: x.layouts.map((l) => { if (l.id !== layout.id) return l; const snap = { version: v, on: TODAY, plan: structuredClone(l.plan), room: structuredClone(room), name: l.name, note: l.note, canMove: l.canMove }; return { ...l, published: snap, versions: [...l.versions, snap], offered: true, asked: undefined }; }) }), `published ${layout.name}, version ${v}`, `${layout.name} is with your couples.`, true); onClose(); };
  return <Dialog title={`Publish ${layout.name}`} wide onClose={onClose}><div className="dialog-body"><div className="pub"><PlanDrawing room={room} plan={layout.plan} thumb /><div><p className="pub-v">Version {v}</p><ul>{(facts.length ? facts : ["The same as before"]).map((f) => <li key={String(f)}>{f}</li>)}</ul>{using ? <p>{plural(using, "couple")} already {using === 1 ? "has" : "have"} an earlier version. Theirs stays as it is, and they can move to this one when they like.</p> : <p>Every couple with a plan from {VENUE} will see it in Seating.</p>}{tight ? <p className="note"><Icon name="alert" />{plural(tight, "tight spot")} in the room. You can still publish.</p> : null}</div></div><div className="row end"><button className="btn" onClick={onClose}>Not yet</button><button className="btn primary" data-autofocus onClick={send}>Publish to couples</button></div></div></Dialog>;
}

/** What a couple sees in their own Seating. It reads only what has been published. */
export function Preview({ draft }: { draft: string }) {
  const s = useStore(); const mine = s.layouts.find((l) => l.id === draft); const trial = mine && (!mine.offered || changed(mine)) && may("draft") ? { ...mine, offered: true, published: { version: 0, on: TODAY, plan: mine.plan, room: s.rooms.find((r) => r.id === mine.roomId)!, name: mine.name, note: mine.note, canMove: mine.canMove } } : null; const live = [...(trial ? [trial] : []), ...s.layouts.filter((l) => l.offered && l.id !== trial?.id)]; const [guests, setGuests] = useState(142); const [pick, setPick] = useState(live.find((x) => x.id === draft)?.id ?? live[0]?.id ?? ""); const [used, setUsed] = useState(false);
  const l = live.find((x) => x.id === pick) ?? live[0]; const room = l?.published?.room; const plan = l?.published?.plan; const seats = plan ? seatsIn(plan) : 0;
  return (
    <div className="couple">
      <div className="couple-note"><Icon name="eye" /><span>{trial ? `This is what a couple would see. ${trial.name} is not published yet.` : "You are looking at what a couple sees."}</span><label>Guests coming<input id="pg" type="number" min={10} max={400} value={guests} onChange={(e) => setGuests(+e.target.value || 0)} /></label><button className="btn" onClick={() => go(mine ? `room-${mine.id}` : "rooms")}>Back to {mine ? mine.name : "your console"}</button></div>
      {!l || !room || !plan ? <div className="empty-big"><h2>No layouts yet</h2><p>Couples start from an empty room until you publish one.</p></div> : used ? (
        <div className="couple-main"><header><div><p className="hello">Seating, {l.published!.name}</p><h1>0 seated <span>of {guests} coming to dinner</span></h1></div><button className="btn big" onClick={() => setUsed(false)}>Choose another layout</button></header><div className="couple-room"><PlanDrawing room={room} plan={plan} /></div><p className="fine">{l.published!.canMove ? `${VENUE} set this out. Move anything you like: the venue’s version stays as it is.` : `${VENUE} keeps the tables where they are in ${room.name}. Seat your guests as you like.`}</p></div>
      ) : (
        <div className="couple-main"><header><div><p className="hello">Seating</p><h1>How would you like the room?</h1><p className="lead">{VENUE} has set out {plural(live.length, "layout")} for you to start from.</p></div><button className="btn primary big" onClick={() => setUsed(true)}>Use {l.published!.name}</button></header>
          <div className="couple-pick"><div className="options" role="radiogroup" aria-label="Layouts">{live.map((x) => { const r = x.published!.room; const n = seatsIn(x.published!.plan); return <button key={x.id} role="radio" aria-checked={x.id === l.id} onClick={() => setPick(x.id)}><PlanDrawing room={r} plan={x.published!.plan} thumb /><span><strong>{x.published!.name}</strong><small>{r.name}{x.id === trial?.id ? ", not published" : ""}</small><em data-short={n < guests}>{n >= guests ? `Seats ${n}` : `Seats ${n}, ${guests - n} short`}</em></span></button>; })}</div>
            <div className="couple-room"><PlanDrawing room={room} plan={plan} /><div className="couple-about"><p>{l.published!.note}</p><span>{seats >= guests ? `${seats - guests} seats to spare for your ${guests}` : `${guests - seats} seats short for your ${guests}`}</span></div></div></div></div>
      )}
    </div>
  );
}
export { between, short, show, viewBox };
