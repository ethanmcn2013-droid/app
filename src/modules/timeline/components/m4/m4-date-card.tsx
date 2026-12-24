"use client";

/**
 * The card a date opens into. On a laptop it hangs from its own mark on the
 * line; on a phone, or for a date with no mark, the same card is a sheet from
 * the bottom. Everything saves as it is changed, so "Done" only closes.
 *
 * `useDateCard` holds what is open, what is typed and every write. This file
 * is how it looks and where it sits.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Sheet, type TimelineToast } from "@/components/app/portfolio/timeline-ui";
import type { DateCard } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-date-card";
import { MASTER3_ITEM_NOTE_MAX, MASTER3_ITEM_PLACE_MAX } from "@/modules/timeline/lib/master3-presentation";
import { CARD_COPY, cardRoom, cardSideOf, DATE_NAME_MAX, daysAway, placeCard, tasksDateNote, type CardPlace } from "./m4-date-card-model";
import { readTypedDate } from "./m4-first-date-model";
import { fDMY, fLong, fTime, parseDay } from "./m4-model";
import { CardPhoto } from "./m4-photo";
import { CardPhotoSet } from "./m4-photo-set";
import { howFar } from "./m4-photo-model";
import m4 from "./m4.module.css";
import styles from "./m4-date-card.module.css";

// ── Where it sits ──────────────────────────────────────────────────────────

const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Where an element rests inside the page, without any movement it is in the middle of. */
function restingBox(el: HTMLElement, root: HTMLElement) {
  let left = 0;
  let top = 0;
  for (let at: HTMLElement | null = el; at && at !== root; at = at.offsetParent as HTMLElement | null) {
    left += at.offsetLeft;
    top += at.offsetTop;
  }
  return { x: left + el.offsetWidth / 2, top, bottom: top + el.offsetHeight, half: el.offsetWidth / 2 };
}

/** The part of the page on screen, in the page's own pixels. */
function viewOf(root: HTMLElement) {
  let top = 0;
  let bottom = window.innerHeight;
  for (let at = root.parentElement; at; at = at.parentElement) {
    if (!/auto|scroll/.test(getComputedStyle(at).overflowY)) continue;
    const box = at.getBoundingClientRect();
    top = Math.max(top, box.top);
    bottom = Math.min(bottom, box.bottom);
    break;
  }
  const page = root.getBoundingClientRect().top;
  return { top: top - page + 8, bottom: bottom - page - 8 };
}

/** The height a phone's keyboard takes, so the buttons can stand on top of it. */
function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const read = () => setInset(view.scale > 1.01 ? 0 : Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    read();
    view.addEventListener("resize", read);
    view.addEventListener("scroll", read);
    return () => {
      view.removeEventListener("resize", read);
      view.removeEventListener("scroll", read);
    };
  }, []);
  return inset;
}

const onScreen = (el: HTMLElement | null | undefined) => (el && el.isConnected && el.offsetParent !== null ? el : null);

/** What the foot asks before something that cannot go by unsaid. Two plain answers, and Escape is the safe one. */
export type CardAsk = Readonly<{ text: string; keep: string; act: string; no: () => void; yes: () => void }>;

function AskFoot({ ask }: { ask: CardAsk }) {
  const id = useId();
  const keepRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const opener = (openerRef.current ??= document.activeElement as HTMLElement | null);
    keepRef.current?.focus({ preventScroll: true });
    return () => {
      // Back to what asked, if it is still there.
      requestAnimationFrame(() => {
        const at = document.activeElement;
        if (at && at !== document.body) return;
        (onScreen(opener) ?? onScreen(document.querySelector<HTMLElement>("[data-card-done]")))?.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <div
      data-armed=""
      data-card-ask=""
      role="alertdialog"
      aria-labelledby={`${id}-ask`}
      className={styles.ask}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        ask.no();
      }}
    >
      <p id={`${id}-ask`}>{ask.text}</p>
      <div className={styles.askPair}>
        <button ref={keepRef} type="button" className={m4.btnOutline} onClick={ask.no}>{ask.keep}</button>
        <button type="button" className={m4.btnSolid} aria-describedby={`${id}-ask`} onClick={ask.yes}>{ask.act}</button>
      </div>
    </div>
  );
}

/** The latest message, in the sheet that would otherwise cover it. */
export type CardSaid = Readonly<{ toast: TimelineToast | null; dismiss: (id: number) => void; onSheet: (on: boolean) => void }>;

function SaidLine({ said }: { said: CardSaid }) {
  const { toast } = said;
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      {toast ? (
        <p key={toast.id} className={styles.said}>
          <span>{toast.message}</span>
          {toast.actionLabel && toast.onAction ? (
            <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={() => { toast.onAction?.(); said.dismiss(toast.id); }}>{toast.actionLabel}</button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

export function CardShell({ name, head, mark, onClose, foot, focusField, ask = null, said, children }: {
  /** The dialog's name. */
  name: string;
  head: ReactNode;
  /** The `data-m4-mark` the card hangs from, on the stage. */
  mark: string;
  onClose: () => void;
  foot: ReactNode;
  /** Put the keyboard in the first field, on a phone too. */
  focusField?: boolean;
  /** Asked in the foot, in place of its buttons. */
  ask?: CardAsk | null;
  said: CardSaid;
  children: ReactNode;
}) {
  const holdRef = useRef<HTMLSpanElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"card" | "sheet" | null>(null);
  const [place, setPlace] = useState<CardPlace | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<number | null>(null);
  const shownAt = useRef<CardPlace | null>(null);
  /** The part of the page on screen when it opened. Scrolling the page afterwards carries the card with it. */
  const viewRef = useRef<ReturnType<typeof viewOf> | null>(null);
  const sideRef = useRef<ReturnType<typeof cardSideOf> | null>(null);
  const inset = useKeyboardInset();
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  const measure = useCallback(() => {
    const root = holdRef.current?.closest<HTMLElement>("[data-m4]");
    if (!root) return;
    const anchor = onScreen(root.querySelector<HTMLElement>(`[data-m4-stage] [data-m4-mark="${CSS.escape(mark)}"]`));
    // Once it is a sheet it stays one: the date may reach the line while it is being typed.
    setMode((was) => (was === "sheet" ? was : anchor ? "card" : "sheet"));
    const card = cardRef.current;
    if (!anchor || !card) return;
    const body = bodyRef.current;
    const view = (viewRef.current ??= viewOf(root));
    const box = restingBox(anchor, root);
    const at = { ...box, half: Math.max(box.half, 24) };
    // As tall as everything in it, not as tall as it is being held to.
    const height = card.offsetHeight + (body ? body.scrollHeight - body.clientHeight : 0);
    // It opens on one side and stays there while it grows; only its mark moves it.
    const next = placeCard({ anchor: at, card: { width: card.offsetWidth, height }, pageWidth: root.clientWidth, view, keep: sideRef.current ?? undefined });
    sideRef.current = cardSideOf(next);
    setRoom(cardRoom(sideRef.current, at, view));
    setPlace((was) => (was && was.left === next.left && was.top === next.top && was.notch === next.notch && was.beside === next.beside && was.above === next.above && was.loose === next.loose ? was : next));
  }, [mark]);

  // After every draw, because the mark may have moved along the line.
  useLayoutEffect(measure);

  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const root = holdRef.current?.closest<HTMLElement>("[data-m4]");
    const observer = new ResizeObserver(() => measure());
    if (root) observer.observe(root);
    // A new window size is a new screen to fit; scrolling is not.
    const resized = () => { viewRef.current = null; sideRef.current = null; measure(); };
    window.addEventListener("resize", resized);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resized);
      // Back to what opened it, or to the same date where it now stands.
      requestAnimationFrame(() => {
        if (document.querySelector("[data-m4-card], [data-timeline-sheet]")) return;
        const again = [...document.querySelectorAll<HTMLElement>(`[data-m4-opens="${CSS.escape(mark)}"]`)].find(onScreen);
        (opener === document.body ? again : (onScreen(opener) ?? again))?.focus({ preventScroll: true });
      });
    };
  }, [mark, measure]);

  // The card follows its mark along the line.
  useLayoutEffect(() => {
    const was = shownAt.current;
    shownAt.current = place;
    const card = cardRef.current;
    if (!was || !place || !card || reducedMotion() || (was.left === place.left && was.top === place.top)) return;
    card.animate(
      [{ transform: `translate(${was.left - place.left}px, ${was.top - place.top}px)` }, { transform: "none" }],
      { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, [place]);

  const { onSheet } = said;
  useEffect(() => {
    onSheet(mode === "sheet");
    return () => onSheet(false);
  }, [mode, onSheet]);

  const ready = mode === "card" && place !== null;
  useEffect(() => {
    if (!ready) return;
    const card = cardRef.current;
    (card?.querySelector<HTMLElement>("[data-card-first]") ?? card)?.focus({ preventScroll: true });
    if (!card) return;
    // All of it stays in sight: when it opens, and when a message or "More" makes it taller. The page itself never moves.
    const observer = new ResizeObserver(() => measure());
    observer.observe(card);
    for (const part of bodyRef.current?.children ?? []) observer.observe(part);
    return () => observer.disconnect();
  }, [measure, ready]);

  useEffect(() => {
    if (mode !== "card") return;
    const away = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest || cardRef.current?.contains(target) || target.closest("[data-m4-toasts]")) return;
      closeRef.current();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [mode]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key !== "Tab") return;
    const stops = [...(cardRef.current?.querySelectorAll<HTMLElement>("button, input, textarea") ?? [])].filter(
      (el) => el.tabIndex >= 0 && !el.hasAttribute("disabled") && el.offsetParent !== null,
    );
    const edge = event.shiftKey ? stops[0] : stops.at(-1);
    if (document.activeElement !== edge && document.activeElement !== cardRef.current) return;
    event.preventDefault();
    (event.shiftKey ? stops.at(-1) : stops[0])?.focus();
  };

  return (
    <>
      <span ref={holdRef} hidden />
      {mode === "sheet" ? (
        <Sheet
          open
          onClose={onClose}
          width={440}
          initialFocus={focusField ? "[data-card-first]" : undefined}
          title={<span className={m4.m4Sheet}><span className={m4.sr}>{name}. </span>{head}</span>}
          footer={<div className={`${m4.m4Sheet} ${styles.sheetFoot}`} style={inset ? { paddingBottom: inset } : undefined}><SaidLine said={said} />{ask ? <AskFoot ask={ask} /> : <div className={styles.footRow}>{foot}</div>}</div>}
        >
          <div className={`${m4.m4Sheet} ${styles.body} ${styles.inSheet}`}>{children}</div>
        </Sheet>
      ) : null}
      {mode === "card" ? (
        <div
          ref={cardRef}
          role="dialog"
          aria-label={name}
          tabIndex={-1}
          data-m4-card=""
          data-above={place?.above ? "" : undefined}
          data-beside={place?.beside}
          data-loose={place?.loose ? "" : undefined}
          data-right={place?.right ? "" : undefined}
          className={`${styles.card} ${ready ? styles.cardIn : ""}`}
          style={place
            ? { left: place.left, top: place.top, maxHeight: room ?? undefined, transformOrigin: place.beside ? `${place.beside === "right" ? "0" : "100%"} ${place.notch}px` : `${place.notch}px ${place.above ? "100%" : "0"}` }
            : { left: 0, top: 0, visibility: "hidden" }}
          onKeyDown={onKeyDown}
        >
          <span aria-hidden="true" className={styles.notch} style={place?.beside ? { top: place.notch } : { left: place?.notch ?? 0 }} />
          <div className={styles.head}>
            {head}
            <button type="button" className={m4.close} onClick={onClose} aria-label="Close">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg>
            </button>
          </div>
          <div ref={bodyRef} className={`${styles.body} ${styles.scrolls}`}>{children}</div>
          <div className={styles.foot}>{ask ? <AskFoot ask={ask} /> : <div className={styles.footRow}>{foot}</div>}</div>
        </div>
      ) : null}
    </>
  );
}

// ── Its pieces ─────────────────────────────────────────────────────────────

/** "28 days to go": the page's count, for this date. It follows the date as it is typed. */
export function DaysAway({ date, today }: { date: string | null; today: string }) {
  const away = daysAway(date, today);
  return (
    <span className={styles.away}>
      {away.num ? <span className={styles.awayNum}>{away.num}</span> : null}
      {away.num && away.words ? " " : null}
      {away.words ? <span className={styles.awayWords}>{away.words}</span> : null}
    </span>
  );
}

/** A day in the owner's words, or from the calendar. The full day beside the label says it was understood. */
export function DateField({ value, date, error, onText, onPick, onLeave, onKeyDown, placeholder }: {
  value: string;
  /** The day the words name so far. */
  date: string | null;
  error: string | null;
  onText: (text: string) => void;
  /** A day chosen in the calendar. A phone says so on every turn of its wheel, so this only fills the field in. */
  onPick: (iso: string) => void;
  /** The field, or the calendar, has been left: now the day can be kept. */
  onLeave?: () => void;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
  placeholder?: string;
}) {
  const id = useId();
  const pickerRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  return (
    <div className={styles.row}>
      <div className={styles.labelLine}>
        <label htmlFor={id}>{CARD_COPY.date}</label>
        <span id={`${id}-day`} className={styles.echo}>{date ? fLong(parseDay(date)) : ""}</span>
      </div>
      <div className={`${m4.field} ${styles.field} ${error ? styles.fieldBad : ""}`}>
        <input
          ref={textRef}
          id={id}
          type="text"
          autoComplete="off"
          enterKeyHint="done"
          value={value}
          placeholder={placeholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : `${id}-day`}
          onChange={(event) => onText(event.target.value)}
          onBlur={onLeave}
          onKeyDown={onKeyDown}
        />
        <span className={m4.fdPick}>
          <button
            type="button"
            className={m4.fdPickBtn}
            aria-label={CARD_COPY.pick}
            onClick={() => {
              try { pickerRef.current?.showPicker?.(); } catch { /* typing still works */ }
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4" /><path d="M16 3v4" />
            </svg>
          </button>
          {/* Unseen, over the icon, so a tap opens the phone's own picker. */}
          <input
            ref={pickerRef}
            type="date"
            tabIndex={-1}
            aria-hidden="true"
            value={date ?? ""}
            onChange={(event) => {
              if (!event.target.value) return;
              onPick(event.target.value);
              // Opened from the button, the calendar never had the keyboard. The words take it, and keep the day when they are left.
              if (document.activeElement !== event.currentTarget) textRef.current?.focus({ preventScroll: true });
            }}
            onBlur={onLeave}
            onClick={(event) => {
              try { event.currentTarget.showPicker?.(); } catch { /* its own control still works */ }
            }}
          />
        </span>
      </div>
      {error ? <p id={`${id}-error`} role="alert" className={styles.error}>{error}</p> : null}
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}
function GuestsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" />
    </svg>
  );
}

/** The one question about privacy, always in sight and always two plain answers. */
export function WhoSeesIt({ visible, shared, canShow = true, onChange }: {
  visible: boolean;
  shared: boolean;
  canShow?: boolean;
  onChange: (visible: boolean) => void;
}) {
  const id = useId();
  const waiting = visible && !shared;
  return (
    <fieldset className={styles.who}>
      <legend className={m4.sr}>{CARD_COPY.who}</legend>
      <div className={styles.whoPair}>
        {([false, true] as const).map((value) => (
          <label key={String(value)} className={styles.whoOption}>
            <input
              type="radio"
              name={id}
              checked={visible === value}
              disabled={value && !visible && !canShow}
              onChange={() => onChange(value)}
              aria-describedby={value && waiting ? `${id}-when` : undefined}
            />
            <span>{value ? <GuestsIcon /> : <LockIcon />}{value ? CARD_COPY.guests : CARD_COPY.owner}</span>
          </label>
        ))}
      </div>
      {waiting ? <p id={`${id}-when`} className={styles.help}>{CARD_COPY.beforeSharing}.</p> : null}
    </fieldset>
  );
}

export function Switch({ label, help, on, onChange }: { label: string; help?: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className={styles.switch}>
      <span>{label}{help ? <span className={styles.switchHelp}>{help}</span> : null}</span>
      <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

// ── The card ───────────────────────────────────────────────────────────────

type Field = "name" | "date" | "time" | "place" | "note";

/** One date. Render it inside the page (`.m4`), keyed by the date's id. */
export function M4DateCard({ card, open }: { card: DateCard; open: NonNullable<DateCard["date"]> }) {
  const { node, draft, details, order } = open;
  const { today, shared, plan } = card;
  const id = useId();
  const [more, setMore] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  // What was just unfolded is brought into sight, inside the card.
  useEffect(() => {
    if (!more) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => moreRef.current?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" })));
    return () => cancelAnimationFrame(frame);
  }, [more]);
  const edit = plan.canEdit;

  const typedDate = draft.date ?? (node.targetDate ? fDMY(parseDay(node.targetDate)) : "");
  const date = draft.date?.trim() ? readTypedDate(draft.date, today) : node.targetDate;
  const tasks = edit ? tasksDateNote(node, today) : null;
  const state = open.problem ? "" : open.saving ? CARD_COPY.saving : open.saved ? CARD_COPY.saved : "";
  const summary = details ? [details.time ? fTime(details.time) : null, details.place, details.note].filter(Boolean).join(" · ") : "";

  /** Enter keeps a change and Escape takes it back, before Escape closes the card. */
  const keys = (field: Field) => (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    if (event.key === "Enter" && field !== "note") {
      event.preventDefault();
      open.commit(field);
    }
    if (event.key === "Escape" && draft[field] !== undefined) {
      event.preventDefault();
      open.type(field, undefined);
    }
  };

  // Room for one is the card as it always was.
  const Photos = open.photo.most > 1 ? CardPhotoSet : CardPhoto;
  const tickUpFront = edit && !plan.passedIsDone && Boolean(node.targetDate && node.targetDate < today);
  return (
    <CardShell
      name={node.title}
      head={<DaysAway date={date ?? node.targetDate} today={today} />}
      mark={node.id}
      onClose={card.close}
      ask={open.ask}
      said={card.said}
      foot={
        <>
          {edit ? <button type="button" className={styles.quiet} onClick={open.remove}>{CARD_COPY.remove}</button> : <span />}
          <span className={styles.footEnd}>
            <span className={styles.state} role="status">{state}</span>
            <button type="button" data-card-done="" className={`${m4.btnSolid} ${styles.done}`} onClick={card.finish}>{CARD_COPY.done}</button>
          </span>
        </>
      }
    >
      <Photos
        id={node.id}
        title={node.title}
        when={node.targetDate ? `${fLong(parseDay(node.targetDate))} · ${howFar(Math.round((parseDay(node.targetDate) - parseDay(today)) / 86_400_000))}` : CARD_COPY.undatedHeading}
        detail={details ? [details.time ? fTime(details.time) : null, details.place].filter(Boolean).join(" · ") || null : null}
        photo={open.photo}
      />
      {edit ? (
        <>
          <div className={styles.row}>
            <div className={styles.labelLine}><label htmlFor={`${id}-name`}>{CARD_COPY.name}</label></div>
            <div className={`${m4.field} ${styles.field}`}>
              <input
                id={`${id}-name`}
                data-card-first=""
                type="text"
                autoComplete="off"
                enterKeyHint="done"
                maxLength={DATE_NAME_MAX}
                value={draft.name ?? node.title}
                onChange={(event) => open.type("name", event.target.value)}
                onBlur={() => open.commit("name")}
                onKeyDown={keys("name")}
              />
            </div>
          </div>
          <DateField
            value={typedDate}
            date={date}
            error={open.invalidDate}
            onText={(text) => open.type("date", text)}
            onPick={(iso) => open.type("date", fDMY(parseDay(iso)))}
            onLeave={() => open.commit("date")}
            onKeyDown={keys("date")}
          />
          {tasks ? (
            <p className={styles.tasks} data-choose={tasks.choose ? "" : undefined}>
              <span>{tasks.text}</span>
              <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={open.takeTasksDate}>{CARD_COPY.useTasks}</button>
              {tasks.choose ? <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={open.keepMine}>{CARD_COPY.keepMine}</button> : null}
            </p>
          ) : null}
        </>
      ) : (
        <div className={styles.read}>
          <p className={styles.readName}>{node.title}</p>
          <p>{node.targetDate ? fLong(parseDay(node.targetDate)) : CARD_COPY.undatedHeading}</p>
          {summary ? <p>{summary}</p> : null}
        </div>
      )}

      {plan.canHide ? <WhoSeesIt visible={open.visible} shared={shared} canShow={edit} onChange={open.setVisible} /> : null}
      {/* A day that has gone by is most often opened to tick it, so that is not folded away. */}
      {tickUpFront ? <Switch label={CARD_COPY.ticked} on={node.audienceState === "covered"} onChange={open.setTicked} /> : null}
      {plan.archived ? <p className={styles.help}>{CARD_COPY.archived}</p> : null}

      {open.problem ? (
        <p role="alert" className={styles.problem}>
          <span>{open.problem.message}</span>
          {open.problem.again ? <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={open.problem.again}>{CARD_COPY.tryAgain}</button> : null}
        </p>
      ) : open.stale ? (
        <p role="status" className={styles.problem} data-quiet="">
          <span>{CARD_COPY.stale}</span>
          <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={open.retryPage}>{CARD_COPY.tryAgain}</button>
        </p>
      ) : null}

      {edit ? (
        <div ref={moreRef} className={styles.more}>
          <button type="button" className={styles.moreBtn} aria-expanded={more} aria-controls={more ? `${id}-more` : undefined} onClick={() => setMore(!more)}>
            <span>{details ? CARD_COPY.more : CARD_COPY.moreOnly}{summary && !more ? <span className={styles.moreHint}>{summary}</span> : null}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.chevron}><path d="M6 9l6 6 6-6" /></svg>
          </button>
          {more ? (
            <div id={`${id}-more`} className={styles.moreBody}>
              {details ? (
                <>
                  <div className={styles.pair}>
                    <div className={styles.row}>
                      <div className={styles.labelLine}><label htmlFor={`${id}-time`}>{CARD_COPY.time}</label></div>
                      <div className={`${m4.field} ${styles.field}`}>
                        <input id={`${id}-time`} type="time" value={draft.time ?? details.time ?? ""} onChange={(event) => open.type("time", event.target.value)} onBlur={() => open.commit("time")} onKeyDown={keys("time")} />
                      </div>
                    </div>
                    <div className={styles.row}>
                      <div className={styles.labelLine}><label htmlFor={`${id}-place`}>{CARD_COPY.place}</label></div>
                      <div className={`${m4.field} ${styles.field}`}>
                        <input id={`${id}-place`} type="text" autoComplete="off" enterKeyHint="done" maxLength={MASTER3_ITEM_PLACE_MAX} value={draft.place ?? details.place ?? ""} onChange={(event) => open.type("place", event.target.value)} onBlur={() => open.commit("place")} onKeyDown={keys("place")} />
                      </div>
                    </div>
                  </div>
                  <div className={styles.row}>
                    <div className={styles.labelLine}><label htmlFor={`${id}-note`}>{CARD_COPY.note}</label></div>
                    <textarea id={`${id}-note`} className={styles.note} rows={2} maxLength={MASTER3_ITEM_NOTE_MAX} value={draft.note ?? details.note ?? ""} onChange={(event) => open.type("note", event.target.value)} onBlur={() => open.commit("note")} onKeyDown={keys("note")} />
                  </div>
                </>
              ) : null}
              <div className={styles.switches}>
                {details ? <Switch label={CARD_COPY.forYou} help={CARD_COPY.forYouHelp} on={details.forYou} onChange={open.setForYou} /> : null}
                {/* Where a passed date counts as done there is nothing to tick. */}
                {plan.passedIsDone || tickUpFront ? null : <Switch label={CARD_COPY.ticked} on={node.audienceState === "covered"} onChange={open.setTicked} />}
                {order ? (
                  <div className={styles.switch} role="group" aria-label={CARD_COPY.order}>
                    <span>{CARD_COPY.order}<span className={styles.switchHelp} role="status">{order.at + 1} of {order.of}</span></span>
                    <span className={styles.orderBtns}>
                      <button type="button" className={styles.small} aria-disabled={order.at === 0 || undefined} onClick={() => { if (order.at > 0) open.move("up"); }}>{CARD_COPY.earlier}</button>
                      <button type="button" className={styles.small} aria-disabled={order.at === order.of - 1 || undefined} onClick={() => { if (order.at < order.of - 1) open.move("down"); }}>{CARD_COPY.later}</button>
                    </span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </CardShell>
  );
}
