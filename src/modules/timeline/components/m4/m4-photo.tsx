"use client";

/**
 * A date's photo wherever it is small: round on the line, a print in a list,
 * and at the head of the owner's card. Opening one is `m4-photo-viewer`.
 *
 * Every size is set before a picture arrives, so nothing moves when it does,
 * and one that will not load leaves the page as it would be without it.
 */

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import type { DatePhoto } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-date-photos";
import { PHOTO_ACCEPT } from "@/modules/timeline/lib/date-photo";
import type { M4Mark } from "./m4-model";
import { PHOTO_COPY, photoAlt, type M4Photo } from "./m4-photo-model";
import { PhotoViewer } from "./m4-photo-viewer";
import m4 from "./m4.module.css";
import styles from "./m4-photo.module.css";

/** One small picture. `data-m4-photo` is where the viewer lifts it from, and puts it back. */
export function Print({ id, photo, className = "", style, instead = null }: { id: string; photo: M4Photo; className?: string; style?: CSSProperties; instead?: ReactNode }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === photo.small) return <>{instead}</>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- already the right size, and private: it must not pass through the image optimizer's cache
    <img
      // It may have failed before this page could listen.
      ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setBroken(photo.small); }}
      src={photo.small}
      alt=""
      width={photo.width}
      height={photo.height}
      loading="lazy"
      decoding="async"
      draggable={false}
      data-m4-photo={id}
      className={`${styles.print} ${className}`}
      style={style}
      onError={() => setBroken(photo.small)}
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
/** The picture held up over its mark while a pointer rests there. An extra: everything it shows is a press away. */
export function PhotoPeek({ id, photo, x, width, caption }: { id: string; photo: M4Photo; /** The mark's middle on the line. */ x: number; width: number; caption: string | null }) {
  const shape = Math.max(0.75, Math.min(1.8, photo.width / photo.height));
  const w = shape >= 1 ? PEEK : Math.round(PEEK * 0.78);
  const left = Math.max(0, Math.min(x - w / 2, width - w)) - (x - 14);
  return (
    <span aria-hidden="true" className={styles.peek} style={{ left, width: w, transformOrigin: `${14 - left}px 100%` }}>
      <Print id={id} photo={photo} className={styles.peekPrint} style={{ aspectRatio: String(shape) }} />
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

export function PictureIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17.2l4.6-3.9 3 2.4 4-4.2 4.6 4.6" />
    </svg>
  );
}

/** The photo at the head of the owner's card: add one, see it large, change it, or delete it. */
export function CardPhoto({ id, title, when, detail, photo }: { id: string; title: string; when: string; detail: string | null; photo: DatePhoto }) {
  const { value, saved, busy, problem } = photo;
  const [large, setLarge] = useState(false);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const had = useRef(saved);

  // Adding and deleting swap the button that was pressed for another, so the keyboard is handed on.
  useEffect(() => {
    if (had.current === saved) return;
    had.current = saved;
    setSaid(saved ? PHOTO_COPY.added : PHOTO_COPY.removed);
    const lost = !document.activeElement || document.activeElement === document.body;
    if (lost) boxRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
  }, [saved]);
  useEffect(() => {
    if (asking) boxRef.current?.querySelector<HTMLElement>("[data-keep-photo]")?.focus({ preventScroll: true });
  }, [asking]);

  if (!value && !photo.canAdd) return null;
  const adding = busy?.kind === "adding";
  const choose = () => { if (!busy) fileRef.current?.click(); };
  const keep = () => {
    setAsking(false);
    requestAnimationFrame(() => boxRef.current?.querySelector<HTMLElement>("[data-remove-photo]")?.focus({ preventScroll: true }));
  };
  const onAskKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    keep();
  };

  return (
    <div ref={boxRef} className={styles.card}>
      <input
        ref={fileRef}
        type="file"
        accept={PHOTO_ACCEPT}
        hidden
        tabIndex={-1}
        aria-label={value ? PHOTO_COPY.replace : PHOTO_COPY.add}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // The same file can then be chosen twice running.
          event.target.value = "";
          if (!file) return;
          if (saved) photo.replace(file);
          else photo.add(file);
        }}
      />
      {value ? (
        <button type="button" className={styles.picture} aria-label={`Open the photo for ${title}`} aria-haspopup="dialog" onClick={() => setLarge(true)}>
          <Print key={value.small} id={id} photo={value} className={styles.cover} instead={<span className={styles.missing}>{PHOTO_COPY.broken}</span>} />
        </button>
      ) : (
        <button type="button" className={styles.add} aria-disabled={busy ? true : undefined} onClick={choose}>
          <PictureIcon />{adding ? `${PHOTO_COPY.adding}…` : PHOTO_COPY.add}
        </button>
      )}
      {adding && value ? (
        <div className={styles.progress}>
          <span>{PHOTO_COPY.adding}</span>
          <span className={styles.track} role="progressbar" aria-label={PHOTO_COPY.adding} aria-valuemin={0} aria-valuemax={100} aria-valuenow={busy.percent}>
            <span style={{ transform: `scaleX(${busy.percent / 100})` }} />
          </span>
        </div>
      ) : value && asking ? (
        <div className={styles.bar} role="group" aria-label={PHOTO_COPY.confirm} onKeyDown={onAskKey}>
          <span className={styles.ask}>{busy ? PHOTO_COPY.removing : PHOTO_COPY.confirm}</span>
          <button type="button" className={`${styles.quiet} ${styles.yes}`} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) void photo.remove().then(() => setAsking(false)); }}>{PHOTO_COPY.confirmYes}</button>
          <button type="button" data-keep-photo="" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) keep(); }}>{PHOTO_COPY.confirmNo}</button>
        </div>
      ) : value && (photo.canReplace || photo.canRemove) ? (
        <div className={styles.bar}>
          {photo.canReplace ? <button type="button" className={styles.quiet} onClick={choose}>{PHOTO_COPY.replace}</button> : null}
          {photo.canRemove ? <button type="button" data-remove-photo="" className={styles.quiet} onClick={() => setAsking(true)}>{PHOTO_COPY.remove}</button> : null}
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className={styles.problem}>
          <span>{problem.message}</span>
          {problem.again ? <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={problem.again}>Try again</button> : null}
        </p>
      ) : null}
      <span className={m4.sr} role="status">{said}</span>
      {large && value ? <PhotoViewer photos={[{ id, title, when, detail, photo: value }]} openId={id} onClose={() => setLarge(false)} /> : null}
    </div>
  );
}
