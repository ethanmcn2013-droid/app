import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { recordLine } from "@/lib/venue-console/record";
import { tightSpots, uid, type Fixture, type Room } from "@/lib/venue-console/room";
import { Dialog } from "./dialog";
import { Fixtures, U, viewBox } from "./plan";
import { act, may, useStore } from "./store";
import { Icon } from "./ui";

const FIX: { kind: Fixture["kind"]; label: string; w: number }[] = [
  { kind: "door", label: "Door", w: 1.8 },
  { kind: "window", label: "Window", w: 2 },
  { kind: "pillar", label: "Pillar", w: 0.5 },
  { kind: "fire", label: "Fireplace", w: 2 },
];
/** Doors, windows and fireplaces live on the nearest wall. Pillars stand anywhere. */
const settle = (f: Fixture, w: number, h: number): Fixture => {
  if (f.kind === "pillar")
    return { ...f, x: Math.max(0.5, Math.min(w - 0.5, f.x)), y: Math.max(0.5, Math.min(h - 0.5, f.y)) };
  const d = [
    ["n", f.y],
    ["s", h - f.y],
    ["w", f.x],
    ["e", w - f.x],
  ] as ["n" | "s" | "e" | "w", number][];
  const wall = d.sort((a, b) => a[1] - b[1])[0]![0];
  const side = wall === "e" || wall === "w";
  const along = (v: number, max: number) =>
    Math.round(Math.max(f.w / 2 + 0.2, Math.min(max - f.w / 2 - 0.2, v)) * 10) / 10;
  return {
    ...f,
    wall,
    x: side ? (wall === "e" ? w : 0) : along(f.x, w),
    y: side ? along(f.y, h) : wall === "s" ? h : 0,
  };
};
export function RoomForm({
  room,
  onClose,
  onDone,
}: {
  room?: Room;
  onClose: () => void;
  /** A room that has just been added. */
  onDone?: (id: string) => void;
}) {
  const s = useStore();
  const [name, setName] = useState(room?.name ?? "");
  const [w, setW] = useState(room?.w ?? 16);
  const [h, setH] = useState(room?.h ?? 11);
  const [tried, setTried] = useState(false);
  const [on, setOn] = useState(-1);
  const [drag, setDrag] = useState(false);
  const [fx, setFx] = useState<Fixture[]>(room?.fixtures ?? [{ kind: "door", x: 8, y: 11, w: 1.8, wall: "s" }]);
  const box = useRef<HTMLDivElement>(null);
  // What is typed is kept apart from the room, which only changes when the number makes sense, always from where it was when typing began.
  const [tw, setTw] = useState(String(w)),
    [th, setTh] = useState(String(h));
  const base = useRef({ w, h, fx });
  const hold = () => {
    base.current = { w, h, fx };
  };
  const ok = +tw >= 6 && +tw <= 50 && +th >= 6 && +th <= 40;
  const W = w,
    H = h;
  const r: Room = { id: room?.id ?? "x", name, w: W, h: H, fixtures: fx };
  const uses = s.layouts.filter((l) => l.roomId === room?.id);
  const held = uses.some((l) => l.offered || s.couples.some((c) => c.layout?.id === l.id));
  const size2 = (nw: number, nh: number) => {
    if (!(nw >= 6 && nw <= 50 && nh >= 6 && nh <= 40)) return;
    const b = base.current;
    setW(nw);
    setH(nh);
    setFx(b.fx.map((f) => settle({ ...f, x: (f.x / b.w) * nw, y: (f.y / b.h) * nh }, nw, nh)));
  };
  const put = (n: number, x: number, y: number) =>
    setFx((l) => l.map((f, i) => (i === n ? settle({ ...f, x, y }, W, H) : f)));
  useEffect(() => {
    if (!drag) return;
    const mv = (e: PointerEvent) => {
      const m = box.current!.querySelector("svg")!.getScreenCTM()!;
      put(on, (e.clientX - m.e) / m.a / U, (e.clientY - m.f) / m.d / U);
    };
    const up = () => setDrag(false);
    addEventListener("pointermove", mv);
    addEventListener("pointerup", up);
    return () => {
      removeEventListener("pointermove", mv);
      removeEventListener("pointerup", up);
    };
  });
  const key = (e: KeyboardEvent<HTMLElement>) => {
    const f = fx[on];
    const n = e.key === "]" ? 1 : e.key === "[" ? -1 : 0;
    if (n && fx.length) {
      setOn((on + n + fx.length) % fx.length);
      return;
    }
    if (!f) return;
    const by = (
      { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>
    )[e.key];
    if (by) {
      e.preventDefault();
      put(on, f.x + by[0]! * 0.2, f.y + by[1]! * 0.2);
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      setFx(fx.filter((_, i) => i !== on));
      setOn(-1);
    }
  };
  const save = () => {
    setTried(true);
    if (!name.trim() || !ok) return;
    const id = room?.id ?? `r_${uid()}`;
    const next = { ...r, id, name: name.trim() };
    act(
      (x) => ({ rooms: room ? x.rooms.map((q) => (q.id === id ? next : q)) : [...x.rooms, next] }),
      recordLine(room ? "room_changed" : "room_added", { name: next.name }, null),
      room
        ? (() => {
            if (!uses.length) return `${next.name} changed.`;
            const off = uses.filter((l) => tightSpots(l.plan, next).length).map((l) => l.name);
            const fit = off.length
              ? `${off.join(" and ")} no longer fit${off.length > 1 ? "" : "s"}.`
              : "Every layout still fits.";
            return `${next.name} changed. ${fit} Couples see it when you publish.`;
          })()
        : undefined,
      { do: "room_save", room: next },
    );
    onClose();
    if (!room) setTimeout(() => onDone?.(id));
  };
  const cur = fx[on];
  return (
    <Dialog title={room ? `Edit ${room.name}` : "Add a room"} wide onClose={onClose}>
      <form
        className="dialog-body"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="room-form">
          <div>
            <label>
              What do you call it?
              <input
                id="rn"
                data-autofocus
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                aria-invalid={tried && !name.trim()}
              />
            </label>
            <div className="row">
              <label>
                Length in metres
                <input
                  id="rw"
                  type="number"
                  min={6}
                  max={50}
                  step={0.5}
                  value={tw}
                  onFocus={hold}
                  aria-invalid={!(+tw >= 6 && +tw <= 50)}
                  onChange={(e) => {
                    setTw(e.target.value);
                    size2(+e.target.value, h);
                  }}
                />
              </label>
              <label>
                Width in metres
                <input
                  id="rh"
                  type="number"
                  min={6}
                  max={40}
                  step={0.5}
                  value={th}
                  onFocus={hold}
                  aria-invalid={!(+th >= 6 && +th <= 40)}
                  onChange={(e) => {
                    setTh(e.target.value);
                    size2(w, +e.target.value);
                  }}
                />
              </label>
            </div>
            {!ok ? (
              <p className="err">Use 6 to 50 metres long and 6 to 40 wide.</p>
            ) : tried && !name.trim() ? (
              <p className="err">Give the room a name.</p>
            ) : null}
            <div className="adds">
              {FIX.map((f) => (
                <button
                  type="button"
                  key={f.kind}
                  onClick={() => {
                    const n = fx.filter((x) => x.kind === f.kind).length;
                    setFx([
                      ...fx,
                      settle(
                        {
                          kind: f.kind,
                          w: f.w,
                          x:
                            f.kind === "pillar"
                              ? W * [0.5, 0.25, 0.75, 0.375, 0.625][n % 5]!
                              : W * [0.3, 0.7, 0.15, 0.85, 0.5][n % 5]!,
                          y: f.kind === "pillar" ? H / 2 : 0,
                        },
                        W,
                        H,
                      ),
                    ]);
                    setOn(fx.length);
                  }}
                >
                  <Icon name="plus" />
                  {f.label}
                </button>
              ))}
            </div>
            {cur ? (
              <div className="step">
                <span>{FIX.find((f) => f.kind === cur.kind)!.label}</span>
                <Sizer
                  v={cur.w}
                  on={(v) =>
                    setFx(fx.map((f, i) => (i === on ? settle({ ...f, w: Math.min(v, Math.min(W, H) - 1) }, W, H) : f)))
                  }
                />
                <button
                  type="button"
                  className="ib"
                  aria-label="Remove it"
                  onClick={() => {
                    setFx(fx.filter((_, i) => i !== on));
                    setOn(-1);
                  }}
                >
                  <Icon name="bin" />
                </button>
              </div>
            ) : null}
          </div>
          <div
            ref={box}
            className="room-draw"
            tabIndex={0}
            role="application"
            aria-label="The room. Press ] for the next door, window or pillar, arrows to move it, Delete to remove it."
            onKeyDown={key}
          >
            <svg className="plan" viewBox={viewBox(r)}>
              <rect width={W * U} height={H * U} className="floor" rx="3" />
              <Fixtures
                room={r}
                on={on}
                onDown={(e, i) => {
                  e.preventDefault();
                  setOn(i);
                  setDrag(true);
                }}
              />
            </svg>
            <p className="fine">
              {W} by {H} metres. Drag doors, windows and pillars to where they really are.
            </p>
          </div>
        </div>
        <div className="row end">
          {room && may("publish") ? (
            <button
              type="button"
              className="link danger left"
              disabled={held}
              title={held ? "Couples have layouts in this room" : undefined}
              onClick={() => {
                act(
                  (x) => ({
                    rooms: x.rooms.filter((q) => q.id !== room.id),
                    layouts: x.layouts.filter((l) => l.roomId !== room.id),
                  }),
                  recordLine("room_deleted", { name: room.name }, null),
                  `${room.name} deleted.`,
                  { do: "room_delete", id: room.id },
                );
                onClose();
              }}
            >
              {held ? "In use, so it cannot be deleted" : "Delete this room"}
            </button>
          ) : null}
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button className="btn primary">{room ? "Save room" : "Add room"}</button>
        </div>
      </form>
    </Dialog>
  );
}

export const Sizer = ({ v, on }: { v: number; on: (v: number) => void }) => (
  <>
    <button className="ib" aria-label="Smaller" onClick={() => on(Math.max(0.6, +(v - 0.2).toFixed(1)))}>
      −
    </button>
    <output>{v.toFixed(1)} m</output>
    <button className="ib" aria-label="Bigger" onClick={() => on(Math.min(20, +(v + 0.2).toFixed(1)))}>
      +
    </button>
  </>
);
