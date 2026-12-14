"use client";

/**
 * "Guests now see 13 August for Reply by. Tell the 42 people following?" A
 * quiet bar where the save message was, and the email itself in a sheet. The
 * bar waits its turn: never over the open card, a message or the guest preview.
 *
 * `useNewsOffer` holds every press. This file is how it looks.
 */

import { useEffect, useRef, type ReactNode } from "react";
import { Sheet } from "@/components/app/portfolio/timeline-ui";
import type { News } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-news-offer";
import { NEWS_COPY, offerLine, sendLabel, sendLine, sheetTitle, type NewsSend } from "./m4-news-model";
import m4 from "./m4.module.css";
import styles from "./m4-news-offer.module.css";

function Sending({ sent }: { sent: NewsSend }) {
  const gone = sent.progress ? sent.progress.recipientCount - sent.progress.waiting : 0;
  return (
    <span className={styles.track} aria-hidden="true">
      <span style={{ transform: `scaleX(${sent.count > 0 ? gone / sent.count : 0})` }} />
    </span>
  );
}

const Problem = ({ children }: { children: ReactNode }) => <p role="alert" className={styles.problem}>{children}</p>;

export function M4NewsOffer({ news, waits, onAnswered }: {
  news: News;
  /** Something else is on screen that comes first. */
  waits: boolean;
  /** The bar has gone and nothing took its place: somewhere for the keyboard to go. */
  onAnswered: () => void;
}) {
  const { offer, open, shown, changed, sending, problem, sent } = news;
  const barRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const status = sent ? sendLine(sent) : null;
  const line = offer && !sent ? offerLine(offer) : null;
  const bar = !waits && (sent !== null || offer !== null);

  // What was pressed goes once it has worked. The keyboard moves to what took its place.
  const pressed = useRef(false);
  const offerId = offer?.id;
  const step = sent ? "sent" : shown ? "email" : "gone";
  useEffect(() => {
    if (!pressed.current) return;
    // After the sheet has handed the keyboard back to a button that may have gone.
    const timer = window.setTimeout(() => {
      // Back on the page, this one press is dealt with: a later bar must not take the keyboard.
      if (!open) pressed.current = false;
      const at = document.activeElement;
      if (at && at !== document.body) return;
      const next = (open ? footRef : barRef).current?.querySelector<HTMLElement>("button");
      if (next) next.focus({ preventScroll: true });
      else if (!open) onAnswered();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [bar, offerId, onAnswered, open, step]);
  const press = (act: () => void) => () => { pressed.current = true; act(); };

  let foot: ReactNode;
  if (status || !shown) {
    foot = <button key="done" type="button" className={`${m4.btnSolid} ${styles.only}`} onClick={press(news.close)}>{sent?.state === "going" ? NEWS_COPY.close : NEWS_COPY.done}</button>;
  } else {
    foot = (
      <>
        {problem ? <Problem>{problem}</Problem> : null}
        <div className={styles.pair}>
          <button type="button" className={`${m4.btnOutline} ${styles.half}`} aria-disabled={sending || undefined} onClick={press(news.notNow)}>{NEWS_COPY.notNow}</button>
          <button type="button" className={`${m4.btnSolid} ${styles.half} ${styles.send}`} aria-busy={sending || undefined} onClick={press(news.send)}>
            {sending ? NEWS_COPY.sending : sendLabel(shown.recipientCount)}
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      <div role="status" className={m4.sr}>{!bar || open ? null : status ? [status.line, sent?.state === "going" ? null : status.note].filter(Boolean).join(" ") : line ? `${line.now} ${line.ask}` : null}</div>
      {bar ? (
        <section key={sent ? "sent" : offerId} ref={barRef} data-m4-news={sent ? sent.state : "offer"} aria-label="Tell the people following" className={`${m4.m4Sheet} ${styles.bar}`}>
          {status && sent ? (
            <>
              <p className={styles.ask}>{status.line}</p>
              {status.note ? <p className={styles.now}>{status.note}</p> : null}
              {sent.state === "going" ? <Sending sent={sent} /> : (
                <div className={styles.answers}><button type="button" className={`${m4.btnOutline} ${styles.answer}`} onClick={press(news.close)}>{NEWS_COPY.close}</button></div>
              )}
            </>
          ) : line ? (
            <>
              <p className={styles.now}>{line.now}</p>
              <p className={styles.ask}>{line.ask}</p>
              {problem && !open ? <Problem>{problem}</Problem> : null}
              <div className={styles.answers}>
                <button type="button" className={`${m4.btnSolid} ${styles.answer}`} aria-haspopup="dialog" onClick={press(news.see)}>{NEWS_COPY.see}</button>
                <button type="button" className={`${m4.btnGhost} ${styles.answer}`} onClick={press(news.notNow)}>{NEWS_COPY.notNow}</button>
              </div>
            </>
          ) : null}
        </section>
      ) : null}

      <Sheet
        open={open}
        onClose={() => { pressed.current = true; news.close(); }}
        title={sheetTitle(sent?.count ?? shown?.recipientCount ?? offer?.recipientCount ?? 0)}
        width={460}
        initialFocus="[data-news-email]"
        footer={<div ref={footRef} className={`${m4.m4Sheet} ${styles.foot}`}>{foot}</div>}
      >
        <div data-news-step={step} className={`${m4.m4Sheet} ${styles.body}`}>
          {/* Here from the start, so a screen reader hears it change. */}
          <div role="status" className={styles.said}>
            {status ? <p className={styles.result}>{status.line}</p> : !shown ? <p className={styles.result}>{NEWS_COPY.gone}</p> : changed ? <p className={styles.changed}>{changed}</p> : null}
            {status && sent?.state !== "going" && status.note ? <p className={styles.note}>{status.note}</p> : null}
            {!status && !shown ? <p className={styles.note}>{NEWS_COPY.goneHelp}</p> : null}
          </div>
          {sent?.state === "going" ? (
            <>
              <Sending sent={sent} />
              <p className={styles.note}>{NEWS_COPY.mayClose}</p>
            </>
          ) : null}
          {!status && shown ? (
            <>
              <div data-news-email="" tabIndex={-1} role="group" aria-label="The email" className={styles.email}>
                <p className={styles.subject}><span>{NEWS_COPY.subject}</span><strong>{shown.subject}</strong></p>
                <div className={styles.letter}>
                  <p>{shown.body}</p>
                  <p><span className={styles.link}>{shown.linkLabel}</span></p>
                  <p className={styles.small}><span className={styles.link}>{NEWS_COPY.unsubscribe}</span></p>
                </div>
              </div>
              <p className={styles.note}>{NEWS_COPY.whole}</p>
            </>
          ) : null}
        </div>
      </Sheet>
    </>
  );
}
