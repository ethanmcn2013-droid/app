import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import styles from "./m4.module.css";

/**
 * The Signal Studio mark on Timeline's own pages: the ring around the dot,
 * from the same geometry the app's sidebar draws (`suiteMarkMetrics(24)`),
 * at the size asked for. There is no typed mark: the lowercase wordmarks
 * with a full stop are retired.
 */
const MARK = suiteMarkMetrics(24);

export function M4Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={styles.mark}>
      <circle cx="12" cy="12" r={MARK.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={MARK.stroke} />
      <circle cx="12" cy="12" r={MARK.dot} fill={SIGNAL_INDIGO} />
    </svg>
  );
}

/** The header of a guest's page: the mark, then the section's name as the app says it. Read aloud as "Signal Studio Timeline". */
export function M4Brand() {
  return <span className={styles.brand}><M4Mark size={22} /><span><span className={styles.sr}>Signal Studio </span>Timeline</span></span>;
}

/** The lockup: the mark and "Signal Studio" at 600. A link where the page has somewhere for it to go. */
export function M4Lockup({ href }: { href?: string | null }) {
  const inner = <><M4Mark size={16} /><span>Signal Studio</span></>;
  return href
    ? <a href={href} target="_blank" rel="noopener noreferrer" aria-label="Signal Studio" className={styles.lockup}>{inner}</a>
    : <span className={styles.lockup}>{inner}</span>;
}
