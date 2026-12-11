/** Shared Project identity: a fixed palette token, never an arbitrary CSS value. */
export const PROJECT_COLOR_INDICES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type ProjectColorIndex = typeof PROJECT_COLOR_INDICES[number];
/** Plain names for the palette, in token order (src/ds/v3.css). */
export const PROJECT_COLOR_NAMES: Readonly<Record<ProjectColorIndex, string>> = { 1: "Indigo", 2: "Blue", 3: "Teal", 4: "Green", 5: "Amber", 6: "Orange", 7: "Red", 8: "Pink", 9: "Purple" };
export const PROJECT_COLOR_CHANGED_EVENT = "signal:project-color-changed";
export const PROJECT_ROWS_CHANGED_EVENT = "signal:project-rows-changed";
/** Tell the sidebar its Project list changed (created, renamed, archived), so it reads again without a reload. */
export function announceProjectRowsChanged(): void {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(PROJECT_ROWS_CHANGED_EVENT));
}
export function projectColorMetaKey(projectId: string): string { return `project-color:${projectId}`; }
export function parseProjectColorIndex(value: unknown): ProjectColorIndex | null {
  const number = typeof value === "string" && /^[1-9]$/.test(value) ? Number(value) : value;
  return PROJECT_COLOR_INDICES.includes(number as ProjectColorIndex) ? number as ProjectColorIndex : null;
}
export function projectColorToken(index: ProjectColorIndex): string { return `var(--v3-project-${index})`; }
