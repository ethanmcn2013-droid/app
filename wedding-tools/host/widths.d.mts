export function lookAt(windowWidth: number, side: number): number;
export function withSide(css: string, side: number): string;
export function turnsAt(css: string): number[];
export function saysTheSame(turns: readonly number[], was: number, now: number, windowWidth: number): boolean;
export function windowWidth(side: number): string;
/** The narrowest window beside this sidebar that has a look for a computer. */
export const DRAWER_BELOW: number;
export const OPEN_FROM: number;
