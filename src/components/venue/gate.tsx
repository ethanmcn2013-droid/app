"use client";

import type { ReactNode } from "react";
import { APP_ORIGIN } from "@/lib/product-urls";
import type { SealSpec } from "@/lib/venue-console/types";
import { firstSeal, SIGNAL_SEAL } from "./marks";
import { Envelope } from "./seal";
import { Lockup } from "./ui";
import { VenueUi } from "./wrapper";

/**
 * The way in to the console: a form beside an envelope. The venue is named only
 * once somebody has shown they belong to it, so the page never says which
 * venues are customers.
 */
export function Gate({ children, known }: { children: ReactNode; known?: { venue: string; seal: SealSpec | null } }) {
  return (
    <VenueUi page>
      <div className="gate">
        <div className="gate-form">
          <Lockup />
          <main className="gate-main">{children}</main>
          <p className="gate-foot">
            Planning your own wedding? <a href={APP_ORIGIN}>Sign in to your plan</a>
          </p>
        </div>
        <div className="gate-stage" data-in={!!known}>
          <Envelope
            names={known ? "Orla & Conor" : "For the two of you"}
            from={known ? `From ${known.venue}` : "From your venue"}
            spec={known ? (known.seal ?? firstSeal(known.venue)) : SIGNAL_SEAL}
            stamp={known ? "venue" : "signal"}
            width={680}
          />
        </div>
      </div>
    </VenueUi>
  );
}
