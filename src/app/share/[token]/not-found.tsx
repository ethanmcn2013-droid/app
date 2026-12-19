import Link from "next/link";
import { DeadEnd, deadEndButton } from "@/components/system/dead-end";

/** A share address that never led anywhere: the dot is out. */
export default function ShareNotFound() {
  return (
    <DeadEnd
      kicker="Not found"
      headline={["This link", "is not here."]}
      lead="The address may be missing a letter. Whoever shared it can send it again."
      safe="Nothing of yours has changed."
      mark="notfound"
      actions={<Link className={deadEndButton} href="/sign-in">Sign in</Link>}
      facts={[{ label: "Link", value: "Shared link" }]}
      footLeft="Shared link"
    />
  );
}
