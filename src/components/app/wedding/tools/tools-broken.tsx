"use client";

import { useShownPathname } from "./shown-page";
import { LABELS, toolIn } from "./tools-address";
import styles from "@/components/app/wedding/wedding-error.module.css";

/**
 * A tool that can't go on. The shell around it still works, and a load of the
 * page puts everything back: each change was saved when it was made.
 */
export function ToolsBroken() {
  const tool = toolIn({ pathname: useShownPathname() });
  const name = tool ? LABELS[tool] : "This page";
  return (
    <div className={`${styles.page} thin-scroll`}>
      <div className={styles.inner}>
        <section className={styles.empty} role="alert">
          <h1 className={styles.emptyTitle}>{name} stopped working</h1>
          <p className={styles.emptyBody}>What you did is saved. Load the page again to go on.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => window.location.reload()}>Load again</button>
          </div>
        </section>
      </div>
    </div>
  );
}
