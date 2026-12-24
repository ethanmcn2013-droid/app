"use client";

import { useEffect, useRef, useState } from "react";
import { calm, clamp } from "./motion";

const RUN_MS = 640;

/** The count going from what it was to what it is, when the day it counts to moves. Null when it is not on its way. */
export function useCountRun(value: number | null, meaning: string): number | null {
  const [shown, setShown] = useState<number | null>(null);
  const was = useRef({ value, meaning });
  useEffect(() => {
    const from = was.current;
    was.current = { value, meaning };
    // Another day, or a word instead of a number: that is not the same count.
    if (value === null || from.value === null || from.value === value || from.meaning !== meaning || calm()) return;
    const start = from.value;
    let frame = 0;
    let began: number | null = null;
    const step = (now: number) => {
      began ??= now;
      const t = clamp((now - began) / RUN_MS);
      setShown(t < 1 ? Math.round(start + (value - start) * (1 - (1 - t) ** 3)) : null);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(frame); setShown(null); };
  }, [meaning, value]);
  return shown;
}
