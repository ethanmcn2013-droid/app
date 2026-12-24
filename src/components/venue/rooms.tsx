import { useState } from "react";
import { recordLine } from "@/lib/venue-console/record";
import { arrange, clearOf, mostGuests, seatsIn, uid, type Item, type Room } from "@/lib/venue-console/room";
import type { Layout } from "@/lib/venue-console/types";
import { plural } from "./dates";
import { ExampleRoom } from "./firstrun";
import { choseIt, seen, status } from "./layouts";
import { PlanDrawing } from "./plan";
import { RoomForm } from "./room-form";
import { partsOf } from "./route";
import { act, get, go, may, useRoute, useStore } from "./store";
import { Icon } from "./ui";
import { saveLayout } from "./wire";

export function Rooms() {
  const s = useStore();
  const [, arg] = partsOf(useRoute());
  const [room, setRoom] = useState<Room | "new" | null>(arg === "new" && may("draft") ? "new" : null);
  const live = s.layouts.filter((l) => l.offered).length;
  const add = (roomId: string) => {
    const r = get().rooms.find((x) => x.id === roomId)!;
    const id = `l_${uid()}`;
    const like = get().layouts.find((x) => x.roomId === roomId && !x.only);
    const items: Item[] = clearOf(
      like
        ? structuredClone(like.plan.items)
        : r.w >= 12 && r.h >= 9
          ? [
              {
                id: uid(),
                kind: "dance",
                x: r.w / 2,
                y: Math.min(5.8, r.h / 2),
                w: Math.min(6, r.w / 3),
                h: Math.min(4.4, r.h / 3),
              },
              { id: uid(), kind: "bar", x: 2.6, y: 1.1, w: 3.2, h: 1 },
            ]
          : [],
      r,
    );
    const l: Layout = {
      id,
      roomId,
      name: "New layout",
      note: "",
      canMove: true,
      revision: 0,
      plan: { items, tables: arrange(r, items, "rounds", Math.min(100, mostGuests(r, items, "rounds"))) },
      published: null,
      versions: [],
      offered: false,
    };
    act((x) => ({ layouts: [...x.layouts, l] }), recordLine("layout_started", {}, null), undefined, saveLayout(id));
    go(`room-${id}`);
  };
  return (
    <div className="page rooms">
      <header className="page-head">
        <div>
          <h1>
            {live
              ? `Couples choose from ${plural(live, "layout")}`
              : s.rooms.length
                ? "Nothing for couples to choose yet"
                : "Your rooms"}
          </h1>
          <p className="lead">Set the room out once. Each couple picks one and it becomes their seating plan.</p>
        </div>
        <div className="row">
          {live ? (
            <button className="btn big" onClick={() => go("preview")}>
              <Icon name="eye" />
              What couples see
            </button>
          ) : null}
          {may("draft") && s.rooms.length ? (
            <button className="btn big" onClick={() => setRoom("new")}>
              <Icon name="plus" />
              Add a room
            </button>
          ) : null}
        </div>
      </header>
      {s.rooms.length ? null : (
        <div className="empty-big">
          <div className="empty-art" aria-hidden="true">
            <ExampleRoom />
          </div>
          <h2>No rooms yet</h2>
          <p>
            {may("draft")
              ? "Give a room its size, its doors and its windows. Tables are set out in it for you, and you change what you like."
              : "Rooms show here once someone on your team has added one."}
          </p>
          {may("draft") ? (
            <button className="btn primary" onClick={() => setRoom("new")}>
              Add your first room
            </button>
          ) : null}
        </div>
      )}
      {s.rooms.map((r) => {
        const chose = (l: Layout) => choseIt(s, l).length;
        const list = s.layouts
          .filter((l) => l.roomId === r.id && !l.only && (l.offered || may("draft")))
          .map(seen)
          .sort((x, y) => chose(y) - chose(x));
        const card = (l: Layout) => {
          const st = status(l);
          const n = chose(l);
          return (
            <button key={l.id} className="layout" onClick={() => go(`room-${l.id}`, `l:${l.id}`)}>
              <PlanDrawing room={may("draft") ? r : l.published!.room} plan={l.plan} thumb carry={`l:${l.id}`} />
              <span className="layout-text">
                <strong>{l.name}</strong>
                <span className="state" data-state={st.k}>
                  <i />
                  {st.t}
                </span>
                <span>
                  {plural(seatsIn(l.plan), "seat")}, {plural(l.plan.tables.length, "table")}
                </span>
                {l.published ? (
                  <em>{n ? `${plural(n, "couple")} to come chose this` : "Nobody has chosen it yet"}</em>
                ) : null}
              </span>
            </button>
          );
        };
        return (
          <section key={r.id} className="room-sec" aria-label={r.name}>
            <div className="sec-head">
              <div>
                <h2>{r.name}</h2>
                <span>
                  {r.w} by {r.h} metres
                </span>
              </div>
              {may("draft") ? (
                <div className="row">
                  <button className="btn" onClick={() => setRoom(r)}>
                    Edit room
                  </button>
                  <button className="btn" onClick={() => add(r.id)}>
                    <Icon name="plus" />
                    New layout
                  </button>
                </div>
              ) : null}
            </div>
            {list.length ? (
              <div className="layouts" data-n={Math.min(4, list.length)}>
                {card(list[0]!)}
                {list.length > 1 ? <div className="layouts-rest">{list.slice(1).map(card)}</div> : null}
              </div>
            ) : (
              <p className="empty">Nothing set out in {r.name} yet.</p>
            )}
          </section>
        );
      })}
      {room ? <RoomForm room={room === "new" ? undefined : room} onClose={() => setRoom(null)} onDone={add} /> : null}
    </div>
  );
}
