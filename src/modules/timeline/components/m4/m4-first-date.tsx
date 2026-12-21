"use client";

/**
 * The first ten seconds: one question, in the Master 4 hero, where the
 * countdown will be. The owner says the day; the page counts to it.
 *
 * `useSayTheDay` holds the answer and talks to the server. The question is
 * drawn once, for every width. "Set the day" and the suggestions are drawn in
 * the stage and in the phone column, where one of the two is always
 * display: none, so only the one on screen takes focus.
 */

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useWaitingRouter } from "@/lib/connection/navigation-wait";
import { isDemoMode } from "@/lib/access-mode";
import { buildTimelineProjectHref } from "@/modules/timeline/lib/project-switcher-model";
import { sayTheDayAction } from "@/modules/timeline/server/actions/say-the-day";
import type { SayTheDayResult } from "@/modules/timeline/server/say-the-day";
import { FIRST_DATE_COPY, exampleDate, firstDateQuestion, readTypedDate, unreadableDateCopy, type SaidDate } from "./m4-first-date-model";
import { fDMY, fDm, fLong, parseDay, type M4Variant } from "./m4-model";
import styles from "./m4.module.css";

/** `saving-past`: saving from the past-date confirm, which stays on screen so focus is kept. */
type Phase = "ask" | "saving" | "past" | "saving-past" | "not-sure";
type FocusTarget = "input" | "use" | "set";

export type SayTheDay = Readonly<{
  phase: Phase;
  text: string;
  /** The day the answer names so far, or null. */
  date: string | null;
  error: string | null;
  focus: Readonly<{ target: FocusTarget; n: number }> | null;
  setText(text: string): void;
  pick(isoDate: string): void;
  submit(): void;
  usePast(): void;
  changeDate(): void;
  notSure(): void;
  ask(): void;
}>;

/** Review only: `?say=failed` or `?say=limited` fails the first try, so both states can be seen. */
function reviewOutcome(used: { current: boolean }): SayTheDayResult | null {
  if (used.current || !isDemoMode() || typeof window === "undefined") return null;
  const wanted = new URLSearchParams(window.location.search).get("say");
  if (wanted !== "failed" && wanted !== "limited") return null;
  used.current = true;
  return wanted === "limited"
    ? { error: FIRST_DATE_COPY.rateLimited, reason: "rate-limited" }
    : { error: FIRST_DATE_COPY.failed, reason: "failed" };
}

const JUST_SAID_KEY = "signal:timeline:just-said";

/** Carries "just said" across the one navigation into the plan, so the count still arrives. */
export function rememberJustSaid(planSlug: string, date: string): void {
  try {
    window.sessionStorage.setItem(JUST_SAID_KEY, JSON.stringify({ planSlug, date, at: Date.now() }));
  } catch {
    // Without storage the plan simply opens on the finished countdown.
  }
}

/** Reads it once. Only a note for this plan, written in the last 20 seconds, counts. */
export function takeJustSaid(planSlug: string): string | null {
  try {
    const raw = window.sessionStorage.getItem(JUST_SAID_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(JUST_SAID_KEY);
    const note = JSON.parse(raw) as { planSlug?: unknown; date?: unknown; at?: unknown };
    if (note.planSlug !== planSlug || typeof note.date !== "string" || typeof note.at !== "number") return null;
    return Date.now() - note.at < 20_000 && /^\d{4}-\d{2}-\d{2}$/.test(note.date) ? note.date : null;
  } catch {
    return null;
  }
}

export function useSayTheDay(input: {
  workspaceSlug: string;
  variant: M4Variant;
  today: string;
  /** A date to start from (the Project's own, when it has one and no plan yet). */
  initialDate?: string | null;
  /** The day is saved. The form stays on "Starting…" until the caller moves on. */
  onSaid(date: string, planSlug: string): void;
}): SayTheDay {
  const { workspaceSlug, variant, today, onSaid } = input;
  const [phase, setPhase] = useState<Phase>("ask");
  const [text, setTextState] = useState(() => (input.initialDate ? fDMY(parseDay(input.initialDate)) : ""));
  const [error, setError] = useState<string | null>(null);
  const [focus, setFocus] = useState<SayTheDay["focus"]>(null);
  const reviewUsed = useRef(false);
  const date = readTypedDate(text, today);
  const focusOn = useCallback((target: FocusTarget) => setFocus((prev) => ({ target, n: (prev?.n ?? 0) + 1 })), []);

  const send = useCallback(
    async (isoDate: string, confirmPast: boolean) => {
      setError(null);
      setPhase(confirmPast ? "saving-past" : "saving");
      let result: SayTheDayResult;
      try {
        result = reviewOutcome(reviewUsed) ?? (await sayTheDayAction(workspaceSlug, isoDate, { confirmPast, variant }));
      } catch {
        result = { error: FIRST_DATE_COPY.failed, reason: "failed" };
      }
      if ("ok" in result) {
        onSaid(isoDate, result.planSlug);
        return;
      }
      if ("needsConfirm" in result) {
        setPhase("past");
        focusOn("use");
        return;
      }
      setPhase("ask");
      setError(result.error);
      focusOn("input");
    },
    [focusOn, onSaid, variant, workspaceSlug],
  );

  return {
    phase,
    text,
    date,
    error,
    focus,
    setText: (next) => { setTextState(next); if (error) setError(null); },
    pick: (isoDate) => { if (isoDate) { setTextState(fDMY(parseDay(isoDate))); setError(null); } },
    submit: () => {
      if (phase === "saving" || phase === "saving-past") return;
      if (!date) { setError(unreadableDateCopy(today)); focusOn("input"); return; }
      // Ask here first; the server asks again by its own clock if it disagrees.
      if (date < today) { setError(null); setPhase("past"); focusOn("use"); return; }
      void send(date, false);
    },
    usePast: () => { if (date && phase === "past") void send(date, true); },
    changeDate: () => { setPhase("ask"); focusOn("input"); },
    notSure: () => { setError(null); setPhase("not-sure"); focusOn("set"); },
    ask: () => { setPhase("ask"); focusOn("input"); },
  };
}

/** Focus the control the last step asked for, in whichever copy is on screen. */
function useAskedFocus(focus: SayTheDay["focus"], target: FocusTarget, ref: { current: HTMLElement | null }) {
  const n = focus?.target === target ? focus.n : 0;
  useEffect(() => {
    const el = ref.current;
    if (n > 0 && el && el.offsetParent !== null) el.focus();
  }, [n, ref]);
}

function CalendarGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17" /><path d="M8 3v4" /><path d="M16 3v4" />
    </svg>
  );
}

function PlusGlyph() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" className={styles.icon}>
      <path d="M12 5v14" /><path d="M5 12h14" />
    </svg>
  );
}

/** The question and its field. The question is the field's label. */
export function M4FirstDateForm({ say, variant, today }: { say: SayTheDay; variant: M4Variant; today: string }) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  useAskedFocus(say.focus, "input", inputRef);
  useAskedFocus(say.focus, "use", confirmRef);
  const saving = say.phase === "saving";
  const question = firstDateQuestion(variant);
  const questionClass = `${styles.fdQ} ${question.length > 24 ? styles.fdQLong : ""}`;
  const dateLong = say.date ? fLong(parseDay(say.date)) : "";

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    say.submit();
  };

  if (say.phase === "past" || say.phase === "saving-past") {
    const using = say.phase === "saving-past";
    return (
      <div className={styles.fd}>
        <h2 className={questionClass}>{question}</h2>
        <p className={styles.fdSub}>{dateLong}</p>
        <div className={styles.fdForm} role="group" aria-labelledby={`${id}-ask`}>
          <p id={`${id}-ask`} role="status" className={styles.fdAsk}>{using ? FIRST_DATE_COPY.saving : FIRST_DATE_COPY.pastAsk}</p>
          {/* Stays mounted while saving, so the keyboard is not dropped and the wait is announced. */}
          <button ref={confirmRef} type="button" className={`${styles.btnSolid} ${styles.fdGo}`} aria-busy={using || undefined} aria-disabled={using || undefined} onClick={say.usePast}>{using ? FIRST_DATE_COPY.saving : FIRST_DATE_COPY.pastUse}</button>
          {using ? null : <button type="button" className={`${styles.btnOutline} ${styles.fdGo}`} onClick={say.changeDate}>{FIRST_DATE_COPY.pastChange}</button>}
        </div>
      </div>
    );
  }

  return (
    <div className={styles.fd}>
      <h2 className={questionClass}><label htmlFor={`${id}-date`}>{question}</label></h2>
      <p id={`${id}-sub`} className={styles.fdSub}>{FIRST_DATE_COPY.sub}</p>
      <form className={styles.fdForm} onSubmit={onSubmit} noValidate>
        <div className={styles.field}>
          <input
            ref={inputRef}
            id={`${id}-date`}
            type="text"
            autoComplete="off"
            enterKeyHint="go"
            placeholder={exampleDate(today)}
            value={say.text}
            readOnly={saving}
            aria-invalid={say.error ? true : undefined}
            aria-describedby={`${id}-sub ${id}-note`}
            onChange={(event) => say.setText(event.target.value)}
          />
          <span className={styles.fdPick}>
            {/* The keyboard's way in: one stop, which opens the picker. Typing stays the main path. */}
            <button
              type="button"
              className={styles.fdPickBtn}
              aria-label={FIRST_DATE_COPY.pick}
              aria-disabled={saving || undefined}
              onClick={() => {
                if (saving) return;
                try { pickerRef.current?.showPicker?.(); } catch { /* typing still works */ }
              }}
            >
              <CalendarGlyph />
            </button>
            {/* Unseen, over the icon, for a tap or click. Out of the tab order: its day, month and year parts would be unseen stops. */}
            <input
              ref={pickerRef}
              type="date"
              tabIndex={-1}
              aria-hidden="true"
              value={say.date ?? ""}
              disabled={saving}
              onChange={(event) => say.pick(event.target.value)}
              onClick={(event) => {
                // Opens the picker from anywhere on the icon, where the browser allows it.
                try { event.currentTarget.showPicker?.(); } catch { /* the input's own control still works */ }
              }}
            />
          </span>
        </div>
        <button type="submit" className={`${styles.btnSolid} ${styles.fdGo}`} aria-busy={saving || undefined} aria-disabled={saving || undefined}>
          {saving ? FIRST_DATE_COPY.saving : FIRST_DATE_COPY.go}
        </button>
        {/* Hidden, not removed, while saving: nothing below it moves. */}
        <button type="button" className={`${styles.fdSkip} ${styles.link}`} style={saving ? { visibility: "hidden" } : undefined} onClick={say.notSure}>{FIRST_DATE_COPY.skip}</button>
      </form>
      {say.error
        ? <p id={`${id}-note`} role="alert" className={styles.fdError}>{say.error}</p>
        : <p id={`${id}-note`} className={styles.fdEcho}>{dateLong}</p>}
    </div>
  );
}

/** "Not sure yet" leaves the page on Soon; this brings the question back. */
export function M4SetTheDay({ say }: { say: SayTheDay }) {
  const ref = useRef<HTMLButtonElement>(null);
  useAskedFocus(say.focus, "set", ref);
  return <button ref={ref} type="button" className={`${styles.btnOutline} ${styles.fdSet}`} onClick={say.ask}>{FIRST_DATE_COPY.setTheDay}</button>;
}

export type SuggestedChip = SaidDate & Readonly<{ /** Its place in the full list, for the stagger. */ order: number }>;

/** A few dates to add, each only by the owner's own tap. */
export function M4FirstDateChips({ chips, busy, failed, entering, onAdd, onDismiss }: {
  chips: readonly SuggestedChip[];
  /** The arrival is playing, so the chips fade up after it. Off, they are simply there. */
  entering: boolean;
  /** Keys of the chips being added now. */
  busy: readonly string[];
  failed: boolean;
  onAdd(chip: SuggestedChip): void;
  onDismiss(): void;
}) {
  const hid = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const count = useRef(chips.length);
  // A tapped chip leaves the list; keep the keyboard on the next one.
  useEffect(() => {
    const fewer = chips.length < count.current;
    count.current = chips.length;
    const list = listRef.current;
    if (!fewer || !list || list.offsetParent === null) return;
    if (document.activeElement && document.activeElement !== document.body) return;
    list.querySelector<HTMLElement>("button")?.focus();
  }, [chips.length]);
  if (chips.length === 0) return null;
  return (
    <section className={styles.sug} aria-labelledby={hid}>
      <div className={`${styles.sugHead} ${entering ? styles.sugIn : ""}`}>
        <h2 id={hid} className={styles.sugTitle}>{FIRST_DATE_COPY.chipsHeading}</h2>
        <button type="button" className={`${styles.fdSkip} ${styles.link}`} onClick={onDismiss}>{FIRST_DATE_COPY.chipsDismiss}</button>
      </div>
      <ul ref={listRef} className={styles.sugList}>
        {chips.map((chip) => {
          const key = `${chip.date}|${chip.title}`;
          const adding = busy.includes(key);
          const t = parseDay(chip.date);
          return (
            <li key={key} className={entering ? styles.sugIn : undefined} style={entering ? { animationDelay: `${1000 + chip.order * 40}ms` } : undefined}>
              <button
                type="button"
                className={`${styles.btnOutline} ${styles.sugChip}`}
                aria-label={`Add ${chip.title}, ${fLong(t)}`}
                aria-disabled={adding || undefined}
                aria-busy={adding || undefined}
                onClick={() => { if (!adding) onAdd(chip); }}
              >
                <PlusGlyph />
                <span>{chip.title}</span>
                <span className={styles.sugDate}>{fDm(t)}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {failed ? <p role="alert" className={styles.sugError}>{FIRST_DATE_COPY.chipFailed}</p> : null}
    </section>
  );
}

/**
 * A Project with no plan yet: the same question on its own. Saying the day
 * makes the plan, and the reader lands in it with the count arriving.
 */
export function M4FirstDatePage({ workspaceSlug, projectName, variant, today, initialDate, workspaceId, planningPeriodId, below }: {
  workspaceSlug: string;
  projectName: string;
  variant: M4Variant;
  today: string;
  initialDate?: string | null;
  workspaceId?: string;
  planningPeriodId?: string;
  /** Anything else the project still needs from its owner. */
  below?: ReactNode;
}) {
  const router = useWaitingRouter();
  const say = useSayTheDay({
    workspaceSlug,
    variant,
    today,
    initialDate,
    onSaid: (date, planSlug) => {
      rememberJustSaid(planSlug, date);
      router.replace(buildTimelineProjectHref(planSlug, { workspaceId, planningPeriodId }));
    },
  });
  return (
    <div className={styles.m4} data-m4="" data-viewer="owner">
      <div className={styles.fdSolo}>
        <p className={styles.label}>Your timeline</p>
        <h1 className={`${styles.askName} ${projectName.length > 22 ? styles.askNameLong : ""}`}>{projectName}</h1>
        {say.phase === "not-sure" ? (
          <p className={`${styles.countStack} ${styles.fdSoon}`}>
            <span className={styles.sr}>Soon, date to follow.</span>
            <span aria-hidden="true" className={`${styles.bigStack} ${styles.bigStackWord}`}>Soon</span>
            <span aria-hidden="true" className={styles.unitsStack}><span>date</span><span>to follow</span></span>
            <M4SetTheDay say={say} />
          </p>
        ) : (
          <M4FirstDateForm say={say} variant={variant} today={today} />
        )}
        {below}
      </div>
    </div>
  );
}
