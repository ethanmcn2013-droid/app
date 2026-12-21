/**
 * The keys that open the search palette, app-wide.
 *
 * - Cmd K on a Mac, Ctrl K elsewhere: the main shortcut, the one hints show.
 * - Ctrl Space on every platform. Cmd Space belongs to Spotlight on a Mac
 *   and never reaches the page, so Ctrl is the only modifier bound. In a
 *   text field it is left alone, where editors and input methods use it.
 */

export type PaletteKeyEvent = {
  key: string;
  code?: string;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
};

const TYPING = 'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]';

function isTyping(target: EventTarget | null): boolean {
  const element = target as { closest?: (selector: string) => unknown } | null;
  return Boolean(element && typeof element.closest === "function" && element.closest(TYPING));
}

export function isPaletteShortcut(event: PaletteKeyEvent): boolean {
  if (event.shiftKey || event.altKey) return false;
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") return true;
  const space = event.code === "Space" || event.key === " " || event.key === "Spacebar";
  return space && event.ctrlKey && !event.metaKey && !isTyping(event.target);
}
