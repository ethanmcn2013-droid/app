import Link from "next/link";
import type { HomeWedding } from "@/server/wedding/home";
import styles from "./wedding-card.module.css";

/**
 * One small wedding card on Home (19 Dec 2026): the days to go, and at most
 * three next steps, each a link to the tool that does it. No steps, no list:
 * the card says the wedding is on track instead.
 */
export function WeddingCard({ wedding }: { wedding: HomeWedding }) {
  const { daysToGo } = wedding;
  const count = daysToGo === null ? null : daysToGo > 1 ? `${daysToGo} days to go` : daysToGo === 1 ? "Tomorrow" : daysToGo === 0 ? "Today" : "Married";
  return (
    <section className={styles.card} aria-labelledby="home-wedding-title">
      <div className={styles.count}>
        <p className={styles.label} id="home-wedding-title">{wedding.projectName}</p>
        <p className={styles.figure}>{count ?? "Set the date"}</p>
      </div>
      {wedding.steps.length ? (
        <ol className={styles.steps} aria-label="Next steps">
          {wedding.steps.map((step) => (
            <li key={step.text}><Link href={step.href} className={styles.step}>{step.text}</Link></li>
          ))}
        </ol>
      ) : <p className={styles.calm}>Nothing waiting on you for the wedding.</p>}
    </section>
  );
}
