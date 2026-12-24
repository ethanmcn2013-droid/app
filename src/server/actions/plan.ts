"use server";

import { auth } from "@clerk/nextjs/server";
import { stripe as configuredStripe } from "@/server/stripe";
import { isDemoMode } from "@/lib/access-mode";
import { billingCustomerForUser, withBillingAccount } from "@/server/stripe-access";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath, UNNAMED_WEDDING, weddingKey, weddingUrl } from "@/lib/projects/wedding-address";

const FALLBACK_BASE = "http://localhost:3001";

function siteUrl(): string {
  return process.env.NEXT_PUBLIC_SITE_URL ?? FALLBACK_BASE;
}

const PLAN_PAGE = "/settings/plan";

/** Where the portal sends someone back to: their own plan page, or Settings on
 *  the wedding they came from. The path is made again here from its six
 *  characters, so a caller cannot turn the return into an open redirect, and
 *  Stripe is not given the couple's names. */
function portalReturnPath(asked: string): string {
  const { wedding, page } = splitWeddingPath(asked);
  const key = weddingKey(wedding);
  return key && page === SETTINGS_APP_PATH ? weddingUrl(`${UNNAMED_WEDDING}-${key}`, SETTINGS_APP_PATH) : PLAN_PAGE;
}

/** Open only the provider-customer identity bound by a verified payment.
 * A matching or recycled email address is never billing authority. */
export async function createBillingPortalSessionAction(
  returnPath: string = PLAN_PAGE,
): Promise<{
  url: string;
}> {
  const stripe = configuredStripe;
  if (isDemoMode()) throw new Error("Billing is unavailable in this preview.");
  if (!stripe) {
    throw new Error("Billing isn't connected yet. Try again later.");
  }
  const { userId } = await auth();
  if (!userId) throw new Error("Not signed in");

  return withBillingAccount(userId, async () => {
    const customerId = await billingCustomerForUser(userId);
    if (!customerId) throw new Error("Your billing account needs to be linked from its verified payment record. Contact support with your receipt.");

    const session = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${siteUrl()}${portalReturnPath(returnPath)}`,
    });
    return { url: session.url };
  });
}
