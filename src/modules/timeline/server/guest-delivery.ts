import "server-only";

import type { drainGuestNotifications } from "./guest-notifications";

/** Two a second is inside the email provider's limit. A refused email is never retried, so this must not be hurried. */
const SEND_GAP_MS = 500;

/**
 * Everything a real send needs, or null when this server cannot email guests:
 * review mode, no provider, or no secret to sign their links with.
 */
export async function guestDelivery(): Promise<Omit<Parameters<typeof drainGuestNotifications>[0], "deadline"> | null> {
  const [{ db }, { createGuestSubscriberLinks, guestSigningAvailable }, { createGuestNotificationTransport }, { TIMELINE_PUBLIC_ORIGIN }, { isDemoMode }] =
    await Promise.all([
      import("./db/timeline-client"),
      import("./guest-services"),
      import("./guest-notifications"),
      import("@/lib/product-urls"),
      import("@/lib/access-mode"),
    ]);
  const secret = process.env.TIMELINE_FOLLOW_SIGNING_SECRET;
  if (isDemoMode() || !guestSigningAvailable(secret)) return null;
  const transport = await createGuestNotificationTransport();
  if (!transport.configured) return null;
  return {
    database: db,
    transport,
    links: createGuestSubscriberLinks({ secret, origin: TIMELINE_PUBLIC_ORIGIN }),
    gapMs: SEND_GAP_MS,
    authorize: async ({ shareTokenHash, publicationId }) => {
      const { resolveAudienceTimelineDigest } = await import("./audience-timeline");
      return (await resolveAudienceTimelineDigest(shareTokenHash, publicationId)).kind === "ok";
    },
  };
}
