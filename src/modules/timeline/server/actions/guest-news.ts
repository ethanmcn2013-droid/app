"use server";

import { revalidatePath } from "next/cache";
import { WEDDING_PAGES } from "@/lib/projects/wedding-address";
import { after } from "next/server";
import { isDemoMode } from "@/lib/access-mode";
import { checkRateLimit, getClientIp, isRedisConfigured } from "@/modules/timeline/lib/rate-limit";
import { requireUser } from "@/modules/timeline/server/auth";
import { ARCHIVED_PUBLISH_ERROR, withFreshAudienceMutationAuthority } from "@/modules/timeline/server/audience-authority";
import { getWorkspace } from "@/modules/timeline/server/db/timeline-queries";
import type { GuestNewsOffer, GuestNewsProgress } from "@/modules/timeline/server/guest-news";

/** "Tell everyone". Only `sendGuestNewsAction` sends anything, and only what the owner has just been shown. */

type Refused = Readonly<{ error: string }>;

const READ_ONLY = "Demo mode is read-only.";
const RELOAD = "Something went wrong. Reload the page and try again.";

async function ownedWorkspace(workspaceSlug: string, newsId: string) {
  const userId = await requireUser();
  const valid = [workspaceSlug, newsId].every((id) => typeof id === "string" && id.length > 0 && id.length <= 120);
  const workspace = valid ? await getWorkspace(workspaceSlug) : null;
  if (!workspace || workspace.ownerUserId !== userId) throw new TypeError(RELOAD);
  return { userId, workspace };
}

const refused = (error: unknown, fallback: string): Refused => ({
  error: error instanceof TypeError ? error.message : fallback,
});

/** The open offers, for a page that wants them again without reloading. */
export async function guestNewsOffersAction(
  workspaceSlug: string,
  publicationId: string,
): Promise<Readonly<{ ok: true; offers: readonly GuestNewsOffer[] }> | Refused> {
  if (isDemoMode()) return { ok: true, offers: [] };
  try {
    const { workspace } = await ownedWorkspace(workspaceSlug, publicationId);
    const { readGuestNews } = await import("../guest-news");
    return { ok: true, offers: await readGuestNews(workspace.slug, publicationId) };
  } catch (error) {
    return refused(error, RELOAD);
  }
}

/** "See the email". `offer` is null when there is no longer anything to tell. */
export async function previewGuestNewsAction(
  workspaceSlug: string,
  newsId: string,
): Promise<Readonly<{ ok: true; offer: GuestNewsOffer | null }> | Refused> {
  if (isDemoMode()) return { error: READ_ONLY };
  try {
    const { workspace } = await ownedWorkspace(workspaceSlug, newsId);
    const [{ previewNews }, { db }] = await Promise.all([import("../guest-news"), import("../db/timeline-client")]);
    return { ok: true, offer: await previewNews({ workspaceSlug: workspace.slug, newsId }, db) };
  } catch (error) {
    return refused(error, "The email could not be shown. Try again.");
  }
}

export type SendGuestNewsResult =
  | Readonly<{ ok: true; recipientCount: number }>
  /** The email or the count changed. Nothing was sent. Show this one and ask again, or close when it is null. */
  | Readonly<{ ok: false; offer: GuestNewsOffer | null }>
  | Refused;

/** "Send to 42 people". `seenKey` is the `key` of the offer on screen. */
export async function sendGuestNewsAction(
  workspaceSlug: string,
  newsId: string,
  seenKey: string,
): Promise<SendGuestNewsResult> {
  if (isDemoMode()) return { error: READ_ONLY };
  try {
    const { userId, workspace } = await ownedWorkspace(workspaceSlug, newsId);
    if (isRedisConfigured() && !(await checkRateLimit("guest-news-send", await getClientIp(), 12, 60)).allowed) {
      throw new TypeError("Too many emails at once. Wait a minute and try again.");
    }
    const [{ dispatchNews, sendNews }, { guestDelivery }] = await Promise.all([
      import("../guest-news"),
      import("../guest-delivery"),
    ]);
    const delivery = await guestDelivery();
    if (!delivery) throw new TypeError("Email is not available right now. Nothing was sent.");
    const result = await withFreshAudienceMutationAuthority(userId, workspace, () =>
      sendNews({ workspaceSlug: workspace.slug, newsId, seenKey: String(seenKey) }, delivery.database),
    );
    if (result.status === "gone") return { ok: false, offer: null };
    if (result.status === "changed") return { ok: false, offer: result.offer };
    // Also on a second press, which finishes anything an interrupted run left waiting.
    after(() => dispatchNews(workspace.slug, newsId));
    revalidatePath(WEDDING_PAGES, "layout");
    return { ok: true, recipientCount: result.recipientCount };
  } catch (error) {
    if (error instanceof TypeError && error.message === ARCHIVED_PUBLISH_ERROR) {
      return { error: "This project is archived. Restore it in Tasks to email the people following." };
    }
    return refused(error, "That did not send. Try again.");
  }
}

/** "Not now". */
export async function dismissGuestNewsAction(
  workspaceSlug: string,
  newsId: string,
): Promise<Readonly<{ ok: true }> | Refused> {
  if (isDemoMode()) return { error: READ_ONLY };
  try {
    const { workspace } = await ownedWorkspace(workspaceSlug, newsId);
    const [{ dismissNews }, { db }] = await Promise.all([import("../guest-news"), import("../db/timeline-client")]);
    await dismissNews({ workspaceSlug: workspace.slug, newsId }, db);
    revalidatePath(WEDDING_PAGES, "layout");
    return { ok: true };
  } catch (error) {
    return refused(error, "That did not save. Try again.");
  }
}

/** How a sent email is getting on. Ask every second or two until `waiting` is zero. */
export async function guestNewsProgressAction(
  workspaceSlug: string,
  newsId: string,
): Promise<Readonly<{ ok: true; progress: GuestNewsProgress | null }> | Refused> {
  if (isDemoMode()) return { error: READ_ONLY };
  try {
    const { workspace } = await ownedWorkspace(workspaceSlug, newsId);
    const [{ readNewsProgress }, { db }] = await Promise.all([import("../guest-news"), import("../db/timeline-client")]);
    return { ok: true, progress: await readNewsProgress({ workspaceSlug: workspace.slug, newsId }, db) };
  } catch (error) {
    return refused(error, RELOAD);
  }
}
