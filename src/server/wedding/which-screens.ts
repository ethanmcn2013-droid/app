import "server-only";

/** What a page of Guests, Money, Seating or Run sheet sends: the tools, the screen they replace, or both. Run sheet replaces none. */

import { cookies, headers } from "next/headers";
import { isDemoMode } from "@/lib/access-mode";
import { NEVER_OLD, OLD_SCREENS_COOKIE, TOOLS_ON } from "@/components/app/wedding/tools/which";
import type { OpenedTools } from "@/components/app/wedding/tools/tools-host";
import type { OpenWedding } from "@/server/projects/wedding-route";
import { rowsOf } from "./ground-rows";
import { headOf } from "./tools/head";
import { openWeddingTools } from "./tools/open";

/**
 * What the tools need to open this wedding, or null when it isn't one, or when
 * they are switched off (which.ts). The demo opens its own sample wedding and
 * saves nothing.
 */
export async function toolsFor({ actorUserId, workspaceId }: OpenWedding): Promise<OpenedTools | null> {
  if (!TOOLS_ON) return null;
  if (isDemoMode()) {
    const { sample } = await import("@wedding-tools/made/sample");
    return { keep: null, door: null, setDate: true, head: { ...headOf(sample), rows: rowsOf(sample) }, sample };
  }
  const opened = await openWeddingTools(actorUserId, workspaceId);
  return opened && { ...opened, head: { ...opened.head, rows: rowsOf(opened.door.first.W) } };
}

/** Whether this browser will most likely need the screens from before (which.ts). A phone does the first time. */
export async function needsOldScreens(): Promise<boolean> {
  if (NEVER_OLD) return false;
  const [kept, sent] = [(await cookies()).get(OLD_SCREENS_COOKIE)?.value, await headers()];
  if (kept) return kept === "old";
  return sent.get("sec-ch-ua-mobile") === "?1" || /\bMobi/i.test(sent.get("user-agent") ?? "");
}
