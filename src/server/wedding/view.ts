import "server-only";

import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { APP_ORIGIN } from "@/lib/product-urls";
import { loadWeddingPartners, loadWeddingSettings, readCoupleWith } from "@/server/wedding/settings";
import type { Couple } from "@/lib/wedding/couple";
import type { WeddingPartner, WeddingSettings } from "@/lib/wedding/settings";

/** Everything the wedding screens need to speak for this couple. The route has already proved access. */
export async function loadWeddingView(workspaceId: string): Promise<{ couple: Couple; partners: WeddingPartner[]; viewer: string; settings: WeddingSettings; linkBase: string }> {
  const [couple, partners, viewer, settings] = await Promise.all([readCoupleWith(db, workspaceId), loadWeddingPartners(workspaceId), getCurrentUser(), loadWeddingSettings(workspaceId)]);
  return { couple, partners, viewer, settings, linkBase: `${APP_ORIGIN.replace(/^https?:\/\//, "")}/reply/` };
}
