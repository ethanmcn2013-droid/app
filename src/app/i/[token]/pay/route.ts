import { NextResponse } from "next/server";
import { isDemoMode } from "@/lib/access-mode";
import { stripe } from "@/server/stripe";
import { stripeInvoiceIdForToken } from "@/server/invoices/store";

export const dynamic = "force-dynamic";

/**
 * Card, Apple Pay and Google Pay. Production hands over to the provider's
 * hosted invoice page, which takes all three. Demo and review take no
 * payment: they land on the prototype's paid moment.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const url = new URL(req.url);
  const method = ["card", "apple", "google"].includes(url.searchParams.get("method") ?? "") ? url.searchParams.get("method")! : "card";
  if (isDemoMode()) return NextResponse.redirect(new URL(`/i/${encodeURIComponent(token)}?moment=paid&method=${method}&landed=1`, req.url), 303);
  const id = await stripeInvoiceIdForToken(token);
  if (!id || !stripe) return NextResponse.redirect(new URL(`/i/${encodeURIComponent(token)}`, req.url), 303);
  const inv = await stripe.invoices.retrieve(id);
  if (!inv.hosted_invoice_url) return NextResponse.redirect(new URL(`/i/${encodeURIComponent(token)}`, req.url), 303);
  return NextResponse.redirect(inv.hosted_invoice_url, 303);
}
