"use client";

import { DeadEnd, deadEndButton } from "./dead-end";
import { CopyReference, HappenedAt } from "./dead-end-parts";

/** Crash: plain on purpose. Nothing moves, the dot has settled, Reload is the one action. */
export function CrashDeadEnd({ reference }: { reference?: string }) {
  return (
    <DeadEnd
      motion={false}
      kicker="Stopped"
      headline={["Signal Studio", "has stopped."]}
      lead="Reloading usually fixes it."
      safe="Everything you saved is safe."
      mark="sunk"
      actions={
        <button type="button" className={deadEndButton} onClick={() => window.location.reload()}>Reload</button>
      }
      facts={[
        { label: "When", value: <HappenedAt /> },
        ...(reference ? [{ label: "Reference", value: reference, action: <CopyReference value={reference} /> }] : []),
      ]}
      footLeft="app.signalstudio.ie"
    />
  );
}
