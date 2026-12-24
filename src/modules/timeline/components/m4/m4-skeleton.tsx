import { Lockup } from "@/components/brand/lockup";
import styles from "./m4.module.css";
import sk from "./m4-skeleton.module.css";

/**
 * The shared page while it loads: Master 4's own frame (header and mark,
 * hero and day panel, the rail, the band and the side column), drawn as
 * quiet blocks in the same places, so nothing jumps when the page arrives.
 * The phone column gets its own single-column blocks by the same container
 * query the page uses. No data: this renders before the link is resolved.
 * The owner's page has its tabs and actions where a guest sees the mark.
 */
export function M4Skeleton({ viewer = "guest" }: { viewer?: "guest" | "owner" }) {
  return (
    <div className={styles.m4} data-m4-skeleton="" data-viewer={viewer}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          {viewer === "owner" ? <span className={`${sk.block} ${sk.tabs}`} /> : <Lockup />}
        </div>
        <div className={styles.headerRight}><span className={`${sk.block} ${sk.pill}`} /></div>
      </header>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.top}>
          <div>
            <span className={`${sk.block} ${sk.label}`} />
            <span className={`${sk.block} ${sk.title}`} />
            <span className={`${sk.block} ${sk.count}`} />
          </div>
          <div>
            <span className={`${sk.block} ${sk.label}`} />
            <span className={`${sk.block} ${sk.date}`} />
            <span className={`${sk.block} ${sk.line}`} />
            <span className={`${sk.block} ${sk.button}`} />
          </div>
        </div>
        <div className={sk.rail}><span /><span /><span /><span /><span /></div>
        <div className={styles.bottom}>
          <div>
            <span className={`${sk.block} ${sk.label}`} />
            <span className={`${sk.block} ${sk.row}`} />
            <span className={`${sk.block} ${sk.row}`} />
          </div>
          <div>
            <span className={`${sk.block} ${sk.label}`} />
            <span className={`${sk.block} ${sk.field}`} />
          </div>
        </div>
      </div>
      <div className={styles.stack} aria-hidden="true">
        <div className={styles.stackHero}>
          <span className={`${sk.block} ${sk.label}`} />
          <span className={`${sk.block} ${sk.titleStack}`} />
          <span className={`${sk.block} ${sk.countStack}`} />
          <span className={`${sk.block} ${sk.line}`} />
        </div>
        <div className={sk.vlist}>
          <span className={`${sk.block} ${sk.row}`} />
          <span className={`${sk.block} ${sk.row}`} />
          <span className={`${sk.block} ${sk.row}`} />
        </div>
      </div>
      <span className={styles.sr}>Loading the timeline</span>
    </div>
  );
}
