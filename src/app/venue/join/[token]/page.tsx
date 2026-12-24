import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JoinVenue } from "@/components/venue-entry/client";
import { VENUE_JOIN } from "@/lib/venue-console/addresses";
import { getCurrentUserOrNull, isClerkConfigured } from "@/server/auth";
import { db } from "@/server/db";
import { readInvite } from "@/server/venue-console/join";
import { consoleOpen, verifiedEmails } from "@/server/venue-console/session";

export const metadata: Metadata = { title: "Join your venue · Signal", robots: { index: false, follow: false }, referrer: "no-referrer" };
type Props = { params: Promise<{ token: string }> };

/** Looking at an invitation never uses it up. The button does. */
export default async function JoinPage({ params }: Props) {
  if (!consoleOpen()) notFound();
  const { token } = await params;
  const invite = await readInvite(db, token);
  const userId = invite ? await getCurrentUserOrNull() : null;
  const mine = userId ? (await verifiedEmails(userId)).map((e) => e.toLowerCase()) : [];
  return <JoinVenue token={token} path={`${VENUE_JOIN}/${token}`} invite={invite} signedInAs={userId ? (mine[0] ?? "another address") : null} right={Boolean(invite && mine.includes(invite.email))} clerk={isClerkConfigured()} />;
}
