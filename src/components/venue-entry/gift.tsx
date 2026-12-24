"use client";

import dynamic from "next/dynamic";
import type { GiftEnvelope } from "@/server/venue-console/couple";

const Envelope = dynamic(() => import("./gift-envelope").then((m) => m.GiftOnTable), { ssr: false, loading: () => <div style={{ minHeight: "100dvh", background: "#0f0f10" }} /> });
/** The seal is drawn in the browser, so the whole page waits for it, on the same dark table. */
export function GiftArrival(props: { gift: GiftEnvelope; next: string }) {
  return <Envelope {...props} />;
}
