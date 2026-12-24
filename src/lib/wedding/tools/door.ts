/**
 * The door between the wedding tools on the screen (`wedding-tools/`) and the
 * server. Both halves are built against this file.
 *
 * The tools keep one wedding in memory, with four parts. Its fields are listed
 * in `src/lib/wedding/tools/README.md`. The server keeps the same wedding as
 * rows, and makes one out of the other.
 */

/** One wedding as the tools hold it. Never changed in place: every change makes a new one. */
export type WeddingDoc = Readonly<{
  day: Readonly<Record<string, unknown>>;
  people: Readonly<Record<string, unknown>>;
  money: Readonly<Record<string, unknown>>;
  room: Readonly<Record<string, unknown>>;
}>;

/**
 * One changed field. A path goes by the ids of what is in a list, and by the
 * place where a list has no ids (the chairs of a table):
 * `["people", "households", "wh-1", "people", "wg-4", "reply"]`.
 * Without a second value, what stands at the path is gone.
 */
export type Step = readonly [path: readonly (string | number)[], value?: unknown];

/** What a page opens with. `links` has the reply link of each household by its id. */
export type ToolsFirst = Readonly<{
  W: WeddingDoc;
  rev: number;
  /** A short sum of what the project says and the wedding doesn't: the names, the day, the currency, and which day it is today. */
  day: string;
  /** What the couple call their wedding. */
  name: string;
  links: Readonly<Record<string, string>>;
  can: Readonly<{ edit: boolean }>;
}>;

/** Where a page sends what was changed there, and asks for what is new: JSON, by POST. */
export const TOOLS_ADDRESS = "/api/wedding-tools";

/**
 * What a page sends to it. With `steps`: changes made since `rev`, and a
 * `SaveResult` comes back. Without: is there anything newer than `rev` and
 * `day`? A `PullResult` comes back.
 */
export type ToolsAsk = Readonly<{ project: string; rev: number; day: string; steps?: readonly [SaveMark, ...Step[]] }>;

/**
 * The first step of a save says which save it is. `page` is one open window
 * and `nr` counts what it has sent, so the same save counts once however often
 * it comes. `sum` is what the page has now, in short, to see that both sides
 * have the same.
 *
 * The rest only matters when somebody else has changed the wedding since:
 * `was` is how the page knew what it sends as a whole, somebody who was moved
 * for example. `said` has each answer it changed by the person's id: when that
 * was done, and what stood there before. `now` is the same clock as it is sent.
 */
export type SaveMark = readonly [path: readonly ["mark"], value: readonly [page: string, sum: string | null, more: Readonly<{
  nr: number;
  was: readonly object[];
  said: Readonly<Record<string, readonly [when: number, reply: string | null, how: string | null, on: string | null]>>;
  now: number;
}>]];

/** The server's answer to a change. It sends `W` only when the page has another wedding than the server now, because somebody else has changed it. */
export type SaveResult =
  | Readonly<{ ok: true; rev: number; W?: WeddingDoc; day?: string; links?: Readonly<Record<string, string>> }>
  | Readonly<{ ok: false; why: "away" | "denied" | "refused"; message: string }>;

/** Null when nothing is newer. */
export type PullResult = Readonly<{ W: WeddingDoc; rev: number; day: string; links?: Readonly<Record<string, string>> }> | null;

/** What the tools are given to begin with. `core/net.js` does the rest. */
export type ToolsDoor = Readonly<{ first: ToolsFirst; at: string; project: string }>;
