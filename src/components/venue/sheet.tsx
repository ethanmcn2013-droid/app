import { numbered, seatsIn, size, type Plan, type Room } from "@/lib/venue-console/room";
import type { Couple } from "@/lib/venue-console/types";
import { pair } from "./couple";
import { plural, show } from "./dates";
import { TODAY, VENUE } from "./live";
import { PlanDrawing } from "./plan";
import { get } from "./store";

/** On paper only: whose room it is, the day, whether it is agreed, and what goes on each table. */
export function Sheet({
  name,
  room,
  plan,
  couple,
  status,
}: {
  name: string;
  room: Room;
  plan: Plan;
  couple?: Couple;
  status: string;
}) {
  const ns = numbered(plan.tables),
    seats = seatsIn(plan),
    by = couple && get().people.find((p) => p.id === couple.carer);
  const kinds = new Map<string, number>();
  for (const t of plan.tables) {
    const k = `${t.shape === "round" ? "round" : t.shape === "long" ? "long" : "top table"}, ${size(t).w.toFixed(1)} m`;
    kinds.set(k, (kinds.get(k) ?? 0) + 1);
  }
  return (
    <div className="sheet" aria-hidden="true">
      <header>
        <div>
          <h1>{couple ? pair(couple) : name}</h1>
          <p>
            {couple?.date
              ? `${show(couple.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}. `
              : ""}
            {VENUE}, {room.name}. {seats} chairs at {plural(plan.tables.length, "table")}
            {couple?.coming ? `, for ${couple.coming} guests` : ""}.
            {couple?.coming && couple.coming > seats ? (
              <strong> {plural(couple.coming - seats, "chair")} short.</strong>
            ) : null}
          </p>
          {by ? (
            <p>
              Looked after by {by.name}.{couple?.phone ? ` ${pair(couple)}: ${couple.phone}.` : ""}
            </p>
          ) : null}
        </div>
        <p className="stamp" data-ok={status === "Agreed" || undefined}>
          {status}
        </p>
      </header>
      <PlanDrawing room={room} plan={plan} />
      <p className="sheet-notes">
        <strong>To bring out</strong> {[...kinds].map(([k, n]) => `${n} ${k}`).join("; ")}; {seats} chairs.
      </p>
      {couple?.notes ? (
        <p className="sheet-notes">
          <strong>Notes</strong> {couple.notes}
        </p>
      ) : null}
      <ul>
        {[...plan.tables]
          .sort((a, b) => a.no - b.no)
          .map((t) => (
            <li key={t.id}>
              <strong>{t.name ?? `Table ${ns.get(t.id)}`}</strong>{" "}
              {t.shape === "round" ? "round" : t.shape === "long" ? "long" : "one side"}, {size(t).w.toFixed(1)} m,{" "}
              {t.seats} chairs
            </li>
          ))}
      </ul>
      <small>Printed {show(TODAY)}</small>
    </div>
  );
}
