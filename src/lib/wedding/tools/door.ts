/**
 * The door between the wedding tools on the screen (`wedding-tools/`) and the
 * server. Both halves are built against this file.
 *
 * The tools keep one wedding in memory, with five parts. Its fields are listed
 * in `src/lib/wedding/tools/README.md`. The server keeps the same wedding as
 * rows, and makes one out of the other.
 */

/** One wedding as the tools hold it. Never changed in place: every change makes a new one. */
export type WeddingDoc = Readonly<{
  day: Readonly<Record<string, unknown>>;
  people: Readonly<Record<string, unknown>>;
  money: Readonly<Record<string, unknown>>;
  room: Readonly<Record<string, unknown>>;
  /** Not there: from before 25 December 2026, and nothing has been done on Run sheet yet. */
  run?: Readonly<Record<string, unknown>>;
}>;

/**
 * One changed field. A path goes by the ids of what is in a list, and by the
 * place where a list has no ids (the chairs of a table):
 * `["people", "households", "wh-1", "people", "wg-4", "reply"]`.
 * Without a second value, what stands at the path is gone.
 */
export type Step = readonly [path: readonly (string | number)[], value?: unknown];

/**
 * Whether this person can change the wedding, and if not, why: it is archived,
 * it is being deleted, or they may only look at it. Completing a wedding is
 * only about its tasks, so since 25 December 2026 the server doesn't say
 * `completed` any more. It stays for the pages and the server of the release
 * before. `on`: the moment it was completed. Which day that was, the page says
 * in the reader's own time, as the board does. `reopen`: they can open it again.
 */
export type ToolsCan =
  | Readonly<{ edit: true }>
  | Readonly<{ edit: false; why: "completed"; on: string; reopen: boolean }>
  | Readonly<{ edit: false; why: "archived" | "deleting" | "look" }>;

/** What a page opens with. `links` has the reply link of each household by its id, and under "run:" and the id of a person the link to the run sheet they were given. "" is one that the couple turned off. */
export type ToolsFirst = Readonly<{
  W: WeddingDoc;
  rev: number;
  has: ToolsHas;
  /** A short sum of what the project says and the wedding doesn't: the names, the day, the currency, and which day it is today. Empty while some of the links are still to come: then everything comes with the next look. */
  day: string;
  /** What the couple call their wedding. */
  name: string;
  /** Which of `W.day.couple` is looking, by the first name of their account. Null when nobody can say for sure. */
  me: 0 | 1 | null;
  links: Readonly<Record<string, string>>;
  opened?: ToolsOpened;
  can: ToolsCan;
}>;

/**
 * When the run sheet was last opened with each link to it, by the same name as
 * in `links`: whole seconds since 1970, right to the hour, or null for not yet.
 * Nothing else is known about a visit, not even whose it was: the couple can
 * have tried the link themselves.
 */
export type ToolsOpened = Readonly<Record<string, number | null>>;

/**
 * The last press of each open page that is in a wedding (`SaveMark`), by the
 * first thirteen letters of the page's id. A page can still be waiting for the
 * answer to some of them, or another window has sent them.
 */
export type ToolsHas = Readonly<Record<string, number>>;

/**
 * Something the other one of the two has done, with the revision that came of
 * it. `text` is the sentence that stood beside Undo on their page, without a
 * name of who did it and without an amount: "Fiona can't come.", "You paid for
 * Photography." It is text and nothing else. `at` is what it was about, and
 * `n` how many it stands for, when there were more than are kept. `typed`: the sums that were typed for all of it (`Did` in `told.ts`). They are the last word, also when something else is taken back.
 */
export type ToolsDid = Readonly<{ rev: number; name: string | null; part: "guests" | "money" | "seating" | "run"; text: string; at: string | null; n?: number; typed?: readonly string[] }>;

/** Where a page sends what was changed there, and asks for what is new: JSON, by POST. */
export const TOOLS_ADDRESS = "/api/wedding-tools";

/**
 * What a page sends to it. With `steps`: changes made since `rev`, and a
 * `SaveResult` comes back. Without: is there anything newer than `rev` and
 * `day`? A `PullResult` comes back.
 */
export type ToolsAsk = Readonly<{ project: string; rev: number; day: string; steps?: readonly [SaveMark, ...Step[]] }>;
/** Turns a link off, or makes a new one: a family's by the household's id, somebody's link to the run sheet by "run:" and theirs. A `SaveResult` comes back with it in `links`: "" when it is off. */
export type ToolsLinkAsk = Readonly<{ project: string; link: readonly [whose: string, to: "off" | "new"] }>;

/**
 * The first step of a save says which presses it is. `page` is one open window,
 * which counts what is pressed in it: these are number `from` to number `nr`.
 * So a press counts once, however often it comes and in however many saves.
 * `after`: only when this press of that window is here already, it is still on
 * its way. `sum` is what the page has now, in short, to see that both sides have
 * the same. It is about the first four parts, as it always was, and `run` says
 * the same about the run sheet. A page from before it says nothing there.
 *
 * The rest only matters when somebody else has changed the wedding since:
 * `was` is how the page knew what it sends as a whole, somebody who was moved
 * for example, every invitation somebody comes onto or leaves, or that goes,
 * every cost, and whoever gives something. `{ id: "budget", l }` among them is no
 * thing of the wedding: it says how much more or less each press made the budget
 * (`budgeted` in `wedding-tools/core/mend.js`). A page from before 25 December
 * 2026 leaves all of that out: then what the steps name is taken as all it knew
 * of, and of two budgets the last one counts. `said` has each answer it changed
 * by the person's id: when that was done, and what stood there before. `now` is the same clock as it is sent.
 * `did` says in words what was done, for the other one of the two: at most the
 * last five, and 160 letters each.
 */
export type SaveMark = readonly [path: readonly ["mark"], value: readonly [page: string, sum: string | null, more: Readonly<{
  from: number;
  nr: number;
  after?: readonly [page: string, nr: number];
  was: readonly object[];
  said: Readonly<Record<string, readonly [when: number, reply: string | null, how: string | null, on: string | null]>>;
  did?: readonly Readonly<{ part: string; text: string; at: string | null; n?: number; both?: true }>[];
  run?: string;
  now: number;
}>]];

/**
 * The server's answer to a change. It sends `W` only when the page has another
 * wedding than the server now, because somebody else has changed it. "part": the
 * presses up to `nr` are here already, so nothing was changed, and the page
 * sends the others by themselves. `can`: nothing can be changed here any more,
 * which the page didn't know yet, and why.
 */
export type SaveResult =
  | Readonly<{ ok: true; rev: number; W?: WeddingDoc; has?: ToolsHas; did?: readonly ToolsDid[]; day?: string; links?: Readonly<Record<string, string>>; opened?: ToolsOpened }>
  | Readonly<{ ok: false; why: "away" | "denied" | "refused"; message: string; can?: ToolsCan }>
  | Readonly<{ ok: false; why: "part"; nr: number }>;

/** Null when nothing is newer. */
export type PullResult = Readonly<{ W: WeddingDoc; rev: number; has: ToolsHas; did?: readonly ToolsDid[]; day: string; links?: Readonly<Record<string, string>>; opened?: ToolsOpened }> | null;

/** What the tools are given to begin with. `core/net.js` does the rest. */
export type ToolsDoor = Readonly<{ first: ToolsFirst; at: string; project: string }>;
