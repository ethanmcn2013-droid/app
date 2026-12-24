"use client";

/**
 * What stands there before Guests, Money and Seating do. It is apart from what
 * holds them (tools-host.tsx): every page of a wedding can be the way to one of
 * the three, and their own code is only for the three.
 */

import { useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useShell } from "@/components/shell/app-shell";
import { PendingWait } from "@/components/system/pending-wait";
import { readThemeChoice, subscribeThemeChoice } from "@/lib/theme-mode";
import { toolIn } from "./tools-address";
import { SHOW_LIKELY, showsTools, sidebarWidth } from "./which";
import styles from "./tools.module.css";

function subscribeLook(changed: () => void) {
  window.addEventListener("resize", changed);
  const theme = subscribeThemeChoice(changed);
  return () => { window.removeEventListener("resize", changed); theme(); };
}

/** Whether the tools have a look for this window and this theme (which.ts). Null until the browser has said. */
export function useToolsFit(): boolean | null {
  const { collapsed } = useShell();
  return useSyncExternalStore(subscribeLook, () => showsTools({ width: window.innerWidth, side: sidebarWidth(collapsed), theme: readThemeChoice() }), () => null);
}

/** The tools' ground, or the screen from before where that is the one to come. `waits`: the page isn't here yet, and the shell says so. */
export function Before({ fits, waits = false, children }: { fits: boolean | null; waits?: boolean; children?: ReactNode }) {
  const guess = fits === null ? "guess" : "";
  return (
    <>
      {guess ? <style>{SHOW_LIKELY}</style> : null}
      {fits === false ? null : <div className={styles.ground} data-tools-ground={guess} aria-busy={waits || undefined}>{waits ? <PendingWait label="Loading" /> : null}</div>}
      {fits || !children ? null : <div className={styles.old} data-old-screens={guess}>{children}</div>}
    </>
  );
}

/** A page of a wedding is on its way. Where that is one of the three it waits on their ground, and everywhere else as its children say. */
export function ToolsWait({ children }: { children: ReactNode }) {
  const fits = useToolsFit(), tool = toolIn({ pathname: usePathname() });
  return tool ? <Before fits={fits} waits>{children}</Before> : children;
}
