import Link from "next/link";
import { WeddingLink } from "@/components/app/wedding-link";
import { PROJECT_APP_PATH, SETTINGS_APP_PATH } from "@/lib/product-urls";
import styles from "./wedding.module.css";

type Tool = "Guests" | "Money" | "Seating" | "Run sheet";

/** The page frame these states share, so nothing jumps on arrival. */
function Frame({ tool, summary, children }: { tool: Tool; summary: string; children: React.ReactNode }) {
  return (
    <div className={`${styles.page} thin-scroll`}>
      <div className={styles.inner}>
        <header className={styles.head}>
          <div className={styles.headText}>
            <p className={styles.eyebrow}>Wedding hub</p>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{tool}</h1>
            </div>
            <p className={styles.summary}>
              <span>{summary}</span>
            </p>
          </div>
        </header>
        {children}
      </div>
    </div>
  );
}

/** A project that isn't a wedding has no guest list, budget or tables. */
export function WeddingUnavailable({ tool, projectName }: { tool: Tool; projectName: string }) {
  return (
    <Frame tool={tool} summary={`${projectName} isn’t set up as a wedding.`}>
      <section className={styles.empty}>
        <h2 className={styles.emptyTitle}>Guests, Money, Seating and Run sheet are for weddings</h2>
        <p className={styles.emptyBody}>
          Open a wedding from the sidebar, or start one from Projects. If this is one, say so in Settings, under What you’re coordinating. Whatever was in here before comes back with it.
        </p>
        <div className={styles.emptyActions}>
          <WeddingLink page={PROJECT_APP_PATH} className={styles.btnPrimary}>See projects</WeddingLink>
          <WeddingLink page={SETTINGS_APP_PATH} className={styles.btn}>Open Settings</WeddingLink>
        </div>
      </section>
    </Frame>
  );
}

/** Seating with nobody on the list yet: the next step is Guests. */
export function SeatingNeedsGuests({ guestsHref }: { guestsHref: string }) {
  return (
    <Frame tool="Seating" summary="Seating starts from your guest list.">
      <section className={styles.empty}>
        <h2 className={styles.emptyTitle}>Add your guests first</h2>
        <p className={styles.emptyBody}>Tables are filled from the guest list, a household at a time. Once someone is on it, you can set up your tables here.</p>
        <div className={styles.emptyActions}>
          <Link href={guestsHref} className={styles.btnPrimary}>Go to Guests</Link>
        </div>
      </section>
    </Frame>
  );
}
