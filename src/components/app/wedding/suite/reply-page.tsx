"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import { coupleTitle, coupleWords } from "@/lib/wedding/couple";
import { MEAL_LABEL, MEAL_VALUES, type Meal } from "@/lib/wedding/guests";
import { draftsFrom, mergeDrafts, replyDateLine, type ReplyDraft, type ReplyGuest, type ReplyPageData, type ReplyResult, type ReplySubmission } from "@/lib/wedding/reply";
import m4 from "./m4-frame.module.css";
import styles from "./reply.module.css";

/**
 * The guest reply page (19 Dec 2026). One component for the real page on a
 * household's link and for the couple's "What guests see" preview, so the
 * two can't drift. It is drawn in the Timeline page's frame (Master 4): the
 * same header, type, buttons and foot, because the couple's guests meet both.
 *
 * It renders only what `ReplyPageData` holds: that household's own people
 * and the day. Nothing else reaches the browser.
 */

const longDate = (iso: string) => new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`)).replace(" ", "\u00a0");

function listNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? "all of you";
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

function nameOf(guest: ReplyGuest): string {
  const full = [guest.firstName, guest.lastName].filter(Boolean).join(" ");
  if (full) return full;
  return guest.guestOf ? `Guest of ${guest.guestOf}` : "Your guest";
}

export function ReplyPage({ data: opened, mode, onSend, onClose }: Readonly<{
  data: ReplyPageData;
  mode: "live" | "preview";
  onSend: (submission: ReplySubmission) => Promise<ReplyResult>;
  onClose?: () => void;
}>) {
  const formId = useId();
  // What is saved, as far as this page knows: what it opened with, then the latest after a send.
  const [data, setData] = useState(opened);
  const [answers, setAnswers] = useState<Readonly<Record<string, ReplyDraft>>>(() => draftsFrom(opened));
  const [note, setNote] = useState(data.household.note ?? "");
  const [phase, setPhase] = useState<"form" | "sending" | "sent">("form");
  const [problem, setProblem] = useState<string | null>(null);
  const thanksRef = useRef<HTMLHeadingElement>(null);
  // Read as it is now, not as it was on opening: rename the wedding and the couple's own preview follows.
  const { names } = opened.couple;
  const couple = coupleWords(opened.couple);
  const when = replyDateLine(data.date);
  const where = [data.venue, data.place].filter(Boolean).join(", ");
  const evening = data.household.invitedTo === "evening";
  const time = evening ? (data.eveningTime ? `Evening party from ${data.eveningTime}` : null) : (data.ceremonyTime ? `Ceremony at ${data.ceremonyTime}` : null);
  const answered = data.guests.every((g) => answers[g.id]!.rsvp !== "awaiting");
  const mealsShown = data.mealsOn && !evening;
  const set = (id: string, patch: Partial<ReplyDraft>) => { setProblem(null); setAnswers((all) => ({ ...all, [id]: { ...all[id]!, ...patch } })); };

  const send = async () => {
    if (!answered || phase === "sending") return;
    setPhase("sending");
    const result = await onSend({
      answers: data.guests.map((g) => {
        const a = answers[g.id]!;
        return {
          guestId: g.id,
          rsvp: a.rsvp as "attending" | "not_attending",
          ...(mealsShown ? { meal: a.meal } : {}),
          dietary: a.dietary.trim() || null,
          ...(!g.firstName && a.name.trim() ? { name: a.name.trim() } : {}),
          seen: { rsvp: g.rsvp, meal: g.meal, dietary: g.dietary },
        };
      }),
      note: note.trim() || null,
      seenNote: data.household.note,
    }).catch((): ReplyResult => ({ ok: false, reason: "unavailable", message: "That didn’t send. Check your connection and try again." }));
    if (result.ok) {
      // What was just sent is now what is saved, so "Change my answer" starts from it.
      setData((was) => ({
        ...was,
        household: { ...was.household, note: note.trim() || null, replied: true },
        guests: was.guests.map((g) => {
          const a = answers[g.id]!;
          const [first, ...rest] = g.firstName ? [] : a.name.trim().split(/\s+/);
          return { ...g, ...(first ? { firstName: first, lastName: rest.join(" ") || null } : {}), rsvp: a.rsvp, ...(a.rsvp === "attending" ? { meal: a.meal, dietary: a.dietary.trim() || null } : {}) };
        }),
      }));
      setPhase("sent");
      requestAnimationFrame(() => thanksRef.current?.focus());
    } else {
      if (result.reason === "changed") {
        const merged = mergeDrafts(data, result.latest, answers, note);
        setData(result.latest);
        setAnswers(merged.drafts);
        setNote(merged.note);
      }
      setPhase("form");
      setProblem(result.message);
    }
  };

  const firstNames = data.guests.map((g) => g.firstName ?? answers[g.id]!.name.split(/\s+/)[0]).filter((n): n is string => Boolean(n));
  const anyoneComing = data.guests.some((g) => answers[g.id]!.rsvp === "attending");

  if (phase === "sent") {
    return (
      <section className={styles.thanks} aria-labelledby={`${formId}-thanks`}>
        <p className={m4.label}>With love from {couple}</p>
        <h1 id={`${formId}-thanks`} ref={thanksRef} tabIndex={-1} className={styles.title}>Thank you, {listNames(firstNames)}.</h1>
        <p className={styles.lead}>
          {anyoneComing ? "Your reply is with the two of them. They can’t wait to celebrate with you." : "Your reply is with the two of them. Thank you for letting them know."}
        </p>
        <p className={styles.fine}>{data.replyBy ? `You can change your answer on this link until ${longDate(data.replyBy)}.` : "You can change your answer on this link."}</p>
        <div className={styles.thanksActions}>
          <button type="button" className={m4.btnOutline} onClick={() => setPhase("form")}>Change my answer</button>
          {mode === "preview" && onClose ? <button type="button" className={m4.btnGhost} onClick={onClose}>Close the preview</button> : null}
        </div>
      </section>
    );
  }

  return (
    <form className={styles.form} aria-labelledby={`${formId}-title`} onSubmit={(event) => { event.preventDefault(); void send(); }}>
      <header className={styles.head}>
        <p className={m4.label}>{data.household.replied ? "You have replied. You can change it here." : "Please join us"}</p>
        <h1 id={`${formId}-title`} className={styles.title}>{names ? <>{names[0]} <span className={styles.amp}>and</span> {names[1]}</> : coupleTitle(opened.couple)}</h1>
        {when || where || time ? (
          <p className={styles.lead}>
            {when ? <span>{when}</span> : null}
            {where ? <span>{where}</span> : null}
            {time ? <span>{time}</span> : null}
          </p>
        ) : null}
        {data.replyBy ? <p className={styles.ask}>Kindly reply by {longDate(data.replyBy)}</p> : null}
      </header>

      <ul className={styles.people}>
        {data.guests.map((guest) => {
          const a = answers[guest.id]!;
          const name = nameOf(guest);
          return (
            <li key={guest.id} className={styles.person}>
              <div className={styles.row}>
                {guest.firstName ? <span className={styles.name}>{name}</span> : (
                  <input className={styles.input} aria-label={`Name for ${name}`} placeholder={`${name}: their name`} value={a.name} maxLength={120} onChange={(event) => set(guest.id, { name: event.target.value })} />
                )}
                <span className={styles.choice} role="group" aria-label={`Reply for ${name}`}>
                  <button type="button" aria-pressed={a.rsvp === "attending"} onClick={() => set(guest.id, { rsvp: "attending" })}>Coming</button>
                  <button type="button" aria-pressed={a.rsvp === "not_attending"} onClick={() => set(guest.id, { rsvp: "not_attending" })}>Can’t come</button>
                </span>
              </div>
              {a.rsvp === "attending" ? (
                <div className={styles.more}>
                  {mealsShown ? (
                    <select className={styles.input} aria-label={`Meal for ${name}`} value={a.meal} onChange={(event) => set(guest.id, { meal: event.target.value as Meal })}>
                      {MEAL_VALUES.map((meal) => <option key={meal} value={meal}>{meal === "not_provided" ? "Choose a meal" : MEAL_LABEL[meal]}</option>)}
                    </select>
                  ) : null}
                  <input className={styles.input} aria-label={`Dietary needs for ${name}`} placeholder="Any dietary needs" value={a.dietary} maxLength={300} onChange={(event) => set(guest.id, { dietary: event.target.value })} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>

      <label className={styles.noteField} htmlFor={`${formId}-note`}>
        <span>A note for the two of them, if you like</span>
        <textarea id={`${formId}-note`} className={`${styles.input} ${styles.note}`} value={note} maxLength={500} rows={3} onChange={(event) => setNote(event.target.value)} />
      </label>

      <div className={styles.foot}>
        <button type="submit" className={`${m4.btnSolid} ${styles.send}`} aria-disabled={!answered || phase === "sending"}>
          {phase === "sending" ? "Sending" : "Send reply"}
        </button>
        <p className={styles.fine} role={problem ? "alert" : undefined} aria-live="polite">
          {problem ?? (answered ? `Your answers go to ${couple}, and anyone planning with them.` : "Choose an answer for everyone to send.")}
        </p>
      </div>
    </form>
  );
}

const MARK = suiteMarkMetrics(24);

/** The Timeline page's frame around the reply, under the Signal Studio lockup. */
export function ReplyFrame({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <div className={`${m4.m4} ${styles.frame}`} data-reply-page="">
      <header className={m4.header}>
        <div className={m4.headerLeft}>
          <span className={m4.lockup}>
            <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r={MARK.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={MARK.stroke} />
              <circle cx="12" cy="12" r={MARK.dot} fill={SIGNAL_INDIGO} />
            </svg>
            Signal Studio
          </span>
        </div>
        <div className={m4.headerRight}><span className={m4.label}>Reply</span></div>
      </header>
      <main className={styles.main}>{children}</main>
      <footer className={styles.footer}>Made with <span className={styles.maker}>Signal Studio</span></footer>
    </div>
  );
}

/** What a link that doesn't open shows: the same for forged, turned off and unknown. */
export function ReplyGone({ limited = false }: Readonly<{ limited?: boolean }>) {
  return (
    <section className={styles.thanks}>
      <p className={m4.label}>Reply</p>
      <h1 className={styles.title}>{limited ? "Too many tries for now" : "This link isn’t working"}</h1>
      <p className={styles.lead}>{limited ? "Wait a few minutes, then open the link again." : "It may have been replaced with a new one. Ask the couple to send you their latest link."}</p>
    </section>
  );
}
