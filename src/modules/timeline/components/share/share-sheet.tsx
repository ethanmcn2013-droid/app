"use client";

/**
 * Share. Before: what guests will see, with a switch beside each date, and
 * one button. After: the link. A dialog on a laptop, the same sheet from the
 * bottom on a phone.
 *
 * `useShare` holds every press and what came of it. This file is how it looks.
 * Anything that would lock guests out is asked twice, in the foot, where the
 * first press was.
 */

import Link from "next/link";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Sheet } from "@/components/app/portfolio/timeline-ui";
import { linkLabel } from "@/lib/link-label";
import { TIMELINE_PUBLIC_ORIGIN } from "@/lib/product-urls";
import { formatLongDay } from "@/lib/projects/project-portfolio-scale";
import { CARD_COPY, type BigDayLoss } from "@/modules/timeline/components/m4/m4-date-card-model";
import cardStyles from "@/modules/timeline/components/m4/m4-date-card.module.css";
import m4 from "@/modules/timeline/components/m4/m4.module.css";
import { countLine, differenceLine, differencesLine, newLinkLine, SHARE_COPY, type ShareRow } from "./share-model";
import type { Sharing } from "./use-share";
import styles from "./share-sheet.module.css";

type Confirm = Readonly<{ kind: "new" | "off" }> | Readonly<{ kind: "older"; id: string }>;

/** The plan's dates and the one thing the sheet can change about them. */
export type ShareDates = Readonly<{
  rows: readonly ShareRow[];
  today: string;
  /** False on an archived project, where a date can only be taken away from guests. */
  canShow: boolean;
  set: (id: string, visible: boolean) => Promise<boolean>;
  /** Resolves once no switch is still saving: true when every one of them saved. */
  settled: () => Promise<boolean>;
  /** The date everyone is counting to, and what to say before guests stop seeing it. Null when no date here is it. */
  bigDay: Readonly<{ id: string; loss: BigDayLoss }> | null;
  /** Why the last switch did not save: the server's own reason, or the plain line given. */
  refusal: (plain: string) => string;
  /** Open "Add a date"; null when dates cannot be added. */
  onAdd: (() => void) | null;
}>;

const count = (n: number) => `${n} ${n === 1 ? "date" : "dates"}`;

function Problem({ children }: { children: ReactNode }) {
  return <p role="alert" className={styles.problem}>{children}</p>;
}

function Tick() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.tick}>
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength="1" />
    </svg>
  );
}

function DateSwitches({ dates, shared }: { dates: ShareDates; shared: boolean }) {
  const id = useId();
  const [failed, setFailed] = useState<Readonly<Record<string, string>>>({});
  const [asking, setAsking] = useState(false);
  const askRef = useRef<HTMLDivElement>(null);
  const bigDay = dates.bigDay;
  useEffect(() => {
    if (!asking) return;
    askRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    askRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [asking]);
  const answered = () => {
    const back = askRef.current?.parentElement?.querySelector<HTMLElement>("input");
    setAsking(false);
    requestAnimationFrame(() => back?.focus({ preventScroll: true }));
  };
  const press = (row: ShareRow, visible: boolean) => {
    if (!visible && bigDay?.id === row.id) setAsking(true);
    else void change(row, visible);
  };
  const change = async (row: ShareRow, visible: boolean) => {
    const say = (message: string) => setFailed((all) => ({ ...all, [row.id]: message }));
    say("");
    if (!(await dates.set(row.id, visible))) say(dates.refusal(!shared ? CARD_COPY.notSaved : visible ? CARD_COPY.stillHidden : CARD_COPY.stillShown));
  };
  return (
    <div role="group" aria-labelledby={`${id}-who`}>
      <div className={styles.listHead}><span>{SHARE_COPY.listLeft}</span><span id={`${id}-who`}>{SHARE_COPY.listRight}</span></div>
      {dates.rows.map((row) => (
        <div key={row.id} className={styles.date}>
          <label className={cardStyles.switch} data-off={row.visible ? undefined : ""}>
            <span className={styles.dateText}>
              {row.title}
              <span className={cardStyles.switchHelp}><span className={m4.sr}>, </span>{row.date ? formatLongDay(row.date, dates.today) : SHARE_COPY.noDay}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              checked={row.visible}
              disabled={!row.visible && !dates.canShow}
              onChange={(event) => press(row, event.target.checked)}
            />
          </label>
          {asking && bigDay?.id === row.id && row.visible ? (
            <div
              ref={askRef}
              data-armed=""
              role="group"
              aria-labelledby={`${id}-big`}
              className={styles.rowAsk}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.preventDefault();
                answered();
              }}
            >
              <p id={`${id}-big`} className={styles.ask}>{bigDay.loss.text}</p>
              <div className={styles.pair}>
                <button type="button" className={`${m4.btnOutline} ${styles.half}`} onClick={answered}>{bigDay.loss.keep}</button>
                <button type="button" className={`${m4.btnSolid} ${styles.half}`} aria-describedby={`${id}-big`} onClick={() => { answered(); void change(row, false); }}>{bigDay.loss.act}</button>
              </div>
            </div>
          ) : null}
          {failed[row.id] ? <p role="alert" className={styles.rowProblem}>{failed[row.id]}</p> : null}
        </div>
      ))}
    </div>
  );
}

/** The link reads as where it goes. The whole of it appears only when the browser won't copy. */
function LinkField({ sharing }: { sharing: Sharing }) {
  const { link, copied, busy, problem, plan } = sharing;
  const inputRef = useRef<HTMLInputElement>(null);
  const blocked = problem?.on === "copy" && link !== null;
  useEffect(() => {
    if (!blocked) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [blocked]);
  return (
    <div className={styles.link}>
      {blocked ? (
        <input ref={inputRef} readOnly aria-label="Your link" value={link.url} onFocus={(event) => event.currentTarget.select()} className={styles.url} />
      ) : (
        <span className={styles.url}>
          <span className={m4.sr}>Your link</span>
          <span aria-hidden="true">{linkLabel(`${plan.reviewUrl ? "https://timeline.example" : TIMELINE_PUBLIC_ORIGIN}/s/`)}</span>
        </span>
      )}
      <button
        type="button"
        data-share-next=""
        className={`${m4.btnSolid} ${styles.copy}`}
        aria-busy={busy === "copy" || undefined}
        onClick={() => void sharing.copy()}
      >
        {/* Both words hold the space, so the button keeps its width. */}
        <span className={styles.either}>
          <span data-shown={copied ? undefined : ""} aria-hidden={copied || undefined}>{SHARE_COPY.copy}</span>
          <span data-shown={copied ? "" : undefined} aria-hidden={!copied || undefined}>{SHARE_COPY.copied}</span>
        </span>
      </button>
    </div>
  );
}

export function ShareSheet({ sharing, dates }: { sharing: Sharing; dates: ShareDates }) {
  const { plan, open, status, shared, busy, problem, said, link } = sharing;
  const { page, canManage, canPublish, paused } = plan;
  const id = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [needsDate, setNeedsDate] = useState(false);
  const { rows, today } = dates;
  const empty = rows.length === 0;
  const none = !rows.some((row) => row.visible);

  // What was pressed may be gone once it has worked. The keyboard goes to the next thing, not to the page behind.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      const at = document.activeElement;
      if (at && at !== document.body) return;
      const next = footRef.current?.querySelector<HTMLElement>("[data-share-keep]")
        ?? bodyRef.current?.querySelector<HTMLElement>("[data-share-next]")
        ?? footRef.current?.querySelector<HTMLElement>("[data-share-next]")
        ?? bodyRef.current?.closest<HTMLElement>("[role=dialog]");
      next?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [confirm, open, status]);

  const close = () => {
    setConfirm(null);
    setChoosing(false);
    setNeedsDate(false);
    sharing.hide();
  };
  const ask = (next: Confirm) => {
    sharing.clearProblem();
    setConfirm(next);
  };
  const keep = () => {
    if (!confirm) return;
    const opener = confirm.kind === "older" ? `older-${confirm.id}` : confirm.kind;
    sharing.clearProblem();
    setConfirm(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-share-asks="${CSS.escape(opener)}"]`)?.focus());
  };

  const olderId = confirm?.kind === "older" ? confirm.id : "";
  const question = !confirm ? null
    : confirm.kind === "new" ? { text: newLinkLine(plan.followers), keep: SHARE_COPY.keepLink, act: SHARE_COPY.newLink, going: SHARE_COPY.gettingLink, run: sharing.newLink }
    : confirm.kind === "off" ? { text: SHARE_COPY.turnOffHelp, keep: SHARE_COPY.keepOn, act: SHARE_COPY.turnOff, going: SHARE_COPY.turningOff, run: sharing.turnOff }
    : { text: SHARE_COPY.olderOffHelp, keep: SHARE_COPY.olderKeep, act: SHARE_COPY.olderOff, going: SHARE_COPY.turningOff, run: () => sharing.turnOffOlder(olderId) };
  const answer = async () => {
    // A refusal keeps the question, so the same button tries again.
    if (question && (await question.run())) setConfirm((now) => (now === confirm ? null : now));
  };

  // ── The foot: the one press, the question it asked, or the quiet row ─────
  let foot: ReactNode = null;
  if (canManage && confirm && question) {
    foot = (
      <div
        data-armed=""
        role="group"
        aria-labelledby={`${id}-ask`}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== "Escape") return;
          event.preventDefault();
          keep();
        }}
      >
        <p id={`${id}-ask`} className={styles.ask}>{question.text}</p>
        {problem?.on === confirm.kind ? <Problem>{problem.message}</Problem> : null}
        <div className={styles.pair}>
          <button type="button" data-share-keep="" className={`${m4.btnOutline} ${styles.half}`} onClick={keep}>{question.keep}</button>
          <button type="button" className={`${m4.btnSolid} ${styles.half}`} aria-describedby={`${id}-ask`} aria-busy={busy === confirm.kind || undefined} onClick={() => void answer()}>
            {busy === confirm.kind ? question.going : question.act}
          </button>
        </div>
      </div>
    );
  } else if (canManage && shared) {
    foot = (
      <div className={styles.quietRow}>
        {canPublish ? <button type="button" data-share-asks="new" className={styles.quiet} onClick={() => ask({ kind: "new" })}>{SHARE_COPY.newLink}</button> : null}
        <button type="button" data-share-asks="off" className={styles.quiet} onClick={() => ask({ kind: "off" })}>{SHARE_COPY.turnOff}</button>
        {plan.detailsHref ? <Link href={plan.detailsHref} className={`${styles.quiet} ${styles.end}`}>{SHARE_COPY.details}</Link> : null}
      </div>
    );
  } else if (canManage && canPublish && !paused && (!empty || dates.onAdd)) {
    const what = status === "no-link" ? "new" : "share";
    const label = empty ? SHARE_COPY.addDate
      : what === "new" ? (busy === "new" ? SHARE_COPY.gettingLink : SHARE_COPY.newLink)
      : busy === "share" ? SHARE_COPY.sharing : SHARE_COPY.share;
    foot = (
      <>
        {needsDate && none && !empty ? <Problem>{SHARE_COPY.chooseOne}</Problem> : problem?.on === what ? <Problem>{problem.message}</Problem> : null}
        <button
          type="button"
          data-share-next=""
          className={`${m4.btnSolid} ${styles.wide}`}
          aria-busy={busy === what || undefined}
          onClick={() => {
            if (empty) { close(); dates.onAdd?.(); }
            else if (none) setNeedsDate(true);
            else if (what === "new") void sharing.newLink();
            else void sharing.turnOn(dates.settled);
          }}
        >
          {label}
        </button>
      </>
    );
  }

  // ── The body ─────────────────────────────────────────────────────────────
  const lead = !canManage ? SHARE_COPY.member : empty ? SHARE_COPY.nothing : countLine(rows, shared);
  const under = !canManage ? null
    : !canPublish ? SHARE_COPY.archived
    : paused ? SHARE_COPY.paused
    : status === "off" ? SHARE_COPY.off
    : status === "no-link" ? SHARE_COPY.noLink
    : empty ? SHARE_COPY.addFirst
    : SHARE_COPY.anyone;

  return (
    <Sheet
      open={open}
      onClose={close}
      title={`Share ${plan.planName}`}
      width={460}
      initialFocus="[data-share-next]"
      footer={foot ? <div ref={footRef} className={`${m4.m4Sheet} ${styles.foot}`}>{foot}</div> : undefined}
    >
      <div ref={bodyRef} data-share-state={status} className={`${m4.m4Sheet} ${styles.body}`}>
        <p role="status" className={styles.said} data-empty={said ? undefined : ""}>{said ? <><Tick /><span>{said}</span></> : null}</p>

        {canManage && shared ? (
          <section className={link ? styles.arrives : undefined}>
            {sharing.canCopy ? <LinkField sharing={sharing} /> : null}
            {problem?.on === "copy" ? <Problem>{problem.message}</Problem> : null}
            {link?.notice ? <p className={styles.notice}>{link.notice}</p> : !sharing.canCopy && canPublish ? <p className={styles.notice}>{SHARE_COPY.cannotShow}</p> : null}
            <p className={styles.under}>
              {canPublish ? SHARE_COPY.live : SHARE_COPY.archivedLive}
              {page?.linkEndsOn ? ` The link stops working after ${formatLongDay(page.linkEndsOn, today)}.` : null}
            </p>
          </section>
        ) : (
          <div>
            <p className={styles.lead}>{lead}</p>
            {under ? <p className={styles.under}>{under}</p> : null}
          </div>
        )}

        {canManage && sharing.differences.length > 0 ? (
          <section className={styles.differs} aria-labelledby={`${id}-differs`}>
            <h3 id={`${id}-differs`} className={styles.differsTitle}>{differencesLine(sharing.differences.length)}</h3>
            <ul className={styles.differsList}>
              {sharing.differences.map((difference) => {
                const line = differenceLine(difference, today);
                return <li key={difference.nodeId}><strong>{line.title}</strong><span>{line.text}</span></li>;
              })}
            </ul>
            {problem?.on === "update" ? <Problem>{problem.message}</Problem> : null}
            {canPublish ? (
              <button type="button" className={`${m4.btnOutline} ${styles.update}`} aria-busy={busy === "update" || undefined} onClick={() => void sharing.update()}>
                {busy === "update" ? SHARE_COPY.updating : SHARE_COPY.update}
              </button>
            ) : null}
          </section>
        ) : null}

        {!canManage || empty ? null : !shared ? <DateSwitches dates={dates} shared={false} /> : (
          <div className={styles.choose}>
            <button type="button" className={cardStyles.moreBtn} aria-expanded={choosing} aria-controls={choosing ? `${id}-dates` : undefined} onClick={() => setChoosing(!choosing)}>
              <span>{lead}</span>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={cardStyles.chevron}><path d="M6 9l6 6 6-6" /></svg>
            </button>
            {choosing ? <div id={`${id}-dates`} className={styles.chosen}><DateSwitches dates={dates} shared /></div> : null}
          </div>
        )}

        {canManage && sharing.olderLinks.length > 0 ? (
          <section aria-labelledby={`${id}-older`}>
            <h3 id={`${id}-older`} className={styles.olderTitle}>{SHARE_COPY.older}</h3>
            <p className={styles.under}>{SHARE_COPY.olderHelp}</p>
            <ul className={styles.olderList}>
              {sharing.olderLinks.map((older) => (
                <li key={older.publicationId}>
                  <span className={styles.dateText}>
                    {older.label}
                    <span className={cardStyles.switchHelp}>{count(older.dateCount)}{older.publishedAt ? `, shared ${formatLongDay(older.publishedAt.toISOString().slice(0, 10), today)}` : ""}</span>
                  </span>
                  <button type="button" data-share-asks={`older-${older.publicationId}`} className={cardStyles.small} aria-label={`Turn off ${older.label}`} onClick={() => ask({ kind: "older", id: older.publicationId })}>{SHARE_COPY.olderOff}</button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}
