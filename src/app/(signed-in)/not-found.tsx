import { DeadEnd, deadEndButton } from "@/components/system/dead-end";
import { CurrentAddress } from "@/components/system/dead-end-parts";
import { WeddingLink } from "@/components/app/wedding-link";

export const metadata = {
  title: "Not found · Signal Studio",
};

/** Signed in, a missing page stays inside the app: the shell stays, the page says what is missing. */
export default function AppNotFound() {
  return (
    <DeadEnd
      inApp
      kicker="Not found"
      headline={["This page", "is not here."]}
      lead="Nothing lives at this address. It may have moved, or a letter may be out of place."
      safe="Your weddings are exactly as you left them."
      mark="notfound"
      actions={
        <>
          <WeddingLink className={deadEndButton} page="/tasks">Go to Tasks</WeddingLink>
          <WeddingLink className={deadEndButton} data-ghost="" page="/">Go home</WeddingLink>
        </>
      }
      facts={[{ label: "Address", value: <CurrentAddress fallback="This address" /> }]}
      footLeft="Not found"
    />
  );
}
