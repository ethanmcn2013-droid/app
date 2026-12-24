"use client";

import { useState } from "react";
import { useClerk } from "@clerk/nextjs";
import { forgetKept, savedKept } from "@/components/app/wedding/tools/kept-here";

/**
 * Out of this account, and into the one the invite was sent to. As in the
 * account menu, what isn't saved yet in the wedding tools goes to the server
 * first, and nothing of it stays in this browser.
 */
export function UseInvitedAccount({ redirectUrl }: { redirectUrl: string }) {
  const { signOut } = useClerk();
  const [is, setIs] = useState<"ready" | "busy" | "unsaved" | "failed">("ready");
  const leave = () => {
    setIs("busy");
    const stay = forgetKept();
    signOut({ redirectUrl }).catch(() => { stay(); setIs("failed"); });
  };
  const press = async () => {
    if (is === "unsaved") return leave();
    setIs("busy");
    if (await savedKept()) leave();
    else setIs("unsaved");
  };
  return (
    <>
      {is === "unsaved" ? <p role="alert" className="mt-3">Your last changes in Guests, Money and Seating aren&rsquo;t saved yet. If you sign out now, you lose them.</p> : null}
      {is === "failed" ? <p role="alert" className="mt-3">Couldn&rsquo;t sign you out. Check your connection and try again.</p> : null}
      <button type="button" disabled={is === "busy"} onClick={() => void press()} className="mt-3 min-h-[44px] font-medium underline disabled:opacity-60">
        {is === "unsaved" ? "Sign out anyway" : "Sign out and use the invited account"}
      </button>
    </>
  );
}
