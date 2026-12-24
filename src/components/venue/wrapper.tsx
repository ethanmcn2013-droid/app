"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import "./venue.css";

export type Theme = "dark" | "light";
const KEY = "venue-theme";
const STILL = "(prefers-reduced-motion:reduce)";
const themes = new Set<() => void>();
/** The choice for this visit, for a private window that cannot keep it. */
let chosen: Theme | null = null;

const readTheme = (): Theme => {
  if (chosen) return chosen;
  try {
    return localStorage.getItem(KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
};
export function setTheme(theme: Theme) {
  chosen = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* private window */
  }
  themes.forEach((f) => f());
}
const hearTheme = (f: () => void) => {
  themes.add(f);
  return () => themes.delete(f);
};
export const useTheme = () => useSyncExternalStore(hearTheme, readTheme, () => "dark" as const);

export const moves = () => typeof window !== "undefined" && !matchMedia(STILL).matches;
const hearMotion = (f: () => void) => {
  const query = matchMedia(STILL);
  query.addEventListener("change", f);
  return () => query.removeEventListener("change", f);
};

/** The console's own page. Anything that floats is put in here, never in the body, so the styles reach it. */
export const wrap = () => document.querySelector<HTMLElement>(".venue-ui.venue-page") ?? document.body;

/**
 * Everything the console's stylesheet touches lives inside this. A page of its
 * own sets `page`; a drawing or an envelope on somebody else's page does not,
 * and names the theme that page is in.
 */
export function VenueUi({ children, page, theme }: { children: ReactNode; page?: boolean; theme?: Theme }) {
  const own = useTheme();
  const anim = useSyncExternalStore(hearMotion, moves, () => false);
  return (
    <div className={`venue-ui${page ? " venue-page" : ""}${anim ? " anim" : ""}`} data-theme={theme ?? own}>
      {children}
    </div>
  );
}
