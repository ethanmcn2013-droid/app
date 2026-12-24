import "server-only";

/** What a page of Guests, Money or Seating sends: the tools, the screen they replace, or both. */

import { cookies, headers } from "next/headers";
import { isDemoMode } from "@/lib/access-mode";
import { LIGHT_LOOK_READY, OLD_SCREENS_COOKIE, PHONE_LOOK_READY } from "@/components/app/wedding/tools/which";
import type { OpenedTools } from "@/components/app/wedding/tools/tools-host";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { openWeddingTools } from "./tools/open";

/**
 * What the tools need to open this wedding, or null when it isn't one. The demo
 * opens its own sample wedding and saves nothing.
 */
export async function toolsFor({ actorUserId, workspaceId }: OpenWedding): Promise<OpenedTools | null> {
  if (isDemoMode()) return { keep: null, door: null, sample: (await import("@wedding-tools/made/sample")).sample };
  return openWeddingTools(actorUserId, workspaceId);
}

/** Whether this browser will most likely need the screens from before (which.ts). A phone does the first time. */
export async function needsOldScreens(): Promise<boolean> {
  if (LIGHT_LOOK_READY && PHONE_LOOK_READY) return false;
  const [kept, sent] = [(await cookies()).get(OLD_SCREENS_COOKIE)?.value, await headers()];
  if (kept) return kept === "old";
  return sent.get("sec-ch-ua-mobile") === "?1" || /\bMobi/i.test(sent.get("user-agent") ?? "");
}
