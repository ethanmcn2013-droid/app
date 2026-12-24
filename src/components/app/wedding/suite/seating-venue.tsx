"use client";

import { useState } from "react";
import type { CoupleVenue, VenueRoomChoice } from "@/server/venue-console/couple";
import { answerVenueRoomAction, chooseVenueRoomAction, sendFinalNumberAction } from "@/server/actions/wedding-venue";
import { chairs, ITEM_LABEL, size } from "@/lib/venue-console/room";
import { roomToSeating } from "@/lib/venue-console/to-seating";
import type { SavedPlan } from "@/lib/wedding/seating";
import { longDate } from "@/lib/wedding/suite-demo";
import { SuiteDialog, useUndo } from "./suite-ui";
import ui from "./suite.module.css";
import s from "./seating-venue.module.css";

/**
 * What the couple's venue has set out for them, on their own Seating page.
 *
 * One line under the headline, saying the one thing worth doing: answer a
 * changed room, send the number they were asked for, or choose a room. Once
 * all of that is done it is a quiet record. The venue hears back only what a
 * button here says it will.
 */
type Open = "rooms" | "change" | "number" | null;
type SeatPlan = Pick<SavedPlan, "tables" | "at">;
const people = (n: number) => (n === 1 ? "1 person" : `${n} people`);

export function VenueRoom({ venue, onVenue: setVenue, projectId, plan, dinner, sayAs = "line", onPlan }: {
  venue: CoupleVenue; onVenue: (next: (was: CoupleVenue) => CoupleVenue) => void; projectId: string; plan: SeatPlan;
  /** Everyone coming to dinner so far, the couple included. */
  dinner: number;
  /** On the first visit there is no plan yet, so it is an offer and not a line. */
  sayAs?: "line" | "offer";
  onPlan: (plan: SeatPlan) => void;
}) {
  const [open, setOpen] = useState<Open>(null);
  const [pick, setPick] = useState<string>(venue.chosen?.id ?? venue.choices[0]?.id ?? "");
  const [n, setN] = useState(String(venue.sent?.n ?? Math.max(1, dinner)));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const done = useUndo();
  const name = venue.venue;
  const picked = venue.choices.find((c) => c.id === pick) ?? venue.choices[0] ?? null;
  const show = (what: Open) => { setProblem(""); setOpen(what); };

  const send = async <T,>(call: () => Promise<{ ok: true; value: T } | { ok: false; message: string }>, then: (value: T) => void) => {
    if (busy) return;
    setBusy(true); setProblem("");
    const said = await call().catch(() => ({ ok: false as const, message: "That didn’t go through. Try again." }));
    setBusy(false);
    if (said.ok) { setOpen(null); then(said.value); } else setProblem(said.message);
  };
  const lay = (room: VenueRoomChoice) => {
    const before = plan, next = roomToSeating(room, plan);
    onPlan(next.plan);
    const again = next.left.length ? ` ${people(next.left.length)} went back to Still to seat.` : "";
    done(`Your tables are set out as ${room.name}`, before.tables.length ? () => onPlan(before) : undefined, before.tables.length ? `${name} can see you chose it.${again} Undo puts your tables back; ${name} keeps your choice until you make another.` : `${name} can see you chose it.`, 12000);
  };
  const choose = (room: VenueRoomChoice) => send(() => chooseVenueRoomAction(projectId, { id: room.id, version: room.version }), (value) => { setVenue((v) => ({ ...v, chosen: value, changed: null })); lay(value); });
  const answer = (yes: boolean, room: VenueRoomChoice) => send(() => answerVenueRoomAction(projectId, yes, { id: room.id, version: room.version }), (value) => {
    setVenue((v) => ({ ...v, changed: null, ...(value === "kept" ? {} : { chosen: value }) }));
    if (value === "kept") done("You kept the room you had", undefined, `${name} can see your answer.`); else lay(value);
  });
  const number = Number(n), right = Number.isInteger(number) && number >= 1 && number <= 2000;
  const sendNumber = () => send(() => sendFinalNumberAction(projectId, number), (value) => { setVenue((v) => ({ ...v, sent: value, asked: null })); done(`${name} has your final number, ${value.n}`, undefined, "If it changes, send it again."); });

  const next: { say: string; do: string; open: Open } | null = venue.changed ? { say: `${name} has changed your room.`, do: "See the change", open: "change" }
    : venue.asked ? { say: `${name} is asking for your final number.`, do: "Send it", open: "number" }
    : !venue.chosen && venue.choices.length ? { say: `${name} has ${venue.choices.length === 1 ? "a room" : `${venue.choices.length} rooms`} set out for you to choose from.`, do: venue.choices.length === 1 ? "See it" : "See them", open: "rooms" } : null;
  if (sayAs === "offer" && !venue.choices.length && !venue.changed) return null;
  /** A room made for them alone is not among the choices, so there is nothing here to open it with. */
  const others = venue.choices.filter((c) => c.id !== venue.chosen?.id).length;

  const seated = (room: VenueRoomChoice) => {
    const { kept, left } = roomToSeating(room, plan);
    return !kept && !left.length ? null : left.length ? `${people(kept)} keep${kept === 1 ? "s" : ""} their table. ${people(left.length)} go${left.length === 1 ? "es" : ""} back to Still to seat.` : "Everyone you have seated keeps their table.";
  };
  const room = open === "change" ? venue.changed : picked;
  return (
    <>
      <div className={s.line} data-next={Boolean(next)} data-as={sayAs}>
        {next ? <p><strong>{next.say}</strong> <button type="button" className={ui.linkBtn} onClick={() => show(next.open)}>{next.do}</button></p> : null}
        {!next || venue.chosen || venue.sent ? (
          <p className={s.quiet}>
            {venue.chosen ? <span>Your room is {venue.chosen.name}. {venue.choices.length && !venue.changed ? <button type="button" className={ui.linkBtn} onClick={() => show("rooms")}>{others ? "See the others" : "See it"}</button> : null}</span> : null}
            {venue.sent ? <span>You sent {venue.sent.n} on {longDate(venue.sent.on)}. <button type="button" className={ui.linkBtn} onClick={() => show("number")}>Change it</button></span>
              : !venue.asked && sayAs === "line" ? <button type="button" className={ui.linkBtn} onClick={() => show("number")}>Send {name} your final number</button> : null}
          </p>
        ) : null}
      </div>

      <SuiteDialog open={open === "rooms" && Boolean(picked)} onClose={() => setOpen(null)} width={880} title={`Your room at ${name}`} sub="Choose one and your tables are set out the same way. You can still move and change them."
        footer={picked ? <div className={s.foot}><button type="button" className={ui.btnPrimary} disabled={busy} onClick={() => void choose(picked)}>{busy ? "Setting your tables" : `Use ${picked.name}`}</button><p role="status" className={problem ? s.bad : s.quiet}>{problem || seated(picked) || `${name} will see which one you chose.`}</p></div> : null}>
        {picked ? (
          <div className={s.rooms}>
            <ul className={s.choices}>
              {venue.choices.map((c) => (
                <li key={c.id}><button type="button" aria-pressed={c.id === picked.id} onClick={() => setPick(c.id)}>
                  <strong>{c.name}</strong><span>{c.room.name} · {seats(c)} places</span>
                </button></li>
              ))}
            </ul>
            <div><RoomDrawing room={picked} />{picked.note ? <p className={s.note}>{picked.note}</p> : null}</div>
          </div>
        ) : null}
      </SuiteDialog>

      <SuiteDialog open={open === "change" && Boolean(venue.changed)} onClose={() => setOpen(null)} width={880} title={`${name} has changed your room`} sub="Say yes to the new one, or keep the one you have."
        footer={venue.changed ? <div className={s.foot}><button type="button" className={ui.btnPrimary} disabled={busy} onClick={() => void answer(true, venue.changed!)}>Use the new room</button><button type="button" className={ui.btn} disabled={busy} onClick={() => void answer(false, venue.changed!)}>Keep mine</button><p role="status" className={problem ? s.bad : s.quiet}>{problem || seated(venue.changed)}</p></div> : null}>
        {room && open === "change" ? (
          <div className={s.pair} data-two={Boolean(venue.chosen)}>
            {venue.chosen ? <figure><RoomDrawing room={venue.chosen} /><figcaption>Now: {seats(venue.chosen)} places</figcaption></figure> : null}
            <figure><RoomDrawing room={room} /><figcaption>New: {seats(room)} places</figcaption></figure>
          </div>
        ) : null}
      </SuiteDialog>

      <SuiteDialog open={open === "number"} onClose={() => setOpen(null)} width={480} title={`Your final number for ${name}`} sub="Everyone at dinner, the two of you included."
        footer={<div className={s.foot}><button type="button" className={ui.btnPrimary} disabled={busy || !right} onClick={() => void sendNumber()}>{right ? `Send ${number} to ${name}` : `Send to ${name}`}</button><p role="status" className={problem ? s.bad : s.quiet}>{problem}</p></div>}>
        <form onSubmit={(e) => { e.preventDefault(); if (right) void sendNumber(); }}>
          <label className={s.number}>Final number<input className={ui.input} inputMode="numeric" value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 4))} /></label>
          <p className={s.note}>Your list says {dinner} so far. {name} sees this number and nothing else from your list: no names, no meals, no table plan.</p>
        </form>
      </SuiteDialog>
    </>
  );
}

const seats = (c: VenueRoomChoice) => c.plan.tables.reduce((sum, t) => sum + t.seats, 0);

/** The venue's room, to scale: walls, doors and windows, what stands in it, and every chair. */
function RoomDrawing({ room: c }: { room: VenueRoomChoice }) {
  const { room, plan } = c, pad = 0.6;
  return (
    <svg className={s.drawing} viewBox={`${-pad} ${-pad} ${room.w + pad * 2} ${room.h + pad * 2}`} role="img" aria-label={`${c.name} in ${room.name}: ${plan.tables.length} tables, ${seats(c)} places`}>
      <rect className={s.floor} width={room.w} height={room.h} rx={0.12} />
      {room.fixtures.map((f, i) => {
        const side = f.wall === "e" || f.wall === "w";
        if (f.kind === "pillar") return <circle key={i} className={s.solid} cx={f.x} cy={f.y} r={f.w / 2} />;
        return <rect key={i} className={f.kind === "door" ? s.gap : f.kind === "fire" ? s.solid : s.window} x={f.x - (side ? 0.12 : f.w / 2)} y={f.y - (side ? f.w / 2 : 0.12)} width={side ? 0.24 : f.w} height={side ? f.w : 0.24} />;
      })}
      {plan.items.map((i) => <g key={i.id}><rect className={s.item} x={i.x - i.w / 2} y={i.y - i.h / 2} width={i.w} height={i.h} rx={0.15} />{i.w >= 2 && i.h >= 0.7 ? <text className={s.itemName} x={i.x} y={i.y} fontSize={0.5}>{ITEM_LABEL[i.kind]}</text> : null}</g>)}
      {plan.tables.map((t) => {
        const b = size(t);
        return (
          <g key={t.id} transform={`translate(${t.x} ${t.y}) rotate(${t.rot})`}>
            {chairs(t).map((p, i) => <circle key={i} className={s.chair} cx={p.x} cy={p.y} r={0.17} />)}
            {t.shape === "round" ? <circle className={s.cloth} r={b.w / 2} /> : <rect className={s.cloth} x={-b.w / 2} y={-b.h / 2} width={b.w} height={b.h} rx={0.1} />}
            {t.no > 0 ? <text className={s.no} fontSize={0.62} transform={`rotate(${-t.rot})`}>{t.no}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}
