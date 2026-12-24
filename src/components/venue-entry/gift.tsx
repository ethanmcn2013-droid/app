"use client";

import dynamic from "next/dynamic";
import type { GiftEnvelope } from "@/server/venue-console/couple";
import s from "./gift.module.css";

const Envelope = dynamic(() => import("./gift-envelope").then((m) => m.GiftOnTable), { ssr: false, loading: () => null });
/**
 * The seal is drawn in the browser, so the page waits for it on the same dark
 * table. If it never comes, a plain way in appears underneath, so a gift is
 * never stuck behind its own envelope.
 */
export function GiftArrival(props: { gift: GiftEnvelope; next: string | null }) {
  return (
    <div className={s.arrival}>
      <p className={s.plain}>{props.gift.venue} has given you Signal Studio, to plan your wedding together.{props.next ? <> <a href={props.next}>Start planning</a></> : null}</p>
      <div className={s.over}><Envelope {...props} /></div>
    </div>
  );
}

/** The envelope could not be read just now. The gift is safe, and still theirs to accept. */
export function GiftUnread({ next }: { next: string }) {
  return (
    <div className={s.arrival}>
      <p className={s.plain} data-now>Your venue has given you Signal Studio, to plan your wedding together. <a href={next}>Start planning</a></p>
    </div>
  );
}
