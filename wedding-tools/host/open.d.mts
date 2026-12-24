import type { ToolsDoor } from "@/lib/wedding/tools/door";
import type { ToolsAddress } from "./address.mjs";
import type { ToolsStore } from "./store.mjs";

export type ToolName = "guests" | "money" | "seating";
/** The word on a tool's row. */
export type ToolLabel = "Guests" | "Money" | "Seating";
export type ToolsTheme = "light" | "dark";

/** One tool as the build makes it. Nobody but openTools() looks inside. */
export type WeddingTool = Readonly<{ name: ToolName; title: string; css: string; make: unknown }>;
export type MakeWhole = { readonly makes: "the frame" };
export type MakeCore = { readonly makes: "the wedding" };

/** One thing in a tool: a family, a cost or a table. */
export type ToolThing = Readonly<{ part: ToolName; id: string }>;

export type OpenTools = Readonly<{
  host: HTMLElement;
  made: Readonly<{ makeWhole: MakeWhole; makeCore: MakeCore; frameCss: string }>;
  parts: readonly WeddingTool[];
  fetch: (name: ToolName) => Promise<WeddingTool>;
  address: ToolsAddress;
  store: ToolsStore;
  door: ToolsDoor | null;
  side: () => number;
  theme: ToolsTheme;
  /** Another tool is up. Told before the browser draws. */
  changed: (name: ToolName) => void;
  /** A tool can't come up. */
  failed: (error: unknown) => void;
}>;

export type Tools = Readonly<{
  up: ToolName | undefined;
  open: (label: string) => boolean;
  enter: () => void;
  focus: () => void;
  show: (thing: ToolThing) => void;
  moved: () => void;
  sidebar: () => void;
  look: (theme: ToolsTheme) => void;
  tell: (type: string) => void;
  shut: () => void;
}>;

export function openTools(options: OpenTools): Tools;
