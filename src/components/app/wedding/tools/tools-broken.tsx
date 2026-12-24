"use client";

import { useEffect } from "react";
import { useShownPathname } from "./shown-page";
import { LABELS, titleOf, toolIn } from "./tools-address";
import styles from "@/components/app/wedding/wedding-error.module.css";

/**
 * A tool that can't go on. The shell around it still works, and a load of the
 * page brings back everything the server has.
 */
export function ToolsBroken() {
  const tool = toolIn({ pathname: useShownPathname() });
  const name = tool ? LABELS[tool] : "This page";
  // It never came up, so it hasn't said so itself.
  useEffect(() => { if (tool) document.title = titleOf(LABELS[tool]); }, [tool]);
  return (
    <div className={`${styles.page} thin-scroll`}>
      <div className={styles.inner}>
        <section className={styles.empty} role="alert">
          <h1 className={styles.emptyTitle}>{name} stopped working</h1>
          <p className={styles.emptyBody}>Load the page again to go on. Everything saved is still there.</p>
          <div className={styles.actions}>
            <button type="button" className={styles.btnPrimary} onClick={() => window.location.reload()}>Load again</button>
          </div>
        </section>
      </div>
    </div>
  );
}
