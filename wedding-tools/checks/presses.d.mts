import type { Window1 } from "./window.mjs";

/** One press by chance in one tool, with that tool's own code. What it says, or null when there was nothing to press. */
export function press(w: Window1, R: () => number, tool: "guests" | "money" | "seating" | "run"): string | null;
/** Numbers by chance, the same every time for the same seed. */
export function dice(seed: number): () => number;
/** A `crypto` whose ids are the same every time for the same seed. */
export function ids(seed: number): object;
