/**
 * Loading boundary for /app/timeline: the frame of All timelines (tabs, the
 * title, the key, then one row per Project), on the page's own styles so
 * nothing moves when it lands. Server Component, zero client JS; only the
 * status line is announced.
 */
import styles from "../components/m4/m4-overview.module.css";
import sk from "../components/m4/m4-skeleton.module.css";

export default function TimelineHomeLoading() {
  return (
    <div data-timeline-module className={styles.page}>
      <p className="sr-only" role="status" aria-live="polite">Loading your timelines.</p>
      <div aria-hidden="true">
        <div className={styles.header}><span className={`${sk.block} ${sk.tabs}`} /></div>
        <div className={styles.intro}>
          <p className={styles.label}>Every timeline you run</p>
          <p className={styles.h1}>All timelines</p>
          <span className={`${sk.block} ${sk.line}`} />
        </div>
        {[0, 1, 2].map((row) => (
          <div key={row} className={styles.project}>
            <div className={styles.projectHead}><span className={`${sk.block} ${sk.line}`} /></div>
            <span className={`${sk.block} ${sk.row}`} />
          </div>
        ))}
      </div>
    </div>
  );
}
