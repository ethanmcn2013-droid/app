"use client";

import { useEffect } from "react";

/** Opens the print dialog once the page and its fonts are ready. `?print=0` skips it, for checks. */
export function PrintOnOpen() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("print") === "0") return;
    let live = true;
    void document.fonts.ready.then(() => {
      if (live) window.setTimeout(() => window.print(), 120);
    });
    return () => {
      live = false;
    };
  }, []);
  return null;
}
