/**
 * What Guests, Money, Seating and Run sheet come on: their own first lines, and
 * what is the same in every wedding, on the pixels where the tool has it. So
 * nothing of it moves when the tool comes, and it needs no script. Only the
 * button for the menu can be pressed.
 *
 * Its lengths, colours and looks are the tools' own once more
 * (ground.module.css): wedding-tools/build/ground.test.mjs says so when one of
 * theirs has changed.
 * What depends on more than a count isn't here: the sum over Money's tabs, whose
 * place is left empty, the pieces of a ring, and the wall of Seating's room.
 */

import type { CSSProperties } from "react";
import { useSearchParams } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import { LABELS, wordIn } from "./tools-address";
import styles from "./ground.module.css";

/** A tab as the tool has it when it opens. */
export type ToolsTab = Readonly<{
  name: string;
  /** What it counts. Not there: nothing yet, and then the tool writes no number. */
  n?: number;
  /** The one the tool opens with. */
  on?: true;
  /** In Guests: how the marks of these people look in the ring. */
  mark?: "waiting" | "yes" | "no" | "notInvited";
  /** In Run sheet: the ones there was no room for, and it opens a list of them. */
  more?: true;
}>;

/** The row of tabs of the three that have one under their name, as it is in this wedding (src/server/wedding/ground-rows.ts). */
export type ToolsRows = Readonly<{
  /** `empty`: nobody is on the list, so there is nothing to find and one field to write in. `making`: they are still writing it, and the tab is a heading. */
  guests: Readonly<{ tabs: readonly ToolsTab[]; state: "empty" | "making" | "list"; /** How many marks stand in the ring, the two of them and the chairs that are still free included, and how many of them can't come. */ ring: Readonly<{ of: number; no: number }> }>;
  /** `over`: what stands over the row, and so how far down it is. Their first question, the sum, or the sum with the bar under it. */
  money: Readonly<{ tabs: readonly ToolsTab[]; over: "asks" | "sum" | "bar" }>;
  /** `at`: which of them have room from this width of the page (100cqw) on, up to the next one. `print`: not before the day has an hour, which is what the sheet asks for first. `add`: until the day has been. */
  run: Readonly<{ at: readonly Readonly<{ from: number; tabs: readonly ToolsTab[] }>[]; print: boolean; add: boolean }>;
}>;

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
  /** Which of them have something to look for, and which a button to add beside it. */
  find: Readonly<Record<ToolName, boolean>>;
  add: Readonly<Record<ToolName, boolean>>;
  /** Under Seating's tabs: their card, the same with room for a line about the venue over it, or the rooms of the venue to choose from. */
  seats: "card" | "line" | "rooms";
  /** Not there when it couldn't be counted: then the row comes with the tool. */
  rows?: ToolsRows;
}>;

const WORDS: Readonly<Record<ToolName, readonly [find: string, add: string]>> = {
  guests: ["Find a guest", "Add guests"],
  money: ["Find a cost", "Add a cost"],
  seating: ["Find a guest", "Add a table"],
  // One field does both there, and it finds nothing (Row).
  run: ["", ""],
};
const TABS = [["seat", "Seat"], ["room", "Room"], ["print", "Print"]] as const;
/** What is drawn of a ring before its pieces: the whole of it, as Money's unrolls from, or the line the day hangs on in Run sheet. In Guests it is the line on which their marks are going to stand, for as long as nobody has said how many. */
const RINGS: Readonly<Partial<Record<ToolName, readonly [box: string, d: string, wide: number, inside?: number]>>> = {
  guests: ["-100 -100 200 200", "M0-90.75A90.75 90.75 0 0 1 0 90.75A90.75 90.75 0 0 1 0-90.75Z", .7],
  money: ["-220 -220 440 440", "M0-210A210 210 0 0 1 0 210A210 210 0 0 1 0-210Z", 20, 17],
  run: ["-240 -240 480 480", "M-113.31 188.58A220 220 0 1 1 113.31 188.58", 1.5],
};

const Sign = ({ d, children }: { d: string; children?: React.ReactNode }) => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
    <path d={d} />
  </svg>
);
const Find = ({ children }: { children?: React.ReactNode }) => <span className={styles.find}><Sign d="m10 10 3 3"><circle cx="7" cy="7" r="4" /></Sign><span>{children}</span></span>;
const Add = ({ children }: { children?: React.ReactNode }) => <span className={styles.add}><Sign d="M8 3.5v9M3.5 8h9" /><span>{children}</span></span>;

/** In Guests and Run sheet the number of days is a part of its own, which can change by itself, and so its letters stand a hair apart from the others. */
const counted = (tool: ToolName, says: string) => (tool === "guests" || tool === "run" ? says.split(/(\d+)(?= days to go$)/).map((words, i) => (i === 1 ? <b key="days">{words}</b> : words)) : says);

const Tabs = ({ children, style }: { children: readonly ToolsTab[]; style?: CSSProperties }) => (
  <div className={styles.tabs} style={style}>
    {children.map(({ name, n, on, mark, more }, i) => (
      <span key={`${i} ${name}`} className={styles.tab} data-on={on} data-more={more}>{mark ? <i data-mark={mark} /> : null}<span data-name={name}>{name}</span>{n === undefined ? null : <b>{n}</b>}</span>
    ))}
  </div>
);

/** The row under the name: the tabs, and at its end what finds and what adds. */
function Row({ tool, head }: { tool: Exclude<ToolName, "seating">; head: ToolsHead | null }) {
  const rows = head?.rows, at = tool === "run" ? rows?.run.at : undefined, tabs = tool === "run" ? at?.[0]!.tabs : rows?.[tool].tabs, [find, add] = WORDS[tool];
  // Where Money's row stands is known when its sum is.
  if (!rows && tool === "money") return null;
  // What tight in guests/tabs.js adds up: the four names and all that stands between them, and two figures or more in each.
  const four = tool === "guests" && tabs && tabs.length > 3 && { "--needs": `${(884.71 + 12.114 * tabs.reduce((all, { n = 0 }) => all + Math.max(2, String(n).length), 0)).toFixed(1)}px` };
  const ends = tool === "guests" ? rows && rows.guests.state !== "empty" : tool === "money" && head?.find.money;
  return (
    <div className={styles.row} data-four={four ? "" : undefined} style={four ? (four as CSSProperties) : undefined} data-over={tool === "money" ? rows?.money.over : undefined} data-heading={tool === "guests" && rows && rows.guests.state !== "list" ? rows.guests.state : undefined} aria-hidden="true">
      {at && at.length > 1 ? <div className={styles.fits}>{at.map(({ from, tabs }, i) => <Tabs key={from} style={{ "--from": `${from - 0.5}px`, "--to": `${(at[i + 1]?.from ?? 1e5) - 0.5}px` } as CSSProperties}>{tabs}</Tabs>)}</div> : tabs ? <Tabs>{tabs}</Tabs> : <i />}
      {tool === "run" ? <div className={styles.ends}>{rows?.run.print ? <span className={styles.print}>Print</span> : null}{!rows || rows.run.add ? <span className={styles.field}><Sign d="M8 3.5v9M3.5 8h9" /><span><b>Add</b><span data-long=""> “Granny&apos;s lift at 1, Rob”</span><span data-short=""> “Cake at 11, Rob”</span></span></span> : null}</div> : null}
      {ends ? <div className={styles.ends}>{tool === "money" ? <span className={styles.print}>Print</span> : null}<Find>{find}</Find><Add>{tool === "guests" ? <>Add<span> guests</span></> : add}</Add></div> : null}
    </div>
  );
}

function Ring({ tool, head }: { tool: ToolName; head: ToolsHead | null }) {
  const [box, d, wide, inside] = RINGS[tool] ?? [], marks = tool === "guests" ? head?.rows?.guests.ring : undefined;
  if (!marks) return <svg className={styles.ring} viewBox={box} fill="none" aria-hidden="true"><path d={d} strokeWidth={wide} data-edge={inside && ""} />{inside ? <path d={d} strokeWidth={inside} /> : null}</svg>;
  // A point for each of them, as the tool's ring begins, and from there they grow. The last ones before twelve o'clock can't come.
  const { of, no } = marks, round = { cx: "50%", cy: "50%", r: "45.375%", pathLength: of };
  return (
    <svg className={`${styles.ring} ${styles.points}`} data-few={of < 48 ? "" : undefined} style={{ "--of": of } as CSSProperties} aria-hidden="true">
      <circle {...round} strokeDasharray="0 1" strokeDashoffset={0.5} />
      {no ? <circle {...round} data-mark="no" strokeDasharray={`${"0 1 ".repeat(no - 1)}0 ${of - no + 1}`} strokeDashoffset={no - 0.5} /> : null}
    </svg>
  );
}

/** `head`: null while the server hasn't said. Then only what is the same in every wedding stands there. */
export function GroundLine({ tool, head = null }: { tool: ToolName; head?: ToolsHead | null }) {
  const search = useSearchParams(), when = head?.when, seating = tool === "seating";
  // Run sheet's is the field in its row, and on a phone the way to it: not while it asks for the hour, and not when the day has been.
  const run = head?.rows?.run, adds = tool === "run" ? !!run?.print && run.add : head ? head.add[tool] : seating;
  const [find, add] = WORDS[tool], screen = seating ? wordIn({ pathname: "/seating", search: `?${search}` }) : "";
  return (
    <div className={styles.page} data-tool={tool} data-seats={head?.seats}>
      <div className={styles.head}>
        <button type="button" className={styles.menu} data-tools-menu="" aria-label="Menu"><Sign d="M3 5h10M3 8h10M3 11h10" /></button>
        <div className={styles.who}>
          <h1 className={styles.name}>{LABELS[tool]}</h1>
          {when ? <>
            <span className={styles.when}>{when.long ? <span className={styles.long}>{when.long}</span> : null}<span>{counted(tool, when.says)}</span></span>
            <span className={styles.phone}>{counted(tool, seating ? when.seatingPhone : when.phone)}</span>
          </> : null}
        </div>
        {seating ? <div className={styles.screens} aria-hidden="true"><Tabs>{TABS.map(([word, name]) => ({ name, on: word === screen || undefined }))}</Tabs></div> : null}
        {/* Of the other three only a phone has them up here. */}
        <div className={styles.side} aria-hidden="true">{(head ? head.find[tool] : seating) ? <Find>{find}</Find> : null}{adds ? <Add>{add}</Add> : null}</div>
      </div>
      {seating
        ? <div className={styles.under}>{screen === "seat" && head && head.seats !== "rooms" ? <i className={styles.card} /> : null}</div>
        : <div className={styles.under} data-ring={tool === "money" && head?.rows?.money.over === "asks" ? "asks" : ""}><div className={styles.left}><Row tool={tool} head={head} /></div><Ring tool={tool} head={head} /></div>}
    </div>
  );
}
