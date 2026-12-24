import { useState } from "react";
import { roleOf } from "@/lib/venue-console/types";
import { pair } from "./couple";
import { plain, short } from "./dates";
import { Dialog } from "./dialog";
import { giving, go, may, useStore, type State } from "./store";

export const NAV = [
  { id: "home", label: "Home" },
  { id: "couples", label: "Couples" },
  { id: "rooms", label: "Rooms" },
  { id: "seal", label: "Seal" },
  { id: "team", label: "Team" },
] as const;
export const pages = () => NAV.filter((n) => n.id !== "couples" || may("couples"));

type Hit = { kind: string; name: string; note: string; to: string };
const everything = (s: State): Hit[] => [
  ...(may("couples")
    ? s.couples.map((c) => ({
        kind: "Couple",
        name: pair(c),
        note: c.date ? short(c.date) : "",
        to: `couples-${c.id}`,
      }))
    : []),
  ...s.layouts
    .filter((l) => !l.only && (l.offered || may("draft")))
    .map((l) => ({
      kind: "Layout",
      name: may("draft") ? l.name : (l.published?.name ?? l.name),
      note: s.rooms.find((r) => r.id === l.roomId)?.name ?? "",
      to: `room-${l.id}`,
    })),
  ...s.people.map((p) => ({ kind: "Team", name: p.name, note: roleOf(p.role).label, to: `team-${p.id}` })),
  ...pages().map((n) => ({ kind: "Page", name: n.label, note: "", to: n.id })),
  ...(giving(s) ? [{ kind: "Page", name: "Give a plan", note: "", to: "give" }] : []),
];

export function Find({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const t = plain(q);
  const hits = everything(s)
    .filter((h) => (t ? plain(h.name).includes(t) : h.kind === "Page"))
    .slice(0, 8);
  const open = (h: Hit | undefined) => {
    if (!h) return;
    onClose();
    setTimeout(() => go(h.to));
  };
  return (
    <Dialog title="Find" onClose={onClose}>
      <div className="finder">
        <input
          id="fq"
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="hits"
          aria-activedescendant={hits.length ? `h${at}` : undefined}
          value={q}
          placeholder={s.couples.length ? "A couple, a layout, a person" : "A layout, a person, a page"}
          aria-label="Find"
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            const by = { ArrowDown: 1, ArrowUp: -1 }[e.key];
            if (by) setAt((at + by + hits.length) % Math.max(1, hits.length));
            else if (e.key === "Enter") open(hits[at]);
            else return;
            e.preventDefault();
          }}
        />
        <ul id="hits" role="listbox">
          {hits.map((h, i) => (
            <li
              key={h.to}
              id={`h${i}`}
              role="option"
              aria-selected={i === at}
              onPointerEnter={() => setAt(i)}
              onClick={() => open(h)}
            >
              <strong>{h.name}</strong>
              <span>{h.note}</span>
              <small>{h.kind}</small>
            </li>
          ))}
        </ul>
        {hits.length ? null : <p className="empty">Nothing by that name.</p>}
      </div>
    </Dialog>
  );
}
