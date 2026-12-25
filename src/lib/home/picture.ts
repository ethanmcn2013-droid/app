/**
 * What the server gives the picture on Home (`wedding-tools/home/`), and what
 * comes back when something is pressed there. Types only, safe in the browser.
 *
 * The wedding itself comes as with Guests, Money and Seating (`ToolsFirst`).
 * This is what the wedding doesn't know: the tasks on the board, and the dates
 * of the Timeline with their photos. All of it goes to the browser, so a new
 * field here is a decision about who may see it. No email address, no comment,
 * no file and nothing of another project has a place in it.
 */

import type { OpenedTools } from "@/components/app/wedding/tools/tools-host";

/** What the page has besides the wedding. In the browser it is `CORE.core.home`, with the ways to change it beside it. */
export type HomeFirst = Readonly<{
  /** Every top-level task on the board that isn't archived, as the board has it, at most 500. */
  tasks: readonly HomeTask[];
  /** The board's columns in its order, with the couple's own names. */
  columns: readonly HomeColumn[];
  /** Who can be given a task. */
  people: readonly HomePerson[];
  /** The Timeline's dates that are shown, in order, with their first photo. Empty for whoever doesn't own the Timeline: nobody else may learn what is on it, or that there is one. */
  moments: readonly HomeMoment[];
  can: HomeCan;
}>;

export type HomeTask = Readonly<{
  id: string;
  title: string;
  /** What is written about it, as plain text of 300 letters at most. */
  note: string | null;
  /** The key of its column. */
  column: string;
  done: boolean;
  /** "2026-07-24", the day it is due where the reader is. */
  due: string | null;
  /** "14:30", when it is due at a time. */
  at: string | null;
  /** By the ids of `people`. */
  who: readonly string[];
  milestone: boolean;
  /** Ticked, it stays open with its next date. */
  repeats: boolean;
  /** The day it was done, where the reader is. Null while it is open. */
  finished: string | null;
}>;

export type HomeColumn = Readonly<{ key: string; name: string; /** What stands in it is done. */ done: boolean }>;

export type HomePerson = Readonly<{
  id: string;
  /** Their first name, or "" when they haven't given one. */
  first: string;
  /** The one looking. */
  me: boolean;
  /** Which of `W.day.couple` this is. Null when it is neither of the two, or when nobody can say for sure. */
  couple: 0 | 1 | null;
}>;

export type HomePhoto = Readonly<{ large: string; small: string; width: number; height: number }>;

export type HomeMoment = Readonly<{
  id: string;
  title: string;
  /** "2026-08-08" */
  date: string;
  done: boolean;
  /** It is the wedding day itself. */
  bigDay: boolean;
  photo: HomePhoto | null;
}>;

/** What this person may change. Both are false in an archived project, and for whoever may only look. */
export type HomeCan = Readonly<{ tick: boolean; date: boolean }>;

/** One of the four figures at the foot of the page. */
export type HomeFigure = Readonly<{
  id: "guests" | "chairs" | "money" | "tasks";
  /** "67", or null when there is nothing to count yet. */
  big: string | null;
  /** "are coming" */
  words: string;
  /** "12 to answer by 14 August", or "". */
  line: string;
  /** The page it leads to. */
  href: string;
}>;

/**
 * What stands on the page before the picture can be drawn: the large number and
 * the four figures. In the same words as the page has them (`head` and `foot`
 * of the view in `wedding-tools/home/model.js`), so nothing changes when it comes.
 */
export type HomeGround = Readonly<{
  /** "79", "days to go", "Saturday 3 October, The Orchard", and the line without the place. Without a day `big` is null, `words` is "When is the day?" (or "No day yet", for whoever can't set it), `line` the place and `short` "". */
  head: Readonly<{ big: string | null; words: string; line: string; short: string }>;
  foot: readonly HomeFigure[];
}>;

/** All a page of Home begins with. */
export type HomePicture = Readonly<{
  tools: OpenedTools;
  home: HomeFirst;
  ground: HomeGround;
}>;

/**
 * What comes back when a task is ticked or put back, or the day is set.
 * `gone`: it isn't here any more. `refused`: this person can't change it, or
 * not to that. `again`: it didn't work this time, and it can be tried again.
 * `before` comes when a task that repeats was ticked: it is handed back as it
 * is when that is taken back (`untickFromHome`).
 */
export type HomeAnswer = Readonly<{ ok: true; before?: HomeBefore }> | Readonly<{ ok: false; why: "gone" | "refused" | "again" }>;

/** When a repeating task was due before its tick, and what the tick made of it (`next`). For the server alone. */
export type HomeBefore = Readonly<{ due: string | null; dueAt: number | null; next: number | null }>;
