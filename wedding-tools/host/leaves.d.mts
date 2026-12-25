export type Leaves = { readonly dark: Record<string, string>; readonly light: Record<string, string>; late: (() => void) | null };
export const TREES: readonly string[];
export const LEAVES: Leaves;
/** Resolves when every leaf can be drawn. */
export function openLeaves(bytes: ArrayBuffer): Promise<void>;
