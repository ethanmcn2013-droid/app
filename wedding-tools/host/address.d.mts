/** The six words the frame knows. */
export type ToolWord = "guests" | "money" | "seat" | "room" | "print" | "run";
export type ToolsAddress = Readonly<{ location: object; history: object; title: string; heard: (type: string, event: Event, tell: (type: string, event?: Event) => void) => void; moved?: (tell: (type: string) => void) => void }>;

export function byHash(real?: Window): ToolsAddress;
export function byPath(options: { read: () => ToolWord | "home" | ""; url: (word: ToolWord) => string; titled: (title: string) => void }, real?: Window): ToolsAddress;
