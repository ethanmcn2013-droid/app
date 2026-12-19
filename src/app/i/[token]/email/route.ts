import { isDemoMode } from "@/lib/access-mode";
import { APP_ORIGIN } from "@/lib/product-urls";
import { mailDoc, mailText } from "@/lib/invoices/email";
import { loadInvoice } from "../load";

export const dynamic = "force-dynamic";

/**
 * Demo and review only: the email exactly as it is sent, for review.
 * `?moment=` picks the invoice, reminder, transfer or receipt email;
 * `?format=text` shows the plain-text part. Production answers 404.
 */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  if (!isDemoMode()) return new Response("Not found", { status: 404 });
  const search = Object.fromEntries(new URL(req.url).searchParams);
  const got = await loadInvoice((await params).token, search);
  if (!got) return new Response("Not found", { status: 404 });
  const text = search.format === "text";
  return new Response(text ? mailText(got.invoice) : mailDoc(got.invoice, { img: `${APP_ORIGIN}/email/` }), {
    headers: { "Content-Type": `${text ? "text/plain" : "text/html"}; charset=utf-8`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}
