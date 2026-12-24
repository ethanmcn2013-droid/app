import { useEffect, useRef, useState } from "react";
import { between, plus, show, TODAY, VENUE, weekday, type Couple } from "./data";
import { pair, theirs } from "./home";
import { PlanDrawing } from "./plan";
import { seatsIn, uid } from "./room";
import { act, go, hush, say, set, useStore } from "./store";
import { Icon } from "./ui";

/** A number can be asked for once a couple is planning and until the day itself. */
export const askable = (c: Couple) => c.state === "started" && !!c.date && c.date >= TODAY && !c.coming;
/** A week before the wedding, or the day after we ask if that has gone. Never later than the day. */
export const dueBy = (c: Couple) => { const week = plus(c.date!, -7), next = plus(c.asked ?? TODAY, 1); const d = week > next ? week : next; return d > c.date! ? c.date! : d; };
export const onDay = (d: string) => `${weekday(d)} ${show(d, { day: "numeric", month: "long" })}`;
export const askFor = (list: Couple[]) => {
  const ids = new Set(list.map((c) => c.id)); const one = list.length === 1 ? list[0]! : null;
  act((x) => ({ couples: x.couples.map((y) => (ids.has(y.id) ? { ...y, asked: TODAY } : y)) }), one ? `asked for a final number|${one.id}|from` : `asked ${list.length} couples for their final number`, one ? `The question is on its way to ${pair(one)}, to answer by ${onDay(dueBy(one))}.` : `The question is on its way to ${list.length} couples.`);
};
const chairsOf = (n: number) => `${n} ${n === 1 ? "chair" : "chairs"}`;

/** What a couple sees when their venue needs the final number. One number leaves this page, and nothing else. */
export function Count({ id }: { id: string }) {
  const s = useStore(); const c = s.couples.find((x) => x.id === id); const t = c && theirs(s, c); const seats = t ? seatsIn(t.snap.plan) : 0;
  // A sample guest list. A venue looking at this page must never be shown the couple's own.
  const [list] = useState(() => ({ yes: c?.coming ?? Math.round((seats || 120) * 0.93), open: 4 }));
  const [n, setN] = useState(list.yes); const [sent, setSent] = useState(!!c?.sent && c.sent.n === c.coming); const box = useRef<HTMLInputElement>(null);
  // The guests take their chairs once, when the page opens. Any press seats everybody.
  const [full, setFull] = useState(() => (document.documentElement.classList.contains("anim") ? 0 : 1));
  useEffect(() => { if (full) return; let f = 0; const from = performance.now() + 240; const end = () => { cancelAnimationFrame(f); setFull(1); off(); }; const off = () => { removeEventListener("pointerdown", end, true); removeEventListener("keydown", end, true); };
    const step = (now: number) => { const p = Math.min(1, Math.max(0, (now - from) / 900)); if (p >= 1) { end(); return; } setFull(1 - (1 - p) ** 3 || 0); f = requestAnimationFrame(step); }; f = requestAnimationFrame(step); addEventListener("pointerdown", end, true); addEventListener("keydown", end, true); return () => { cancelAnimationFrame(f); off(); }; }, []);
  if (!c || !c.date || between(TODAY, c.date) < 0 || c.state !== "started") return <div className="couple"><div className="empty-big"><h2>There is no number to send</h2><button className="btn" onClick={() => go(c ? `couples-${c.id}` : "couples")}>Back to your console</button></div></div>;
  const over = t ? n - seats : 0; const good = n >= 1 && n <= 600; const step = (by: number) => setN((v) => Math.max(1, Math.min(600, v + by)));
  const send = () => { if (!good) return; hush(); set((x) => ({ couples: x.couples.map((y) => (y.id === c.id ? { ...y, coming: n, asked: undefined, sent: { n, on: TODAY, was: y.sent && y.sent.n !== n ? y.sent.n : y.sent?.was } } : y)), log: [{ id: uid(), who: `couple:${c.id}`, what: `sent their final number, ${n}`, on: TODAY }, ...x.log] })); setSent(true); setTimeout(() => document.getElementById("counted")?.focus()); };
  return <div className="couple">
    <div className="couple-note"><Icon name="eye" /><b className="phone">{sent ? "Sent. It is in your console now." : `What ${pair(c)} see, with a sample guest list.`}</b><span>{sent ? "Sent. It is in your console now." : `This is what ${pair(c)} see. The guest list is a sample: you never see theirs. In this demo you can send the number for them.`}</span><button className="btn" onClick={() => { go(`couples-${c.id}`, t ? `c:${c.id}` : undefined); if (sent) say(`${pair(c)} sent their final number, ${c.coming}.`); }}>{sent ? "See it in your console" : `Back to ${pair(c)}`}</button></div>
    <div className="couple-main count">
      <form noValidate onSubmit={(e) => { e.preventDefault(); if (!sent) send(); }}>
        <header><h1 id="counted" tabIndex={-1}>{sent ? `${VENUE} has your number` : "How many are coming?"}</h1><p className="lead">{sent ? "If it changes, send a new one any time before the day." : c.asked ? `${VENUE} needs one number by ${onDay(dueBy(c))} to set your room.` : `${VENUE} needs one number to set your room.`}</p></header>
        <div className="stepper" data-sent={sent || undefined}>
          <button type="button" className="btn" aria-label="One fewer" disabled={sent || n <= 1} onClick={() => step(-1)}><Icon name="minus" /></button>
          <input ref={box} id="cn" type="number" inputMode="numeric" min={1} max={600} aria-label="How many are coming" readOnly={sent} value={n || ""} onKeyDown={(e) => { if (/^[-+e.,]$/i.test(e.key)) e.preventDefault(); }} onChange={(e) => setN(Math.min(999, Math.max(0, Math.floor(+e.target.value) || 0)))} />
          <button type="button" className="btn" aria-label="One more" disabled={sent || n >= 600} onClick={() => step(1)}><Icon name="plus" /></button>
        </div>
        {!good ? <p className="err" role="alert">{n ? "That is more than 600. Check the number." : "Put in how many are coming."}</p> : t ? <p className="state" data-state={over > 0 ? "changed" : "started"} role="status"><i />{over > 0 ? `${over} more than your room seats` : over === 0 ? "Every chair is taken" : `Everyone sits, with ${chairsOf(-over)} to spare`}</p> : null}
        {sent ? (over > 0 ? <p className="count-list">{VENUE} can see that too. If they change your room, you say yes before anything moves.</p> : null) : <p className="count-list">Count everyone who needs a chair, the two of you as well. Your guest list has {list.yes} coming and {list.open} still to answer.{n !== list.yes ? <> <button type="button" className="link" onClick={() => setN(list.yes)}>Use {list.yes}</button></> : null}</p>}
        <div className="count-end">{sent ? <button key="change" type="button" className="btn big" onClick={() => { setSent(false); setTimeout(() => box.current?.select()); }}>Change it</button> : <button key="send" className="btn primary big" disabled={!good}>Send {good ? n : "it"} to {VENUE}</button>}
          <p className="fine">Only this number {sent ? "was" : "is"} sent. Names, answers and everything else on your list stay with you.</p></div>
      </form>
      <div className="couple-room">{t ? <PlanDrawing room={t.room} plan={t.snap.plan} guests={Math.round(n * full)} carry={`c:${c.id}`} label={`${t.room.name}, ${Math.min(n, seats)} of ${seats} chairs taken`} /> : <p className="empty">You have not chosen a room yet. {VENUE} can still use the number.</p>}</div>
    </div>
  </div>;
}
