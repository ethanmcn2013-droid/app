import type { ToolsCan, ToolsDoor, WeddingDoc } from "@/lib/wedding/tools/door";
import type { ToolsAddress } from "./address.mjs";
import type { Besides } from "./besides.mjs";
import type { Leaves } from "./leaves.mjs";
import type { ToolsStore } from "./store.mjs";

export type ToolName = "guests" | "money" | "seating" | "run";
/** The word on a tool's row. */
export type ToolLabel = "Guests" | "Money" | "Seating" | "Run sheet";
export type ToolsTheme = "light" | "dark";

/** One tool as the build makes it. Nobody but openTools() looks inside. */
export type WeddingTool<Name extends ToolName | "home" = ToolName> = Readonly<{ name: Name; title: string; /** The addresses of its pictures. */ pictures: readonly string[]; css: string; make: unknown }>;
export type MakeWhole = { readonly makes: "the frame" };
export type MakeCore = { readonly makes: "the wedding" };

/**
 * Where things are in the app that the tools only speak of. The first three are
 * where the couple set the wedding's date, its name and its currency, and
 * `reopen` is where a completed one is opened again. `reply` stands in front of
 * the word in a family's own link, while the server gives none. `wedding` is no
 * address: it is what this wedding and this person are kept under in the browser.
 */
export type ToolWays = Readonly<{ date?: string; name?: string; money?: string; reopen?: string; reply?: string; wedding?: string; menu?: () => void; /** Home has links to every page of the wedding: the address of one, such as "/guests", and the way there without a link. */ to?: (page: string) => string; go?: (href: string) => void }>;

/** What Seating shows of the couple's venue, and the three things they can tell it. */
export type ToolsVenue = Readonly<{ venue: object; door: object }>;

/** One thing in a tool: a family, a cost, a table or a thing of the day. */
export type ToolThing = Readonly<{ part: ToolName; id: string }>;

export type OpenTools = Readonly<{
  host: HTMLElement;
  made: Readonly<{ makeWhole: MakeWhole; makeCore: MakeCore; frameCss: string }>;
  parts: readonly WeddingTool<ToolName | "home">[];
  fetch: (name: ToolName) => Promise<WeddingTool>;
  address: ToolsAddress;
  store: ToolsStore;
  door: ToolsDoor | null;
  /** Without a door: the wedding that opens. */
  sample?: WeddingDoc | null;
  side: () => number;
  theme: ToolsTheme;
  /** Another tool is up. Told before the browser draws. */
  changed: (name: ToolName) => void;
  /** Whether the keys that lead to the tools stand beside their names. */
  keys?: (shown: boolean) => void;
  ways?: ToolWays;
  leaves?: Leaves;
  venue?: ToolsVenue | null;
  /** Home stands alone: the other tools aren't made with it. */
  only?: "home";
  /** With it: what Home knows besides the wedding. */
  home?: Besides;
  /** Without a door: whether anything can be changed here. */
  can?: ToolsCan | null;
  /** Something was pressed that can't be done in this wedding. `words`: why, as the page says it all the time. */
  refused?: (words: string) => void;
  /** A tool can't come up. */
  failed: (error: unknown) => void;
}>;

export type Tools = Readonly<{
  up: ToolName | undefined;
  open: (label: string) => boolean;
  enter: () => void;
  focus: () => void;
  show: (thing: ToolThing) => void;
  venue: (venue: ToolsVenue | null | undefined) => void;
  moved: () => void;
  /** The wedding has this day. With a door the project has it already, and this waits for the wedding: true when it is here, false when it isn't after six seconds. */
  day: (iso: string) => Promise<boolean>;
  sidebar: () => void;
  look: (theme: ToolsTheme) => void;
  tell: (type: string) => void;
  /** What isn't saved yet goes to the server now. Whether all of it is there, before so many milliseconds are over. */
  saved: (within: number) => Promise<boolean>;
  /** Whether the app's pages are old now, once nothing is on its way to the server any more: it has kept something they did, or they have told their venue something. */
  shut: () => Promise<boolean>;
}>;

export function openTools(options: OpenTools): Tools;

/** What the browser has to read before a tool can open, read now, as in a quiet moment. Nothing runs. */
export function readAhead(make: MakeCore | WeddingTool["make"]): void;
