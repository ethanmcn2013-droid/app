/**
 * What a wedding's Home comes on: the large number with its words, the line the
 * things stand on, and the four figures, on the pixels where the picture has
 * them (wedding-tools/home/page.css). So nothing of it moves when the picture
 * comes, and it needs no script. The figures lead where they say from the first
 * moment on.
 */

import type { CSSProperties } from "react";
import Link from "next/link";
import { askForLetters } from "@/components/app/wedding/tools/letters";
import type { HomeGround } from "@/lib/home/picture";
import "@wedding-tools/made/document.css";
import styles from "./home-picture.module.css";

/** "2:00" and "Married" are set smaller than a number of days, as the picture has them (number() in foot.js). */
function sizeOf(big: string): { kind: "days" | "clock" | "word"; style?: CSSProperties } {
  if (/^\d+$/.test(big)) return { kind: "days" };
  if (/^\d+:\d\d$/.test(big)) return { kind: "clock" };
  return { kind: "word", style: { "--word": Math.min(0.72, 5.1 / big.length).toFixed(2) } as CSSProperties };
}

function LargeNumber({ big, words, line, short }: HomeGround["head"] & { big: string }) {
  const { kind, style } = sizeOf(big);
  return (
    <div className={styles.head} data-kind={kind} style={style}>
      <span className={styles.big}>{big}</span>
      <span className={styles.words}>
        <b>{words}</b>
        <span className={styles.line}>{line}</span>
        <span className={styles.short}>{short || line}</span>
      </span>
    </div>
  );
}

export function HomePictureGround({ head, foot }: HomeGround) {
  askForLetters("guests");
  return (
    <div className={styles.ground}>
      <div className={styles.page}>
        {/* Without a day the picture asks for one, or says there is none: it knows which. */}
        {head.big ? <LargeNumber {...head} big={head.big} /> : null}
        <i className={styles.floor} />
        <div className={styles.foot}>
          {foot.map((figure) => (
            <Link key={figure.id} href={figure.href} prefetch={false} className={styles.figure} data-figure={figure.id}>
              <span>{figure.big ? <b>{figure.big}</b> : null}{figure.words}</span>
              {figure.line ? <small>{figure.line}</small> : null}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Before the server has said anything: only what is the same in every wedding. Whoever waits says so (PendingWait). */
export function HomePictureWait() {
  askForLetters("guests");
  return (
    <div className={styles.ground} aria-busy="true">
      <div className={styles.page}><i className={styles.floor} /></div>
    </div>
  );
}
