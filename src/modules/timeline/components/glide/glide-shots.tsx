"use client";

/** One date's photos in their window. React says which lies there at rest; a `Reel` moves them. */

import { useEffect, useState } from "react";
import { photoAlt, type M4Photo } from "../m4/m4-photo-model";
import styles from "./glide.module.css";

/** The small file at once, the large one over it once it is ready, so there is never an empty frame. */
export function Shot({ photo, sharp, eager, alt = "", instead = null }: { photo: M4Photo; sharp: boolean; eager: boolean; alt?: string; /** Said where neither file comes. */ instead?: string | null }) {
  const [large, setLarge] = useState<string | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  useEffect(() => {
    if (!sharp || large === photo.large) return;
    let gone = false;
    const file = new Image();
    file.src = photo.large;
    file.decode().then(() => { if (!gone) setLarge(photo.large); }, () => undefined);
    return () => { gone = true; };
  }, [large, photo.large, sharp]);
  const here = large === photo.large;
  if (broken === photo.small && !here) return <span data-broken="" className={instead ? styles.broken : undefined}>{instead}</span>;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- already the right size, and private: it must not pass through the image optimizer's cache */}
      <img
        ref={(el) => { if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setBroken(photo.small); }}
        src={photo.small} alt={alt} width={photo.width} height={photo.height}
        loading={eager ? "eager" : "lazy"} decoding="async" draggable={false}
        className={styles.shot} onError={() => setBroken(photo.small)}
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- the same */}
      {here ? <img src={photo.large} alt="" decoding="sync" draggable={false} className={styles.shot} /> : null}
    </>
  );
}

export function Shots({ id, photos, shown, warm, sharp = false, eager = true, lifts = true }: { id: string; photos: readonly M4Photo[]; /** The one that lies there. */ shown: number; /** The others are fetched too: somebody is near. */ warm: boolean; sharp?: boolean; eager?: boolean; /** The large view picks them up from here, and puts them back. */ lifts?: boolean }) {
  return (
    <span className={styles.shots} aria-hidden="true">
      {photos.map((photo, k) => (
        <span key={photo.small} data-layer="" data-m4-of={lifts ? id : undefined} data-k={k} data-on={k === shown ? "" : undefined} className={styles.layer} style={{ "--k": k } as React.CSSProperties}>
          <span className={styles.picture}>{k === shown || warm ? <Shot photo={photo} sharp={sharp} eager={eager} /> : null}</span>
        </span>
      ))}
    </span>
  );
}

/** Which of its photos is in sight. Nothing for one. */
export function Bars({ count, shown }: { count: number; shown: number }) {
  if (count < 2) return null;
  return <span className={styles.bars} aria-hidden="true">{Array.from({ length: count }, (_, k) => <i key={k} data-on={k === shown ? "" : undefined} />)}</span>;
}

/** What a photo's button says: the date's own sentence, how many, and what a press does. */
export function shotsLabel(sr: string, isPrivate: boolean, count: number, title: string): string {
  return `${sr}${isPrivate ? " Just for you." : ""} ${count === 1 ? photoAlt(title) : `${count} photos for ${title}`}. Open.`;
}
