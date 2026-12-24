import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClerkRuntimeProvider } from "@/components/clerk-runtime-provider";
import { isClerkConfigured } from "@/server/auth";
import { consoleOpen } from "@/server/venue-console/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Signal for venues", robots: { index: false, follow: false } };

export default function VenueLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  if (!consoleOpen()) notFound();
  return isClerkConfigured() ? <ClerkRuntimeProvider>{children}</ClerkRuntimeProvider> : children;
}
