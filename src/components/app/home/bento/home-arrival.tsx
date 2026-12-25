"use client";

import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { playSurfaceSettle } from "@/components/system/arrival-settle";
import { captureClientEvent } from "@/lib/analytics/client";

const never = () => () => {};

/**
 * Home's arrival: all of it in one picture that settles, never one tile after
 * another. After a wait the wait does that for what follows it (ArrivalSettle).
 * Where there was none, because the page before stayed in sight until this one
 * was whole, it is done here. On a load by address there is nothing to do:
 * React takes over what stands there already.
 *
 * It also sends Home's one view event (DECISIONS.md D10), once per visit:
 * the event name only, never a title or a figure.
 */
export function HomeArrival({ className, children }: { className: string; children: React.ReactNode }) {
  const drawnHere = useRef(useSyncExternalStore(never, () => true, () => false));
  const sent = useRef(false);
  useLayoutEffect(() => { if (drawnHere.current) playSurfaceSettle(); }, []);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    captureClientEvent("home_viewed");
  }, []);
  return <div className={className}>{children}</div>;
}
