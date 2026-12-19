import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { HostedInvoice } from "@/components/invoices/hosted-invoice";
import { loadInvoice } from "./load";
import "@/components/invoices/invoice.css";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const got = await loadInvoice((await params).token, await searchParams);
  const name = got ? `${got.invoice.kind === "credit_note" ? "Credit note" : "Invoice"} ${got.invoice.number}` : "Invoice";
  return { title: { absolute: `${name} · Signal Studio` }, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

/**
 * The hosted invoice: the page the email and the pay button open. Public by
 * its unguessable token; the token is the only key and the page never lists
 * other documents.
 */
export default async function HostedInvoicePage({ params, searchParams }: Props) {
  const { token } = await params;
  const search = await searchParams;
  const got = await loadInvoice(token, search);
  if (!got) notFound();
  return (
    <div className="inv" lang="en-IE">
      <main className="stage" id="stage">
        <HostedInvoice invoice={got.invoice} demo={got.demo} landed={search.landed === "1"} openFull={search.full === "1"} />
      </main>
    </div>
  );
}
