"use client";
import { useMoneyView } from "./wedding-context";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { daysBetween, type PartnerId } from "@/lib/wedding/suite-demo";
import { possessive } from "@/lib/wedding/couple";
import {
  PaidTick, parseAmount, arrivedTotal, countWord, dayWords, dueList, focusSoon, inHand, isOwnMoney, monthLabel, owedList, paidLine, paidList, paidTotal, relativeDay, sameToAndAmount, totals,
  type Due, type MoneyData,
} from "./money-model";
import { PartnerAvatar } from "./suite-ui";
import ui from "./suite.module.css";
import m from "./money.module.css";

const sumDue = (list: readonly Due[]): number => list.reduce((total, d) => total + d.payment.amount, 0);
const toName = (d: Due): string => d.cost.supplier ?? d.cost.name;

/** A row just marked as paid stays where it is for this long, so nothing moves under a second click. */
const HOLD_MS = 4000;
/** After this long it moves to Paid whatever the pointer is doing, so "Mark as not paid" is never out of reach. */
const HOLD_MOST_MS = 8000;

/** Under Payments the money in hand only speaks up when it will not stretch. */
function ShortNote({ data, today }: { data: MoneyData; today: string }) {
  const { eur } = useMoneyView();
  const hand = inHand(eur, data, today);
  if (!hand || hand.covered) return null;
  return <p className={`${ui.note} ${ui.noteWarn} ${m.noteGap}`}><span>{hand.text}</span></p>;
}

function PayRow({
  due, today, fresh, held = false, onOpen, action,
}: {
  due: Due;
  today: string;
  fresh: boolean;
  /** Just paid and still in its old place among what is owed. */
  held?: boolean;
  onOpen: (costId: string) => void;
  action?: ReactNode;
}) {
  const { eur, partnerName } = useMoneyView();
  const { payment, cost } = due;
  const late = !payment.paid && payment.due < today;
  const rel = payment.paid ? null : relativeDay(today, payment.due);
  const who: PartnerId | null = payment.paid ? payment.recordedBy : cost.lookingAfter;
  return (
    <li className={m.pay} data-paid={payment.paid ? "true" : undefined} data-fresh={fresh ? "true" : undefined} data-held={held ? "true" : undefined} data-pay-row={payment.id}>
      <div className={m.payDate}>
        <span className={late ? m.late : undefined}>{dayWords(held ? payment.due : payment.paid ?? payment.due, today)}</span>
        {rel ? <span className={late ? `${m.payRel} ${m.late}` : m.payRel}>{rel}</span> : null}
      </div>
      <div className={m.payTo}>
        <button type="button" className={m.payName} data-money-focus={`payname:${payment.id}`} onClick={() => onOpen(cost.id)} aria-label={`${toName(due)}, open ${cost.name}`}>{toName(due)}</button>
        <p className={ui.rowSub}>{cost.supplier ? <>{cost.name}<span className={m.dot} aria-hidden="true">·</span></> : null}{cost.supplier ? payment.label.toLowerCase() : payment.label}</p>
      </div>
      <div className={m.payWho}>
        {who ? (
          payment.paid
            ? <>Recorded by {partnerName(who)}</>
            : <><PartnerAvatar partner={who} /><span className={ui.srOnly}>Who’s handling this: </span>{partnerName(who)}</>
        ) : null}
      </div>
      <span className={m.payAmount}>{eur(payment.amount)}</span>
      {action ? <div className={m.payAction}>{action}</div> : null}
    </li>
  );
}

export function PaymentsTab({
  data, today, review, onMarkPaid, onNotPaid, onOpen,
}: {
  data: MoneyData;
  today: string;
  /** A line for whoever is reviewing the design; never part of the product. */
  review: ReactNode;
  /** True when the payment was recorded; false when it was already paid. */
  onMarkPaid: (costId: string, paymentId: string) => boolean;
  /** Reverses a payment that is no longer the latest change. The Undo for the latest one is in the line at the foot. */
  onNotPaid: (costId: string, paymentId: string) => void;
  onOpen: (costId: string) => void;
}) {
  const { eur } = useMoneyView();
  /** Payments just marked as paid that have not moved to the Paid list yet. */
  const [held, setHeld] = useState<readonly string[]>([]);
  /** The payment that has just moved, so its row can settle into Paid. */
  const [fresh, setFresh] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const pointerInside = useRef(false);
  const marked = useRef(new Map<string, { ready: boolean; due: boolean; timer: number; last: number }>());

  /**
   * Move the rows whose time is up. For the first few seconds that waits for the pointer to leave the list and
   * focus to leave the row; after that the row moves anyway and focus goes with it.
   */
  const sweep = useCallback(() => {
    const done: string[] = [];
    let follow: string | null = null;
    for (const [id, entry] of marked.current) {
      if (!entry.ready) continue;
      const rowNode = box.current?.querySelector(`[data-pay-row="${id}"]`);
      const focused = Boolean(rowNode?.contains(document.activeElement));
      if (!entry.due && (pointerInside.current || focused)) continue;
      if (focused) follow = id;
      done.push(id);
    }
    if (!done.length) return;
    for (const id of done) { window.clearTimeout(marked.current.get(id)?.last); marked.current.delete(id); }
    setHeld((list) => list.filter((id) => !done.includes(id)));
    setFresh(done[done.length - 1] ?? null);
    if (follow) focusSoon(`unpay:${follow}`, `payname:${follow}`);
  }, []);

  useEffect(() => {
    const timers = marked.current;
    return () => { for (const entry of timers.values()) { window.clearTimeout(entry.timer); window.clearTimeout(entry.last); } };
  }, []);

  const mark = (d: Due) => {
    const id = d.payment.id;
    if (!onMarkPaid(d.cost.id, id)) return;
    const entry = {
      ready: false, due: false,
      timer: window.setTimeout(() => { entry.ready = true; sweep(); }, HOLD_MS),
      last: window.setTimeout(() => { entry.due = true; sweep(); }, HOLD_MOST_MS),
    };
    const before = marked.current.get(id);
    if (before) { window.clearTimeout(before.timer); window.clearTimeout(before.last); }
    marked.current.set(id, entry);
    setHeld((list) => (list.includes(id) ? list : [...list, id]));
    // Focus goes to the calm "Paid" in the same row, never to the page. A second Enter there does nothing.
    focusSoon(`pay:${id}`, `payname:${id}`);
  };

  const owed = owedList(data.costs);
  /** Two payments to the same supplier for the same amount are told apart by their dates, in the name and on the button. */
  const twins = sameToAndAmount(data.costs);
  const dated = (d: Due): string => (twins.has(d.payment.id) ? ` on ${dayWords(d.payment.due, today)}` : "");
  const what = (d: Due): string => `${eur(d.payment.amount)} to ${toName(d)}${dated(d)}`;
  /** Under Paid the row shows the day it was paid, so a twin's button carries the date it was for. It breaks only between its two halves. */
  const notPaidLabel = (d: Due, justPaid: boolean): ReactNode => (twins.has(d.payment.id) && !justPaid
    ? <><span>Mark {eur(d.payment.amount)}{dated(d)}</span> <span>as not paid</span></>
    : "Mark as not paid");
  /** "Mark as not paid", the same link on a row just paid and on every row under Paid. */
  const notPaid = (d: Due, justPaid = false) => (
    <button
      type="button"
      className={`${ui.linkBtn} ${m.notPaid}`}
      data-money-focus={`unpay:${d.payment.id}`}
      // On a row just paid this sits where Mark as paid was: the second click of a double click is not a decision.
      onClick={(event: MouseEvent) => { if (justPaid && event.detail > 1) return; onNotPaid(d.cost.id, d.payment.id); }}
      aria-label={`Mark ${what(d)} as not paid`}
    >
      {notPaidLabel(d, justPaid)}
    </button>
  );
  const isHeld = (d: Due): boolean => Boolean(d.payment.paid) && held.includes(d.payment.id);
  /** What is owed, with the rows just paid still in their places. */
  const shown = dueList(data.costs, held);
  const paid = paidList(data.costs).filter((d) => !isHeld(d));
  const t = totals(data);
  /** How far the paying has got. It changes in place, with a brief highlight, the moment a payment is marked here. */
  const progress = t.paid + t.bookedLeft > 0 ? paidLine(eur, data) : null;
  /** The line is lit only when it changes while it is on show, never just for opening the tab. */
  const progressText = progress?.text ?? null;
  const [seenProgress, setSeenProgress] = useState(progressText);
  const [lit, setLit] = useState(false);
  if (seenProgress !== progressText) { setSeenProgress(progressText); setLit(true); }
  const overdue = owed.filter((d) => d.payment.due < today);
  const soon = owed.filter((d) => daysBetween(today, d.payment.due) <= 30);
  const shownOverdue = shown.filter((d) => d.payment.due < today);
  const months = new Map<string, Due[]>();
  for (const d of shown) {
    if (d.payment.due < today) continue;
    const key = d.payment.due.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), d]);
  }
  const undated = data.costs.filter((c) => c.state === "booked" && c.payments.length === 0);
  /** Group totals count only what is still owed, so they agree with the headline at once. */
  const owedIn = (list: readonly Due[]): number => sumDue(list.filter((d) => !d.payment.paid));

  const row = (d: Due) => {
    const heldNow = isHeld(d);
    return (
      <PayRow
        key={`${d.payment.id}${heldNow ? ":paid" : ""}`}
        due={d}
        today={today}
        fresh={false}
        held={heldNow}
        onOpen={onOpen}
        action={
          heldNow ? (
            // Focus rests on the calm "Paid", where a second Enter does nothing; the way back is the very next Tab stop.
            <span className={m.paidJust}>
              <span className={`${m.paidMark} ${m.paidHere}`} tabIndex={-1} data-money-focus={`pay:${d.payment.id}`}>
                <PaidTick size={16} draw />Paid<span className={ui.srOnly}>: {what(d)}.</span>
              </span>
              {notPaid(d, true)}
            </span>
          ) : (
            <button type="button" className={`${ui.btn} ${ui.btnSmall} ${m.tap}`} data-money-focus={`pay:${d.payment.id}`} onClick={() => mark(d)} aria-label={`Mark ${what(d)} as paid`}>
              Mark as paid
            </button>
          )
        }
      />
    );
  };

  if (!shown.length && !paid.length) {
    return (
      <div className={m.empty}>
        <p className={m.emptyTitle}>No payment dates yet</p>
        <p className={m.quiet}>Once a cost is booked, add the dates its deposit and last payment are due and they line up here.</p>
      </div>
    );
  }

  return (
    <div
      ref={box}
      className={m.payments}
      onPointerEnter={() => { pointerInside.current = true; }}
      onPointerLeave={() => { pointerInside.current = false; sweep(); }}
      onBlur={() => { requestAnimationFrame(sweep); }}
    >
      {review}
      <div className={m.soon}>
        <div className={m.soonMain}>
          {soon.length ? (
            <>
              <h3 className={m.whoTitle}>{eur(sumDue(soon))} due in the next 30 days</h3>
              <p className={m.soonSub}>
                {soon.length === 1 ? "One payment" : `${countWord(soon.length)} payments`}, {overdue.length ? "starting with one that is late" : `${soon.length === 1 ? "" : "the first "}on ${dayWords(soon[0]!.payment.due, today)}`}
              </p>
            </>
          ) : owed.length ? (
            <>
              <h3 className={m.whoTitle}>Nothing due in the next 30 days</h3>
              <p className={m.soonSub}>The next is {eur(owed[0]!.payment.amount)} to {toName(owed[0]!)} on {dayWords(owed[0]!.payment.due, today)}</p>
            </>
          ) : (
            <>
              <h3 className={m.whoTitle}>Nothing left to pay</h3>
              <p className={m.soonSub}>Every payment with a date has been recorded.</p>
            </>
          )}
        </div>
        {progress ? <p className={m.paidLine} data-paid-line><span key={progress.text} className={lit ? m.paidLit : undefined}>{progress.text}</span></p> : null}
      </div>

      <ShortNote data={data} today={today} />

      {shown.length ? (
        <div className={m.payHead} aria-hidden="true">
          <span>Due</span><span>To</span><span>Who’s handling this</span><span>Amount</span><span />
        </div>
      ) : null}

      {shownOverdue.length ? (
        <section aria-label="Overdue">
          <div className={m.group}><h3 className={`${ui.groupLabel} ${m.groupName} ${m.late}`}>Overdue</h3>{owedIn(shownOverdue) ? <span className={m.groupTotal}>{eur(owedIn(shownOverdue))}</span> : <span className={`${m.groupTotal} ${m.paidMark}`}>All paid</span>}</div>
          <ul className={m.payList}>{shownOverdue.map(row)}</ul>
        </section>
      ) : null}

      {[...months.entries()].map(([key, list]) => (
        <section key={key} aria-label={monthLabel(`${key}-01`, today)}>
          <div className={m.group}><h3 className={`${ui.groupLabel} ${m.groupName}`}>{monthLabel(`${key}-01`, today)}</h3>{owedIn(list) ? <span className={m.groupTotal}>{eur(owedIn(list))}</span> : <span className={`${m.groupTotal} ${m.paidMark}`}>All paid</span>}</div>
          <ul className={m.payList}>{list.map(row)}</ul>
        </section>
      ))}

      {t.estimateCount || undated.length ? (
        <p className={`${ui.note} ${m.noteGap}`}>
          <span>
            {t.estimateCount === 1 ? `One estimate, ${eur(t.estimates)}, has no payment dates yet.` : null}
            {t.estimateCount > 1 ? `${countWord(t.estimateCount)} estimates, ${eur(t.estimates)} in all, have no payment dates yet.` : null}
            {undated.length ? ` ${undated.map((c) => c.name).join(" and ")} ${undated.length === 1 ? "is" : "are"} booked with no payment dates.` : null}
          </span>
        </p>
      ) : null}

      {paid.length ? (
        <section aria-label="Paid" className={m.paidSection}>
          <div className={m.group}><h3 className={`${ui.groupLabel} ${m.groupName}`}>Paid</h3><span className={m.groupTotal}>{eur(sumDue(paid))}</span></div>
          <ul className={m.payList}>
            {paid.map((d) => (
              <PayRow
                key={d.payment.id}
                due={d}
                today={today}
                fresh={d.payment.id === fresh}
                onOpen={onOpen}
                action={notPaid(d)}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** Adds who's paying: a name and what they promised. */
function AddSource({ onAdd }: { onAdd?: (name: string, promised: number) => void }) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  if (!onAdd) return null;
  const value = parseAmount(amount);
  const ready = name.trim().length > 0 && value > 0;
  return (
    <form className={m.addSource} onSubmit={(event) => { event.preventDefault(); if (!ready) return; onAdd(name.trim(), value); setName(""); setAmount(""); }}>
      <label className={ui.field}>Who
        <input className={ui.input} data-money-focus="add-source" value={name} onChange={(event) => setName(event.target.value)} placeholder="Aoife’s parents" autoComplete="off" />
      </label>
      <label className={ui.field}>Promised
        <input className={ui.input} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="2,000" autoComplete="off" />
      </label>
      <button type="submit" className={ui.btnPrimary} disabled={!ready}>Add</button>
    </form>
  );
}

export function WhoTab({
  data, today, onArrived, onOnePage, onAdd,
}: { data: MoneyData; today: string; onArrived: (sourceId: string) => void; onOnePage: () => void; onAdd?: (name: string, promised: number) => void }) {
  const { eur } = useMoneyView();
  const promised = data.sources.reduce((total, s) => total + s.promised, 0);
  const arrived = arrivedTotal(data);
  const hand = inHand(eur, data, today);

  if (!data.sources.length) {
    return (
      <div className={m.empty}>
        <p className={m.emptyTitle}>Nobody else is listed</p>
        <p className={m.quiet}>This tab is for money from savings, parents or anyone else helping. If you’re paying for everything yourselves, you can ignore it.</p>
        <AddSource onAdd={onAdd} />
      </div>
    );
  }

  const gap = data.budget === null ? 0 : data.budget - promised;
  return (
    <div className={m.who}>
      {/* The header already says whether it covers what is due; here, once, is how the figure is reached. */}
      <div className={m.whoTop}>
        {hand ? (
          <div className={m.whoHand} tabIndex={-1} data-money-focus="in-hand" data-in-hand="who">
            <h3 className={m.whoTitle}>{eur(Math.max(0, hand.amount))} in the account</h3>
            <p className={m.whoSub}>{eur(arrived)} has come in and {eur(paidTotal(data))} has been paid out.</p>
          </div>
        ) : null}
        <button type="button" className={`${ui.btn} ${m.tap} ${m.onePageBtn}`} data-money-focus="one-page" onClick={onOnePage}>A page for whoever is helping</button>
      </div>
      <table className={m.table}>
        <caption className={ui.srOnly}>Where the money is coming from</caption>
        <thead>
          <tr><th scope="col">From</th><th scope="col" className={m.num}>Promised</th><th scope="col" className={m.num}>Arrived</th></tr>
        </thead>
        <tbody>
          {data.sources.map((s) => {
            const rest = s.promised - s.arrived;
            return (
              <tr key={s.id}>
                <th scope="row">
                  {s.name}
                  {s.covers ? <span className={m.cellSub}>Paying for {lowerFirst(s.covers)}</span> : null}
                </th>
                <td className={m.num}>
                  {eur(s.promised)}
                  {isOwnMoney(s) ? <span className={m.cellSub}>Set aside</span> : null}
                </td>
                <td className={m.num}>
                  {eur(s.arrived)}
                  {rest > 0 ? <span className={m.cellSub}>{eur(rest)} {s.arrives ? `due ${dayWords(s.arrives, today)}` : "still to come"}</span> : null}
                  {rest > 0 ? (
                    <button type="button" className={`${ui.btn} ${ui.btnSmall} ${m.tap} ${m.arriveBtn}`} data-money-focus={`arrive:${s.id}`} onClick={() => onArrived(s.id)} aria-label={`Mark ${possessive(s.name)} ${eur(rest)} as arrived`}>
                      Mark as arrived
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr><th scope="row">Total</th><td className={m.num}>{eur(promised)}</td><td className={m.num}>{eur(arrived)}</td></tr>
        </tfoot>
      </table>
      <p className={m.tableAbout}>Arrived means the money is in your account.</p>
      <AddSource onAdd={onAdd} />

      {gap > 0 ? <p className={`${ui.note} ${m.noteGap}`}><span>What’s promised is <strong>{eur(gap)} less</strong> than your budget of {eur(data.budget ?? 0)}.</span></p> : null}
      {gap < 0 ? <p className={`${ui.note} ${m.noteGap}`}><span>What’s promised is {eur(-gap)} more than your budget of {eur(data.budget ?? 0)}.</span></p> : null}
      <ShortNote data={data} today={today} />

      <p className={`${m.quiet} ${m.noteGap} ${m.inset}`}>Paying for everything yourselves? You can ignore this tab.</p>
    </div>
  );
}
