import type { HomeFirst, HomeTask } from "@/lib/home/picture";

/** What the app does with a press on Home. Each gives a promise: true when it is saved. `today`: which day it is in this wedding. A task is as the server gave it last. */
export type BesidesWay = Readonly<{
  today: () => string;
  tick: (task: HomeTask) => Promise<boolean>;
  untick: (task: HomeTask, column: string) => Promise<boolean>;
  /** True, or why not in words. */
  date: (iso: string) => Promise<true | string>;
}>;

/** What Home knows besides the wedding, with what was pressed here on top. */
export type Besides = HomeFirst & Readonly<{
  tick: (id: string) => Promise<boolean>;
  untick: (id: string, column: string) => Promise<boolean>;
  date: (iso: string) => Promise<true | string>;
  on: (heard: () => void) => () => void;
  /** The server has newer ones. */
  take: (next: HomeFirst) => void;
}>;

export function besides(first: HomeFirst, way: BesidesWay): Besides;
