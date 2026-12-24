"use client";

/**
 * The photos at the head of a wedding date's card, where a date may hold
 * several: the one that is picked, large, and all of them under it in their
 * order. The bar is about the picked one. With room for one photo only, the
 * card stays `CardPhoto`, word for word.
 */

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { DatePhoto } from "@/modules/timeline/app/plan/[projectSlug]/_components/use-date-photos";
import { PHOTO_ACCEPT } from "@/modules/timeline/lib/date-photo";
import { PHOTO_COPY } from "./m4-photo-model";
import { PictureIcon, Print } from "./m4-photo";
import { PhotoViewer } from "./m4-photo-viewer";
import m4 from "./m4.module.css";
import styles from "./m4-photo.module.css";

function Arrow({ back }: { back?: boolean }) {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={back ? "M19 12H5M11 6l-6 6 6 6" : "M5 12h14M13 6l6 6-6 6"} /></svg>;
}

function Plus() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}

export function CardPhotoSet({ id, title, when, detail, photo }: { id: string; title: string; when: string; detail: string | null; photo: DatePhoto }) {
  const { photos, busy, problem, most } = photo;
  const count = photos.length;
  const [picked, setPicked] = useState(0);
  const [was, setWas] = useState(count);
  if (was !== count) {
    // One that has just been chosen is the one to look at. Where one went, the next takes its place.
    if (count > was) setPicked(count - 1);
    setWas(count);
  }
  const at = Math.min(picked, Math.max(0, count - 1));
  const shown = photos[at];
  const [large, setLarge] = useState(false);
  const [asking, setAsking] = useState(false);
  const [said, setSaid] = useState("");
  const addRef = useRef<HTMLInputElement>(null);
  const overRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  const saved = photos.filter((each) => each.state !== "arriving").map((each) => each.key);
  const had = useRef(saved);
  // Every photo this card has had: one that comes back after a Replace that failed was not added.
  const known = useRef(new Set(saved));
  useEffect(() => {
    const before = had.current;
    had.current = saved;
    const came = saved.some((key) => !known.current.has(key));
    for (const key of saved) known.current.add(key);
    if (came) setSaid(PHOTO_COPY.added);
    else if (before.some((key) => !saved.includes(key)) && !photos.some((each) => each.state === "arriving")) setSaid(PHOTO_COPY.removed);
    else return;
    // The button that was pressed may have gone, so the keyboard is handed on.
    if (!document.activeElement || document.activeElement === document.body) boxRef.current?.querySelector<HTMLElement>("button")?.focus({ preventScroll: true });
    // Only when the set itself changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved.join("|")]);
  useEffect(() => {
    if (asking) boxRef.current?.querySelector<HTMLElement>("[data-keep-photo]")?.focus({ preventScroll: true });
  }, [asking]);

  if (count === 0 && !photo.canAdd && !busy) return null;
  const adding = busy?.kind === "adding";
  const room = photo.canAdd && count < most;
  const chooseNew = () => { if (!busy) addRef.current?.click(); };
  const pick = (k: number) => { setPicked(k); setAsking(false); };
  const keep = () => {
    setAsking(false);
    requestAnimationFrame(() => boxRef.current?.querySelector<HTMLElement>("[data-remove-photo]")?.focus({ preventScroll: true }));
  };
  const onAskKey = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    keep();
  };
  const move = (by: -1 | 1) => {
    if (!shown || busy || at + by < 0 || at + by >= count) return;
    const from = at;
    setPicked(at + by);
    void photo.move(shown.key, by).then((done) => {
      if (done) setSaid(`Photo ${from + by + 1} of ${count} now.`);
      else setPicked(from);
    });
  };
  const chosen = (use: (file: File) => void) => (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // The same file can then be chosen twice running.
    event.target.value = "";
    if (file) use(file);
  };

  return (
    <div ref={boxRef} className={styles.card}>
      <input ref={addRef} type="file" accept={PHOTO_ACCEPT} hidden tabIndex={-1} aria-label={PHOTO_COPY.add} onChange={chosen((file) => photo.add(file))} />
      <input ref={overRef} type="file" accept={PHOTO_ACCEPT} hidden tabIndex={-1} aria-label={PHOTO_COPY.replace} onChange={chosen((file) => { if (shown) photo.replace(file, shown.key); })} />
      {shown ? (
        <button type="button" className={styles.picture} aria-label={count > 1 ? `Open photo ${at + 1} of ${count} for ${title}` : `Open the photo for ${title}`} aria-haspopup="dialog" onClick={() => setLarge(true)}>
          <Print key={shown.small} id={`${id}:${shown.key}`} photo={shown} className={styles.cover} instead={<span className={styles.missing}>{PHOTO_COPY.broken}</span>} />
        </button>
      ) : (
        <button type="button" className={styles.add} aria-disabled={busy ? true : undefined} onClick={chooseNew}>
          <PictureIcon />{adding ? `${PHOTO_COPY.adding}…` : PHOTO_COPY.add}
        </button>
      )}
      {count > 1 ? (
        <ul className={styles.strip} aria-label={`Photos for ${title}, in order`}>
          {photos.map((each, k) => (
            <li key={each.key}>
              <button type="button" className={styles.thumb} aria-pressed={k === at} aria-label={`Photo ${k + 1} of ${count}`} data-state={each.state} onClick={() => pick(k)}>
                <Print id="" photo={each} className={styles.thumbPrint} instead={<span className={styles.thumbPrint} />} />
              </button>
            </li>
          ))}
          {room ? <li><button type="button" className={`${styles.add} ${styles.slot}`} aria-label={PHOTO_COPY.add} onClick={chooseNew}><Plus /></button></li> : null}
        </ul>
      ) : null}
      {adding && shown ? (
        <div className={styles.progress}>
          <span>{PHOTO_COPY.adding}</span>
          <span className={styles.track} role="progressbar" aria-label={PHOTO_COPY.adding} aria-valuemin={0} aria-valuemax={100} aria-valuenow={busy.percent}>
            <span style={{ transform: `scaleX(${busy.percent / 100})` }} />
          </span>
        </div>
      ) : shown && asking ? (
        <div className={styles.bar} role="group" aria-label={PHOTO_COPY.confirm} onKeyDown={onAskKey}>
          <span className={styles.ask}>{busy ? PHOTO_COPY.removing : PHOTO_COPY.confirm}</span>
          <button type="button" className={`${styles.quiet} ${styles.yes}`} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) void photo.remove(shown.key).then(() => setAsking(false)); }}>{PHOTO_COPY.confirmYes}</button>
          <button type="button" data-keep-photo="" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) keep(); }}>{PHOTO_COPY.confirmNo}</button>
        </div>
      ) : shown && (photo.canReplace || photo.canRemove || busy) ? (
        <div className={styles.bar}>
          {count === 1 && room ? <button type="button" className={styles.quiet} onClick={chooseNew}>{PHOTO_COPY.another}</button> : null}
          {photo.canReplace || busy ? <button type="button" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) overRef.current?.click(); }}>{PHOTO_COPY.replace}</button> : null}
          {photo.canRemove ? <button type="button" data-remove-photo="" className={styles.quiet} aria-disabled={busy ? true : undefined} onClick={() => { if (!busy) setAsking(true); }}>{PHOTO_COPY.remove}</button> : null}
          {count > 1 && (photo.canMove || busy) ? (
            <span className={styles.order}>
              <button type="button" className={styles.quiet} aria-label={PHOTO_COPY.moveEarlier} title={PHOTO_COPY.moveEarlier} aria-disabled={busy || at === 0 ? true : undefined} onClick={() => move(-1)}><Arrow back /></button>
              <button type="button" className={styles.quiet} aria-label={PHOTO_COPY.moveLater} title={PHOTO_COPY.moveLater} aria-disabled={busy || at === count - 1 ? true : undefined} onClick={() => move(1)}><Arrow /></button>
            </span>
          ) : null}
        </div>
      ) : null}
      {problem ? (
        <p role="alert" className={styles.problem}>
          <span>{problem.message}</span>
          {problem.again ? <button type="button" className={`${m4.textButton} ${m4.link}`} onClick={problem.again}>Try again</button> : null}
        </p>
      ) : null}
      <span className={m4.sr} role="status">{said}</span>
      {large && shown ? <PhotoViewer photos={photos.map((each) => ({ id: `${id}:${each.key}`, title, when, detail, photo: each}))} openId={`${id}:${shown.key}`} onMove={count > 1 ? (to) => pick(Math.max(0, photos.findIndex((each) => `${id}:${each.key}` === to))) : undefined} onClose={() => setLarge(false)} /> : null}
    </div>
  );
}
