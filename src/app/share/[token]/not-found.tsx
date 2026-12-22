import { DeadEnd, deadEndButton } from "@/components/system/dead-end";
import { PageLoadLink } from "@/components/system/page-load-link";

/** A share address that never led anywhere: the dot is out. */
export default function ShareNotFound() {
  return (
    <DeadEnd
      kicker="Not found"
      headline={["This link", "is not here."]}
      lead="The address may be missing a letter. Whoever shared it can send it again."
      safe="Nothing of yours has changed."
      mark="notfound"
      actions={<PageLoadLink className={deadEndButton} href="/sign-in">Sign in</PageLoadLink>}
      facts={[{ label: "Link", value: "Shared link" }]}
      footLeft="Shared link"
    />
  );
}
