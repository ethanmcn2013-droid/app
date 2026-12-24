import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { PrintBar } from "@/components/invoices/print-bar";
import { docTitle } from "@/lib/invoices/document";
import { asSent } from "@/lib/invoices/model";
import { invoiceCard } from "@/lib/link-card";
import { loadInvoice } from "../load";
import "@/components/invoices/invoice.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const got = await loadInvoice((await params).token, await searchParams);
  // The page's own title is the name a saved PDF gets.
  return { ...invoiceCard(got?.invoice ?? null), title: { absolute: got ? docTitle(asSent(got.invoice)) : "Invoice" } };
}

/**
 * The print copy: real A4 pages with 16 mm and 18 mm margins, the table
 * header repeating, and the legal footer and page count on every page.
 * Every PDF of an unpaid invoice is the invoice as sent; the paid copy is
 * its own document. Print, then Save as PDF.
 */
export default async function InvoicePrintPage({ params, searchParams }: Props) {
  const got = await loadInvoice((await params).token, await searchParams);
  if (!got) notFound();
  const inv = asSent(got.invoice);
  return (
    <div className="inv inv-paper inv-print" lang="en-IE">
      <PrintBar number={inv.number} paid={Boolean(inv.receipt)} back={inv.link} />
      <main className="stage" id="stage">
        <InvoiceDocument invoice={inv} />
      </main>
    </div>
  );
}
