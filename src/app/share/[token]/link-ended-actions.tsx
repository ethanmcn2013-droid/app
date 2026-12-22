"use client";

/**
 * The ended link's two actions (loading-error v2, "Link ended").
 *
 * Ask for a new link: nothing on this page can reach whoever shared it, so
 * it copies a short message for the visitor to send, and says so. If the
 * clipboard is refused it says plainly who to ask instead.
 *
 * Sign in: the spent ring lights, then the whole mark flies home to the
 * lockup in the corner before the sign-in page opens. Any key or press lands
 * it at once. With reduced motion it simply goes.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { StateMark } from "@/components/system/state-mark";
import { deadEndButton, deadEndFlyer, deadEndHint } from "@/components/system/dead-end";
import { PageLoadLink } from "@/components/system/page-load-link";
import { ASK_MESSAGE, askHint, homeFlight, type AskResult } from "@/lib/share/link-ended-model";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const TRAVEL = "cubic-bezier(0.77, 0, 0.175, 1)";
/** The ring lights before it travels. */
const LIGHT_MS = 620;
/** The flight home, as in the prototype's hand-off. */
const FLY_MS = 900;

const noSubscribe = () => () => {};
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LinkEndedActions() {
  const [asked, setAsked] = useState<AskResult | null>(null);
  const flyerRef = useRef<HTMLDivElement>(null);
  const goingRef = useRef(false);
  const cleanupRef = useRef<() => void>(() => {});
  // The flyer lives on the body: the actions row rises in with a transform,
  // which would otherwise make it the flyer's frame instead of the window.
  const host = useSyncExternalStore(noSubscribe, () => document.body, () => null);

  useEffect(() => () => cleanupRef.current(), []);

  const ask = async () => {
    try {
      await navigator.clipboard.writeText(ASK_MESSAGE);
      setAsked("copied");
    } catch {
      setAsked("manual");
    }
  };

  const signIn = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    const big = document.querySelector<HTMLElement>("[data-dead-mark]");
    const lock = document.querySelector<HTMLElement>("[data-dead-lock]");
    const node = flyerRef.current;
    const link = event.currentTarget;
    // No flight to play, or already on the way: the link opens by itself.
    if (goingRef.current || reduced() || !big || !lock || !node) return;
    event.preventDefault();
    goingRef.current = true;

    const from = big.getBoundingClientRect();
    const to = lock.getBoundingClientRect();
    const flight = homeFlight(from, to);
    const running: Animation[] = [];
    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      running.forEach((a) => a.cancel());
      // The mark waits in the lockup until the sign-in page replaces this one.
      big.style.visibility = lock.style.visibility = "hidden";
      node.style.transform = String(flight[flight.length - 1].transform);
      link.click();
    };
    // Any key or press lands the hand-off at once.
    window.addEventListener("keydown", land);
    window.addEventListener("pointerdown", land);
    // Everything goes back once this page is left, so Back finds it at rest.
    const rest = () => {
      window.removeEventListener("keydown", land);
      window.removeEventListener("pointerdown", land);
      window.removeEventListener("pagehide", rest);
      running.forEach((a) => a.cancel());
      node.removeAttribute("style");
      big.style.visibility = lock.style.visibility = "";
      goingRef.current = false;
    };
    window.addEventListener("pagehide", rest);
    cleanupRef.current = rest;

    Object.assign(node.style, {
      left: `${from.left}px`,
      top: `${from.top}px`,
      width: `${from.width}px`,
      height: `${from.height}px`,
      visibility: "visible",
    });

    // The ring lights: the whole mark comes up over the spent one.
    const light = node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: LIGHT_MS, easing: EASE, fill: "forwards" });
    running.push(light);
    light.finished
      .then(() => {
        if (landed) return;
        big.style.visibility = "hidden";
        lock.style.visibility = "hidden";
        const fly = node.animate(flight, { duration: FLY_MS, easing: TRAVEL, fill: "forwards" });
        running.push(fly);
        return fly.finished;
      })
      .then(land)
      .catch(() => {});
  };

  return (
    <>
      <button type="button" className={deadEndButton} onClick={ask}>Ask for a new link</button>
      <PageLoadLink className={deadEndButton} data-ghost="" href="/sign-in" onClick={signIn}>Sign in</PageLoadLink>
      <p className={deadEndHint} role="status" aria-live="polite">{askHint(asked)}</p>
      {host
        ? createPortal(
            <div ref={flyerRef} className={deadEndFlyer} aria-hidden="true" data-dead-flyer="">
              <StateMark state="whole" size="large" />
            </div>,
            host,
          )
        : null}
    </>
  );
}
