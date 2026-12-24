"use client";

import { useEffect } from "react";
import { useClerk } from "@clerk/nextjs";
import { cameIn, goesWithClerk } from "./kept-here";

/** Somebody is signed in, on a page of the app or on their invite: what others kept in this browser goes, unless it isn't saved yet. */
export function KeptOnlyMine({ person }: { person: string }) {
  useEffect(() => cameIn(person), [person]);
  return null;
}

/** Beside Clerk's own button on the public site. It signs somebody out without asking us, and what their tools kept goes with them. */
export function KeptGoesWithClerk() {
  const clerk = useClerk();
  useEffect(() => goesWithClerk(clerk), [clerk]);
  return null;
}
