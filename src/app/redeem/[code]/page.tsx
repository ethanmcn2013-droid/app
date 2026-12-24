import { headers } from "next/headers";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LockupLink } from "@/components/brand/lockup";
import { redeemCompCodeAction } from "@/server/actions/comp";
import { RedeemResultCard } from "@/components/redeem/redeem-result-card";
import { getCurrentUserOrNull } from "@/server/auth";
import { checkAttemptLimit } from "@/lib/ratelimit";
import { db } from "@/server/db";
import { isVenueStaff, readEnvelope } from "@/server/venue-console/couple";
import { consoleOpen } from "@/server/venue-console/session";
import { GiftArrival, GiftUnread } from "@/components/venue-entry/gift";
import { giftCard } from "@/lib/link-card";
import { giftFrom } from "@/server/db/venue-welcome";

export const dynamic = "force-dynamic";

/** The shape of a code a venue gives. Any other goes straight on, as before. */
const CONSOLE_CODE = /^VENUE-[A-Z0-9]{5}-[A-Z0-9]{5}$/i;

type Props = { params: Promise<{ code: string }>; searchParams: Promise<{ open?: string | string[] }> };

/** Someone signed out is sent on to sign-up, which gives the same card. */
export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  return giftCard(await giftFrom((await params).code));
}

/** Looking at envelopes is limited by address, so codes can't be tried in bulk. Over the limit, the ordinary way in still works. */
async function mayLook(): Promise<boolean> {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  return !ip || (await checkAttemptLimit("gift-look", ip, 60, "1 h")).allowed;
}

export default async function RedeemPage({ params, searchParams }: Props) {
  const { code } = await params;

  // Couples arrive here unauthenticated from signalstudio.ie/redeem.
  // Send them through Clerk first; Clerk honors `redirect_url` and
  // returns them to this same path with a session, where the action
  // can resolve them and the welcome short-circuit in /welcome takes
  // over.
  const me = await getCurrentUserOrNull();
  const opened = `/redeem/${encodeURIComponent(code)}?open=1`;
  const signUp = `/sign-up?redirect_url=${encodeURIComponent(opened)}`;
  // A gift from a venue's console arrives as the envelope the venue sealed, and
  // is used only once they press Start planning. The venue's own staff can look
  // at it, but never use it up by looking.
  const accepted = (await searchParams).open === "1";
  if (consoleOpen() && CONSOLE_CODE.test(code)) {
    const found = (await mayLook()) ? await readEnvelope(db, code.toUpperCase()).catch(() => undefined) : undefined;
    const staff = Boolean(found && me && (await isVenueStaff(db, me, found.organisationId)));
    if (found && (staff || !accepted || !me)) return <GiftArrival gift={found.gift} next={staff ? null : me ? opened : signUp} />;
    // Not known just now whose gift it is, so arriving alone never uses it up.
    if (found === undefined && me && !accepted) return <GiftUnread next={opened} />;
  }
  if (!me) redirect(signUp);

  const result = await redeemCompCodeAction(code);
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <div className="px-6 pt-6">
        <LockupLink />
      </div>
      <main className="flex flex-1 items-center justify-center px-6 pb-16">
        <RedeemResultCard code={code.toUpperCase()} result={result} />
      </main>
    </div>
  );
}
