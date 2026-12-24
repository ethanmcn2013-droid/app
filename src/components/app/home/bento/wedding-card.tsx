import Link from "next/link";
import type { HomeWedding } from "@/server/wedding/home";
import styles from "./wedding-card.module.css";

/**
 * One small wedding card on Home: how long there is to go, and at most three
 * things to do next, each a link to where it is done. With nothing to do it
 * says so in one line.
 */
export function WeddingCard({ wedding }: { wedding: HomeWedding }) {
  return (
    <section className={styles.card} aria-labelledby="home-wedding-title">
      <div>
        <p className={styles.label} id="home-wedding-title">{wedding.projectName}</p>
        <p className={styles.figure}>{wedding.countdown}</p>
      </div>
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
