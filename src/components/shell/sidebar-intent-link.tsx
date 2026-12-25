"use client";

import Link, { useLinkStatus } from "next/link";
import { useVisibleWait } from "@/lib/connection/connection";
import { wayOver } from "@/components/app/wedding/tools/shown-page";
import { forwardRef, useEffect, useState, type ComponentPropsWithoutRef } from "react";

type LinkProps = ComponentPropsWithoutRef<typeof Link>;
type Props = Omit<LinkProps, "prefetch"> & {
  /** It leads to something that is in the page already, or that comes ahead by itself (tools-ahead.ts), so nothing is fetched ahead for it. */
  here?: boolean;
};
type Intent = { destination: string; pointer: boolean; keyboard: boolean };

// Sidebar hrefs are strings today. The object form remains supported; including
// all fields also resets intent when a caller changes its query or fragment.
function destinationKey(href: LinkProps["href"]): string {
  return typeof href === "string" ? href : JSON.stringify(href);
}

/** While this link's navigation is pending, the lockup holds the wait. After it the light is where the page is. */
function LinkWait({ to }: { to: string }) {
  const { pending } = useLinkStatus();
  useVisibleWait(pending);
  useEffect(() => (pending ? () => wayOver(to.replace(/[?#].*$/, "")) : undefined), [pending, to]);
  return null;
}

/** Same anchor and navigation contract as Link; only speculative work changes. */
export const SidebarIntentLink = forwardRef<HTMLAnchorElement, Props>(
  function SidebarIntentLink(
    { href, here = false, onPointerEnter, onPointerLeave, onFocus, onBlur, children, ...props },
    ref,
  ) {
    const destination = destinationKey(href);
    const [intent, setIntent] = useState<Intent>({
      destination,
      pointer: false,
      keyboard: false,
    });

    // Forget the old destination as well as disabling this render. Otherwise
    // changing A -> B -> A without another pointer event could revive A's intent.
    if (intent.destination !== destination) {
      setIntent({ destination, pointer: false, keyboard: false });
    }

    const update = (kind: "pointer" | "keyboard", active: boolean) => {
      setIntent((previous) => ({
        ...(previous.destination === destination
          ? previous
          : { destination, pointer: false, keyboard: false }),
        [kind]: active,
      }));
    };

    // A changed href is disabled during the render itself, before effects could
    // run. A previously hovered destination cannot arm its replacement.
    const active = intent.destination === destination &&
      (intent.pointer || intent.keyboard);

    return (
      <Link
        {...props}
        ref={ref}
        href={href}
        prefetch={active && !here ? null : false}
        onPointerEnter={(event) => {
          onPointerEnter?.(event);
          if (!event.defaultPrevented && event.pointerType !== "touch") {
            update("pointer", true);
          }
        }}
        onPointerLeave={(event) => {
          onPointerLeave?.(event);
          update("pointer", false);
        }}
        onFocus={(event) => {
          onFocus?.(event);
          if (!event.defaultPrevented && event.currentTarget.matches(":focus-visible")) {
            update("keyboard", true);
          }
        }}
        onBlur={(event) => {
          onBlur?.(event);
          update("keyboard", false);
        }}
      >
        {children}
        <LinkWait to={typeof href === "string" ? href : href.pathname ?? ""} />
      </Link>
    );
  },
);
