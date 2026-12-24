"use client";

/**
 * The line on a phone: down the page, date under date. The latest photos lead,
 * then everything from the beginning along one line, today on it, what is
 * still to come, and the wedding day. A thumb goes through a date's photos
 * sideways, and the page goes up and down as always.
 */

import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { PrivateMark, sayKey } from "../m4/m4-rail";
import type { M4Mark, M4Model } from "../m4/m4-model";
import { restOf } from "./glide-layout";
import { DayCard, Pressed, RingMark, Tags, opensLabel, type GlideDates, type GlideHome } from "./glide-line";
import { Bars, Shots, shotsLabel } from "./glide-shots";
import { dayOf, farOf, monthOf, subOf, thisYear, yearOf } from "./glide-words";
import { calm, later } from "./motion";
import { Reel, swipe } from "./reel";
import styles from "./glide.module.css";

/** Past this many dates to come, the rest are one press away. */
const FOLD = 8;
const SHOWN = 5;

const short = (mark: M4Mark) => `${mark.dateLong.slice(0, 3)} ${mark.dateShort} ${yearOf(mark)}`;

/** One date's photos, across the page. */
type Homes = Map<string, GlideHome>;
/** Whether the page has been on screen: a photo that comes after that opens its window. */
type Settled = { current: boolean };
function Window({ mark, dates, onPhoto, peeks, big, at, rest, setK, homes, settled }: Pick<GlideDates, "dates" | "onPhoto"> & { mark: M4Mark; peeks?: boolean; big?: boolean; at: number; rest: number; setK(k: number): void; homes: Homes; settled: Settled }) {
  const { photos } = mark;
  const [warm, setWarm] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const reelRef = useRef<Reel | null>(null);
  const swiped = useRef(false);
  const atRef = useRef(at);
  useEffect(() => { atRef.current = at; });

  useEffect(() => {
    const box = boxRef.current;
    if (!box || photos.length < 2) return;
    const reel = new Reel(photos.length, rest, setK);
    reelRef.current = reel;
    const size = () => { reel.width = box.clientWidth; };
    size();
    reel.bind(box);
    if (atRef.current !== rest) reel.jump(atRef.current);
    window.addEventListener("resize", size);
    const off = swipe(box, () => { size(); return reel; }, (moved) => { swiped.current = moved; });
    // The others are fetched as the photo comes near, so a thumb never waits.
    const calls: (() => void)[] = [];
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      setWarm(true);
      if (!peeks || calm()) return;
      // Once: a little of the next one and back. There is more here.
      calls.push(later(1700, () => {
        if (reel.touched) return;
        reel.aim(rest + (rest > 0 ? -0.3 : 0.3), 8);
        calls.push(later(650, () => { if (!reel.touched) reel.aim(rest, 9); }));
      }));
    }, { threshold: 0.2 });
    near.observe(box);
    return () => { off(); near.disconnect(); window.removeEventListener("resize", size); for (const call of calls) call(); reelRef.current = null; };
  }, [peeks, photos.length, rest, setK]);
  useEffect(() => { reelRef.current?.clear(); }, [at]);
  useEffect(() => {
    if (settled.current && !calm()) boxRef.current?.animate([{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 700, easing: "cubic-bezier(0.23, 1, 0.32, 1)" });
  }, [settled]);
  useEffect(() => {
    const go: GlideHome = (_, k, reveal) => {
      const box = boxRef.current;
      if (!box || box.clientWidth === 0) return;
      if (reelRef.current) reelRef.current.touched = true;
      flushSync(() => { setWarm(true); setK(k); });
      reelRef.current?.jump(k);
      const { top, bottom } = box.getBoundingClientRect();
      if (reveal && (top < 70 || bottom > window.innerHeight - 30)) box.scrollIntoView({ block: "center" });
    };
    homes.set(mark.id, go);
    return () => { if (homes.get(mark.id) === go) homes.delete(mark.id); };
  }, [homes, mark.id, setK]);

  const onKeyDown = (event: KeyboardEvent) => {
    const side = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!side || !reelRef.current) return;
    event.preventDefault();
    setWarm(true);
    reelRef.current.touched = true;
    reelRef.current.aim(reelRef.current.goal + side, 13);
  };
  return (
    <div ref={boxRef} className={`${styles.window} ${big ? styles.windowBig : ""}`}>
      <button
        type="button" className={styles.press} aria-haspopup="dialog" data-glide-photo={mark.id}
        data-m4-opens={dates && !dates.photosOnly ? undefined : mark.id}
        aria-label={shotsLabel(mark.sr, Boolean(dates?.privateIds.has(mark.id)), photos.length, mark.title)}
        onKeyDown={onKeyDown}
        onClick={(event) => { if (swiped.current && event.detail > 0) { swiped.current = false; return; } onPhoto(mark.id, reelRef.current?.goal ?? at); }}
      >
        <Shots id={mark.id} photos={photos} shown={at} warm={warm} eager={Boolean(peeks)} />
        <Bars count={photos.length} shown={at} />
      </button>
    </div>
  );
}

/** A date's words. For the owner they open its card. */
function Words({ mark, model, dates, edits = false, tag, nth }: Pick<GlideDates, "dates" | "edits"> & { mark: M4Mark; model: M4Model; tag?: string | null; nth: string | null }) {
  const inner = (
    <>
      <span className={styles.wTitle}>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}{tag ? <span className={styles.next}>{tag}</span> : <Tags mark={mark} model={model} />}</span>
      <span className={styles.wFar}>{farOf(mark)}</span>
      <span className={styles.wWhen}>{short(mark)}</span>
      {nth ? <span className={styles.wNth}>{nth}</span> : null}
      {mark.detail ? <span className={styles.wMore}>{mark.detail.replace(" · ", ", ")}</span> : null}
    </>
  );
  if (!dates || dates.photosOnly) return <div aria-hidden="true" className={styles.words}>{inner}</div>;
  return <button type="button" className={`${styles.words} ${styles.opens}`} data-m4-opens={mark.id} aria-haspopup="dialog" aria-expanded={dates.openId === mark.id} aria-label={opensLabel(mark, dates.privateIds.has(mark.id), edits)} onClick={() => dates.open(mark.id)}>{inner}</button>;
}

/** A date with photos: its words, and the window under them. */
function Dated({ mark, model, tag, edits, ...rest }: Pick<GlideDates, "dates" | "onPhoto" | "edits"> & { mark: M4Mark; model: M4Model; tag?: string | null; peeks?: boolean; homes: Homes; settled: Settled }) {
  const { length } = mark.photos;
  const first = restOf(length);
  const [k, setK] = useState(first);
  const [had, setHad] = useState(length);
  if (had !== length) {
    // The photo that was just added is the one to look at.
    if (length > had) setK(length - 1);
    setHad(length);
  }
  const at = k < length ? k : first;
  return (
    <>
      <Words mark={mark} model={model} dates={rest.dates} edits={edits} tag={tag} nth={length > 1 ? `${at + 1} of ${length}` : null} />
      <Window mark={mark} {...rest} big={mark.isFinal} at={at} rest={first} setK={setK} />
    </>
  );
}

export function GlideDown({ model, dates, onPhoto, onSeeAll, fresh, edits, kept, home, lead, calendar, offer }: GlideDates & {
  model: M4Model;
  /** On the last days: the plan for the day, before anything else. */
  lead?: ReactNode;
  /** The calendar's button, inside the wedding day's own block. */
  calendar?: ReactNode;
  /** Dates to add, right under the latest. */
  offer?: ReactNode;
}) {
  const { marks, after } = model;
  const [all, setAll] = useState(false);
  const [homes] = useState<Homes>(() => new Map());
  const settled = useRef(false);
  useEffect(() => { settled.current = true; return () => { settled.current = false; }; }, []);
  useImperativeHandle(home, () => (id, k, reveal) => homes.get(id)?.(id, k, reveal), [homes]);
  const cover = useMemo(() => {
    if (after) return marks.find((mark) => mark.isFinal && mark.photos.length > 0) ?? null;
    const last = marks.filter((mark) => mark.photos.length > 0 && mark.daysUntil <= 0).at(-1);
    return last && marks.indexOf(last) > 0 ? last : null;
  }, [after, marks]);
  const coming = marks.filter((mark) => mark.daysUntil > 0);
  const lean = coming.filter((mark) => mark.photos.length === 0 && !mark.isFinal);
  const past = marks.filter((mark) => mark.daysUntil <= 0 && mark.photos.length === 0 && !mark.isFinal);
  const isFresh = useCallback((mark: M4Mark) => Boolean(fresh?.includes(sayKey(mark))), [fresh]);
  // Folded: the far end of what is to come, and the older words among what has been. Never a date just added.
  const folded = new Set(all ? [] : [...(lean.length > FOLD ? lean.slice(SHOWN) : []), ...(past.length > FOLD ? past.slice(0, -SHOWN) : [])].filter((mark) => !kept?.has(mark.id)));
  const todayAt = after ? -1 : marks.findIndex((mark) => mark.daysUntil > 0);
  const firstShot = cover ?? marks.find((mark) => mark.photos.length > 1) ?? null;
  const year = thisYear(marks);
  const items: ReactNode[] = [];
  let hidden: M4Mark[] = [];
  const unfold = (key: string) => {
    if (hidden.length === 0) return;
    const n = hidden.length;
    const gone = hidden[0].daysUntil <= 0;
    hidden = [];
    items.push(<li key={`more-${key}`} className={styles.item} data-gone={gone ? "" : undefined}><i className={styles.spot} aria-hidden="true" /><button type="button" className={styles.moreBtn} onClick={() => setAll(true)}>Show {n} {gone ? "earlier" : "more"} {n === 1 ? model.noun.one : model.noun.many}</button></li>);
  };
  /** The date the ring stands on: today's, or the wedding once it has been. Else today has a line of its own. */
  const ringed = after ? marks.find((mark) => mark.isFinal) : marks.find((mark) => mark.daysUntil === 0);
  const today = <li key="today" className={`${styles.item} ${styles.itemToday}`} aria-hidden="true"><span className={styles.ringDown}><RingMark /></span>Today</li>;
  marks.forEach((mark, i) => {
    if (i === todayAt) { unfold("past"); if (!ringed) items.push(today); }
    if (folded.has(mark)) { hidden.push(mark); return; }
    unfold(mark.id);
    const gone = mark.daysUntil <= 0 || after;
    const attrs = { "data-gone": gone ? "" : undefined, "data-now": mark === ringed && !after ? "" : undefined };
    const spot = mark === ringed ? <span className={styles.ringDown} aria-hidden="true"><RingMark /></span> : <i className={styles.spot} aria-hidden="true" />;
    const pop = isFresh(mark) ? styles.pop : "";
    if (mark === cover) {
      items.push(
        <li key={mark.id} className={`${styles.item} ${styles.itemAgain}`} {...attrs}>{spot}
          <button type="button" className={styles.again} aria-haspopup="dialog" aria-label={`${mark.title}, ${mark.dateLong}.${dates?.privateIds.has(mark.id) ? " Just for you." : ""} Open its photos.`} onClick={() => onPhoto(mark.id, 0)}>
            <span className={styles.thumb}><Shots id={mark.id} photos={mark.photos.slice(0, 1)} shown={0} warm={false} eager={false} lifts={false} /></span>
            <span><b>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}</b><span>{short(mark)}</span></span>
          </button>
        </li>,
      );
    } else if (mark.photos.length > 0) {
      items.push(
        <li key={mark.id} className={`${styles.item} ${styles.itemPhoto} ${mark.isFinal ? styles.itemBig : ""}`} {...attrs}>{spot}
          <Dated mark={mark} model={model} dates={dates} onPhoto={onPhoto} edits={edits} homes={homes} settled={settled} peeks={mark === firstShot} />
        </li>,
      );
    } else if (mark.isFinal) {
      items.push(<li key={mark.id} className={`${styles.item} ${styles.itemDay}`} {...attrs}>{spot}<DayCard mark={mark} model={model} dates={dates} />{calendar ? <div className={styles.dayCal}>{calendar}</div> : null}</li>);
    } else {
      items.push(
        <li key={mark.id} className={`${styles.item} ${styles.itemLean} ${pop}`} {...attrs}>{spot}
          <Pressed mark={mark} dates={dates} className={styles.leanIn}>
            <span className={styles.leanDay}>{dayOf(mark)}<small>{monthOf(mark)}{yearOf(mark) === year ? "" : ` ${yearOf(mark)}`}</small></span>
            <span className={styles.leanWords}><b>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}<Tags mark={mark} model={model} /></b><span>{subOf(mark)}</span></span>
          </Pressed>
        </li>,
      );
    }
  });
  unfold("end");
  if (todayAt < 0 && !after && !ringed && marks.length > 0) items.push(today);

  return (
    <div className={styles.down}>
      {lead}
      {cover ? (
        <section className={styles.cover} aria-label={cover.title}>
          <Dated mark={cover} model={model} dates={dates} onPhoto={onPhoto} edits={edits} homes={homes} settled={settled} tag={after ? null : "Latest"} peeks />
        </section>
      ) : null}
      {offer}
      {cover ? <h2 className={styles.began}>From the beginning</h2> : null}
      <ol className={styles.spine} aria-label="Dates, in order">{items}</ol>
      {model.many ? <button type="button" className={styles.moreBtn} aria-haspopup="dialog" onClick={onSeeAll}>See all {marks.length} {model.noun.many}</button> : null}
    </div>
  );
}
