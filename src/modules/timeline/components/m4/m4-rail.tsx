"use client";

import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { railFluidPlaces, railLayout, railPlaces, type M4Mark, type M4Model } from "./m4-model";
import type { M4Photo } from "./m4-photo-model";
import { PhotoDot, PhotoPeek } from "./m4-photo";
import styles from "./m4.module.css";

/** Until the line is measured: what decides which words fit. Where they go is written against the page itself. */
const DEFAULT_WIDTH = 1080;

export function Tick({ size = 8 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function FlagIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 21V3.5" />
      <path d="M5 4h13l-3 4.5 3 4.5H5z" />
    </svg>
  );
}

/** "Just for you": beside a date only the owner can see, once others are shared. */
export function PrivateMark() {
  return (
    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={styles.lock}>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    </svg>
  );
}

/** Opens a date, from its mark on the line or its row in a list. */
export type OpenDate = Readonly<{
  open(id: string): void;
  openId: string | null;
  /** Dates guests cannot see. Empty for a guest, and before sharing. */
  privateIds: ReadonlySet<string>;
  /** A guest, who can open a date only to see its photo. */
  photosOnly?: boolean;
}>;

/** What opens this date, if anything does. */
export function openerOf(dates: OpenDate | undefined, photo: M4Photo | null): OpenDate | undefined {
  return dates?.photosOnly && !photo ? undefined : dates;
}

/** What a date's button says aloud: its sentence, that it is the owner's alone, and its photo, or how many it has. */
export function openLabel(sr: string, isPrivate: boolean, photo?: "has" | "opens" | null, count = 1): string {
  const many = count > 1;
  return `${sr}${isPrivate ? " Just for you." : ""}${photo === "opens" ? (many ? " Open the photos." : " Open the photo.") : photo === "has" ? (many ? ` Has ${count} photos.` : " Has a photo.") : ""}`;
}
const photoWord = (dates: OpenDate, photo?: M4Photo | null) => (photo ? (dates.photosOnly ? "opens" : "has") : null);

/** The whole row as one button, over words that are already there to be read. */
export function RowButton({ id, sr, dates, photo, count }: { id: string; sr: string; dates: OpenDate; photo?: M4Photo | null; /** How many photos the date has. */ count?: number }) {
  return (
    <button
      type="button"
      className={styles.rowBtn}
      aria-label={openLabel(sr, dates.privateIds.has(id), photoWord(dates, photo), count)}
      aria-haspopup="dialog"
      aria-expanded={dates.openId === id}
      data-m4-opens={id}
      onClick={() => dates.open(id)}
    />
  );
}

/** One mark, the same in the rail and the phone list. */
export function MarkDot({ mark, after }: { mark: M4Mark; after: boolean }) {
  if (mark.isFinal) {
    const cls = [styles.dotFinal, mark.state === "done" ? styles.dotFinalDone : mark.isNext && !after ? `${styles.dotFinalNext} ${styles.pulse}` : ""].join(" ");
    return <span className={cls}><FlagIcon /></span>;
  }
  if (mark.state === "done") return <span className={styles.dotDone}><Tick /></span>;
  if (mark.state === "passed") return <span className={styles.dotPassed} />;
  if (mark.isNext) return <span className={`${styles.dotNext} ${styles.pulse}`}><span /></span>;
  return <span className={mark.forYou ? styles.dotFy : styles.dotTodo} />;
}

/** A mark's key by what it says, not its id; the count only tells apart two that say the same. */
export function arrivalKey(marks: readonly M4Mark[], index: number): string {
  const m = marks[index];
  const twins = marks.slice(0, index).filter((o) => o.date === m.date && o.title === m.title).length;
  return `${m.date}|${m.title}|${twins}`;
}

/** The key without the twin count: what `fresh` lists. */
export function sayKey(mark: Pick<M4Mark, "date" | "title">): string {
  return `${mark.date}|${mark.title}`;
}

/**
 * `arrival`: the day was just said, so the line draws out to it and the mark
 * lands (owner only, and only while it plays). `keyed`: the day was said on
 * this page, so marks are keyed by what they say. `lone`: the line reaches a
 * single mark. `fresh`: dates added a moment ago, which pop in once. `dates`:
 * every mark opens its date, or for a guest its photo; without it the line only reads.
 * `landing`: a script is playing the page's arrival, so the line draws and each mark lands in turn.
 */
export function M4Rail({ model, today, arrival, landing, keyed, lone, fresh, dates }: { model: M4Model; today: string; arrival?: boolean; landing?: boolean; keyed?: boolean; lone?: boolean; fresh?: readonly string[]; dates?: OpenDate }) {
  const ref = useRef<HTMLElement>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  const width = measured ?? DEFAULT_WIDTH;
  const [tipOpen, setTipOpen] = useState(-1);
  const [tipOff, setTipOff] = useState(-1);
  const hid = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setMeasured(Math.max(320, Math.round(el.getBoundingClientRect().width)));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (tipOpen < 0) return;
    const close = (event: PointerEvent) => {
      if (!(event.target as HTMLElement | null)?.closest?.("[data-m4-tip]")) setTipOpen(-1);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [tipOpen]);

  const layout = railLayout(model, width, today);
  const places = measured === null ? railFluidPlaces(model, layout) : railPlaces(layout);
  const marks = model.marks;
  const xs = layout.nodes.map((n) => n.x);
  const last = marks.length - 1;

  /** How wide a dot's own target can be before it reaches into the next one. */
  const reachAt = (i: number) => Math.max(20, Math.min(layout.photos ? 52 : 44, ...[xs[i] - (xs[i - 1] ?? -99), (xs[i + 1] ?? 9999) - xs[i]]));

  // The line is one stop for Tab; the arrows walk along it.
  const listRef = useRef<HTMLOListElement>(null);
  const [stop, setStop] = useState<string | null>(null);
  const stopId = marks.some((m) => m.id === stop) ? stop : (marks[model.nextIndex] ?? marks[last])?.id;
  const walk = (event: KeyboardEvent, index: number) => {
    const to = event.key === "ArrowRight" ? Math.min(last, index + 1) : event.key === "ArrowLeft" ? Math.max(0, index - 1) : event.key === "Home" ? 0 : event.key === "End" ? last : -1;
    if (to < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    setStop(marks[to].id);
    listRef.current?.querySelector<HTMLElement>(`[data-m4-opens="${CSS.escape(marks[to].id)}"]`)?.focus();
  };
  const opens = (m: M4Mark, index: number) => openerOf(dates, m.photo) && dates && {
    "aria-label": openLabel(m.sr, dates.privateIds.has(m.id), photoWord(dates, m.photo), m.photos.length),
    "aria-haspopup": "dialog" as const,
    "aria-expanded": dates.openId === m.id,
    "data-m4-opens": m.id,
    // A guest's line has few to stop at, with gaps between, so each is its own stop.
    tabIndex: dates.photosOnly || m.id === stopId ? 0 : -1,
    onClick: () => { setStop(m.id); setTipOpen(-1); dates.open(m.id); },
    onKeyDown: (event: KeyboardEvent) => { if (!dates.photosOnly) walk(event, index); },
  };

  // A date that has just moved slides to its new place, so the owner sees where it went.
  const shownAt = useRef<ReadonlyMap<string, Readonly<{ x: number; date: string }>>>(new Map());
  const measuredAt = useRef(width);
  useLayoutEffect(() => {
    const was = shownAt.current;
    const sameWidth = measuredAt.current === width;
    measuredAt.current = width;
    shownAt.current = new Map(marks.map((m, i) => [m.id, { x: xs[i], date: m.date }]));
    if (!dates || !sameWidth || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (!marks.some((m) => { const old = was.get(m.id); return old && old.date !== m.date; })) return;
    for (const el of listRef.current?.children ?? []) {
      const id = el.querySelector<HTMLElement>("[data-m4-mark]")?.dataset.m4Mark;
      const from = id ? was.get(id)?.x : undefined;
      const to = id ? shownAt.current.get(id)?.x : undefined;
      if (from === undefined || to === undefined || from === to) continue;
      el.animate([{ transform: `translateX(${from - to}px)` }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
    }
  });

  return (
    <section ref={ref} className={styles.railSection} data-photos={layout.photos ? "" : undefined} aria-labelledby={hid}>
      <h2 id={hid} className={styles.sr}>{model.listHeading}</h2>
      {landing && marks.length > 1 ? (
        <div className={`${styles.rail} ${styles.railDraw}`} aria-hidden="true" style={places.rail} />
      ) : arrival || lone ? (
        // One element from the arrival on, so adding a date or ending the arrival never draws it again.
        <div className={`${styles.rail} ${arrival ? styles.railDraw : ""}`} aria-hidden="true" style={marks.length > 1 ? places.rail : { left: 0, width: places.rail.left }} />
      ) : marks.length > 1 ? <div className={styles.rail} aria-hidden="true" style={places.rail} /> : null}
      {places.doneWidth !== null ? <div className={styles.railDone} aria-hidden="true" style={{ left: places.rail.left, width: places.doneWidth }} /> : null}
      <ol ref={listRef} className={styles.railList}>
        {marks.map((m, i) => {
          const node = layout.nodes[i];
          const a = node.label;
          const at = openerOf(dates, m.photo);
          const strong = m.isNext || m.isFinal || (m.forYou && m.state !== "done" && m.state !== "passed");
          const settled = m.state === "done" || m.state === "passed";
          const fyFlag = m.forYou && !settled && !m.isNext;
          const hasFlag = (m.isNext && !model.after) || fyFlag;
          const flagNamed = !a && hasFlag;
          const flagBase = m.isNext ? (m.state === "today" ? "Today" : "Next") : model.fyWord;
          const flagText = flagNamed ? `${flagBase} · ${m.title} · ${m.dateShort}` : flagBase;
          const fa = flagNamed ? (xs[i] > width - 160 ? "right" : xs[i] < 160 ? "left" : "center") : (a ?? "center");
          const flagPos = fa === "left" ? { left: 0 } : fa === "right" ? { right: 0 } : { left: "50%", transform: "translateX(-50%)" };
          const tipPos = a === "left" ? { left: -14 } : a === "right" ? { right: -14 } : { left: 0, transform: "translateX(-50%)" };
          return (
            // Keyed by the date itself, so the saved row taking over from the drawn one is the same mark.
            <li key={keyed ? arrivalKey(marks, i) : m.id} className={`${styles.node} ${landing ? styles.markLand : arrival && m.isFinal ? styles.markIn : fresh?.includes(sayKey(m)) ? styles.markAdd : ""}`} style={landing ? { left: places.nodes[i].left, "--land": i } as CSSProperties : { left: places.nodes[i].left }}>
              {a && !at ? <span className={styles.sr}>{m.sr}</span> : null}
              {hasFlag ? (
                <span aria-hidden="true" className={`${styles.flag} ${m.isNext ? styles.flagNext : ""}`} style={flagPos}>
                  {flagText}
                </span>
              ) : null}
              <span aria-hidden="true" className={`${styles.dotBox} ${dates?.openId === m.id ? styles.dotOpen : ""}`} data-m4-mark={m.id}>
                {m.photo ? <PhotoDot mark={m} photo={m.photo} after={model.after}><MarkDot mark={m} after={model.after} /></PhotoDot> : <MarkDot mark={m} after={model.after} />}
              </span>
              {m.photo ? <PhotoPeek id={m.id} photos={m.photos} x={xs[i]} width={width} caption={a ? null : `${m.title} · ${m.dateShort}`} lifts={dates?.photosOnly} /> : null}
              {!a ? (
                <button
                  type="button"
                  className={`${styles.nodeBtn} ${at ? styles.nodeBtnOpens : ""}`}
                  aria-label={m.sr}
                  data-m4-tip=""
                  onClick={() => { setTipOpen(tipOpen === i ? -1 : i); setTipOff(-1); }}
                  onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setTipOpen(-1); setTipOff(i); } }}
                  style={at ? { "--reach": `${reachAt(i)}px` } as CSSProperties : undefined}
                  {...opens(m, i)}
                  onBlur={() => { if (tipOpen === i || tipOff === i) { setTipOpen(-1); setTipOff(-1); } }}
                  onMouseLeave={() => { if (tipOff === i) setTipOff(-1); }}
                >
                  {/* With a photo, the picture over the mark carries the words. */}
                  {m.photo ? null : <span className={`${styles.tip} ${tipOpen === i ? styles.tipOpen : ""} ${tipOff === i ? styles.tipOff : ""}`} aria-hidden="true">
                    <span className={styles.tipInner} style={tipPos}>
                      {m.title} · {m.dateShort}{m.state === "passed" ? " · date passed" : ""}{dates?.privateIds.has(m.id) ? " · just for you" : ""}
                    </span>
                  </span>}
                </button>
              ) : null}
              {a ? (() => {
                const words = (
                  <>
                    <span className={`${styles.nodeTitle} ${strong ? styles.nodeTitleStrong : ""} ${settled && !m.isFinal ? styles.nodeTitleDone : ""}`}>{m.title}</span>
                    <span className={styles.nodeDate}>
                      {m.dateShort}
                      {m.state === "passed" && !(m.photo && model.viewer === "guest") ? (m.forYou ? " · Deadline passed" : " · Date passed") : ""}
                      {dates?.privateIds.has(m.id) ? <PrivateMark /> : null}
                    </span>
                  </>
                );
                const place = { left: places.nodes[i].labelLeft, width: places.nodes[i].labelWidth, textAlign: a };
                // The label and its dot are one button.
                return at
                  ? <button type="button" className={`${styles.nodeLabel} ${styles.nodeOpens}`} style={{ ...place, "--dot": `calc(14px - (${typeof place.left === "number" ? `${place.left}px` : place.left}))`, "--reach": `${reachAt(i)}px` } as CSSProperties} {...opens(m, i)}>{words}</button>
                  : <span aria-hidden="true" className={styles.nodeLabel} style={place}>{words}</span>;
              })() : null}
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true">
        {places.monthLines.map((l, i) => <span key={`l${i}`} className={styles.monthLine} style={{ left: l.left, width: l.width }} />)}
        {places.monthBreaks.map((x, i) => (
          <span key={`b${i}`} className={styles.monthBreak} style={{ left: x, marginLeft: -5 }}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"><path d="M2 9L5 1" /><path d="M5 9L8 1" /></svg>
          </span>
        ))}
        {layout.months.map((m, i) => <span key={`m${i}`} className={styles.month} style={places.months[i]}>{m.text}</span>)}
      </div>
    </section>
  );
}
