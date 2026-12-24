import { useState } from "react";
import { recordLine } from "@/lib/venue-console/record";
import { differences, seatsIn, type Plan, type Room, type Tight } from "@/lib/venue-console/room";
import type { Layout } from "@/lib/venue-console/types";
import { pair } from "./couple";
import { between, plain, plural, short } from "./dates";
import { Dialog } from "./dialog";
import { choseIt, snapshot } from "./layouts";
import { TODAY, VENUE } from "./live";
import { PlanDrawing } from "./plan";
import { act, go, may, useStore } from "./store";
import { troubles } from "./tight";
import { Icon, Switch } from "./ui";
import { isKept, revisionOf } from "./wire";

export function Publish({
  layout,
  room,
  plan,
  tight,
  onClose,
}: {
  layout: Layout;
  room: Room;
  plan: Plan;
  tight: Tight[];
  onClose: () => void;
}) {
  const s = useStore();
  const was = layout.published;
  const v = (was?.version ?? 0) + 1;
  const diff = was
    ? differences(was.plan, layout.plan)
    : {
        says: [`${plural(layout.plan.tables.length, "table")}, ${seatsIn(layout.plan)} seats`],
        ids: new Set<string>(),
      };
  const facts = was
    ? [
        JSON.stringify(was.room) !== JSON.stringify(room) && `${room.name} itself has changed`,
        ...diff.says,
        seatsIn(was.plan) !== seatsIn(layout.plan) && `${seatsIn(was.plan)} seats become ${seatsIn(layout.plan)}`,
        was.name !== layout.name && `Now called ${layout.name}`,
        was.note !== layout.note && "The line about it",
      ].filter(Boolean)
    : diff.says;
  const chose = choseIt(s, layout);
  // These four are the server's rules too: a room of their own, no date yet, marrying within the week, and the rest.
  const apart = chose.filter((c) => s.layouts.some((l) => l.only === c.id && isKept(l.id)));
  const undated = chose.filter((c) => !apart.includes(c) && !c.date);
  const soon = chose.filter((c) => !apart.includes(c) && c.date && between(TODAY, c.date!) <= 7);
  const using = chose
    .filter((c) => ![...apart, ...undated, ...soon].includes(c))
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const [tell, setTell] = useState(true);
  const unnamed = /^(New|Untitled) layout$| copy$/.test(layout.name);
  const others = s.layouts
    .filter((l) => l.id !== layout.id && l.offered && l.roomId === layout.roomId)
    .map((l) => plain(l.published?.name ?? l.name));
  const [asks] = useState(unnamed || others.includes(plain(layout.name)));
  const [name, setName] = useState(unnamed ? "" : layout.name);
  const names = may("couples");
  const taken = others.includes(plain(name));
  const wrong = troubles(tight, plan);
  const send = () => {
    const as = name.trim();
    const asked = tell ? using.map((c) => c.id) : [];
    act(
      (x) => ({
        layouts: x.layouts.map((l) => {
          if (l.id !== layout.id) return l;
          const snap = snapshot({ ...l, name: as }, room);
          return {
            ...l,
            name: as,
            published: snap,
            versions: [...l.versions, snap],
            offered: true,
            asked: undefined,
          };
        }),
        couples: x.couples.map((c) =>
          asked.includes(c.id) ? { ...c, offer: { id: layout.id, version: v, on: TODAY } } : c,
        ),
      }),
      recordLine("layout_published", { name: as, version: v }, null),
      asked.length
        ? `${as} is going to your couples. ${plural(asked.length, "couple")} will be asked to move to it in Seating.`
        : s.couples.length
          ? `${as} is going to your couples.`
          : `${as} will be there for your couples.`,
      () => ({
        do: "layout_publish",
        id: layout.id,
        name: as,
        tell: asked.length > 0,
        revision: revisionOf(layout.id) ?? 0,
      }),
    );
    onClose();
    go("rooms", `l:${layout.id}`);
  };
  return (
    <Dialog title={`Publish ${layout.name}`} wide onClose={onClose}>
      <div className="dialog-body">
        {asks ? (
          <label>
            What will couples know it as?
            <input
              id="pn"
              data-autofocus
              maxLength={32}
              value={name}
              placeholder="Rounds of ten"
              aria-invalid={taken}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        ) : null}
        {asks && name.length >= 32 ? <p className="fine">That is as long as a name can be.</p> : null}
        {asks && taken ? (
          <p className="err">
            You already offer {name.trim()} in {room.name}. Couples would see two the same.
          </p>
        ) : null}
        <div className="pub" data-was={!!was}>
          {was ? (
            <figure>
              <PlanDrawing room={was.room} plan={was.plan} thumb />
              <figcaption>Now, version {was.version}</figcaption>
            </figure>
          ) : null}
          <figure>
            <PlanDrawing room={room} plan={layout.plan} thumb selected={was ? diff.ids : undefined} />
            <figcaption>Version {v}</figcaption>
          </figure>
        </div>
        <ul className="pub-facts">
          {(facts.length ? facts : ["Nothing has changed"]).map((f) => (
            <li key={String(f)}>{f}</li>
          ))}
        </ul>
        {using.length ? (
          <Switch
            on={tell}
            onChange={setTell}
            label={`Ask the ${plural(using.length, "couple")} who chose it to move to this one`}
            note={`${names ? `${pair(using[0]!)} are first, on ${short(using[0]!.date!)}. ` : ""}Theirs stays as it is until they say yes.`}
          />
        ) : (
          <p className="muted">Every couple with a plan from {VENUE} will see it in Seating.</p>
        )}
        {soon.length ? (
          <p className="note">
            <Icon name="rooms" />
            {names ? soon.map(pair).join(" and ") : plural(soon.length, "couple")}{" "}
            {names || soon.length > 1 ? "marry" : "marries"} within a week, so{" "}
            {names || soon.length > 1 ? "they keep" : "it keeps"} the room as it is.
          </p>
        ) : null}
        {undated.length ? (
          <p className="note">
            <Icon name="rooms" />
            {names ? undated.slice(0, 2).map(pair).join(" and ") : plural(undated.length, "couple")}
            {names && undated.length > 2 ? ` and ${undated.length - 2} more` : ""}{" "}
            {undated.length === 1 && !names ? "has" : "have"} no date yet, so they keep the room as it is.
          </p>
        ) : null}
        {apart.length ? (
          <p className="note">
            <Icon name="rooms" />
            {names ? apart.slice(0, 2).map(pair).join(" and ") : plural(apart.length, "couple")}
            {names && apart.length > 2 ? ` and ${apart.length - 2} more` : ""}{" "}
            {apart.length === 1 && !names ? "has" : "have"} a room of their own, so they are left out.
          </p>
        ) : null}
        {tight.length ? (
          <p className="note">
            <Icon name="alert" />
            {wrong.slice(0, 3).join(" ")}
            {wrong.length > 3 ? ` And ${wrong.length - 3} more.` : ""} You can still publish.
          </p>
        ) : null}
        <div className="row end">
          <button className="btn" onClick={onClose}>
            Not yet
          </button>
          <button
            className="btn primary"
            data-autofocus={!asks || undefined}
            disabled={!name.trim() || taken}
            onClick={send}
          >
            Publish to couples
          </button>
        </div>
      </div>
    </Dialog>
  );
}
