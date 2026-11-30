import Link from "next/link";
import { HOME_DESTINATION } from "@/components/shell/shell-nav";
import styles from "./app-state.module.css";

export const metadata = {
  title: "Page not found · Signal Studio",
};

/**
 * Not found, inside the app shell. A signed-in person who follows an old or
 * mistyped /app link keeps the sidebar and top bar, so the way back is the
 * navigation they already know.
 */
export default function AppNotFound() {
  return (
    <div className={styles.state}>
      <div className={styles.body}>
        <span className={styles.kicker}>Page not found</span>
        <h1 className={styles.title}>We can&rsquo;t find that page.</h1>
        <p className={styles.text}>
          The link may be old, or the page may have moved. Your work is where
          you left it.
        </p>
        <div className={styles.actions}>
          <Link href={HOME_DESTINATION.href} className={styles.primary}>
            Go to Home
          </Link>
          <Link href="/app/tasks" className={styles.action}>
            Open Tasks
          </Link>
        </div>
      </div>
    </div>
  );
}
