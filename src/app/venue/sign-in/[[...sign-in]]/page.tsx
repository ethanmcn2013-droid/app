import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VenueSignIn } from "@/components/venue-entry/client";
import { VENUE_HOME, venueJoinReturn } from "@/lib/venue-console/addresses";
import { isClerkConfigured } from "@/server/auth";
import { db } from "@/server/db";
import { readInvite } from "@/server/venue-console/join";
import { consoleOpen } from "@/server/venue-console/session";

export const metadata: Metadata = { title: "Sign in · Signal for venues", robots: { index: false, follow: false }, referrer: "no-referrer" };
type Props = { searchParams: Promise<{ redirect_url?: string | string[] }> };

export default async function VenueSignInPage({ searchParams }: Props) {
  if (!consoleOpen()) notFound();
  const join = venueJoinReturn((await searchParams).redirect_url);
  const invite = join ? await readInvite(db, join.split("/").pop()) : null;
  return <VenueSignIn back={join ?? VENUE_HOME} invite={invite} clerk={isClerkConfigured()} />;
}
