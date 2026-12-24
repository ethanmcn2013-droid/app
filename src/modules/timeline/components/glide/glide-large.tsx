"use client";

/**
 * A photo, as large as the window, and the way from there through all of them.
 * It is picked up from where it lies on the page and put back there; the line
 * comes along underneath, with the date you are in spread out on it. Play goes
 * through the whole of it by itself.
 *
 * A native modal `dialog`, as the one-photo viewer is (`m4-photo-viewer`): it
 * holds the keyboard, and gives it back to the photo it came from.
 */

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { PrivateMark } from "../m4/m4-rail";
import type { M4Model } from "../m4/m4-model";
import { PHOTO_COPY, howFar, photoAlt } from "../m4/m4-photo-model";
import m4 from "../m4/m4.module.css";
import { Shot } from "./glide-shots";
import { RingMark, type GlideHome } from "./glide-line";
import { heroOf, yearOf } from "./glide-words";
import { LargeEngine, placeOf, type LargeState, type Place } from "./large-engine";
import { calm, later, ready } from "./motion";
import line from "./glide.module.css";
import styles from "./glide-large.module.css";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** The photo where it lies: in the list that is open, or else on the line. */
function lyingAt(id: string, k: number, within: Element | null): HTMLElement | null {
  const all = [...(within ?? document).querySelectorAll<HTMLElement>(within ? `[data-m4-photo="${CSS.escape(id)}"]` : `[data-m4-of="${CSS.escape(id)}"][data-k="${k}"]`)];
  return all.find((el) => !el.closest("[data-glide-large]") && el.getClientRects().length > 0 && el.checkVisibility?.({ visibilityProperty: true }) !== false) ?? null;
}

function Icon({ name }: { name: "close" | "back" | "on" | "play" | "pause" | "again" }) {
  if (name === "play") return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.2v13.6L18.6 12z" fill="currentColor" /></svg>;
  if (name === "pause") return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" /></svg>;
  const d = { close: "M6 6l12 12M18 6L6 18", back: "M15 5l-7 7 7 7", on: "M9 5l7 7-7 7", again: "M5 12a7 7 0 1 0 2.2-5.1M4.6 3.8v4h4" }[name];
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

export function GlideLarge({ model, start, privateIds, home, onClose, onEdit, edits = true }: {
  model: M4Model;
  start: Readonly<{ id: string; k: number; play?: boolean }>;
  privateIds?: ReadonlySet<string>;
  /** The page behind goes to this photo, at once, and shows it. */
  home: GlideHome;
  onClose: () => void;
  /** Owner only: puts the photo down and opens its date. */
  onEdit?: (id: string, k: number) => void;
  /** Off, that date can only be read. */
  edits?: boolean;
}) {
  const titleId = useId();
  const marks = useMemo(() => model.marks.filter((mark) => mark.photos.length > 0), [model.marks]);
  const [state, setState] = useState<LargeState>(() => {
    const i = Math.max(0, marks.findIndex((mark) => mark.id === start.id));
    return { i, at: marks.map((mark, j) => (j === i ? Math.min(start.k, mark.photos.length - 1) : j < i ? mark.photos.length - 1 : 0)), playing: Boolean(start.play), ended: false, live: [i - 1, i, i + 1].filter((j) => j >= 0 && j < marks.length) };
  });
  const [sharp, setSharp] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const engineRef = useRef<LargeEngine | null>(null);
  const backRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  const homeRef = useRef(home);
  useIsoLayoutEffect(() => { onCloseRef.current = onClose; homeRef.current = home; });

  useIsoLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const back = (backRef.current ??= document.activeElement);
    // Opened from a list over the page: that is where the photo lies, and where it goes back to.
    const within = back?.closest("dialog, [role='dialog']") ?? null;
    const lifted: HTMLElement[] = [];
    const lift = (el: HTMLElement | null) => {
      for (const was of lifted.splice(0)) delete was.dataset.lifted;
      if (el) { el.dataset.lifted = ""; lifted.push(el); }
    };
    const find = (id: string, k: number): Place | null => {
      lift(null);
      const el = lyingAt(id, k, within);
      const place = el ? placeOf(el) : null;
      lift(place ? el : null);
      return place;
    };
    const first = marks[state.i];
    const from = find(first.id, state.at[state.i]);
    dialog.showModal();
    // No scroll bar beside the dark, and the page behind keeps its width without it.
    const { documentElement: root, body } = document;
    const bar = window.innerWidth - root.clientWidth;
    const had = [root.style.overflow, body.style.paddingRight];
    if (bar > 0) { body.style.paddingRight = `${parseFloat(getComputedStyle(body).paddingRight) + bar}px`; root.style.overflow = "hidden"; }
    // Close, whatever comes first; or the button that stops it, when it plays. Not `autoFocus`: in Safari that loses the page's own focus.
    dialog.querySelector<HTMLElement>(state.playing ? "[data-l-play]" : "[data-l-close]")?.focus({ preventScroll: true });
    let last = first.id;
    let over = false;
    const engine = new LargeEngine(dialog, marks, { i: state.i, k: state.at[state.i], play: state.playing, from }, {
      change: setState,
      home: (i, k) => {
        last = marks[i].id;
        lift(null);
        if (!within) homeRef.current(last, k, true);
        return find(last, k);
      },
      gone: () => { if (over) return; over = true; onCloseRef.current(); },
    });
    engineRef.current = engine;
    return () => {
      over = true;
      engine.stop();
      engineRef.current = null;
      lift(null);
      [root.style.overflow, body.style.paddingRight] = had;
      if (dialog.open) dialog.close();
      // It may have been put down on another date than it was picked up from: the keyboard is there too. Safari takes no answer until the dialog has gone.
      window.setTimeout(() => {
        const at = document.activeElement;
        if (at !== document.body && at !== back) return;
        const same = back instanceof HTMLElement && back.dataset.glidePhoto !== undefined && back.dataset.glidePhoto !== last;
        const to = same ? [...document.querySelectorAll<HTMLElement>(`[data-glide-photo="${CSS.escape(last)}"]`)].find((el) => el.getClientRects().length > 0) : back;
        if (to instanceof HTMLElement && to !== at) to.focus({ preventScroll: true });
      });
    };
    // Once, as it opens. Everything after that is the engine's.
  }, []);
  useIsoLayoutEffect(() => { engineRef.current?.sync(); }, [state]);

  // The large files once it has landed, this date's first, so nothing is fetched while it moves.
  useEffect(() => later(calm() ? 0 : 420, () => setSharp(true)), []);
  const { i, at, playing, ended, live } = state;
  useEffect(() => {
    if (!sharp) return;
    let off = false;
    void (async () => {
      for (const j of [i, i + 1, i - 1]) for (const photo of marks[j]?.photos ?? []) { if (off) return; await ready(photo.large); }
    })();
    return () => { off = true; };
  }, [i, marks, sharp]);

  // The words of the date that was here go as those of the next one come.
  const [words, setWords] = useState({ now: `${i}`, was: "" });
  const now = ended ? "end" : `${i}`;
  if (words.now !== now) setWords({ now, was: words.now });

  const count = marks.reduce((sum, mark) => sum + mark.photos.length, 0);
  const close = useCallback(() => engineRef.current?.close(), []);
  const one = (side: -1 | 1) => engineRef.current?.one(side);
  const onKeyDown = (event: KeyboardEvent) => {
    // The card and the page have keys of their own, and this is in front of both.
    event.stopPropagation();
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const onButton = (event.target as Element).closest("button");
    const act = {
      Escape: close,
      ArrowRight: () => one(1),
      ArrowLeft: () => one(-1),
      Home: () => engineRef.current?.jump(0, 0),
      End: () => engineRef.current?.jump(marks.length - 1, 0),
      " ": () => { if (count > 1) engineRef.current?.toggle(); },
      PageDown: () => undefined,
      PageUp: () => undefined,
    }[event.key];
    if (!act || (event.key === " " && onButton)) return;
    event.preventDefault();
    if (event.repeat && !event.key.startsWith("Arrow")) return;
    act();
  };

  const first = i === 0 && at[0] === 0;
  const final = i === marks.length - 1 && at[i] === marks[i]?.photos.length - 1;
  const saying = (key: string) => {
    if (key === "end") return <><b>{model.title}</b><span>{heroOf(model).sr}</span></>;
    const mark = marks[Number(key)];
    if (!mark) return null;
    const { length } = mark.photos;
    return (
      <>
        <b>{privateIds?.has(mark.id) ? <PrivateMark /> : null}{mark.title}</b>
        <span>{length > 1 ? <i className={styles.nth}>{at[Number(key)] + 1} of {length}</i> : null}<span className={styles.whole}>{mark.dateLong}</span><span className={styles.brief}>{mark.dateLong.slice(0, 3)} {mark.dateShort} {yearOf(mark)}</span> · {howFar(mark.daysUntil)}</span>
      </>
    );
  };
  const mark = marks[i];
  if (!mark) return null;
  const side = ended ? null : mark.detail ?? mark.note;

  return (
    <dialog
      ref={dialogRef}
      // A press on the photo keeps the keys here.
      tabIndex={-1}
      data-m4-viewer="" data-glide-large=""
      data-playing={playing ? "" : undefined}
      aria-labelledby={titleId}
      className={styles.large}
      onKeyDown={onKeyDown}
      onCancel={(event) => { event.preventDefault(); close(); }}
      // A phone's back gesture can shut it without asking.
      onClose={() => { if (!dialogRef.current?.open) onCloseRef.current(); }}
      // The card closes on a press outside it, and this is not outside.
      onPointerDown={(event) => event.stopPropagation()}
      onClick={(event) => event.stopPropagation()}
    >
      <h2 id={titleId} className={m4.sr}>{mark.title}</h2>
      <p className={m4.sr} role="status">{ended ? heroOf(model).sr : `${mark.title}, ${mark.dateLong}.${mark.photos.length > 1 && !playing ? ` Photo ${at[i] + 1} of ${mark.photos.length}.` : ""}`}</p>
      <div className={styles.dark} aria-hidden="true" />
      <div className={styles.cars} data-cars="">
        {live.map((j) => (
          <div key={marks[j].id} data-car={j} className={styles.car} aria-hidden={j === i ? undefined : true}>
            {marks[j].photos.map((photo, k) => (
              <span key={photo.small} data-layer="" data-on={k === at[j] ? "" : undefined} aria-hidden={k === at[j] ? undefined : true} className={`${line.layer} ${styles.layer}`}>
                <span className={line.picture}>
                  <span className={styles.fit} style={{ "--shape": photo.width / photo.height, "--full": `${photo.width}px` } as CSSProperties}>
                    <span data-lean="" className={line.picture}><Shot photo={photo} sharp={sharp} eager alt={photoAlt(marks[j].title)} instead={PHOTO_COPY.broken} /></span>
                  </span>
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>

      <div className={styles.under}>
        <div className={styles.says} aria-hidden="true">
          {words.was && words.was !== words.now ? <p key={words.was} className={styles.was}>{saying(words.was)}</p> : null}
          <p key={words.now} className={words.was ? styles.come : undefined}>{saying(words.now)}</p>
        </div>
        <div className={styles.end}>
          {side ? <p key={mark.id} className={styles.note}>{side}</p> : null}
          {onEdit && !ended ? <button type="button" className={styles.edit} onClick={() => onEdit(mark.id, at[i])}>{edits ? "Edit date" : "Open date"}</button> : null}
        </div>
        {count > 1 ? (
          <button type="button" data-l-play="" className={`${styles.round} ${styles.play}`} aria-label={ended ? "Play again" : playing ? "Pause" : "Play"} onClick={() => engineRef.current?.toggle()}>
            <Icon name={ended ? "again" : playing ? "pause" : "play"} />
          </button>
        ) : null}
        {count > 1 ? (
          <div className={styles.line}>
            <i className={styles.track} aria-hidden="true" />
            <i data-l-gone="" className={styles.gone} aria-hidden="true" />
            {marks.map((each, j) => (
              // The arrows go everywhere these do. They are for a hand, so the way through with Tab stays short.
              <button
                key={each.id} type="button" tabIndex={-1} data-to={j} aria-label={`${each.title}, ${each.dateLong}`} className={styles.to} data-mine={j === i ? "" : undefined}
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect();
                  const n = each.photos.length;
                  engineRef.current?.jump(j, event.detail > 0 && j === i ? Math.min(n - 1, Math.max(0, Math.floor(((event.clientX - box.left) / box.width) * n))) : 0);
                }}
              >
                {each.photos.map((photo, k) => <i key={photo.small} data-past={j < i || (j === i && k <= at[j]) ? "" : undefined} />)}
                <span aria-hidden="true">{each.title}</span>
              </button>
            ))}
            <span data-l-ring="" className={styles.ring} aria-hidden="true"><RingMark /></span>
          </div>
        ) : null}
      </div>

      <button type="button" data-l-close="" className={`${styles.round} ${styles.close}`} aria-label={PHOTO_COPY.close} onClick={close}><Icon name="close" /></button>
      {count > 1 ? (
        <>
          <button type="button" className={`${styles.round} ${styles.back}`} aria-label={PHOTO_COPY.earlier} aria-disabled={first ? true : undefined} onClick={() => one(-1)}><Icon name="back" /></button>
          <button type="button" className={`${styles.round} ${styles.on}`} aria-label={PHOTO_COPY.later} aria-disabled={final ? true : undefined} onClick={() => one(1)}><Icon name="on" /></button>
        </>
      ) : null}
    </dialog>
  );
}
