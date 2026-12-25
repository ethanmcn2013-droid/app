/**
 * The run sheet as it goes to whoever has a link to it: no account, one phone,
 * the wedding day. This is all that leaves and all that may come in. The server
 * makes the one and checks the other in `src/server/wedding/tools/run-sheet.ts`,
 * and the page itself is made by wedding-tools/hers.
 *
 *   GET  /day/<secret>                           the page, with the sheet in it
 *   GET  /day/<secret>?rev=<the last one>        asked for JSON: a `RunAnswer`, without a sheet when nothing is newer
 *   POST /day/<secret>   a `RunPress`            a `RunAnswer`, with the sheet as it is now
 *
 * When the server can't say anything, its answer is empty (503). The phone takes
 * that for no signal: it keeps what was pressed and tries again.
 *
 * Every hour is in whole minutes after midnight of the wedding day. The night
 * belongs to it: 1500 is 1 o'clock that night, and 1800 is the end.
 */

/** A supplier and their number, to ring from the page. */
export type RunCall = { who: string; phone: string };

export type RunSheetThing = {
  id: string;
  /** When it is now, when it was planned, and how many minutes that is later. */
  at: number; plan: number; late: number;
  /** How long it takes. 0: a moment. */
  long: number; end: number;
  /** Nobody has said this hour: it is only when it usually is. */
  usual: boolean;
  /** Somebody else was told this hour, so it stays when the rest is late. */
  fixed: boolean;
  what: string;
  /** Where, when that isn't the wedding's place. */
  where: string;
  /** First names of whoever looks after it, and whether the one with this page is one of them. */
  who: string[]; mine: boolean;
  note: string;
  call: RunCall | null;
  /** How many it is for: at dinner, and in the evening. */
  n: number | null;
  /** The minute somebody ticked it off. Null: not done yet. */
  done: number | null;
};

export type RunSheet = {
  v: 1;
  /** Whose page it is. */
  to: { name: string };
  /** Whose wedding it is, "Mara and Finn", and both first names when it has them. */
  title: string; couple: [string, string] | null;
  day: string | null; place: string; where: string;
  /** How late they are: what was planned for `from` or later. `who`: the first name of whoever said so, where that is known. */
  late: { from: number; by: number; who?: string } | null;
  dinner: { n: number; children: number };
  /** Who comes for the evening only. */
  later: { n: number };
  /** Who can't eat what, what somebody else needs ("a seat near the door"), and who sits where. The first two are empty when the couple keep food off the page, the last when they keep the tables off, and all three once the day has been. A name is a first name and the first letter of the other one. */
  food: { name: string; eats: string; allergy: boolean; table: string | null }[];
  needs: { name: string; needs: string; table: string | null }[];
  tables: { name: string; who: string[] }[];
  /** Who comes to dinner and has no table yet. Only an answer to a search on the page, and empty whenever `tables` is. */
  loose?: string[];
  /** Everybody who is booked and has a number. `name`: "Flowers". `id`: which thing of the day is theirs. */
  calls: (RunCall & { name: string; id: string | null })[];
  list: RunSheetThing[];
};

/** By how much one can say that everything is late. */
export const LATE_BY = [10, 15, 20, 30] as const;
export type LateBy = (typeof LATE_BY)[number];

/**
 * What somebody pressed, one thing at a time. `done`: a thing by its id, and
 * the minute it was ticked off, by the clock of the phone. Null: not done after
 * all. `late`: from this minute of the plan on, or null: not late after all.
 * `ago`: how many seconds ago that was pressed, for one that had to wait for a
 * signal. For the same thing the later press counts, whichever arrives first.
 */
export type RunPress = (
  | Readonly<{ done: readonly [id: string, minute: number | null] }>
  | Readonly<{ late: Readonly<{ from: number; by: LateBy }> | null }>
) & Readonly<{ ago?: number }>;

/** `rev` says which one it is, and goes up with everything that is new. */
export type RunAnswer =
  | Readonly<{ ok: true; rev: number; sheet?: RunSheet }>
  /**
   * Nothing was changed, and this is how it stands. `invalid`: that can't be, such as a thing that isn't in
   * the day any more. `day`: it isn't the wedding day yet. `over`: it has been.
   */
  | Readonly<{ ok: false; why: "invalid" | "day" | "over"; rev: number; sheet: RunSheet }>
  /** `gone`: the link doesn't open, so whatever the phone has kept of it goes. `limit`: it is worth trying again in a minute. */
  | Readonly<{ ok: false; why: "gone" | "limit" }>;
