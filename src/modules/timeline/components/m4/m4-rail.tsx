"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { railLayout, type M4Mark, type M4Model } from "./m4-model";
import styles from "./m4.module.css";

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
 * single mark. `fresh`: dates added a moment ago, which pop in once.
 */
export function M4Rail({ model, today, arrival, keyed, lone, fresh }: { model: M4Model; today: string; arrival?: boolean; keyed?: boolean; lone?: boolean; fresh?: readonly string[] }) {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
  const [tipOpen, setTipOpen] = useState(-1);
  const [tipOff, setTipOff] = useState(-1);
  const hid = useId();

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(Math.max(320, Math.round(el.getBoundingClientRect().width)));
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
  const marks = model.marks;
  const xs = layout.nodes.map((n) => n.x);
  const last = marks.length - 1;
  const lw = layout.labelWidth;

  return (
    <section ref={ref} className={styles.railSection} aria-labelledby={hid}>
      <h2 id={hid} className={styles.sr}>{model.listHeading}</h2>
      {arrival || lone ? (
        // One element from the arrival on, so adding a date or ending the arrival never draws it again.
        <div className={`${styles.rail} ${arrival ? styles.railDraw : ""}`} aria-hidden="true" style={marks.length > 1 ? { left: xs[0], width: Math.max(0, xs[last] - xs[0]) } : { left: 0, width: Math.max(0, xs[0]) }} />
      ) : marks.length > 1 ? <div className={styles.rail} aria-hidden="true" style={{ left: xs[0], width: Math.max(0, xs[last] - xs[0]) }} /> : null}
      {layout.doneEnd > xs[0] ? <div className={styles.railDone} aria-hidden="true" style={{ left: xs[0], width: Math.max(0, layout.doneEnd - xs[0]) }} /> : null}
      <ol className={styles.railList}>
        {marks.map((m, i) => {
          const node = layout.nodes[i];
          const a = node.label;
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
            <li key={keyed ? arrivalKey(marks, i) : m.id} className={`${styles.node} ${arrival && m.isFinal ? styles.markIn : fresh?.includes(sayKey(m)) ? styles.markAdd : ""}`} style={{ left: xs[i] - 14 }}>
              {a ? <span className={styles.sr}>{m.sr}</span> : null}
              {hasFlag ? (
                <span aria-hidden="true" className={`${styles.flag} ${m.isNext ? styles.flagNext : ""}`} style={flagPos}>
                  {flagText}
                </span>
              ) : null}
              <span aria-hidden="true" className={styles.dotBox}>
                <MarkDot mark={m} after={model.after} />
              </span>
              {!a ? (
                <button
                  type="button"
                  className={styles.nodeBtn}
                  aria-label={m.sr}
                  data-m4-tip=""
                  onClick={() => { setTipOpen(tipOpen === i ? -1 : i); setTipOff(-1); }}
                  onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); setTipOpen(-1); setTipOff(i); } }}
                  onBlur={() => { if (tipOpen === i || tipOff === i) { setTipOpen(-1); setTipOff(-1); } }}
                  onMouseLeave={() => { if (tipOff === i) setTipOff(-1); }}
                >
                  <span className={`${styles.tip} ${tipOpen === i ? styles.tipOpen : ""} ${tipOff === i ? styles.tipOff : ""}`} aria-hidden="true">
                    <span className={styles.tipInner} style={tipPos}>
                      {m.title} · {m.dateShort}{m.state === "passed" ? " · date passed" : ""}
                    </span>
                  </span>
                </button>
              ) : null}
              {a ? (
                <span aria-hidden="true" className={styles.nodeLabel} style={{ left: node.labelOffset, width: lw, textAlign: a }}>
                  <span className={`${styles.nodeTitle} ${strong ? styles.nodeTitleStrong : ""} ${settled && !m.isFinal ? styles.nodeTitleDone : ""}`}>{m.title}</span>
                  <span className={styles.nodeDate}>
                    {m.dateShort}
                    {m.state === "passed" ? (m.forYou ? " · Deadline passed" : " · Date passed") : ""}
                  </span>
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true">
        {layout.monthLines.map((l, i) => <span key={`l${i}`} className={styles.monthLine} style={{ left: l.left, width: l.width }} />)}
        {layout.monthBreaks.map((x, i) => (
          <span key={`b${i}`} className={styles.monthBreak} style={{ left: x - 5 }}>
            <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"><path d="M2 9L5 1" /><path d="M5 9L8 1" /></svg>
          </span>
        ))}
        {layout.months.map((m, i) => <span key={`m${i}`} className={styles.month} style={{ left: m.left, width: m.width }}>{m.text}</span>)}
      </div>
    </section>
  );
}
