export type ToolsStore = Readonly<{ getItem: (key: string) => string | null; setItem: (key: string, value: string) => void; removeItem: (key: string) => void; own: (key: string | null) => string | null }>;

export function keptUnder(prefix: string, real?: Storage): ToolsStore;
export function inMemory(): ToolsStore;
