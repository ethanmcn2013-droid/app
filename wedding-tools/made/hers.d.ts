import type { RunSheet } from "@/lib/wedding/tools/run-sheet";

type HersOptions = Readonly<{
  /** Which one this sheet is, so the page can ask whether anything is newer. */
  rev?: number;
  /** Where the app serves `worker`. With it the page opens without a signal too. */
  worker?: string;
  /** Whose clock the page goes by, where it is known where the wedding is. Otherwise the phone's own counts. */
  zone?: string;
  /** The zone the phone seems to be in, for the first picture, until it can say so itself. */
  guess?: string | null;
}>;

/** What the page of whoever has the run sheet is made of (wedding-tools/hers). */
export type HersPageMaker = Readonly<{
  /** The whole document. `head` stands before the styles: the title, the card that messages show, the icons. */
  screen(sheet: RunSheet, head?: string, options?: HersOptions): string;
  sorry(why: "gone" | "limited" | "broken", head?: string): string;
  /** The script that keeps the page on the phone. */
  worker: string;
}>;
export function makeHers(): HersPageMaker;
