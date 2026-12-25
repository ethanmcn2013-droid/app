"use client";

/**
 * What stands there before Guests, Money and Seating do. It is apart from what
 * holds them (tools-host.tsx): every page of a wedding can be the way to one of
 * the three, and their own code is only for the three.
 */

import { useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import "@wedding-tools/made/document.css";
import { PendingWait } from "@/components/system/pending-wait";
import { askForLetters } from "./letters";
import { GROUND_MENU, usePageComing, useToolsFit, useToolsUp } from "./shown-page";
import { LABELS, toolIn } from "./tools-address";
import { SHOW_LIKELY, TOOLS_ON } from "./which";
import styles from "./tools.module.css";

/**
 * Two things for the first answer of the server, before any other script runs.
 *
 * React keeps what follows a waiting page back until 300 ms after the page was
 * first drawn, so that waiting pages don't chase each other. `$RT` is where
 * its script in the page notes that moment. What follows this one is the tool
 * itself, so it needn't wait. If React does it another way one day, the pause
 * is back and nothing else.
 *
 * And a press on the menu button before the shell can hear it is kept for it
 * (useGroundMenu).
 */
const EARLY = `Object.defineProperty(window,"$RT",{configurable:true,get:()=>-1e4,set(){}});addEventListener("click",e=>{if(window.${GROUND_MENU}!==null&&e.target.closest("[data-tools-menu]"))window.${GROUND_MENU}=1},true)`;
const never = () => () => {};

function Early() {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? null : <script dangerouslySetInnerHTML={{ __html: EARLY }} />;
}

/**
 * The tools' ground, with what is the same on it before and after: the tool's
 * name and, on a phone, the button for the menu, each to the pixel where the
 * tool has it (tools.module.css). `waits`: the page isn't here yet, and the
 * shell says so.
 */
export function Ground({ tool, guess = false, waits = false }: { tool: ToolName; guess?: boolean; waits?: boolean }) {
  askForLetters(tool);
  return (
    <div className={styles.ground} data-tools-ground={guess ? "guess" : ""} aria-busy={waits || undefined}>
      {waits ? <Early /> : null}
      <button type="button" className={styles.menu} data-tools-menu="" aria-label="Menu">
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 5h10M3 8h10M3 11h10" />
        </svg>
      </button>
      <h1 className={styles.name} data-tool={tool}>{LABELS[tool]}</h1>
      {waits ? <PendingWait label="Loading" /> : null}
    </div>
  );
}

/** The tools' ground, or the screen from before where that is the one to come. */
export function Before({ tool, fits, waits = false, children }: { tool: ToolName; fits: boolean | null; waits?: boolean; children?: ReactNode }) {
  const guess = fits === null;
  return (
    <>
      {guess ? <style>{SHOW_LIKELY}</style> : null}
      {fits === false ? null : <Ground tool={tool} guess={guess} waits={waits} />}
      {fits || !children ? null : <div className={styles.old} data-old-screens={guess ? "guess" : ""}>{children}</div>}
    </>
  );
}

/**
 * A page of a wedding is on its way. Where that is one of the three it waits on
 * their ground, and everywhere else as its children say. When the tools are up
 * already they stay, and there is nothing to wait for.
 */
export function ToolsWait({ children }: { children: ReactNode }) {
  const fits = useToolsFit(), pathname = usePathname(), tool = TOOLS_ON && toolIn({ pathname }), up = useToolsUp();
  usePageComing();
  if (tool && up) return null;
  return tool ? <Before tool={tool} fits={fits} waits>{children}</Before> : children;
}
