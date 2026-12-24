import { DeadEnd, deadEndButton } from "@/components/system/dead-end";
import { CurrentAddress } from "@/components/system/dead-end-parts";
import { PageLoadLink } from "@/components/system/page-load-link";
import { PRODUCT_APP_PATHS } from "@/lib/product-urls";
import { BARE_HOME } from "@/lib/projects/wedding-address";

export const metadata = {
  title: "Not found · Signal Studio",
};

/** A whole-page not found: for shared links and anyone signed out. The dot is out. */
export default function NotFound() {
  return (
    <DeadEnd
      kicker="Not found"
      headline={["This page", "is not here."]}
      lead="Nothing lives at this address. It may have moved, or a letter may be out of place."
      safe="Your weddings are exactly as you left them."
      mark="notfound"
      actions={
        <>
          <PageLoadLink className={deadEndButton} href={PRODUCT_APP_PATHS.tasks}>Go to Tasks</PageLoadLink>
          <PageLoadLink className={deadEndButton} data-ghost="" href={BARE_HOME}>Go home</PageLoadLink>
        </>
      }
      facts={[{ label: "Address", value: <CurrentAddress fallback="This address" /> }]}
      footLeft="Signal Studio"
    />
  );
}
