import Link from "next/link";
import { DeadEnd, deadEndButton } from "@/components/system/dead-end";

const DAY = new Intl.DateTimeFormat("en-IE", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

/** A shared link that has run out: a grey ring with no dot. Nothing of the board is shown. */
export function LinkEnded({ endedAt }: { endedAt: Date }) {
  return (
    <DeadEnd
      kicker="Link ended"
      headline={["This link", "has ended."]}
      lead="Whoever shared it can send you a new one."
      safe="Nothing of yours has changed."
      mark="spent"
      actions={<Link className={deadEndButton} href="/sign-in">Sign in</Link>}
      facts={[{ label: "Ended", value: DAY.format(endedAt).replace(" ", "\u00a0") }]}
      footLeft="Shared link"
      footRight="Ended"
    />
  );
}
