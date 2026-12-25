/**
 * What Guests, Money and Seating come on: their own first line, and the edges
 * that are the same in every wedding, on the pixels where the tool has them. So
 * nothing of it moves when the tool comes, and it needs no script. Only the
 * button for the menu can be pressed.
 *
 * Its lengths and its looks are the tools' own once more (ground.module.css):
 * wedding-tools/build/ground.test.mjs says so when one of theirs has changed.
 * The wall of Seating's room isn't here. A large wedding has none, a venue's
 * room has another one, and where it stands depends on the tables.
 */

import { useSearchParams } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import { LABELS, wordIn } from "./tools-address";
import styles from "./ground.module.css";

/** What the server knows of the first line, long before a tool can be drawn (src/server/wedding/tools/head.ts). */
export type ToolsHead = Readonly<{
  /** Where and when, beside the name. Null before there is a day: the way to set one comes with the tool. */
  when: Readonly<{
    /** The name of a venue that gets shorter where there is no room for all of it. */
    long: string;
    says: string;
    /** On a phone, which has room for the days alone. */
    phone: string;
    seatingPhone: string;
  }> | null;
  /** Which of the three have something to look for, and which a button to add beside it. */
  find: Readonly<Record<ToolName, boolean>>;
  add: Readonly<Record<ToolName, boolean>>;
  /** Under Seating's tabs: their card, the same with room for a line about the venue over it, or the rooms of the venue to choose from. */
  seats: "card" | "line" | "rooms";
  /** Nothing can be changed in this wedding, and on a phone the words for it have the foot of the page. */
  shut: boolean;
}>;

const WORDS: Readonly<Record<ToolName, readonly [find: string, add: string]>> = {
  guests: ["Find a guest", "Add guests"],
  money: ["Find a cost", "Add a cost"],
  seating: ["Find a guest", "Add a table"],
};
const TABS = [["seat", "Seat"], ["room", "Room"], ["print", "Print"]] as const;

const Sign = ({ d, children }: { d: string; children?: React.ReactNode }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
    <path d={d} />
  </svg>
);

/** In Guests the number of days is a part of its own, which can change by itself, and so its letters stand a hair apart from the others. */
const counted = (tool: ToolName, says: string) => (tool === "guests" ? says.split(/(\d+)(?= days to go$)/).map((words, i) => (i === 1 ? <b key="days">{words}</b> : words)) : says);

/** `head`: null while the server hasn't said. Then only what is the same in every wedding stands there. */
export function GroundLine({ tool, head = null }: { tool: ToolName; head?: ToolsHead | null }) {
  const search = useSearchParams(), when = head?.when, seating = tool === "seating";
  const [find, add] = WORDS[tool], screen = seating ? wordIn({ pathname: "/seating", search: `?${search}` }) : "";
  return (
    <div className={styles.page} data-tool={tool} data-seats={head?.seats} data-shut={head?.shut || undefined}>
      <div className={styles.head}>
        <button type="button" className={styles.menu} data-tools-menu="" aria-label="Menu"><Sign d="M3 5h10M3 8h10M3 11h10" /></button>
        <div className={styles.who}>
          <h1 className={styles.name}>{LABELS[tool]}</h1>
          {when ? <>
            <span className={styles.when}>{when.long ? <span className={styles.long}>{when.long}</span> : null}<span>{counted(tool, when.says)}</span></span>
            <span className={styles.phone}>{counted(tool, seating ? when.seatingPhone : when.phone)}</span>
          </> : null}
        </div>
        {seating ? <div className={styles.tabs} aria-hidden="true">{TABS.map(([word, name]) => <span key={word} className={styles.tab} data-on={word === screen || undefined}><span data-name={name}>{name}</span></span>)}</div> : null}
        <div className={styles.side} aria-hidden="true">
          {(head ? head.find[tool] : seating) ? <span className={styles.find}><Sign d="m10 10 3 3"><circle cx="7" cy="7" r="4" /></Sign><span>{find}</span></span> : null}
          {(head ? head.add[tool] : seating) ? <span className={styles.add}><Sign d="M8 3.5v9M3.5 8h9" /><span>{add}</span></span> : null}
        </div>
      </div>
      <div className={styles.under}>{!seating ? <i className={styles.line} /> : screen === "seat" && head && head.seats !== "rooms" ? <i className={styles.card} /> : null}</div>
    </div>
  );
}
