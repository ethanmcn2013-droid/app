"use client";

/**
 * What stands there before Guests, Money, Seating and Run sheet do. It is apart
 * from what holds them (tools-host.tsx): every page of a wedding can be the way
 * to one of the four, and their own code is only for the four.
 */

import { use, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import type { ToolName } from "@wedding-tools/host/open.mjs";
import "@wedding-tools/made/document.css";
import { PendingWait } from "@/components/system/pending-wait";
import { askForLetters, FIRST_FACE, whenLettersAreIn } from "./letters";
import { GroundLine, type ToolsHead } from "./ground";
import { GROUND_MENU, standingPage, useToolsFit, useToolsUp } from "./shown-page";
import { toolIn } from "./tools-address";
import { SHOW_LIKELY, TOOLS_ON } from "./which";
import ground from "./ground.module.css";
import styles from "./tools.module.css";

/**
 * Three things for the first answer of the server, before any other script runs.
 *
 * React keeps what follows a waiting page back until 300 ms after the page was
 * first drawn, so that waiting pages don't chase each other. `$RT` is where
 * its script in the page notes that moment. What follows this one is the tool
 * itself, so it needn't wait. If React does it another way one day, the pause
 * is back and nothing else.
 *
 * A press on the menu button before the shell can hear it is kept for it
 * (useGroundMenu).
 *
 * And the ground hears that its letters are there. What has lines and words
 * comes with them, not its lines first (ground.module.css).
 */
const EARLY = `Object.defineProperty(window,"$RT",{configurable:true,get:()=>-1e4,set(){}});addEventListener("click",e=>{if(window.${GROUND_MENU}!==null&&e.target.closest("[data-tools-menu]"))window.${GROUND_MENU}=1},true);document.fonts.load('${FIRST_FACE}').finally(()=>{document.documentElement.dataset.toolsLetters=""})`;
const never = () => () => {};

function Early() {
  const inBrowser = useSyncExternalStore(never, () => true, () => false);
  return inBrowser ? null : <script dangerouslySetInnerHTML={{ __html: EARLY }} />;
}

/** The tools' ground, with their first line on it (ground.tsx). `waits`: the page isn't here yet, and the shell says so. */
export function Ground({ tool, head, guess = false, waits = false }: { tool: ToolName; head?: ToolsHead; guess?: boolean; waits?: boolean }) {
  askForLetters(tool);
  useLayoutEffect(() => whenLettersAreIn(() => { document.documentElement.dataset.toolsLetters = ""; }), []);
  return (
    <div className={ground.ground} data-tools-ground={guess ? "guess" : ""} aria-busy={waits || undefined}>
      {waits ? <Early /> : null}
      <GroundLine tool={tool} head={head} />
      {waits ? <PendingWait label="Loading" /> : null}
    </div>
  );
}

/** The tools' ground, or the screen from before where that is the one to come. */
export function Before({ tool, head, fits, waits = false, children }: { tool: ToolName; head?: ToolsHead; fits: boolean | null; waits?: boolean; children?: ReactNode }) {
  const guess = fits === null;
  return (
    <>
      {guess ? <style>{SHOW_LIKELY}</style> : null}
      {fits === false ? null : <Ground tool={tool} head={head} guess={guess} waits={waits} />}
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
 * A page of a wedding is on its way. The way into one of the four, and out of
 * them again, leaves the page before in sight (useStays). Opened by its address
 * one of the four waits on their ground, and every other page as its children
 * say.
 */
export function ToolsWait({ children }: { children: ReactNode }) {
  const fits = useToolsFit(), pathname = usePathname(), tool = TOOLS_ON && toolIn({ pathname }), up = useToolsUp();
  useStays(Boolean(tool) || up);
  return tool ? <Before tool={tool} fits={fits} waits>{children}</Before> : children;
}
