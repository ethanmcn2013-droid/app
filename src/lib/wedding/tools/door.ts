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
  /** What the couple call their wedding. */
  name: string;
  links: Readonly<Record<string, string>>;
  can: Readonly<{ edit: boolean }>;
}>;

/** The server's answer to a change. It sends `W` only when somebody else had changed something in between. */
export type SaveResult =
  | Readonly<{ ok: true; rev: number; W?: WeddingDoc; links?: Readonly<Record<string, string>> }>
  | Readonly<{ ok: false; why: "away" | "denied" | "refused"; message: string }>;

export type PullResult = Readonly<{ W: WeddingDoc; rev: number; links?: Readonly<Record<string, string>> }> | null;

export interface ToolsDoor {
  readonly first: ToolsFirst;
  /** Changes made since `rev`. */
  save(steps: readonly Step[], rev: number): Promise<SaveResult>;
  /** Null when nothing is newer than `rev`. */
  pull(rev: number): Promise<PullResult>;
}
