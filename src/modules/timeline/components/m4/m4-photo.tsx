"use client";

/**
 * A date's photo wherever it is small: round on the line, a print in a list,
 * and at the head of the owner's card. Opening one is `m4-photo-viewer`.
 *
 * Every size is set before a picture arrives, so nothing moves when it does,
 * and one that will not load leaves the page as it would be without it.
 */

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { DatePhoto } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-date-photos";
import { MAX_PHOTOS_PER_DATE, PHOTO_ACCEPT } from "@/modules/timeline/lib/date-photo";
import type { M4Mark } from "./m4-model";
import { PHOTO_COPY, photoAlt, photoCountWords, type M4Photo } from "./m4-photo-model";
import { PhotoViewer, framesOf } from "./m4-photo-viewer";
import m4 from "./m4.module.css";
import styles from "./m4-photo.module.css";

/**
 * One small picture. `data-m4-photo` is where the viewer lifts it from, and
 * puts it back: only a date's cover has that place, so a second or third photo
 * is given no `id`. `full` draws the large file, where the picture itself is large.
 */
export function Print({ id, photo, className = "", style, instead = null, full, alt = "" }: { id?: string; photo: M4Photo; className?: string; style?: CSSProperties; instead?: ReactNode; full?: boolean; alt?: string }) {
  const [broken, setBroken] = useState<string | null>(null);
  const src = full ? photo.large : photo.small;
  if (broken === src) return <>{instead}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already the right size, and private: it must not pass through the image optimizer's cache
    <img
      // It may have failed before this page could listen.
      ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setBroken(src); }}
      src={src}
      alt={alt}
      width={photo.width}
      height={photo.height}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-m4-photo={id}
      className={`${styles.print} ${className}`}
      style={style}
      onError={() => setBroken(src)}
    />
  );
}

/** The dot as a round picture, inside the ring its state gives it. `children` is the dot it stands in for. */
export function PhotoDot({ mark, photo, after, children }: { mark: M4Mark; photo: M4Photo; after: boolean; children: ReactNode }) {
  const [broken, setBroken] = useState(false);
  if (broken) return <>{children}</>;
  const next = mark.isNext && !after;
  const ring = next ? styles.ringNext : mark.state === "done" || mark.state === "passed" ? styles.ringPast : mark.isFinal || mark.forYou ? styles.ringStrong : "";
  return (
    <span className={`${styles.dot} ${ring} ${next ? m4.pulse : ""}`}>
      <Print id={mark.id} photo={photo} className={styles.dotPrint} instead={<Gone tell={() => setBroken(true)} />} />
      {mark.isFinal ? (
        <span className={styles.flag}>
          <svg width="8" height="8" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 21V3.5" /><path d="M5 4h13l-3 4.5 3 4.5H5z" /></svg>
        </span>
      ) : null}
    </span>
  );
}
function Gone({ tell }: { tell: () => void }) {
  useEffect(() => tell(), [tell]);
  return null;
}

const PEEK = 232;
/**
 * The picture held up over its mark while a pointer rests there, or the
 * keyboard, or a script that sets `data-peek` on the mark's `li`. An extra:
 * everything it shows is a press away.
 *
 * A date with two or three photos shows them once through: the cover, each of
 * the others, and the cover again, where it rests. The others are asked for
 * the first time the peek opens, never with the page, and nothing starts until
 * they are decoded. The timing is the stylesheet's alone (`peekIn`,
 * `peekFill`, `peekClear`), so a script can pause it and step through it;
 * all this does is say when it starts (`data-live`).
 */
export function PhotoPeek({ id, photos, x, width, caption, lifts }: { id: string; /** The date's photos, the cover first. Three at most are shown. */ photos: readonly M4Photo[]; /** The mark's middle on the line. */ x: number; width: number; caption: string | null; /** A press opens the photo itself, so it is picked up from here. */ lifts?: boolean }) {
  const cover = photos[0];
  const others = photos.slice(1, MAX_PHOTOS_PER_DATE);
  // Other photos are another peek: nothing of the last one is kept.
  return <Peek key={others.map((photo) => photo.small).join("|")} id={id} cover={cover} others={others} x={x} width={width} caption={caption} lifts={lifts} />;
}

function Peek({ id, cover, others, x, width, caption, lifts }: { id: string; cover: M4Photo; others: readonly M4Photo[]; x: number; width: number; caption: string | null; lifts?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Asked for once it first opens; `ready` is those that could be decoded.
  const [asked, setAsked] = useState(false);
  const [ready, setReady] = useState<readonly M4Photo[] | null>(null);
  const turns = useRef({ open: false, ready: false });
  const cycles = others.length > 0;

  useEffect(() => {
    const el = ref.current;
    const li = el?.parentElement;
    if (!el || !li || !cycles) return;
    const isOpen = () => li.matches(":hover, [data-peek]") || li.querySelector(":scope > button:focus-visible") !== null;
    /** From the cover, every time it opens. */
    const start = () => {
      el.removeAttribute("data-live");
      if (!turns.current.ready) return;
      void el.offsetWidth;
      el.setAttribute("data-live", "");
    };
    // The peek's own rise and fall say when it opens and shuts, however it was asked for. Without motion there is neither, and no cycle.
    const run = (event: TransitionEvent) => {
      if (event.target !== el || event.propertyName !== "opacity") return;
      turns.current.open = isOpen();
      if (!turns.current.open) return;
      setAsked(true);
      start();
    };
    const end = (event: TransitionEvent) => {
      if (event.target === el && !isOpen()) el.removeAttribute("data-live");
    };
    el.addEventListener("transitionrun", run);
    el.addEventListener("transitionend", end);
    el.addEventListener("transitioncancel", end);
    return () => {
      el.removeEventListener("transitionrun", run);
      el.removeEventListener("transitionend", end);
      el.removeEventListener("transitioncancel", end);
    };
  }, [cycles]);

  // One that will not load is left out, and the others still show.
  useEffect(() => {
    const el = ref.current;
    if (!asked || !el) return;
    let here = true;
    const waiting = [...el.querySelectorAll<HTMLImageElement>("img[data-layer]")];
    void Promise.all(waiting.map((img) => img.decode().then(() => true, () => false))).then((decoded) => {
      if (here) setReady(others.filter((_, index) => decoded[index]));
    });
    return () => { here = false; };
    // Once, when it is first asked for: other photos are another peek.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked]);
  useEffect(() => {
    const el = ref.current;
    if (!el || !ready?.length) return;
    turns.current.ready = true;
    if (turns.current.open && !el.hasAttribute("data-live")) { void el.offsetWidth; el.setAttribute("data-live", ""); }
  }, [ready]);

  const shape = Math.max(0.75, Math.min(1.8, cover.width / cover.height));
  const w = shape >= 1 ? PEEK : Math.round(PEEK * 0.78);
  const left = Math.max(0, Math.min(x - w / 2, width - w)) - (x - 14);
  const print = <Print id={id} photo={cover} className={styles.peekPrint} style={{ aspectRatio: String(shape) }} />;
  const layers = ready ?? (asked ? others : []);
  const parts = 1 + (ready ?? others).length;
  return (
    <span ref={ref} aria-hidden="true" className={styles.peek} data-count={parts > 1 ? parts : undefined} data-lifts={lifts ? "" : undefined} style={{ left, width: w, transformOrigin: `${14 - left}px 100%` }}>
      {cycles ? (
        // The cover gives the box its size; the others fill it, cropped as the cover is.
        <span className={styles.peekFrame}>
          {print}
          {layers.map((photo, index) => (
            // eslint-disable-next-line @next/next/no-img-element -- already the right size, and private
            <img key={photo.small} src={photo.small} alt="" decoding="async" draggable={false} data-layer={index + 2} className={`${styles.print} ${styles.peekMore}`} />
          ))}
          {/* The cover again, over the last of them. */}
          {ready?.length ? (
            // eslint-disable-next-line @next/next/no-img-element -- already the right size, and private
            <img src={cover.small} alt="" decoding="async" draggable={false} data-back="" className={`${styles.print} ${styles.peekMore}`} />
          ) : null}
        </span>
      ) : print}
      {parts > 1 ? <span className={styles.peekLine}>{Array.from({ length: parts }, (_, index) => <span key={index}><span /></span>)}</span> : null}
      {caption ? <span className={styles.peekWords}>{caption}</span> : null}
    </span>
  );
}

/**
 * The pictures behind a fold: one row of them, each one to pick up, and never
 * a gap where one is missing. Past four, three and a tile that opens the rest.
 */
export function Prints({ marks, label, onOpen, onRest }: { marks: readonly M4Mark[]; label: string; onOpen?: (id: string) => void; /** Left out, the tile opens the fourth, and the viewer goes on from there. */ onRest?: () => void }) {
  const all = marks.filter((mark) => mark.photo);
  if (all.length === 0) return null;
  const more = onRest ?? (onOpen ? () => onOpen(all[3].id) : null);
  const shown = all.length > 4 && more ? all.slice(0, 3) : all;
  const rest = all.length - shown.length;
  return (
    <ul className={styles.prints} data-count={Math.min(4, all.length)} aria-label={label}>
      {shown.map((mark) => (
        <li key={mark.id}>
          {onOpen ? (
            <button type="button" className={styles.printBtn} aria-label={`${photoAlt(mark.title)}, ${mark.dateLong}`} aria-haspopup="dialog" data-m4-opens={mark.id} onClick={() => onOpen(mark.id)}>
              <Print id={mark.id} photo={mark.photo!} className={styles.square} instead={<span className={`${styles.print} ${styles.square}`} />} />
            </button>
          ) : <Print id={mark.id} photo={mark.photo!} className={styles.square} />}
        </li>
      ))}
      {rest > 0 && more ? (
        <li>
          <button type="button" className={`${styles.printBtn} ${styles.square} ${styles.rest}`} aria-label={`Show ${rest} more ${rest === 1 ? "photo" : "photos"}`} onClick={more}>+{rest}</button>
        </li>
      ) : null}
    </ul>
  );
}

function PictureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17.2l4.6-3.9 3 2.4 4-4.2 4.6 4.6" />
    </svg>
  );
}

/**
 * The photos at the head of the owner's card. None: a place to add one. One:
 * the picture itself, as large as the card allows. Two or three: a strip in
 * their order, the cover first and named on the photo itself, "Make cover"
 * under each of the others, each with its own way off, and the place the next
 * one goes while there is room.
 *
 * One thing happens to a date's photos at a time, so while one is being
 * added, moved or deleted the other buttons wait. A photo that does not save
 * leaves on its own; the others stay where they are.
 */
export function CardPhoto({ id, title, when, detail, photo }: { id: string; title: string; when: string; detail: string | null; photo: DatePhoto }) {
  const { photos, busy, problem } = photo;
  const [largeId, setLargeId] = useState<string | null>(null);
  const [asking, setAsking] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const saved = photos.filter((one) => one.state !== "arriving");
  const had = useRef(saved.length);
  // While something is saving nothing else may start, but the buttons keep their places.
  const [could, setCould] = useState({ add: photo.canAdd, move: photo.canMove });
  if ((photo.canAdd && !could.add) || (photo.canMove && !could.move)) setCould({ add: could.add || photo.canAdd, move: could.move || photo.canMove });
  const room = photos.length < MAX_PHOTOS_PER_DATE && (photo.canAdd || (busy !== null && could.add));
  const moves = saved.length > 1 && (photo.canMove || (busy !== null && could.move));

  // Adding and deleting swap the button that was pressed for another, so the keyboard is handed on.
  useEffect(() => {
    if (had.current === saved.length) return;
    setSaid(saved.length > had.current ? PHOTO_COPY.added : PHOTO_COPY.removed);
    had.current = saved.length;
    const lost = !document.activeElement || document.activeElement === document.body;
    if (lost) boxRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [saved.length]);
  useEffect(() => {
    if (asking) boxRef.current?.querySelector<HTMLElement>("[data-keep-photo]")?.focus({ preventScroll: true });
  }, [asking]);
  // A photo that moves takes the keyboard with it: to the photo itself once it is the cover, or back to its button if it is not.
  const moved = useRef<string | null>(null);
  const order = photos.map((one) => one.key).join("|");
  useLayoutEffect(() => {
    const key = moved.current;
    if (!key) return;
    const tile = boxRef.current?.querySelector<HTMLElement>(`[data-photo-key="${CSS.escape(key)}"]`);
    (tile?.querySelector<HTMLElement>("[data-make-cover]") ?? tile?.querySelector<HTMLElement>("button"))?.focus({ preventScroll: true });
  }, [order]);

  if (photos.length === 0 && !photo.canAdd) return null;
  const adding = busy?.kind === "adding";
  const choose = () => { if (!busy) fileRef.current?.click(); };
  const keep = () => {
    const key = asking;
    setAsking(null);
    requestAnimationFrame(() => (boxRef.current?.querySelector<HTMLElement>(`[data-remove-photo="${CSS.escape(key ?? "")}"]`) ?? boxRef.current?.querySelector<HTMLElement>("[data-remove-photo]"))?.focus({ preventScroll: true }));
  };
  const onAskKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    keep();
  };
  /** To the front, one place at a time: each place is saved, and one that does not save stops it there and says so. */
  const makeCover = async (key: string, places: number) => {
    if (busy || places < 1) return;
    moved.current = key;
    let ok = true;
    for (let n = 0; ok && n < places; n += 1) ok = await photo.move(key, -1);
    moved.current = null;
    if (ok) setSaid(PHOTO_COPY.madeCover);
  };
  const frames = framesOf({ id, title, when, detail }, photos);
  const frameId = (index: number) => (index === 0 ? id : `${id}/${index}`);
  const one = photos.length === 1 ? photos[0] : null;
  const asked = asking ? photos.find((each) => each.key === asking) : undefined;

  return (
    <div ref={boxRef} className={styles.card}>
      <input
        ref={fileRef}
        type="file"
        accept={PHOTO_ACCEPT}
        hidden
        tabIndex={-1}
        aria-label={PHOTO_COPY.add}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // The same file can then be chosen twice running.
          event.target.value = "";
          if (file) photo.add(file);
        }}
      />
      {one ? (
        <button type="button" className={styles.picture} aria-label={`Open the photo for ${title}`} aria-haspopup="dialog" onClick={() => setLargeId(id)}>
          <Print key={one.small} id={id} photo={one} className={styles.cover} instead={<span className={styles.missing}>{PHOTO_COPY.broken}</span>} />
        </button>
      ) : photos.length > 1 ? (
        <ul className={styles.strip} aria-label={`${photoCountWords(photos.length)} for ${title}, in order`}>
          {photos.map((each, index) => {
            const settled = each.state === "saved";
            const at = saved.indexOf(each);
            return (
              <li key={each.key} data-photo-key={each.key} data-state={each.state} data-asked={asking === each.key ? "" : undefined}>
                <button type="button" className={`${styles.picture} ${styles.tile}`} aria-label={`Open photo ${index + 1} of ${photos.length} for ${title}${index === 0 ? ", the cover" : ""}`} aria-haspopup="dialog" onClick={() => setLargeId(frameId(index))}>
                  <Print key={each.small} id={index === 0 ? id : undefined} photo={each} instead={<span className={styles.missing} />} />
                  {/* The first one's name, on the photo itself. */}
                  {index === 0 ? <span className={styles.tileCover} aria-hidden="true">{PHOTO_COPY.cover}</span> : null}
                </button>
                {photo.canRemove && settled ? (
                  <button type="button" className={styles.tileOff} data-remove-photo={each.key} aria-label={`${PHOTO_COPY.remove} ${index + 1}`} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) setAsking(each.key); }}>
                    <span><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12" /><path d="M18 6L6 18" /></svg></span>
                  </button>
                ) : null}
                {/* Under each of the others, the one move there is: to the front. The cover keeps the same space, empty. */}
                {moves ? (
                  <div className={styles.tileBar}>
                    {at > 0 ? (
                      <button type="button" className={styles.tileMake} data-make-cover="" aria-label={`${PHOTO_COPY.makeCover}: photo ${index + 1}`} aria-disabled={busy ? true : undefined} onClick={() => void makeCover(each.key, at)}>{PHOTO_COPY.makeCover}</button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
          {room ? (
            <li>
              <button type="button" className={`${styles.add} ${styles.addTile}`} aria-disabled={busy ? true : undefined} onClick={choose}><PictureIcon />{PHOTO_COPY.add}</button>
            </li>
          ) : null}
        </ul>
      ) : (
        <button type="button" className={styles.add} aria-disabled={busy ? true : undefined} onClick={choose}>
          <PictureIcon />{adding ? `${PHOTO_COPY.adding}…` : PHOTO_COPY.add}
        </button>
      )}
      {adding && photos.length > 0 ? (
        <div className={styles.progress}>
          <span>{PHOTO_COPY.adding}</span>
          <span className={styles.track} role="progressbar" aria-label={PHOTO_COPY.adding} aria-valuemin={0} aria-valuemax={100} aria-valuenow={busy.percent}>
            <span style={{ transform: `scaleX(${busy.percent / 100})` }} />
          </span>
        </div>
      ) : asked ? (
        <div className={styles.bar} role="group" aria-label={PHOTO_COPY.confirm} onKeyDown={onAskKey}>
          <span className={styles.ask}>{busy ? PHOTO_COPY.removing : PHOTO_COPY.confirm}</span>
          <button type="button" className={`${styles.quiet} ${styles.yes}`} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) void photo.remove(asked.key).then(() => setAsking(null)); }}>{PHOTO_COPY.confirmYes}</button>
          <button type="button" data-keep-photo="" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) keep(); }}>{PHOTO_COPY.confirmNo}</button>
        </div>
      ) : one && (room || (photo.canRemove && one.state === "saved")) ? (
        <div className={styles.bar}>
          {room ? <button type="button" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={choose}>{PHOTO_COPY.add}</button> : null}
          {photo.canRemove && one.state === "saved" ? <button type="button" data-remove-photo={one.key} className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) setAsking(one.key); }}>{PHOTO_COPY.remove}</button> : null}
        </div>
      ) : photos.length > 1 ? (
        <p className={styles.count}>{photoCountWords(photos.length)}{photos.length >= MAX_PHOTOS_PER_DATE && could.add ? `. ${PHOTO_COPY.full}` : ""}</p>
      ) : null}
      {problem ? (
        <p role="alert" className={styles.problem}>
          <span>{problem.message}</span>
          {problem.again ? <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={problem.again}>Try again</button> : null}
        </p>
      ) : null}
      <span className={m4.sr} role="status">{said}</span>
      {largeId && frames.some((frame) => frame.id === largeId) ? <PhotoViewer photos={frames} openId={largeId} onMove={frames.length > 1 ? setLargeId : undefined} onClose={() => setLargeId(null)} /> : null}
    </div>
  );
}
