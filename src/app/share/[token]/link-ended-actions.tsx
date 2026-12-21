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
import Link from "next/link";
import { useRouter } from "next/navigation";
import { StateMark } from "@/components/system/state-mark";
import { deadEndButton, deadEndFlyer, deadEndHint } from "@/components/system/dead-end";
import { ASK_MESSAGE, askHint, homeFlight, type AskResult } from "@/lib/share/link-ended-model";

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";
const TRAVEL = "cubic-bezier(0.77, 0, 0.175, 1)";
/** The ring lights before it travels. */
const LIGHT_MS = 620;
/** The flight home, as in the prototype's hand-off. */
const FLY_MS = 900;
const SIGN_IN = "/sign-in";

const noSubscribe = () => () => {};
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function LinkEndedActions() {
  const router = useRouter();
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
    event.preventDefault();
    if (goingRef.current) return;
    goingRef.current = true;
    const big = document.querySelector<HTMLElement>("[data-dead-mark]");
    const lock = document.querySelector<HTMLElement>("[data-dead-lock]");
    const node = flyerRef.current;
    if (reduced() || !big || !lock || !node) {
      router.push(SIGN_IN);
      return;
    }
    router.prefetch(SIGN_IN);

    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      cleanupRef.current();
      router.push(SIGN_IN);
    };
    // Any key or press lands the hand-off at once.
    window.addEventListener("keydown", land);
    window.addEventListener("pointerdown", land);
    const running: Animation[] = [];
    cleanupRef.current = () => {
      window.removeEventListener("keydown", land);
      window.removeEventListener("pointerdown", land);
      running.forEach((a) => a.cancel());
    };

    const from = big.getBoundingClientRect();
    const to = lock.getBoundingClientRect();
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
        const fly = node.animate(homeFlight(from, to), { duration: FLY_MS, easing: TRAVEL, fill: "forwards" });
        running.push(fly);
        return fly.finished;
      })
      .then(() => {
        if (landed) return;
        lock.style.visibility = "";
        land();
      })
      .catch(() => {});
  };

  return (
    <>
      <button type="button" className={deadEndButton} onClick={ask}>Ask for a new link</button>
      <Link className={deadEndButton} data-ghost="" href={SIGN_IN} onClick={signIn}>Sign in</Link>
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
