import { invoiceMarkdown } from "@/lib/invoices/markdown";
import { loadInvoice } from "../load";

export const dynamic = "force-dynamic";

/** The markdown download: front matter for software, tables for people. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const search = Object.fromEntries(new URL(req.url).searchParams);
  const got = await loadInvoice((await params).token, search);
  if (!got) return new Response("Not found", { status: 404 });
  return new Response(invoiceMarkdown(got.invoice), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": `attachment; filename="SignalStudio-${got.invoice.number}${got.invoice.receipt ? "-paid" : ""}.md"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
