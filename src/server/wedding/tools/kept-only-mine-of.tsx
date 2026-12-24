import "server-only";

import { isDemoMode } from "@/lib/access-mode";
import { KeptOnlyMine } from "@/components/app/wedding/tools/kept-only-mine";
import { keptMark } from "./kept-mark";

/** Whoever is signed in, told to their browser. Put it in a Suspense of its own: nothing waits for it. */
export async function KeptOnlyMineOf() {
  if (isDemoMode()) return null;
  const person = await keptMark();
  return person ? <KeptOnlyMine person={person} /> : null;
}
