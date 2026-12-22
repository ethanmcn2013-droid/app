import type { ComponentProps } from "react";

/**
 * A link that loads the next page in full, for the public pages.
 *
 * They send a stricter security policy than the app (next.config.ts), and the
 * browser keeps the policy of the page it loaded. next/link changes the address
 * without a load, so that policy would follow the visitor into the app and
 * refuse their uploads until they reload.
 *
 * A page load also tells the next page where the visitor came from. A shared
 * page's address is its key, and Google's tag on the next page would report it,
 * so this link never sends it.
 */
export function PageLoadLink(props: ComponentProps<"a">) {
  return <a {...props} referrerPolicy="no-referrer" />;
}
