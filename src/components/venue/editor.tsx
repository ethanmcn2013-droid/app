import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as PointerDown,
} from "react";
import { flushSync } from "react-dom";
import { recordLine } from "@/lib/venue-console/record";
import {
  arrange,
  boxOf,
  clearOf,
  doorways,
  gap,
  GAP,
  inside,
  ITEM_LABEL,
  mostGuests,
  nextNumber,
  numbered,
  reachOf,
  renumber,
  seatsIn,
  settleInto,
  size,
  tightSpots,
  uid,
  type Item,
  type ItemKind,
  type Plan,
  type Room,
  type Shape,
  type Style,
  type Table,
} from "@/lib/venue-console/room";
import type { Layout } from "@/lib/venue-console/types";
import { pair, theirs } from "./couple";
import { plural, short } from "./dates";
import { Dialog } from "./dialog";
import { touching, useStill } from "./hand";
import { changed, choseIt, seen, snapshot, status } from "./layouts";
import { TODAY } from "./live";
import { PlanDrawing, U } from "./plan";
import { Publish } from "./publish";
import { RoomForm, Sizer } from "./room-form";
import { Sheet } from "./sheet";
import { act, go, may, set, useStore } from "./store";
import { Marks, troubles } from "./tight";
import { Icon, Menu, Seg } from "./ui";
import { copyOf, edited, isKept, revisionOf, saveLayout } from "./wire";

type Drag =
  | { mode: "move"; ids: Set<string>; x: number; y: number; from: Plan; moved: boolean; solo: string | null }
  | { mode: "box"; x: number; y: number; x2: number; y2: number };

/** Only ever read in answer to a press or a key, never while drawing. */
const clock = () => performance.now();

export function Editor({ id }: { id: string }) {
  const s = useStore();
  const layout = s.layouts.find((l) => l.id === id);
  const room = s.rooms.find((r) => r.id === layout?.roomId);
  if (!layout || !room || (!layout.offered && !may("draft")))
    return (
      <div className="page">
        <div className="empty-big">
          <h2>That layout is gone</h2>
          <button className="btn" onClick={() => go("rooms")}>
            See your rooms
          </button>
        </div>
      </div>
    );
  // Someone else’s copy starts afresh: undoing into it would put back what they changed.
  return (
    <EditorIn key={`${id} ${copyOf(id)}`} layout={seen(layout)} room={may("draft") ? room : layout.published!.room} />
  );
}

function EditorIn({ layout, room }: { layout: Layout; room: Room }) {
  const s = useStore();
  const edit = may("draft");
  const [sel, setSel] = useState<ReadonlySet<string>>(new Set());
  const [drag, setDrag] = useState<Drag | null>(null);
  const [live, setLive] = useState<Plan | null>(null);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  type Was = { plan: Plan; hand?: boolean; style: Style; guests: number };
  const [past, setPast] = useState<Was[]>([]);
  const [next, setNext] = useState<Was[]>([]);
  const [publishing, setPublishing] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const last = useRef({ key: "", at: 0 });
  const plan = live ?? (edit ? layout.plan : layout.published!.plan);
  const st = status(layout);
  const tight = useMemo(() => tightSpots(plan, room), [plan, room]);
  const seats = seatsIn(plan);
  const [style, setStyle] = useState<Style>(() =>
    plan.tables.some((t) => t.shape === "long")
      ? plan.tables.some((t) => t.shape === "round")
        ? "mixed"
        : "longs"
      : "rounds",
  );
  const most = useMemo(() => mostGuests(room, plan.items, style), [room, plan.items, style]);
  const couple = s.couples.find((c) => c.id === layout.only);
  const [guests, setGuests] = useState(couple?.coming ?? layout.guests ?? seats);
  const [marking, setMarking] = useState(false);
  const [paper, setPaper] = useState(false);
  useEffect(() => {
    const on = () => flushSync(() => setPaper(true)),
      off = () => setPaper(false);
    addEventListener("beforeprint", on);
    addEventListener("afterprint", off);
    return () => {
      removeEventListener("beforeprint", on);
      removeEventListener("afterprint", off);
    };
  }, []);
  const shown = useRef({ style, guests });
  useEffect(() => {
    shown.current = { style, guests };
  });
  /** When this way of setting it cannot hold them, the first way that can. */
  const roomier = useMemo(
    () =>
      guests > most
        ? (
            [
              ["rounds", "Use rounds"],
              ["mixed", "Use both"],
              ["longs", "Use longs"],
            ] as const
          )
            .map(([id, label]) => ({ id, label }))
            .find((x) => x.id !== style && mostGuests(room, plan.items, x.id) >= guests)
        : undefined,
    [room, plan.items, style, guests, most],
  );
  const patch = (p: Partial<Layout>) => {
    set((x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, ...p } : l)) }));
    edited(layout.id);
  };
  const here = (): Was => ({
    plan: layout.plan,
    hand: layout.hand,
    style: shown.current.style,
    guests: shown.current.guests,
  });
  const back = (w: Was) => {
    patch({ plan: w.plan, hand: w.hand, guests: w.guests });
    setStyle(w.style);
    setGuests(w.guests);
    last.current.key = "";
    setSel(new Set());
  };
  const commit = (p: Plan, key = "") => {
    const now = clock();
    if (!key || key !== last.current.key || now - last.current.at > 900) setPast((h) => [...h.slice(-59), here()]);
    last.current = { key, at: now };
    setNext([]);
    patch({ plan: p, hand: key !== "arrange" });
  };
  // Ready for the keys as soon as it opens, and only then.
  useEffect(() => {
    if (edit && !document.querySelector(".dialog"))
      stage.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const focus = () => stage.current?.focus({ preventScroll: true });
  const undo = () => {
    const p = past.at(-1);
    if (!p) return;
    setPast(past.slice(0, -1));
    setNext([here(), ...next]);
    back(p);
  };
  const redo = () => {
    const p = next[0];
    if (!p) return;
    setNext(next.slice(1));
    setPast([...past, here()]);
    back(p);
  };
  const change = (f: (t: Table) => Table, key = "") =>
    commit({ ...layout.plan, tables: layout.plan.tables.map((t) => (sel.has(t.id) ? inside(f(t), room) : t)) }, key);
  const remove = () => {
    commit({
      tables: layout.plan.tables.filter((t) => !sel.has(t.id)),
      items: layout.plan.items.filter((i) => !sel.has(i.id)),
    });
    setSel(new Set());
  };
  const free = (w: number, h: number) => {
    const taken = [
      ...layout.plan.tables.map(boxOf),
      ...layout.plan.items.map((i) => ({ x: i.x, y: i.y, w: i.w, h: i.h, rot: 0 })),
    ];
    let best = { x: room.w / 2, y: room.h / 2, d: 1e9 };
    for (let x = w / 2 + 0.6; x <= room.w - w / 2 - 0.6; x += 0.5)
      for (let y = h / 2 + 0.6; y <= room.h - h / 2 - 0.6; y += 0.5) {
        const d = Math.hypot(x - room.w / 2, y - room.h / 2);
        if (
          d < best.d &&
          taken.every((b) => gap({ x, y, w, h, rot: 0 }, b) >= GAP) &&
          doorways(room).every((b) => gap({ x, y, w, h, rot: 0 }, b) >= 0.5)
        )
          best = { x, y, d };
      }
    return { x: best.x, y: best.y };
  };
  const addTable = (shape: Shape) => {
    const t = {
      id: uid(),
      no: nextNumber(layout.plan.tables),
      shape,
      seats: shape === "round" ? 10 : shape === "top" ? 8 : 12,
      rot: 0,
      ...(shape === "top" ? { name: "Top table" } : {}),
    };
    const at = free(size(t).w, size(t).h);
    commit({ ...layout.plan, tables: [...layout.plan.tables, { ...t, ...at }] });
    setSel(new Set([t.id]));
    focus();
  };
  const addItem = (kind: ItemKind) => {
    const d = { dance: [5, 4], band: [3, 2], bar: [3.2, 1], cake: [1, 1] }[kind] as [number, number];
    const i: Item = { id: uid(), kind, w: d[0], h: d[1], ...free(d[0], d[1]) };
    commit({ ...layout.plan, items: [...layout.plan.items, i] });
    setSel(new Set([i.id]));
    focus();
  };
  const twin = () => {
    const made = layout.plan.tables
      .filter((t) => sel.has(t.id))
      .map((t, n) =>
        inside(
          { ...t, id: uid(), no: nextNumber(layout.plan.tables) + n, x: t.x + 0.8, y: t.y + 0.8, name: undefined },
          room,
        ),
      );
    if (!made.length) return;
    commit({ ...layout.plan, tables: [...layout.plan.tables, ...made] });
    setSel(new Set(made.map((t) => t.id)));
  };
  const lineUp = () => {
    const m = layout.plan.tables.filter((t) => sel.has(t.id));
    const sx = Math.max(...m.map((t) => t.x)) - Math.min(...m.map((t) => t.x)),
      sy = Math.max(...m.map((t) => t.y)) - Math.min(...m.map((t) => t.y));
    const across = sx >= sy;
    const k = across ? "x" : "y",
      o = across ? "y" : "x";
    const order = [...m].sort((a, b) => a[k] - b[k]);
    const lo = order[0]![k],
      step = (order.at(-1)![k] - lo) / Math.max(1, order.length - 1),
      mean = m.reduce((n, t) => n + t[o], 0) / m.length;
    change((t) => ({ ...t, [k]: lo + step * order.findIndex((q) => q.id === t.id), [o]: mean }));
  };
  const agreed = couple && theirs(s, couple);
  const setOut = (g: number, st2: Style) => {
    const items = clearOf(layout.plan.items, room);
    commit(
      {
        items,
        tables: settleInto(
          layout.plan.tables,
          arrange(room, items, st2, g),
          agreed?.snap.room.id === room.id ? agreed.snap.plan.tables : undefined,
        ),
      },
      "arrange",
    );
    patch({ guests: g });
    setSel(new Set());
  };

  const turnItem = () => {
    if (item)
      commit({
        ...layout.plan,
        items: layout.plan.items.map((i) => (i.id === item.id ? inside({ ...i, w: i.h, h: i.w }, room) : i)),
      });
  };
  useStill(stage, edit, !!drag);

  const at = (e: { clientX: number; clientY: number }) => {
    const svg = stage.current!.querySelector<SVGSVGElement>("svg.plan")!;
    const m = svg.getScreenCTM()!;
    return { x: (e.clientX - m.e) / m.a / U, y: (e.clientY - m.f) / m.d / U };
  };
  const down = (e: PointerDown, idOf: string) => {
    if (!edit || e.button) return;
    e.stopPropagation();
    const p = at(e);
    if (e.pointerType === "touch" && !sel.has(idOf)) {
      const one = new Set([idOf]);
      touching(
        e,
        () => setSel(one),
        () => {
          setSel(one);
          setDrag({ mode: "move", ids: one, ...p, from: layout.plan, moved: false, solo: null });
        },
      );
      return;
    }
    let ids = new Set(sel);
    let solo: string | null = null;
    if (e.shiftKey) {
      if (ids.has(idOf)) ids.delete(idOf);
      else ids.add(idOf);
    } else if (!ids.has(idOf)) ids = new Set([idOf]);
    else solo = idOf;
    setSel(ids);
    setDrag({ mode: "move", ids, ...p, from: layout.plan, moved: false, solo });
    stage.current!.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  };
  const floor = (e: PointerDown) => {
    if (e.button) return;
    const p = at(e);
    if (!e.shiftKey) setSel(new Set());
    if (edit && e.pointerType !== "touch") setDrag({ mode: "box", ...p, x2: p.x, y2: p.y });
  };
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const p = at(e);
      if (drag.mode === "box") {
        const d = { ...drag, x2: p.x, y2: p.y };
        const [a, b, c, z] = [Math.min(d.x, p.x), Math.max(d.x, p.x), Math.min(d.y, p.y), Math.max(d.y, p.y)];
        setDrag(d);
        setSel(
          new Set(layout.plan.tables.filter((t) => t.x > a! && t.x < b! && t.y > c! && t.y < z!).map((t) => t.id)),
        );
        return;
      }
      let dx = p.x - drag.x,
        dy = p.y - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 0.12) return;
      drag.moved = true;
      const mine = [...drag.from.tables, ...drag.from.items].filter((t) => drag.ids.has(t.id));
      const others = drag.from.tables.filter((t) => !drag.ids.has(t.id));
      const lead = mine[0];
      if (!lead) return;
      const g: { x?: number; y?: number } = {};
      if (!e.altKey) {
        dx = Math.round((lead.x + dx) * 10) / 10 - lead.x;
        dy = Math.round((lead.y + dy) * 10) / 10 - lead.y;
        const nx = [...others.map((o) => o.x), room.w / 2]
            .filter((x) => Math.abs(x - lead.x - dx) < 0.22)
            .sort((a, b) => Math.abs(a - lead.x - dx) - Math.abs(b - lead.x - dx))[0],
          ny = others
            .map((o) => o.y)
            .filter((y) => Math.abs(y - lead.y - dy) < 0.22)
            .sort((a, b) => Math.abs(a - lead.y - dy) - Math.abs(b - lead.y - dy))[0];
        if (nx !== undefined) {
          dx = nx - lead.x;
          g.x = nx;
        }
        if (ny !== undefined) {
          dy = ny - lead.y;
          g.y = ny;
        }
      }
      if (!("shape" in lead) && !e.altKey) {
        const r = reachOf(lead),
          nx = lead.x + dx,
          ny = lead.y + dy;
        if (nx - r.l < 0.35) dx = r.l - lead.x;
        else if (nx + r.r > room.w - 0.35) dx = room.w - r.r - lead.x;
        if (ny - r.u < 0.35) dy = r.u - lead.y;
        else if (ny + r.d > room.h - 0.35) dy = room.h - r.d - lead.y;
      }
      for (const t of mine) {
        const r = reachOf(t);
        dx = Math.max(r.l - t.x, Math.min(room.w - r.r - t.x, dx));
        dy = Math.max(r.u - t.y, Math.min(room.h - r.d - t.y, dy));
      }
      setGuides(g);
      const shift = <T extends { id: string; x: number; y: number }>(t: T): T =>
        drag.ids.has(t.id) ? { ...t, x: t.x + dx, y: t.y + dy } : t;
      setLive({ tables: drag.from.tables.map(shift), items: drag.from.items.map(shift) });
    };
    const up = () => {
      if (drag.mode === "move") {
        if (live) commit(live);
        else if (drag.solo) setSel(new Set([drag.solo]));
      }
      setLive(null);
      setGuides({});
      setDrag(null);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    return () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    };
  });
  const key = (e: KeyboardEvent) => {
    if (!edit) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();
    if (mod && k === "a") {
      e.preventDefault();
      setSel(new Set(layout.plan.tables.map((t) => t.id)));
      return;
    }
    if (e.key === "Escape") {
      setSel(new Set());
      return;
    }
    if (e.key === "]" || e.key === "[") {
      const order = [
        ...[...numbered(layout.plan.tables)].sort((a, b) => a[1] - b[1]).map((x) => x[0]),
        ...layout.plan.items.map((i) => i.id),
      ];
      if (!order.length) return;
      const i = order.indexOf([...sel][0] ?? "");
      setSel(new Set([order[(e.key === "]" ? i + 1 : Math.max(i, 0) - 1 + order.length) % order.length]!]));
      return;
    }
    if (e.key === "Enter" && sel.size) {
      e.preventDefault();
      document.querySelector<HTMLElement>(".ed-side input, .ed-side .step button, .ed-side .acts button")?.focus();
      return;
    }
    if (!sel.size) return;
    if (mod && k === "d") {
      e.preventDefault();
      twin();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      remove();
    } else if (k === "r" && !mod && item) turnItem();
    else if (k === "r" && !mod) change((t) => ({ ...t, rot: (t.rot + (e.shiftKey ? 15 : 45)) % 360 }));
    const by = (
      { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>
    )[e.key];
    if (by) {
      e.preventDefault();
      const n = e.shiftKey ? 1 : 0.1;
      const mv = <T extends { id: string; x: number; y: number }>(t: T): T =>
        sel.has(t.id) ? { ...t, x: t.x + by[0]! * n, y: t.y + by[1]! * n } : t;
      const kept = <T extends Table | Item>(t: T): T => (sel.has(t.id) ? inside(mv(t), room) : t);
      commit({ tables: layout.plan.tables.map(kept), items: layout.plan.items.map(kept) }, "nudge");
    }
  };
  const undoKeys = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (
      !edit ||
      !(e.ctrlKey || e.metaKey) ||
      (k !== "z" && k !== "y") ||
      (e.target as HTMLElement).matches("textarea, input:not([type=range])")
    )
      return;
    e.preventDefault();
    if (k === "y" || e.shiftKey) redo();
    else undo();
  };
  const picked = plan.tables.filter((t) => sel.has(t.id));
  const one = picked.length === 1 ? picked[0]! : null;
  const item = !picked.length ? plan.items.find((i) => sel.has(i.id)) : undefined;
  const ns = numbered(plan.tables);
  const warn = new Set(tight.flatMap((t) => [t.a, t.b]));
  const dup = () => {
    const nid = `l_${uid()}`;
    act(
      (x) => ({
        layouts: [
          ...x.layouts,
          {
            ...structuredClone(layout),
            id: nid,
            name: `${layout.name} copy`,
            revision: 0,
            published: null,
            versions: [],
            offered: false,
            asked: undefined,
          },
        ],
      }),
      recordLine("layout_started", {}, null),
      undefined,
      saveLayout(nid),
    );
    go(`room-${nid}`);
  };
  const using = choseIt(s, layout);
  const held =
    live && drag?.mode === "move" && drag.ids.size === 1 ? live.tables.find((t) => drag.ids.has(t.id)) : undefined;
  const near =
    held && !tight.some((t) => t.a === held.id || t.b === held.id)
      ? live!.tables
          .filter((t) => t.id !== held.id)
          .map((t) => ({ t, d: gap(boxOf(held), boxOf(t)) }))
          .sort((a, b) => a.d - b.d)[0]
      : undefined;
  const adds = (
    <section>
      <h2>Add</h2>
      <div className="adds">
        <button onClick={() => addTable("round")}>
          <svg viewBox="0 0 40 28">
            <circle cx="20" cy="14" r="9" />
          </svg>
          Round
        </button>
        <button onClick={() => addTable("long")}>
          <svg viewBox="0 0 40 28">
            <rect x="6" y="9" width="28" height="10" rx="2" />
          </svg>
          Long
        </button>
        <button onClick={() => addTable("top")}>
          <svg viewBox="0 0 40 28">
            <rect x="6" y="12" width="28" height="8" rx="2" />
            <path d="M10 7h.01M16 7h.01M24 7h.01M30 7h.01" />
          </svg>
          Top table
        </button>
        {(["dance", "band", "bar", "cake"] as ItemKind[]).map((k) => (
          <button key={k} onClick={() => addItem(k)}>
            <svg viewBox="0 0 40 28">
              <rect
                className="dash"
                x={k === "cake" ? 13 : 8}
                y={k === "bar" ? 10 : 7}
                width={k === "cake" ? 14 : 24}
                height={k === "bar" ? 8 : 14}
                rx={k === "cake" ? 7 : 2}
              />
            </svg>
            {ITEM_LABEL[k]}
          </button>
        ))}
      </div>
      {layout.hand || couple ? (
        <button className="link" onClick={() => commit({ ...layout.plan, tables: renumber(layout.plan.tables) })}>
          Renumber the tables
        </button>
      ) : null}
    </section>
  );
  const differs = !!agreed && JSON.stringify(plan) !== JSON.stringify(agreed.snap.plan);
  const canSend = differs && !(couple!.offer?.id === layout.id && !changed(layout));
  const wrong = couple
    ? [
        ...troubles(tight, plan),
        couple.coming && couple.coming > seats ? `${couple.coming} are coming and there are ${seats} chairs.` : "",
      ].filter(Boolean)
    : [];
  const [checking, setChecking] = useState(false);
  const sendOne = () => {
    const snap = snapshot(layout, room);
    act(
      (x) => ({
        layouts: x.layouts.map((l) =>
          l.id === layout.id ? { ...l, published: snap, versions: [...l.versions, snap] } : l,
        ),
        couples: x.couples.map((c) =>
          c.id === layout.only ? { ...c, offer: { id: layout.id, version: snap.version, on: TODAY } } : c,
        ),
      }),
      recordLine("own_sent", {}, couple!.id),
      `${pair(couple!)} will see it in their Seating page. It replaces theirs when they say yes.`,
      [
        // Every change here is saved already. This is for one that was refused.
        () => (isKept(layout.id) ? null : saveLayout(layout.id)()),
        () => ({ do: "own_send", id: layout.id, revision: revisionOf(layout.id) ?? 0 }),
      ],
    );
    go(`couples-${couple!.id}`);
  };
  return (
    <div className="editor" onKeyDown={undoKeys}>
      <header className="ed-bar">
        <button
          className="ib"
          aria-label={couple ? `Back to ${pair(couple)}` : "Back to rooms"}
          onClick={() => go(couple ? `couples-${couple.id}` : "rooms", couple ? undefined : `l:${layout.id}`)}
        >
          <Icon name="left" />
        </button>
        <input
          id="ln"
          className="ed-name"
          aria-label="Layout name"
          value={layout.name}
          readOnly={!edit || !!layout.only}
          maxLength={32}
          onChange={(e) => patch({ name: e.target.value })}
          onBlur={() => {
            if (!layout.name.trim()) patch({ name: "Untitled layout" });
          }}
        />
        <span className="state" data-state={couple && !differs ? "live" : st.k}>
          <i />
          {couple && !differs && st.k === "draft" ? "The same as theirs" : st.t}
        </span>
        <span className="grow" />
        {edit ? (
          <>
            <button className="ib" aria-label="Undo" disabled={!past.length} onClick={undo}>
              <Icon name="undo" />
            </button>
            <button className="ib" aria-label="Redo" disabled={!next.length} onClick={redo}>
              <Icon name="redo" />
            </button>
          </>
        ) : null}
        {layout.only ? null : (
          <button
            className="btn"
            aria-label="What couples see"
            onClick={() => go(`preview-${layout.id}`, `l:${layout.id}`)}
          >
            <Icon name="eye" />
            <span>What couples see</span>
          </button>
        )}
        {edit ? (
          <Menu
            label="More for this layout"
            items={[
              { label: "Print a room sheet", icon: "copy", run: () => print() },
              ...(layout.only ? [] : [{ label: "Make a copy", icon: "copy", run: dup }]),
              ...(layout.published && !layout.only
                ? [
                    {
                      label: "Go back to the published version",
                      icon: "undo",
                      off: changed(layout) ? undefined : "Nothing has changed",
                      run: () => {
                        commit(structuredClone(layout.published!.plan));
                        patch({
                          name: layout.published!.name,
                          note: layout.published!.note,
                        });
                      },
                    },
                  ]
                : []),
              layout.offered
                ? {
                    label: "Stop offering it",
                    icon: "close",
                    off: may("publish") ? undefined : "An owner or manager can",
                    run: () =>
                      act(
                        (x) => ({
                          layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, offered: false } : l)),
                        }),
                        recordLine("layout_stopped", { name: layout.name }, null),
                        using.length
                          ? `New couples will not see it. ${plural(using.length, "couple")} who chose it keep it.`
                          : "New couples will not see it.",
                        { do: "layout_offer", id: layout.id, on: false },
                      ),
                  }
                : {
                    label: couple
                      ? "Delete this changed room"
                      : layout.published
                        ? "Delete this layout"
                        : "Delete the draft",
                    icon: "bin",
                    danger: true,
                    off: s.couples.some((c) => c.layout?.id === layout.id)
                      ? "Couples are using it"
                      : layout.published && !couple && !may("publish")
                        ? "An owner or manager can"
                        : undefined,
                    run: () => {
                      act(
                        (x) => ({
                          layouts: x.layouts.filter((l) => l.id !== layout.id),
                          couples: x.couples.map((c) => (c.offer?.id === layout.id ? { ...c, offer: undefined } : c)),
                        }),
                        couple
                          ? recordLine("own_deleted", {}, couple.id)
                          : recordLine("layout_deleted", { name: layout.name }, null),
                        couple
                          ? `The changed room for ${pair(couple)} was deleted. Theirs is as it was.`
                          : `${layout.name} deleted.`,
                        // One that was only looked at was never saved, so there is nothing to delete.
                        () => (isKept(layout.id) ? { do: "layout_delete", id: layout.id } : null),
                      );
                      go(couple ? `couples-${couple.id}` : "rooms");
                    },
                  },
            ]}
          >
            <Icon name="more" />
          </Menu>
        ) : null}
        {layout.only ? (
          edit && couple ? (
            <button
              className="btn primary"
              disabled={!canSend}
              title={canSend ? undefined : "Nothing has changed"}
              onClick={() => (wrong.length ? setChecking(true) : sendOne())}
            >
              Send to {pair(couple)}
            </button>
          ) : null
        ) : may("publish") ? (
          <button
            className="btn primary"
            disabled={layout.offered && !changed(layout)}
            onClick={() => {
              if (layout.published && !layout.offered && !changed(layout))
                act(
                  (x) => ({ layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, offered: true } : l)) }),
                  recordLine("layout_offered", { name: layout.name }, null),
                  "Couples can choose it again.",
                  { do: "layout_offer", id: layout.id, on: true },
                );
              else setPublishing(true);
            }}
          >
            {layout.offered ? "Publish changes" : layout.published ? "Offer it again" : "Publish"}
          </button>
        ) : edit ? (
          <button
            className="btn primary"
            disabled={!!layout.asked || (layout.offered && !changed(layout))}
            onClick={() =>
              act(
                (x) => ({
                  layouts: x.layouts.map((l) => (l.id === layout.id ? { ...l, asked: { who: x.me, on: TODAY } } : l)),
                }),
                recordLine("layout_asked", { name: layout.name }, null),
                "Owners and managers will see it on their home page.",
                { do: "layout_ask", id: layout.id },
              )
            }
          >
            {layout.asked ? (layout.asked.on === TODAY ? "Asked today" : "Asked") : "Ask to publish"}
          </button>
        ) : null}
      </header>
      <div className="ed-main">
        <div
          className="ed-stage"
          ref={stage}
          tabIndex={0}
          role="application"
          aria-label={`${layout.name} in ${room.name}. Press ] for the next table, arrows to move it, R to turn it, Enter for its settings, Delete to remove it.`}
          data-dragging={!!live}
          data-edit={edit}
          onKeyDown={key}
          onPointerDown={floor}
        >
          <PlanDrawing
            room={room}
            plan={plan}
            selected={sel}
            warn={warn}
            onTable={down}
            onItem={down}
            carry={`l:${layout.id}`}
            label={`${room.name} with ${plural(plan.tables.length, "table")}`}
          >
            <g className="dims" aria-hidden="true">
              <text x={(room.w * U) / 2} y={(room.h + 0.45) * U} textAnchor="middle" fontSize="13">
                {room.w} m
              </text>
              <text
                transform={`translate(${-0.35 * U} ${(room.h * U) / 2}) rotate(-90)`}
                textAnchor="middle"
                fontSize="13"
              >
                {room.h} m
              </text>
            </g>
            {guides.x !== undefined ? <path className="guide" d={`M${guides.x * U} 0V${room.h * U}`} /> : null}
            {guides.y !== undefined ? <path className="guide" d={`M0 ${guides.y * U}H${room.w * U}`} /> : null}
            {near && near.d < 6 ? (
              <g className="near">
                <path d={`M${held!.x * U} ${held!.y * U}L${near.t.x * U} ${near.t.y * U}`} />
                <rect
                  x={((held!.x + near.t.x) / 2) * U - 27}
                  y={((held!.y + near.t.y) / 2) * U - 12}
                  width="54"
                  height="24"
                  rx="12"
                />
                <text
                  x={((held!.x + near.t.x) / 2) * U}
                  y={((held!.y + near.t.y) / 2) * U}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="13"
                >
                  {near.d.toFixed(1)} m
                </text>
              </g>
            ) : null}
            <Marks tight={tight} plan={plan} />
            {drag?.mode === "box" ? (
              <rect
                className="marquee"
                x={Math.min(drag.x, drag.x2) * U}
                y={Math.min(drag.y, drag.y2) * U}
                width={Math.abs(drag.x2 - drag.x) * U}
                height={Math.abs(drag.y2 - drag.y) * U}
              />
            ) : null}
          </PlanDrawing>
        </div>
        <aside className="ed-side" aria-label="Layout settings">
          {couple ? (
            <p className="only">
              Only for {pair(couple)}, {couple.date ? short(couple.date) : "no date yet"}. Nobody else’s room changes.
            </p>
          ) : null}
          <div className="ed-count">
            <strong>{seats}</strong>
            <span>seats at {plural(plan.tables.length, "table")}</span>
          </div>
          {couple?.coming ? (
            <p className="for-n">
              <span className="state" data-state={seats < couple.coming ? "changed" : "started"}>
                <i />
                {seats < couple.coming
                  ? `${couple.coming} are coming, so ${plural(couple.coming - seats, "chair")} short`
                  : `Everyone sits: ${couple.coming} are coming`}
              </span>
            </p>
          ) : null}
          {edit ? <p className="phone fine">Hold a table for a moment, then drag it.</p> : null}
          {picked.length || item ? (
            <>
              <section>
                <div className="sec-head">
                  <h2>
                    {one
                      ? (one.name ?? `Table ${ns.get(one.id)}`)
                      : item
                        ? ITEM_LABEL[item.kind]
                        : `${picked.length} tables`}
                  </h2>
                  <button className="link" onClick={() => setSel(new Set())}>
                    Done
                  </button>
                </div>
                {one ? (
                  <label>
                    Name
                    <input
                      id="tn"
                      value={one.name ?? ""}
                      placeholder={`Table ${ns.get(one.id)}`}
                      maxLength={40}
                      onChange={(e) => change((t) => ({ ...t, name: e.target.value || undefined }), "name")}
                    />
                  </label>
                ) : null}
                {picked.length ? (
                  <div className="step">
                    <span>Seats{picked.length > 1 ? " at each" : ""}</span>
                    <button
                      className="ib"
                      aria-label="One seat fewer"
                      onClick={() => change((t) => ({ ...t, seats: Math.max(2, t.seats - 1) }), "seats")}
                    >
                      −
                    </button>
                    <output>{new Set(picked.map((t) => t.seats)).size === 1 ? picked[0]!.seats : "Mixed"}</output>
                    <button
                      className="ib"
                      aria-label="One seat more"
                      onClick={() =>
                        change((t) => ({ ...t, seats: Math.min(t.shape === "round" ? 12 : 24, t.seats + 1) }), "seats")
                      }
                    >
                      +
                    </button>
                  </div>
                ) : null}
                {item ? (
                  <>
                    <div className="step">
                      <span>Length</span>
                      <Sizer
                        v={item.w}
                        on={(v) =>
                          commit(
                            {
                              ...layout.plan,
                              items: layout.plan.items.map((i) => (i.id === item.id ? { ...i, w: v } : i)),
                            },
                            "w",
                          )
                        }
                      />
                    </div>
                    <div className="step">
                      <span>Width</span>
                      <Sizer
                        v={item.h}
                        on={(v) =>
                          commit(
                            {
                              ...layout.plan,
                              items: layout.plan.items.map((i) => (i.id === item.id ? { ...i, h: v } : i)),
                            },
                            "h",
                          )
                        }
                      />
                    </div>
                  </>
                ) : null}
                <div className="acts">
                  {picked.length ? (
                    <>
                      <button className="btn" onClick={() => change((t) => ({ ...t, rot: (t.rot + 45) % 360 }))}>
                        <Icon name="turn" />
                        Turn
                      </button>
                      <button className="btn" onClick={twin}>
                        <Icon name="copy" />
                        Copy
                      </button>
                    </>
                  ) : (
                    <button className="btn" onClick={turnItem}>
                      <Icon name="turn" />
                      Turn
                    </button>
                  )}
                  {picked.length > 1 ? (
                    <button className="btn" onClick={lineUp}>
                      Line up
                    </button>
                  ) : null}
                  <button className="btn" onClick={remove}>
                    <Icon name="bin" />
                    Remove
                  </button>
                </div>
              </section>
              {edit ? adds : null}
            </>
          ) : edit ? (
            <>
              <section>
                <h2>Set it out for me</h2>
                {layout.hand && layout.plan.tables.length ? (
                  <div className="callout">
                    <p>You have moved things by hand. Setting the room out again replaces that.</p>
                    <div className="row">
                      <button
                        className="btn"
                        onClick={() => {
                          const g = couple?.coming ?? seats;
                          setGuests(g);
                          setOut(g, style);
                        }}
                      >
                        Set it out again
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Seg
                      label="Style"
                      value={style}
                      onChange={(v) => {
                        setStyle(v);
                        setOut(guests, v);
                      }}
                      options={[
                        { id: "rounds", label: "Rounds" },
                        { id: "longs", label: "Longs" },
                        { id: "mixed", label: "Both" },
                      ]}
                    />
                    <div className="slide">
                      <span>
                        Guests
                        <GuestBox
                          v={guests}
                          on={(g) => {
                            setGuests(g);
                            setOut(g, style);
                          }}
                        />
                      </span>
                      <input
                        id="gs"
                        aria-label="Guests"
                        type="range"
                        min={20}
                        max={most}
                        value={Math.min(guests, most)}
                        style={
                          {
                            "--p": `${((Math.min(guests, most) - 20) / Math.max(1, most - 20)) * 100}%`,
                          } as CSSProperties
                        }
                        onChange={(e) => {
                          const g = +e.target.value;
                          setGuests(g);
                          setOut(g, style);
                        }}
                      />
                      <small>
                        {guests > most
                          ? `Up to ${most} fit this way, ${guests - most} fewer than you need.${roomier ? "" : " No layout here holds them all."}`
                          : `${seats > guests ? `${seats - guests} to spare. ` : ""}Up to ${most} fit.`}
                      </small>
                      {roomier ? (
                        <button
                          className="btn"
                          onClick={() => {
                            setStyle(roomier.id);
                            setOut(guests, roomier.id);
                          }}
                        >
                          {roomier.label} for {guests}
                        </button>
                      ) : seats < Math.min(guests, most) ? (
                        <button className="btn" onClick={() => setOut(guests, style)}>
                          Set it out for {Math.min(guests, most)}
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </section>
              {adds}
              {layout.only ? null : (
                <section>
                  <h2>For couples</h2>
                  <label>
                    A line about it
                    <textarea
                      id="nt"
                      rows={3}
                      maxLength={120}
                      value={layout.note}
                      onChange={(e) => patch({ note: e.target.value })}
                      placeholder="What suits this layout?"
                    />
                  </label>
                  <p className="fine">They start from yours and make it their own.</p>
                </section>
              )}
            </>
          ) : (
            <section>
              <p>{layout.note}</p>
            </section>
          )}
          <section className="room-check" data-tight={!!tight.length}>
            <h2>{tight.length ? `${plural(tight.length, "tight spot")}` : "Room to move"}</h2>
            <p>
              {tight.some((t) => !t.says) || !tight.length ? "" : "These are marked in the room. "}
              {tight.length
                ? "People need about 1.5 m between tables to pull out a chair and pass."
                : "Doorways are clear, nothing overlaps, chairs are inside the walls, and tables are at least 1.5 m apart."}{" "}
              A guide, not a fire safety check.
            </p>
            {edit && !room.fixtures.some((x) => x.kind === "pillar") ? (
              <p>
                No pillars are marked in {room.name}.{" "}
                <button className="link" onClick={() => setMarking(true)}>
                  Mark one
                </button>
              </p>
            ) : null}
          </section>
        </aside>
      </div>
      {marking ? <RoomForm room={s.rooms.find((r) => r.id === room.id)!} onClose={() => setMarking(false)} /> : null}
      {paper ? (
        <Sheet
          name={layout.name}
          couple={couple}
          room={room}
          plan={plan}
          status={
            couple
              ? !layout.published || changed(layout)
                ? "Draft. Not sent to the couple."
                : couple.layout?.id === layout.id && !couple.offer
                  ? "Agreed"
                  : "Not agreed yet. The couple have not answered."
              : !layout.published || changed(layout)
                ? "Draft. Not published."
                : `Version ${layout.published.version}`
          }
        />
      ) : null}
      {checking ? (
        <Dialog title={`Send this room to ${pair(couple!)}?`} onClose={() => setChecking(false)}>
          <div className="dialog-body">
            <p className="lead">Something in it may not work on the day.</p>
            <ul className="wrong">
              {wrong.slice(0, 5).map((w) => (
                <li key={String(w)}>
                  <Icon name="alert" />
                  {w}
                </li>
              ))}
              {wrong.length > 5 ? (
                <li>
                  <Icon name="alert" />
                  And {wrong.length - 5} more.
                </li>
              ) : null}
            </ul>
            <div className="row end">
              <button
                className="btn"
                onClick={() => {
                  setChecking(false);
                  sendOne();
                }}
              >
                Send it anyway
              </button>
              <button className="btn primary" data-autofocus onClick={() => setChecking(false)}>
                Keep working
              </button>
            </div>
          </div>
        </Dialog>
      ) : null}
      {publishing ? (
        <Publish layout={layout} room={room} plan={plan} tight={tight} onClose={() => setPublishing(false)} />
      ) : null}
    </div>
  );
}

/** Type the number, or drag the slider under it. It takes effect on Enter or when you leave the box. */
function GuestBox({ v, on }: { v: number; on: (g: number) => void }) {
  const [t, setT] = useState<string | null>(null);
  const done = () => {
    if (t !== null && +t) {
      const g = Math.max(20, Math.min(600, Math.round(+t)));
      if (g !== v) on(g);
    }
    setT(null);
  };
  return (
    <input
      id="gn"
      className="gn"
      inputMode="numeric"
      aria-label="Number of guests"
      value={t ?? v}
      onFocus={(e) => e.target.select()}
      onChange={(e) => setT(e.target.value.replace(/\D/g, "").slice(0, 3))}
      onBlur={done}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          done();
        }
      }}
    />
  );
}
