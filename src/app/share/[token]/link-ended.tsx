import { DeadEnd } from "@/components/system/dead-end";
import { LinkEndedActions } from "./link-ended-actions";

const DAY = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

/**
 * A shared link that has run out: a grey ring with no dot. Nothing of the
 * board is shown. Ask for a new link copies a message to send; Sign in lights
 * the ring and flies it home first.
 */
export function LinkEnded({ endedAt }: { endedAt: Date }) {
  return (
    <DeadEnd
      kicker="Link ended"
      headline={["This link", "has ended."]}
      lead="Whoever shared it can send you a new one."
      safe="Nothing of yours has changed."
      mark="spent"
      actions={<LinkEndedActions />}
      facts={[{ label: "Ended", value: DAY.format(endedAt).replace(" ", "\u00a0") }]}
      footLeft="Shared link"
      footRight="Ended"
    />
  );
}
