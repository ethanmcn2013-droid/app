"use client";

/**
 * The line on a wide page: every date in order, one of them open. Going onto a
 * photo opens it and the others make room; going across the open one glides
 * through its photos; a press opens the large view. Dates with no photo are
 * words in a list, and the wedding day is a card of its own until it has one.
 *
 * The settled line is CSS, from the server on (`glide-layout`). `LineEngine`
 * only moves it from one settled place to the next.
 */

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from "react";
import { flushSync } from "react-dom";
import { PrivateMark, openLabel, sayKey, type OpenDate } from "../m4/m4-rail";
import type { M4Mark, M4Model } from "../m4/m4-model";
import { CSS_OPS, blocksOf, lengthOf, lineOf, openAtFirst, overOf, placesOf, restOf, shiftOf, sizesOf, spotOf, type GlideBlock, type GlideRow, type SizeName } from "./glide-layout";
import { Bars, Shots, shotsLabel } from "./glide-shots";
import { dayOf, farOf, monthOf, subOf, thisYear, yearOf, yearsSaid } from "./glide-words";
import { LineEngine, settle } from "./line-engine";
import { calm, later } from "./motion";
import { swipe } from "./reel";
import styles from "./glide.module.css";

export type GlideDates = Readonly<{
  /** Owner: every date opens its card. Left out, the page only reads. */
  dates?: OpenDate;
  /** The large view, at this photo of this date. */
  onPhoto(id: string, k: number): void;
  onSeeAll(): void;
  fresh?: readonly string[];
  /** The couple can change what they open. Off on an archived plan. */
  edits?: boolean;
  /** Dates added on this page, by id. They are never folded away. */
  kept?: ReadonlySet<string>;
  /** Settles on a photo of a date at once, for the large view to put it back there. `reveal`: brings it into sight too. */
  home?: Ref<GlideHome>;
}>;
export type GlideHome = (id: string, k: number, reveal: boolean) => void;

const inCss = (name: SizeName) => (name === "T" ? "100cqw" : `var(--g-${name})`);
/** The small file is this wide. The large one is fetched only where that is too little. */
const SMALL_WIDTH = 960;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Where today is on the line. */
export function RingMark() {
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" fill="none" stroke="currentColor" strokeWidth="2.4" /><circle cx="12" cy="12" r="4.6" fill="currentColor" /></svg>;
}
/** The words that say what a date is: next, or for the guests to do. */
export function Tags({ mark, model }: { mark: M4Mark; model: M4Model }) {
  return (
    <>
      {mark.isNext && !mark.isFinal ? <span className={styles.next}>{mark.daysUntil === 0 ? "Today" : "Next"}</span> : null}
      {mark.forYou && mark.daysUntil >= 0 && mark.state !== "done" ? <span className={styles.forYou}>{model.fyWord}</span> : null}
    </>
  );
}

export function GlideLine({ model, dates, onPhoto, onSeeAll, fresh, edits = false, kept, arrive, home }: GlideDates & { model: M4Model; arrive?: boolean }) {
  const { marks, after } = model;
  const blocks = useMemo(() => blocksOf(marks, (mark) => Boolean(kept?.has(mark.id))), [kept, marks]);
  const [picked, setPicked] = useState<string | null>(null);
  const openId = marks.some((mark) => mark.id === picked && mark.photos.length > 0) ? picked : openAtFirst(marks, after);
  const line = useMemo(() => lineOf(blocks, openId), [blocks, openId]);
  const open = line.open >= 0 ? line.blocks[line.open] : null;
  const count = open?.photos ?? 0;
  // The photo that lies in the open window. Everywhere else it is the one it rests on.
  const [place, setPlace] = useState<{ id: string; k: number } | null>(null);
  const at = open && place?.id === open.key && place.k < count ? place.k : restOf(count);
  // A photo that was just added is the one to look at, on a tile that opens for it.
  const [had, setHad] = useState(() => new Map(marks.map((mark) => [mark.id, mark.photos.length])));
  const grown = marks.find((mark) => had.has(mark.id) && mark.photos.length > had.get(mark.id)!);
  if (marks.some((mark) => had.get(mark.id) !== mark.photos.length)) {
    setHad(new Map(marks.map((mark) => [mark.id, mark.photos.length])));
    if (grown) { setPicked(grown.id); setPlace({ id: grown.id, k: grown.photos.length - 1 }); }
  }
  // What the keyboard is on, where that is not the open photo; and how far the line has been moved along.
  const [on, setOn] = useState<string | null>(null);
  const [from, setFrom] = useState(0);
  const [warm, setWarm] = useState(false);
  const [sharp, setSharp] = useState(false);

  const added = fresh?.length ? marks.find((mark) => fresh.includes(sayKey(mark))) : undefined;
  const sight = Math.max(0, blocks.findIndex((block) => (added ? block.marks.includes(added) : on ? block.marks.some((mark) => mark.id === on) : block === open)));

  // Until somebody goes onto it, the line shows what is next as well as what is open.
  const until = picked === null && on === null && !added ? Math.max(sight, blocks.findIndex((block) => block.marks.some((mark) => mark.isNext))) : sight;

  const boxRef = useRef<HTMLDivElement>(null);
  /** As wide as the line is. The box around it leaves room for a focus ring. */
  const rowRef = useRef<HTMLOListElement>(null);
  const engineRef = useRef<LineEngine | null>(null);
  const pickRef = useRef<(key: string, k?: number) => void>(() => undefined);
  const pick = (key: string, k?: number) => {
    const engine = engineRef.current;
    const was = engine?.openKey;
    if (k !== undefined) { engine?.reel(key)?.jump(k); setPlace({ id: key, k }); }
    else if (key !== was) setPlace(null);
    if (was && was !== key) engine?.rest(was);
    setPicked(key);
    setOn(null);
    setWarm(true);
  };
  useIsoLayoutEffect(() => { pickRef.current = pick; });

  const measure = useCallback((move: boolean) => {
    const row = rowRef.current;
    const engine = engineRef.current;
    if (!row || !engine || row.clientWidth === 0) return;
    const next = settle(line, after, row.getBoundingClientRect().width, window.innerHeight, sight, from, until);
    engine.sync(next, move);
    setSharp(next.sizes.W * window.devicePixelRatio > SMALL_WIDTH * 1.05);
    // Where it is moved along to is where it moves on from.
    if (Math.abs(next.shift - from) > 0.5) setFrom(next.shift);
  }, [after, from, line, sight, until]);

  useIsoLayoutEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const engine = new LineEngine(box, (key) => pickRef.current(key), (key, k) => setPlace({ id: key, k }));
    engineRef.current = engine;
    const mouse = (event: PointerEvent) => event.pointerType === "mouse" && !event.buttons;
    const over = (event: PointerEvent) => { if (mouse(event)) engine.over(event); };
    const leave = (event: PointerEvent) => { if (event.pointerType === "mouse") engine.leave(); };
    const near = () => setWarm(true);
    box.addEventListener("pointermove", over);
    box.addEventListener("pointerleave", leave);
    box.addEventListener("pointerenter", near);
    const off = swipe(box, (target) => { const key = target.closest<HTMLElement>("[data-tile]")?.dataset.tile; return key && key === engine.openKey ? engine.reel(key) : null; }, (moved) => { if (moved) box.dataset.swiped = ""; else delete box.dataset.swiped; });
    return () => {
      box.removeEventListener("pointermove", over);
      box.removeEventListener("pointerleave", leave);
      box.removeEventListener("pointerenter", near);
      off();
      engine.stop();
      engineRef.current = null;
    };
  }, []);
  useIsoLayoutEffect(() => { measure(true); }, [measure]);
  const measureRef = useRef(measure);
  useIsoLayoutEffect(() => { measureRef.current = measure; });
  useImperativeHandle(home, () => (id, k, reveal) => {
    const row = rowRef.current;
    if (!row || row.clientWidth === 0) return;
    flushSync(() => pickRef.current(id, k));
    measureRef.current(false);
    // A hand that lies there changes nothing until it moves on.
    engineRef.current?.hold(id);
    const box = row.getBoundingClientRect();
    if (reveal && (box.bottom < 80 || box.top > window.innerHeight - 80)) row.scrollIntoView({ block: "center" });
  }, []);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const again = () => measure(false);
    let width = box.clientWidth;
    const seen = new ResizeObserver(() => { if (box.clientWidth !== width) { width = box.clientWidth; again(); } });
    seen.observe(box);
    window.addEventListener("resize", again);
    return () => { seen.disconnect(); window.removeEventListener("resize", again); };
  }, [measure]);
  // The page now says the same as the reel, so the reel's own styles can come off.
  useIsoLayoutEffect(() => { if (open) engineRef.current?.reel(open.key)?.clear(); }, [at, open]);

  // Once, soon after the page opens: a little of the next photo and back. There is more here.
  const peekKey = count > 1 && !line.laid ? open?.key : undefined;
  const peeked = useRef(false);
  useEffect(() => {
    if (!peekKey || peeked.current || calm()) return;
    const start = later(900, () => setWarm(true));
    const go = later(1700, () => {
      const reel = engineRef.current?.reel(peekKey);
      peeked.current = true;
      if (!reel || reel.touched || document.querySelector("dialog[open], [data-m4-card]")) return;
      reel.aim(reel.rest + (reel.rest > 0 ? -0.3 : 0.3), 8);
      later(650, () => { if (!reel.touched) reel.aim(reel.rest, 9); });
    });
    return () => { start(); go(); };
  }, [peekKey]);

  // ── Keys ────────────────────────────────────────────────────────────────
  /** An arrow has already said which photo; the focus that follows says nothing. */
  const keyed = useRef(false);
  const stops = () => [...(boxRef.current?.querySelectorAll<HTMLElement>("[data-stop]") ?? [])];
  const goTo = (el: HTMLElement | undefined, side: number) => {
    if (!el) return;
    const key = el.dataset.key;
    const photos = key ? blocks.find((block) => block.key === key)?.photos ?? 0 : 0;
    if (key && photos > 0) { pick(key, side > 0 ? 0 : photos - 1); engineRef.current?.hold(key); }
    keyed.current = true;
    el.focus({ preventScroll: true });
    keyed.current = false;
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const all = stops();
    const here = all.indexOf(document.activeElement as HTMLElement);
    if (here < 0) return;
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      goTo(event.key === "Home" ? all[0] : all.at(-1), event.key === "Home" ? 1 : -1);
      return;
    }
    const list = Boolean(all[here].closest("[data-list]"));
    const side = event.key === "ArrowRight" || (list && event.key === "ArrowDown") ? 1 : event.key === "ArrowLeft" || (list && event.key === "ArrowUp") ? -1 : 0;
    if (!side) return;
    event.preventDefault();
    const engine = engineRef.current;
    const key = all[here].dataset.key;
    const reel = key && key === engine?.openKey ? engine.reel(key) : null;
    if (key && reel && reel.goal + side >= 0 && reel.goal + side < reel.n) {
      setWarm(true);
      engine!.hold(key);
      reel.aim(reel.goal + side, 13);
    } else goTo(all[here + side], side);
  };

  const places = useMemo(() => placesOf(line, after), [after, line]);
  const css = useMemo(() => {
    const sizes = sizesOf(CSS_OPS, line, "100cqw", "100vh");
    return Object.fromEntries(Object.entries(sizes).filter(([name]) => name !== "T").map(([name, value]) => [`--g-${name}`, value]));
  }, [line]);
  const shift = blocks.length > 0 ? shiftOf(CSS_OPS, places, sight, `${Math.round(from)}px`, inCss, until) : "0px";
  const over = blocks.length > 0 ? overOf(CSS_OPS, places, inCss) : "0px";
  /** What is held at the far edge is moved along by all there is, whatever the rest does. */
  const { pin } = places;
  const held = (i: number): CSSProperties => (pin >= 0 && i >= pin ? ({ "--g-S": "var(--g-over)" } as CSSProperties) : {});
  const heldAt = (i: number) => (pin >= 0 && i >= pin ? "" : undefined);
  const spot = (id: string) => lengthOf(CSS_OPS, spotOf(places, places.dots[id]), inCss);
  const ring = lengthOf(CSS_OPS, spotOf(places, places.ring), inCss);
  const said = useMemo(() => yearsSaid(marks), [marks]);
  const goneTo = after ? marks.length : marks.filter((mark) => mark.daysUntil <= 0).length;
  // A finger's first press on a closed photo opens it there. The next one opens the large view.
  const wasOpen = useRef<string | null>(null);

  const privately = (mark: M4Mark) => Boolean(dates?.privateIds.has(mark.id));

  return (
    <div className={styles.line} style={{ ...css, "--g-S": shift, "--g-over": over } as CSSProperties} data-laid={line.laid ? "" : undefined} data-pin={pin >= 0 ? "" : undefined}>
      <div ref={boxRef} className={styles.box} onKeyDown={onKeyDown} onPointerDownCapture={() => { wasOpen.current = engineRef.current?.openKey ?? null; }}>
        <ol ref={rowRef} className={styles.tiles} aria-label="Dates, in order">
          {blocks.map((block, i) => {
            const mark = block.marks[0];
            const isOpen = block === open;
            const style = { "--x": lengthOf(CSS_OPS, places.tiles[i].x, inCss), "--w": lengthOf(CSS_OPS, places.tiles[i].w, inCss), ...held(i), ...(line.laid && isOpen ? { "--at": at } : {}) } as CSSProperties;
            if (block.kind === "photo") {
              return (
                <li key={block.key} data-tile={block.key} data-held={heldAt(i)} className={`${styles.tile} ${styles.photo}`} data-open={isOpen ? "" : undefined} style={style}>
                  <button
                    type="button"
                    data-stop="" data-key={block.key} data-glide-photo={mark.id}
                    data-m4-opens={dates && !dates.photosOnly ? undefined : mark.id}
                    className={styles.press}
                    aria-haspopup="dialog"
                    aria-label={shotsLabel(mark.sr, privately(mark), block.photos, mark.title)}
                    onFocus={(event) => { if (!keyed.current && event.currentTarget.matches(":focus-visible") && !isOpen) pick(block.key); }}
                    onClick={(event) => {
                      if (boxRef.current?.dataset.swiped !== undefined && event.detail > 0) return;
                      if (event.detail > 0 && wasOpen.current !== block.key) { pick(block.key); if ((event.nativeEvent as PointerEvent).pointerType !== "mouse") return; }
                      const reel = engineRef.current?.reel(block.key);
                      let k = reel?.goal ?? at;
                      if (line.laid && event.detail > 0) {
                        // Side by side, the one pressed is the one meant.
                        const layer = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-layer]")].findIndex((el) => { const box = el.getBoundingClientRect(); return event.clientX >= box.left && event.clientX <= box.right && document.elementsFromPoint(event.clientX, event.clientY).includes(el); });
                        if (layer >= 0) k = layer;
                      }
                      onPhoto(block.key, k);
                    }}
                  >
                    <Shots id={mark.id} photos={mark.photos} shown={isOpen ? at : restOf(block.photos)} warm={line.laid || (warm && (isOpen || marks.length < 13))} sharp={sharp && isOpen} eager={i < 9} />
                    {line.laid ? null : <Bars count={block.photos} shown={isOpen ? at : restOf(block.photos)} />}
                  </button>
                </li>
              );
            }
            if (block.kind === "day") return <li key={block.key} data-tile={block.key} data-held={heldAt(i)} className={`${styles.tile} ${styles.day} ${arrive ? styles.land : ""}`} style={style}><DayCard mark={mark} model={model} dates={dates} onFocus={() => setOn(mark.id)} /></li>;
            if (block.kind === "fold") {
              const n = block.marks.length;
              return (
                <li key={block.key} data-tile={block.key} data-held={heldAt(i)} className={`${styles.tile} ${styles.quiet} ${block.coming ? styles.coming : ""}`} style={style}>
                  <button type="button" data-stop="" className={`${styles.quietIn} ${styles.opens}`} aria-haspopup="dialog" aria-label={`${n} ${block.coming ? "more" : "earlier"} ${model.noun.many}, ${spanOf(block.marks)}. See all.`} onFocus={() => setOn(mark.id)} onClick={onSeeAll}>
                    <span className={styles.num}>{n}</span><span className={styles.mon}>{block.coming ? "more" : "earlier"} {model.noun.many}</span>
                  </button>
                </li>
              );
            }
            if (block.kind === "quiet") {
              return (
                <li key={block.key} data-tile={block.key} data-held={heldAt(i)} className={`${styles.tile} ${styles.quiet} ${block.coming ? styles.coming : ""}`} style={style}>
                  <Pressed mark={mark} dates={dates} className={styles.quietIn} onFocus={() => setOn(mark.id)}>
                    <span className={styles.num}>{dayOf(mark)}</span><span className={styles.mon}>{monthOf(mark)}</span>
                  </Pressed>
                </li>
              );
            }
            return (
              <li key={block.key} data-tile={block.key} data-held={heldAt(i)} data-list="" className={`${styles.tile} ${styles.list} ${block.kind === "past" ? styles.past : ""}`} style={style}>
                <List block={block} model={model} dates={dates} fresh={fresh} onSeeAll={onSeeAll} onFocus={setOn} />
              </li>
            );
          })}
        </ol>

        <div className={styles.track}>
          <i className={styles.rail} aria-hidden="true" />
          {/* Once today is held at the far edge, all before it is behind us and the line runs right up to it. */}
          <i data-line="gone" data-held={heldAt(places.ring.block)} className={`${styles.gone} ${arrive ? styles.drawn : ""}`} aria-hidden="true" style={{ "--x": ring, ...held(places.ring.block) } as CSSProperties} />
          {blocks.flatMap((block) => block.rows.flatMap((row) => ("mark" in row ? [row.mark] : row.more.slice(0, 1)))).map((mark) => (
            <i key={mark.id} data-dot={mark.id} data-held={heldAt(places.dots[mark.id].block)} aria-hidden="true" className={styles.dot} data-gone={marks.indexOf(mark) < goneTo ? "" : undefined} style={{ "--x": spot(mark.id), ...held(places.dots[mark.id].block) } as CSSProperties} />
          ))}
          {/* Where a date's card hangs from: in the page itself, because it is measured there and not where it is drawn. */}
          {marks.map((mark) => <span key={mark.id} data-m4-mark={mark.id} aria-hidden="true" className={styles.anchor} style={{ "--x": spot(mark.id), ...held(places.dots[mark.id].block) } as CSSProperties} />)}
          <span data-line="ring" data-held={heldAt(places.ring.block)} aria-hidden="true" className={styles.ring} style={{ "--x": ring, ...held(places.ring.block) } as CSSProperties}><RingMark /></span>
          {places.today ? <span data-line="today" data-held={heldAt(places.ring.block)} aria-hidden="true" className={styles.today} style={{ "--x": ring, ...held(places.ring.block) } as CSSProperties}><b data-side={places.today}>Today</b></span> : null}
        </div>

        <div className={styles.names} data-none={blocks.some((block) => block.kind === "photo" || block.kind === "quiet" || block.kind === "fold") ? undefined : ""} aria-hidden={dates && !dates.photosOnly ? undefined : true}>
          {blocks.map((block, i) => {
            if (block.kind !== "photo" && block.kind !== "quiet" && block.kind !== "fold") return null;
            const mark = block.marks[0];
            const isOpen = block === open;
            const place = { "--x": lengthOf(CSS_OPS, places.tiles[i].x, inCss), "--w": lengthOf(CSS_OPS, places.tiles[i].w, inCss), ...held(i) } as CSSProperties;
            // Its button has said it already.
            if (block.kind === "fold") return <div key={block.key} data-name={block.key} data-held={heldAt(i)} aria-hidden="true" className={styles.name} style={place}><span className={`${styles.when} ${styles.span}`}>{spanOf(block.marks)}</span></div>;
            const words = (
              <>
                <span className={styles.when}>
                  <span>{mark.dateShort}{said.has(mark.id) ? <span className={styles.year}> {yearOf(mark)}</span> : null}</span>
                  <Tags mark={mark} model={model} />
                  {isOpen && farOf(mark) ? <span>{farOf(mark)}</span> : null}
                  {isOpen && mark.detail && mark.daysUntil >= 0 && !mark.isFinal ? <span>{mark.detail}</span> : null}
                  {isOpen && count > 1 ? <span className={styles.nth}>{at + 1} of {count}</span> : null}
                </span>
                <span className={styles.what}>{privately(mark) ? <PrivateMark /> : null}{mark.title}</span>
              </>
            );
            return (
              <div key={block.key} data-name={block.key} data-held={heldAt(i)} className={styles.name} data-open={isOpen ? "" : undefined} style={place}>
                {dates && !dates.photosOnly ? (
                  // The tile is this date's stop on the way through with the keyboard. A photo's card is also in the large view.
                  <button type="button" tabIndex={-1} className={styles.nameBtn} data-m4-opens={mark.id} aria-haspopup="dialog" aria-expanded={dates.openId === mark.id} aria-label={opensLabel(mark, privately(mark), edits)} onClick={() => dates.open(mark.id)}>{words}</button>
                ) : <span className={styles.nameBtn}>{words}</span>}
              </div>
            );
          })}
        </div>
        {/* Behind what is held at the far edge, and over the rest, which goes on under it. */}
        {pin >= 0 ? <i data-line="pin" aria-hidden="true" className={styles.pin} style={{ "--x": lengthOf(CSS_OPS, places.tiles[pin].x, inCss), "--w": lengthOf(CSS_OPS, places.held, inCss), ...held(pin) } as CSSProperties} /> : null}
      </div>
    </div>
  );
}

/** What a date's button says: what it does, or, where nothing can be changed, the date itself. Never leaves out that it is the couple's alone. */
export const opensLabel = (mark: M4Mark, isPrivate: boolean, edits: boolean) => (edits ? `Edit ${mark.title}${isPrivate ? ". Just for you." : ""}` : openLabel(mark.sr, isPrivate));

/** "28 Mar to 14 Jun": the days a fold goes from and to. */
const spanOf = (marks: readonly M4Mark[]) => `${marks[0].dateShort} to ${marks.at(-1)!.dateShort}`;

/** A date in words. The owner opens it; a guest reads it. */
export function Pressed({ mark, dates, className, onFocus, children }: { mark: M4Mark; dates?: OpenDate; className: string; onFocus?: () => void; children: React.ReactNode }) {
  if (!dates || dates.photosOnly) return <span className={className}><span className={styles.sr}>{mark.sr}</span><span aria-hidden="true" className={styles.through}>{children}</span></span>;
  return (
    <button type="button" data-stop="" className={`${className} ${styles.opens}`} data-m4-opens={mark.id} aria-haspopup="dialog" aria-expanded={dates.openId === mark.id} aria-label={openLabel(mark.sr, dates.privateIds.has(mark.id))} onFocus={onFocus} onClick={() => dates.open(mark.id)}>
      {children}
    </button>
  );
}

export function DayCard({ mark, model, dates, onFocus }: { mark: M4Mark; model: M4Model; dates?: OpenDate; onFocus?: () => void }) {
  return (
    <Pressed mark={mark} dates={dates} className={styles.dayIn} onFocus={onFocus}>
      <span className={styles.dayNum}>{dayOf(mark)}</span>
      <span className={styles.dayMon}>{monthOf(mark)} {yearOf(mark)}</span>
      <span className={styles.dayTitle}>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}</span>
      {mark.detail ? <span className={styles.daySub}>{mark.time ? <span>{mark.time}</span> : null}{mark.place ? <span>{mark.place}</span> : null}</span> : null}
      {mark.forYou && !model.after ? <span className={styles.daySub}><Tags mark={mark} model={model} /></span> : null}
    </Pressed>
  );
}

function List({ block, model, dates, fresh, onSeeAll, onFocus }: { block: GlideBlock; model: M4Model; dates?: OpenDate; fresh?: readonly string[]; onSeeAll: () => void; onFocus: (id: string) => void }) {
  const year = thisYear(model.marks);
  return (
    <ul className={styles.rows} data-many={block.rows.length > 4 ? "" : undefined} data-few={block.rows.length < 3 ? "" : undefined}>
      {block.rows.map((row: GlideRow, i) => {
        if ("more" in row) {
          return (
            <li key="more" className={styles.row}>
              <button type="button" data-stop="" className={`${styles.rowIn} ${styles.opens} ${styles.rowMore}`} aria-haspopup="dialog" onClick={onSeeAll}>
                {row.more.length} {block.kind === "past" ? "earlier" : "more"} {row.more.length === 1 ? model.noun.one : model.noun.many}
              </button>
            </li>
          );
        }
        const { mark } = row;
        const before = block.rows[i - 1];
        const turned = before && "mark" in before ? yearOf(before.mark) !== yearOf(mark) : yearOf(mark) !== year;
        return (
          <li key={mark.id} className={`${styles.row} ${fresh?.includes(sayKey(mark)) ? styles.pop : ""}`}>
            <Pressed mark={mark} dates={dates} className={styles.rowIn} onFocus={() => onFocus(mark.id)}>
              <span className={styles.rowDay}>{mark.dateShort}{turned ? <small>{yearOf(mark)}</small> : null}</span>
              <span className={styles.rowWords}>
                <span className={styles.rowTitle} data-long={mark.title.length > 17 ? "" : undefined}>{dates?.privateIds.has(mark.id) ? <PrivateMark /> : null}{mark.title}</span>
                <span className={styles.rowSub}><Tags mark={mark} model={model} />{subOf(mark)}</span>
              </span>
            </Pressed>
          </li>
        );
      })}
    </ul>
  );
}
