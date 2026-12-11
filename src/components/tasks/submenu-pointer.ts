/**
 * Pure geometry for the Tasks submenu (see `MenuSub` in `ui.tsx`): did the
 * pointer, when it left a submenu's trigger, land on the submenu itself?
 */

export type SubmenuPoint = Readonly<{ x: number; y: number }>;
export type SubmenuRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;

/** Inclusive of the edges: a submenu sits flush against its parent. */
export function pointLandsIn(point: SubmenuPoint, rect: SubmenuRect): boolean {
  return point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom;
}
