import type { ReactNode } from "react";
import { M4Brand } from "./m4-brand";
import styles from "./m4.module.css";
import page from "./m4-action-page.module.css";

/**
 * Master 4's frame for the one-step email pages (confirm a follow, stop
 * following): the page header with the Signal Studio mark and "Timeline", then one centred
 * column at M4's measure. The action itself is TimelineFollowAction.
 */
export function M4ActionPage({ eyebrow, children }: { eyebrow?: string | null; children: ReactNode }) {
  return (
    <div className={styles.m4} data-m4-action="">
      <header className={styles.header}>
        <div className={styles.headerLeft}><M4Brand /></div>
      </header>
      <div className={page.column}>
        {eyebrow ? <p className={styles.label}>{eyebrow}</p> : null}
        {children}
      </div>
    </div>
  );
}
