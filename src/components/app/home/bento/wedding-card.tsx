import Link from "next/link";
import type { HomeWedding } from "@/server/wedding/home";
import styles from "./wedding-card.module.css";

/**
 * One small wedding card on Home: at most three things to do next, each a link
 * to where it is done, side by side where there is room and under each other on
 * a phone. With nothing to do it says so in one line. How long there is to go
 * stands on it only while no tile beneath it counts down to the same day.
 */
export function WeddingCard({ wedding, counts }: { wedding: HomeWedding; counts: boolean }) {
  return (
    <section className={styles.card} aria-label={wedding.projectName}>
      {counts ? (
        <div className={styles.day}>
          <p className={styles.label}>{wedding.projectName}</p>
          <p className={styles.figure}>{wedding.countdown}</p>
        </div>
      ) : null}
      {wedding.steps.length ? (
        <ol className={styles.steps} aria-label="Next steps">
          {wedding.steps.map(({ text, when, late, href }) => (
            <li key={text}>
              <Link href={href} className={styles.step}>
                <span>{text}{when ? <> <span className={styles.when} data-late={late || undefined}>{when}</span></> : null}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : <p className={styles.calm}>{wedding.calm}</p>}
    </section>
  );
}

/** Its place while Home is on its way, with three lines as long as they mostly are. */
export function WeddingCardWait() {
  return (
    <div className={styles.card}>
      <ol className={styles.steps} data-waits="">
        {[244, 442, 60].map((width) => <li key={width}><span className={styles.step}><span className={styles.bone} style={{ width }} /></span></li>)}
      </ol>
    </div>
  );
}
