/**
 * DeadEnd: the one composition for every dead end (loading-error v2).
 *
 * Only when there is truly nothing to show. The headline and the mark stand
 * on one floor; the mark tells what happened once (the dot is out, a piece is
 * down, the ring has run out, the dot has settled). Below the floor: what
 * happened, what is safe, what to do, and the facts beside it.
 *
 * Server safe: the mark and the Copy button are the only client parts.
 */
import type { ReactNode } from "react";
import type { MarkState } from "@/lib/connection/connection-model";
import { BARE_HOME } from "@/lib/projects/wedding-address";
import { PageLoadLink } from "./page-load-link";
import { StateMark } from "./state-mark";
import { HoldLockup } from "./connection-status";
import styles from "./dead-end.module.css";

export type DeadEndFact = { label: string; value: ReactNode; action?: ReactNode };

export function DeadEnd({
  kicker,
  headline,
  lead,
  safe,
  actions,
  facts,
  footLeft,
  footRight,
  mark,
  smallMark,
  inApp = false,
  motion = true,
}: {
  kicker: string;
  /** Two lines, broken where the meaning breaks. */
  headline: [string, string];
  lead: ReactNode;
  /** What is safe, said after the lead in the stronger colour. */
  safe: string;
  actions: ReactNode;
  facts: DeadEndFact[];
  footLeft?: ReactNode;
  footRight?: ReactNode;
  mark: MarkState;
  /** The lockup's 24 px form of the same state: on whole pages, and held by the sidebar lockup in the app. */
  smallMark?: MarkState;
  /** Signed-in errors stay inside the app, on the panel's own ground. */
  inApp?: boolean;
  /** Crash is plain: nothing moves. */
  motion?: boolean;
}) {
  const solo = mark === "spent" || mark === "sunk" || mark === "barred" || mark === "apart";
  return (
    <main
      className={styles.page}
      data-inapp={inApp ? "" : undefined}
      data-motion={motion ? "" : undefined}
      data-dead-end={mark}
    >
      {inApp ? <HoldLockup state={smallMark ?? mark} /> : (
        <div className={styles.top}>
          <PageLoadLink className={styles.lock} href={BARE_HOME} aria-label="Signal Studio">
            <span className={styles.slot} data-dead-lock=""><StateMark state={smallMark ?? mark} size="small" /></span>
            Signal Studio
          </PageLoadLink>
        </div>
      )}
      <div className={styles.stage}>
        <div className={styles.head}>
          <span className={`${styles.lab} ${styles.rise}`}>{kicker}</span>
          <h1 className={`${styles.h1} ${styles.rise}`} tabIndex={-1}>
            {headline[0]}
            <br />
            {headline[1]}
          </h1>
        </div>
        <div className={styles.mark} data-solo={solo ? "" : undefined}>
          <div className={styles.markBox} data-dead-mark="">
            <StateMark state={mark} size="large" tell={motion} />
          </div>
        </div>
      </div>
      <div className={styles.floor} />
      <div className={styles.lower}>
        <div>
          <p className={`${styles.lead} ${styles.rise}`} style={{ "--d": "80ms" } as React.CSSProperties}>
            {lead} <span>{safe}</span>
          </p>
          <div className={`${styles.acts} ${styles.rise}`} style={{ "--d": "160ms" } as React.CSSProperties}>
            {actions}
          </div>
        </div>
        <div className={`${styles.side} ${styles.rise}`} style={{ "--d": "200ms" } as React.CSSProperties}>
          <dl className={styles.facts}>
            {facts.map((f) => (
              <div key={f.label}>
                <dt className={styles.lab}>{f.label}</dt>
                <dd>{f.value}</dd>
                {f.action ?? <span />}
              </div>
            ))}
          </dl>
        </div>
      </div>
      <div className={styles.foot}>
        <span className={styles.lab}>{footLeft}</span>
        <span className={styles.lab}>{footRight}</span>
      </div>
    </main>
  );
}

/** Class names for actions, so callers render their own Link or button. */
export const deadEndButton = styles.btn;
export const deadEndLink = styles.link;
export const deadEndHint = styles.hint;
export const deadEndFlyer = styles.flyer;
