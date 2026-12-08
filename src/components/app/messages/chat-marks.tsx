import styles from "./floating-chat.module.css";

/** Saved notes: a private place, so a thing (rounded square) with a bookmark. */
export function NoteTile({ size = 32 }: { size?: number }) {
  return <span aria-hidden="true" className={`${styles.mark} ${styles.noteTile}`} style={{ width: size, height: size, borderRadius: size * 0.28 }}>
    <svg width={Math.round(size * 0.5)} height={Math.round(size * 0.5)} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"><path d="M4.75 2.75h6.5v10.5L8 10.75l-3.25 2.5Z" /></svg>
  </span>;
}
