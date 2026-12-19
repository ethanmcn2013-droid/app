import "server-only";

import { getCurrentUser } from "@/server/auth";
import { APP_ORIGIN } from "@/lib/product-urls";
import { loadWeddingPartners, loadWeddingSettings } from "@/server/wedding/settings";
import type { WeddingPartner, WeddingSettings } from "@/lib/wedding/settings";

/** Everything the wedding screens need to speak for this couple. The route has already proved access. */
export async function loadWeddingView(workspaceId: string): Promise<{ partners: WeddingPartner[]; viewer: string; settings: WeddingSettings; linkBase: string }> {
  const [partners, viewer, settings] = await Promise.all([loadWeddingPartners(workspaceId), getCurrentUser(), loadWeddingSettings(workspaceId)]);
  return { partners, viewer, settings, linkBase: `${APP_ORIGIN.replace(/^https?:\/\//, "")}/reply/` };
}
