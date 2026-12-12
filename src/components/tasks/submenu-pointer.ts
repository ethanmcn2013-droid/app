/**
 * Pure pointer rules for the Tasks menus. For a submenu (see `MenuSub` in
 * `ui.tsx`): did the pointer, when it left the trigger, land on the submenu
 * itself? For a trigger: did a click come with no pointer behind it?
 */

export type SubmenuPoint = Readonly<{ x: number; y: number }>;
export type SubmenuRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;

/** Inclusive of the edges: a submenu sits flush against its parent. */
export function pointLandsIn(point: SubmenuPoint, rect: SubmenuRect): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}

/** A click made by a key, a shortcut or assistive tech rather than a press. */
export function isBareClick(event: Readonly<{ detail: number }>): boolean {
  return event.detail === 0;
}
