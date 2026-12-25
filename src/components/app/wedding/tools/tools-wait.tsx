"use client";

/**
 * What stands there before Guests, Money and Seating do. It is apart from what
 * holds them (tools-host.tsx): every page of a wedding can be the way to one of
 * the three, and their own code is only for the three.
 */

import { use, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import "@wedding-tools/made/document.css";
import { PendingWait } from "@/components/system/pending-wait";
import { askForLetters } from "./letters";
import { GROUND_MENU, standingPage, useToolsFit, useToolsUp } from "./shown-page";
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

const NEVER = new Promise<never>(() => {});

/** This page is about to take the place of another one. When it is opened by its address there is none. */
export function useEntering(): boolean {
  const pathname = usePathname(), from = standingPage();
  return from !== null && from !== pathname;
}

/**
 * For what stands in the place of a page that is on its way. Whoever comes from
 * another page keeps that one in sight until the new one is whole, and then it
 * is one change. What waits here isn't drawn, so React holds the change back,
 * and the shell says meanwhile that something is on its way. When a page is
 * opened by its address there is nothing to keep, and the wait is drawn.
 */
export function useStays(when = true) {
  if (useEntering() && when) use(NEVER);
}

/**
 * A page of a wedding is on its way. The way into one of the three, and out of
 * them again, leaves the page before in sight (useStays). Opened by its address
 * one of the three waits on their ground, and every other page as its children
 * say.
 */
export function ToolsWait({ children }: { children: ReactNode }) {
  const fits = useToolsFit(), pathname = usePathname(), tool = TOOLS_ON && toolIn({ pathname }), up = useToolsUp();
  useStays(Boolean(tool) || up);
  return tool ? <Before tool={tool} fits={fits} waits>{children}</Before> : children;
}
