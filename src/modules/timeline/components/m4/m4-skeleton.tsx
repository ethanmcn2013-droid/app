import { Lockup } from "@/components/brand/lockup";
import styles from "./m4.module.css";
import glide from "../glide/glide.module.css";
import sk from "./m4-skeleton.module.css";

/**
 * A timeline while it loads, in quiet blocks: the names and the count, the row
 * of photos on its line, the words under them, and the date below. It is drawn
 * with the wedding view's own frame and heights, so nothing jumps when that
 * arrives; the phone gets its single column by the same container query.
 * No data: this renders before the link is resolved, and before anybody knows
 * what kind of plan it is.
 * The owner's page has its tabs and actions where a guest sees the mark.
 */
export function M4Skeleton({ viewer = "guest" }: { viewer?: "guest" | "owner" }) {
  const block = (...more: string[]) => [sk.block, ...more].join(" ");
  return (
    <div className={`${styles.m4} ${glide.glide}`} data-m4-skeleton="" data-viewer={viewer}>
      {/* The page itself comes in a hidden part, which a script puts in place. Where there are none, it is shown as it stands.
          In the first layer, because Tailwind hides `[hidden]` with an important rule in a later one, and there the earlier wins. */}
      <noscript><style>{'@layer theme{[role="status"]:has(> [data-m4-skeleton]){display:none!important}div[hidden][id^="S:"]{display:block!important}}'}</style></noscript>
      <header className={styles.header} data-shared={viewer === "guest" ? "" : undefined}>
        <div className={`${styles.headerLeft} ${sk.left}`}>
          {viewer === "owner" ? <span className={block(sk.tabs)} /> : <Lockup />}
        </div>
        <div className={styles.headerRight}><span className={block(sk.pill)} /></div>
      </header>
      <div className={glide.hero} aria-hidden="true">
        <div className={sk.whose}>
          <span className={block(sk.label)} />
          <span className={block(sk.title)} />
        </div>
        <span className={block(sk.count)} />
      </div>
      <div className={glide.wide} aria-hidden="true">
        <div className={sk.tiles}><span /><span /><span className={sk.open} /><span /><span /><span /></div>
        <div className={sk.track} />
        <div className={sk.names}><span className={block(sk.line)} /><span className={block(sk.line)} /></div>
      </div>
      <div className={glide.down} aria-hidden="true">
        <span className={block(sk.day)} />
        <span className={block(sk.words)} />
        <div className={sk.shot} />
        <span className={block(sk.row)} />
        <span className={block(sk.row)} />
        <span className={block(sk.row)} />
      </div>
      <div className={`${glide.facts} ${glide.wideOnly}`} aria-hidden="true"><span className={block(sk.date)} /></div>
      <span className={styles.sr}>Loading the timeline</span>
    </div>
  );
}
