import type { ToolsDoor } from "../../src/lib/wedding/tools/door";
import type { Wedding } from "../../src/lib/wedding/tools/wedding";

export type Timers = { set(f: () => void, ms?: number): unknown; clear(id: unknown): void; now?(): number };
/** What a browser keeps, as one window of it sees it. */
export type Disk = Pick<Map<string, string>, "get" | "set" | "delete">;
type Tool = "guests" | "money" | "seating" | "run";
/** One window of a browser, without the browser. */
export type Window1 = {
  readonly W: Wedding;
  readonly up: Tool | null;
  readonly said: string[];
  readonly disk: Disk;
  /** Whether the page is seen. */
  readonly page: { readonly doc: { hidden: boolean } };
  /** Whether the browser says it is online. */
  readonly nav: { onLine: boolean };
  /** What each tool calls its Store. */
  readonly of: Readonly<Record<string, object>>;
  start(name: string | null, first?: Tool): Window1;
  wake(tool: Tool): void;
  /** Something happens to the page: "focus", "pagehide", "online". */
  tell(kind: string, event?: object): void;
  CORE: { core: Record<string, (...a: never[]) => unknown> & { W: Wedding; still: Wedding; back: readonly { text: string; when: number; quiet?: string }[]; fwd: readonly { text: string; when: number; quiet?: string }[]; late: boolean; saved: boolean | null; links: Readonly<Record<string, string>> | null; net: { left(): Promise<boolean>; all(ms: number): Promise<boolean>; link(id: string, what: "off" | "new"): Promise<boolean> } | null }; show: Record<string, (...a: never[]) => unknown> } & Record<string, unknown>;
  G: { Store: { change(op: string, ...a: unknown[]): unknown; undo(): unknown; redo(): unknown; S: Record<string, unknown> } };
  M: { Store: { change(op: string, ...a: unknown[]): unknown; undo(): unknown; redo(): unknown; S: Record<string, unknown> } };
  X: Record<string, (...a: unknown[]) => unknown>;
  /** Run sheet. */
  Y: { Store: { change(op: string, ...a: unknown[]): string | null; undo(): unknown; redo(): unknown; S: Record<string, unknown> } };
};
export function window1(options?: { disk?: Disk; said?: string[]; door?: ToolsDoor | null; fetch?: typeof fetch | null; timers?: Timers | null; crypto?: object }): Window1;
export const TOOLS: readonly Tool[];
export const PAIR: readonly string[];
export function flush(): Promise<void>;
export function raw(W: Wedding): string;
