"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useReducedMotion } from "motion/react";
import { GuestsSuite } from "@/components/app/wedding/suite/guests-suite";
import { MoneySuite } from "@/components/app/wedding/suite/money-suite";
import { SeatingSuite } from "@/components/app/wedding/suite/seating-suite";
import { SuiteEnvProvider, clearConfirmation, type SuiteEnv } from "@/components/app/wedding/suite/suite-ui";
import type { Household } from "@/lib/wedding/guests";
import { SUITE_TOUR_FIXTURE } from "@/lib/wedding/suite-tour-fixture";
import { CursorSvg } from "../cursor-svg";
import { TourDriver, isTourAborted } from "./driver";
import { TOUR_BEATS, TOUR_TOTAL, firstBeatOf, readTourCommand, type TourEvent, type TourOutMessage, type TourTool } from "./script";
import { TourSidebar } from "./tour-sidebar";
import appShell from "@/components/shell/shell.module.css";
import shell from "./tour-shell.module.css";

/**
 * The stage the landing page frames. It mounts the real wedding tools on the
 * sample wedding, with their side effects off, and lets the script's hand work
 * them: one continuous walkthrough, Guests then Money then Seating, in one
 * mounted stage. The guest list is the one thing the three share, so the stage
 * holds it: Guests reports every change and the next tool is given the same
 * people. Every figure on screen is the tools' own.
 *
 * The page that frames it hears each beat through `postMessage` and can say
 * play, pause, replay or seek. The stage draws the app's own frame (its
 * sidebar, the tools on the sheet beside it, the row for the tool on screen
 * lit) and nothing else: captions and the chapter rail belong to the host.
 */

const NO_SIDE_EFFECTS: SuiteEnv = { sideEffects: false };
/** One tool gives way to the next in this long: the incoming tool fades in over the outgoing one. */
const DISSOLVE_MS = 300;
/** The incoming tool is mounted, unseen, this long before the dissolve: it arrives in its rest layout. */
const SETTLE_MS = 340;
/** At or under this width the stage is a phone: taps, and Seating's list. */
const PHONE_MAX = 640;

export type TourStageProps = Readonly<{
  /** The tool the first picture opens on: a seek before the first frame. */
  tool: TourTool;
  autoplay: boolean;
  /** `?slow=N`: every tour wait and pointer move takes N times longer. */
  slow: number;
  /** `?rest=1` is the last beat; `?hold=N` is any beat: the picture at the end of it, reached silently, and held. */
  holdAfter: number | null;
  /** `?reduced=1`, as well as the visitor's own setting. */
  reduced: boolean;
}>;

/** One trip through the script. A new one remounts the tools, so it starts from the untouched sample. */
type Run = Readonly<{
  id: number;
  /** Beats before this one (counted from 0) are replayed silently: no waits, no pointer, no messages. */
  from: number;
  /** Come to rest, paused, at the start of `from`. */
  holdAtStart: boolean;
  /** Replay silently to the end of this beat (counted from 1) and stay there. */
  holdAfter: number | null;
}>;

/** `waiting`: the incoming tool is mounted but not yet shown, so its own arrival (the bar drawing in) is over before it is seen. */
type View = Readonly<{ tool: TourTool; leaving: TourTool | null; waiting?: boolean }>;
type Status = "idle" | "seeking" | "playing" | "paused" | "held" | "ended";

function tellNow(event: TourEvent, beat: number, error = false): void {
  // Nothing private is said here, and the page that frames us may be on any origin.
  if (window.parent === window) return;
  const at = TOUR_BEATS[Math.max(0, beat - 1)]!;
  const message: TourOutMessage = { type: "wedding-tour", event, beat, total: TOUR_TOTAL, tool: at.tool, caption: beat > 0 ? at.caption : "", ...(error ? { error: true as const } : {}) };
  window.parent.postMessage(message, "*");
}

export function TourStage({ tool: firstTool, autoplay, slow, holdAfter, reduced }: TourStageProps) {
  const reduce = (useReducedMotion() === true) || reduced;
  const [run, setRun] = useState<Run | null>(() => {
    const from = firstBeatOf(firstTool) - 1;
    if (holdAfter !== null) return { id: 0, from: 0, holdAtStart: false, holdAfter };
    if (from > 0) return { id: 0, from, holdAtStart: !autoplay, holdAfter: null };
    return autoplay ? { id: 0, from: 0, holdAtStart: false, holdAfter: null } : null;
  });
  const [view, setView] = useState<View>({ tool: "guests", leaving: null });
  const [households, setHouseholds] = useState<readonly Household[]>(SUITE_TOUR_FIXTURE.households);
  const rootRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const statusRef = useRef<Status>("idle");
  const beatRef = useRef(0);
  const runs = useRef(0);
  /** A seek comes to rest, paused, on the tool's first picture. A play that arrives while it is still on its way lifts that. */
  const holdLanding = useRef(true);
  const readySaid = useRef(false);
  // Read live by a run, never a reason to make one: only play, replay or seek starts the tour again.
  const reduceRef = useRef(reduce);
  const slowRef = useRef(slow);
  useEffect(() => { reduceRef.current = reduce; slowRef.current = slow; }, [reduce, slow]);

  const markNow = useCallback((status: Status, beat: number) => {
    statusRef.current = status;
    beatRef.current = beat;
    const root = rootRef.current;
    if (!root) return;
    root.dataset.tourState = status;
    root.dataset.tourBeat = String(beat);
  }, []);

  useEffect(() => {
    /** A fresh trip from the untouched sample. */
    const start = (from: number, holdAtStart: boolean) => {
      pausedRef.current = false;
      // Known at once, so a play sent in the same breath as a seek is read against the seek, not what came before it.
      statusRef.current = holdAtStart ? "seeking" : "playing";
      setView({ tool: "guests", leaving: null });
      setHouseholds(SUITE_TOUR_FIXTURE.households);
      setRun({ id: ++runs.current, from, holdAtStart, holdAfter: null });
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== window.parent) return;
      const asked = readTourCommand(event.data);
      if (!asked) return;
      const status = statusRef.current;
      if (asked.command === "pause") {
        // The hand finishes what it is doing and holds at the next safe point; "paused" is said when it has.
        if (status === "playing") pausedRef.current = true;
        return;
      }
      if (asked.command === "play") {
        // After a seek, play goes on from where the seek landed; it never starts again from the top.
        if (status === "seeking") { holdLanding.current = false; return; }
        if (pausedRef.current) { pausedRef.current = false; return; }
        if (status === "playing") return;
        start(0, false);
        return;
      }
      if (asked.command === "replay") { start(0, false); return; }
      // Seek: replay silently from the start to the tool's first beat, so what is on screen is still true.
      if (asked.command === "seek") { holdLanding.current = true; start(firstBeatOf(asked.tool) - 1, true); }
    };
    window.addEventListener("message", onMessage);
    // Said once, however often the effect is run again.
    if (!readySaid.current) { readySaid.current = true; tellNow("ready", 0); }
    return () => window.removeEventListener("message", onMessage);
  }, [reduce]);

  useEffect(() => {
    const cursor = cursorRef.current, overlay = overlayRef.current, root = rootRef.current;
    if (!run || !cursor || !overlay || !root) { markNow("idle", 0); return; }
    delete root.dataset.tourError;
    const stop = new AbortController();
    // A run that a seek or replay has replaced is quiet from that instant, before React has torn it down:
    // it marks nothing and says nothing more, so the page that frames it hears only the run it asked for.
    const mine = run.id;
    const live = () => !stop.signal.aborted && runs.current === mine;
    const mark = (status: Status, beat: number) => { if (live()) markNow(status, beat); };
    const tell = (event: TourEvent, beat: number, error = false) => { if (live()) tellNow(event, beat, error); };
    let silent = true;
    const driver = new TourDriver({
      cursor, overlay, signal: stop.signal, slow: slowRef.current,
      paused: () => pausedRef.current,
      instant: () => reduceRef.current || silent,
      phone: window.innerWidth <= PHONE_MAX,
      footFading: (fading) => { if (fading) root.dataset.tourFoot = "leaving"; else delete root.dataset.tourFoot; },
      dismissFoot: clearConfirmation,
      onHeld: (held) => {
        mark(held ? "paused" : "playing", beatRef.current);
        tell(held ? "paused" : "playing", beatRef.current);
      },
    });
    let showing: TourTool = "guests";

    /** One tool gives way to the next: the foot line and the tour's own marks go first, then the tools cross-dissolve. */
    const handOff = async (next: TourTool) => {
      driver.hidePointer();
      if (driver.instant) {
        clearConfirmation();
        driver.clearUnderlines();
        setView({ tool: next, leaving: null });
      } else {
        // The next tool is mounted under cover while the last one's marks fade, and is only then dissolved in.
        setView({ tool: next, leaving: showing, waiting: true });
        await Promise.all([driver.dropUnderlines(), driver.clearFoot(), driver.wait(SETTLE_MS)]);
        if (driver.instant) driver.clearUnderlines();
        setView({ tool: next, leaving: showing });
        await driver.wait(DISSOLVE_MS);
        setView({ tool: next, leaving: null });
      }
      showing = next;
      await driver.wait(0);
    };

    (async () => {
      try {
        // Nothing is said or done in the turn the run is made in: a run that is replaced at once leaves no trace.
        await driver.wait(0);
        for (let index = 0; index < TOUR_BEATS.length; index++) {
          const beat = TOUR_BEATS[index]!;
          silent = run.holdAfter !== null || index < run.from;
          const landing = !silent && index === run.from && run.holdAtStart && holdLanding.current;
          // Where a seek lands, the tool arrives silently too; otherwise the caption changes as the dissolve begins.
          if (landing) silent = true;
          mark(silent && run.holdAfter === null ? "seeking" : pausedRef.current ? "paused" : "playing", index + 1);
          if (!silent) {
            if (index === run.from) tell("playing", index + 1);
            tell("beat", index + 1);
          }
          if (beat.tool !== showing) await handOff(beat.tool);
          if (landing) {
            // A seek made while paused, or under reduced motion, lands on the tool's first picture and stays there until play.
            tell("beat", index + 1);
            pausedRef.current = holdLanding.current;
            silent = false;
            mark(pausedRef.current ? "paused" : "playing", index + 1);
            if (!pausedRef.current) tell("playing", index + 1);
            await driver.wait(0);
          }
          await beat.run(driver);
          if (run.holdAfter === index + 1) {
            driver.hidePointer();
            mark(index + 1 === TOUR_TOTAL ? "ended" : "held", index + 1);
            tell(index + 1 === TOUR_TOTAL ? "ended" : "paused", index + 1);
            return;
          }
        }
        // It plays once and rests on the last picture.
        driver.hidePointer();
        mark("ended", TOUR_TOTAL);
        tell("ended", TOUR_TOTAL);
      } catch (error) {
        // A run that was replaced (a seek, a replay) says nothing more, whatever it tripped over on its way out.
        if (!live() || isTourAborted(error)) return;
        // Something the script reached for was not there. Say so and rest where it stands; never hang.
        driver.hidePointer();
        root.dataset.tourError = error instanceof Error ? error.message : String(error);
        const at = beatRef.current;
        mark("ended", at);
        tell("ended", at, true);
      }
    })();
    return () => { stop.abort(); };
  }, [run, markNow]);

  // A framed page must never take the keyboard from the page that frames it. The
  // tools move focus as they should (a panel's heading, a dialog's first field),
  // and in a frame every such call pulls the host's focus onto the iframe, even
  // an inert one. So, framed, `focus()` is held until the visitor has really
  // pressed something in here: a trusted event, which the script's hand never
  // makes. This document is the frame's own; the app never runs it.
  useEffect(() => {
    if (window.parent === window) return;
    let touched = false;
    const onReal = (event: Event) => { if (event.isTrusted) touched = true; };
    window.addEventListener("pointerdown", onReal, true);
    window.addEventListener("keydown", onReal, true);
    const real = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function focus(this: HTMLElement, options?: FocusOptions) {
      if (touched) real.call(this, options);
    };
    return () => {
      HTMLElement.prototype.focus = real;
      window.removeEventListener("pointerdown", onReal, true);
      window.removeEventListener("keydown", onReal, true);
    };
  }, []);

  const runId = run?.id ?? 0;
  const layers = view.leaving ? [view.leaving, view.tool] : [view.tool];
  return (
    // The app's frame: its sidebar, and the tools on the rounded sheet beside it, as /app draws them.
    <div className={`${appShell.shell} ${shell.frame}`} data-shell="v3">
      <TourSidebar tool={view.tool} />
      <div className={`${appShell.main} ${shell.sheet}`}>
        <div ref={rootRef} className={shell.shell} data-tour-stage data-tour-tool={view.tool} style={{ "--tour-slow": slow } as CSSProperties}>
          <SuiteEnvProvider value={NO_SIDE_EFFECTS}>
            {layers.map((tool) => {
              const going = tool === view.leaving;
              return (
                <div
                  key={`${tool}-${runId}`}
                  className={shell.layer}
                  data-tour-layer={tool}
                  data-tour-leaving={going ? "" : undefined}
                  data-tour-entering={!going && view.leaving && !view.waiting ? "" : undefined}
                  data-tour-waiting={!going && view.waiting ? "" : undefined}
                  inert={going || (view.waiting === true && !going)}
                >
                  {tool === "guests"
                    ? <GuestsSuite {...SUITE_TOUR_FIXTURE} onHouseholdsChange={setHouseholds} />
                    : tool === "money"
                      ? <MoneySuite {...SUITE_TOUR_FIXTURE} households={households} />
                      : <SeatingSuite {...SUITE_TOUR_FIXTURE} households={households} />}
                </div>
              );
            })}
          </SuiteEnvProvider>
          <div ref={overlayRef} className={shell.overlay} aria-hidden="true" />
          <div ref={cursorRef} className={shell.cursor} aria-hidden="true" data-pressed="false">
            <span><CursorSvg color="#141414" /></span>
          </div>
        </div>
      </div>
    </div>
  );
}
