"use client";

import { useEffect, useRef, useState } from "react";
import { Envelope } from "@/components/venue/seal";
import { firstSeal } from "@/components/venue/marks";
import { VenueUi } from "@/components/venue/wrapper";
import type { GiftEnvelope } from "@/server/venue-console/couple";
import s from "./gift.module.css";

const DAY = new Intl.DateTimeFormat("en-IE", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** One envelope and one thing to do: open it. Then the way in is the only thing left on the page. */
export function GiftOnTable({ gift, next }: { gift: GiftEnvelope; next: string | null }) {
  const [open, setOpen] = useState(false);
  const on = useRef<HTMLAnchorElement>(null);
  const names = `${gift.a} & ${gift.b}`;
  useEffect(() => { if (open) on.current?.focus({ preventScroll: true }); }, [open]);
  return (
    <VenueUi page theme="dark">
      <main className={s.table}>
        <h1 className={s.title}>{open ? `Congratulations, ${gift.a} and ${gift.b}` : `Something for you, from ${gift.venue}`}</h1>
        <button type="button" className={s.envelope} data-open={open} onClick={() => setOpen(true)} disabled={open} aria-label={open ? `Your card from ${gift.venue}` : "Open the envelope"}>
          <Envelope names={names} date={gift.date ? DAY.format(new Date(`${gift.date}T00:00:00Z`)) : undefined} from={`From ${gift.venue}`} spec={gift.seal ?? firstSeal(gift.venue)} open={open} width={560} />
        </button>
        <div className={s.next} aria-live="polite">
          {open
            ? <><p>{gift.venue} has given you Signal Studio, to plan your wedding together.</p>{next ? <a ref={on} className="btn primary big" href={next}>Start planning</a> : <p>This is what your couple sees. Looking at it does not use it up.</p>}</>
            : <button type="button" className="btn primary big" onClick={() => setOpen(true)}>Open it</button>}
        </div>
      </main>
    </VenueUi>
  );
}
