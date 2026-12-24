"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { SignIn, useClerk } from "@clerk/nextjs";
import { VENUE_HOME, VENUE_SIGN_IN, venueSignInUrl } from "@/lib/venue-console/addresses";
import { roleOf, type VenueState } from "@/lib/venue-console/types";
import type { InvitePreview } from "@/server/venue-console/join";
import { joinVenueAction } from "@/server/actions/venue-join";
import { venueClerkAppearance } from "./appearance";

/**
 * The ways into the console: the console itself, its sign-in, and joining a
 * team. The console and its frame draw in the browser only, because what they
 * show is held in one place there and must never be shared between people on
 * the server.
 */
const Console = dynamic(() => import("@/components/venue/console").then((m) => m.VenueConsole), { ssr: false });
const Gate = dynamic(() => import("@/components/venue/gate").then((m) => m.Gate), { ssr: false });

type Local = { clerk: boolean };
export function OpenConsole({ initial, clerk }: Local & { initial: VenueState }) {
  return clerk ? <SignedConsole initial={initial} /> : <Console initial={initial} signOut={() => window.location.assign(VENUE_SIGN_IN)} />;
}
function SignedConsole({ initial }: { initial: VenueState }) {
  const { signOut } = useClerk();
  return <Console initial={initial} signOut={() => signOut({ redirectUrl: VENUE_SIGN_IN })} />;
}

function SignOut({ to, children }: { to: string; children: React.ReactNode }) {
  const { signOut } = useClerk();
  return <button type="button" className="btn big" onClick={() => void signOut({ redirectUrl: to })}>{children}</button>;
}

/** Signed in, but on no venue's team. It never says which venues there are. */
export function NoVenue({ clerk }: Local) {
  return (
    <Gate>
      <h1>No venue here yet</h1>
      <p className="lead">This account isn’t on a venue’s team. If you were invited, open the link you were sent, or sign in with the address it was made for.</p>
      <div className="gate-act">{clerk ? <SignOut to={VENUE_SIGN_IN}>Use another account</SignOut> : null}</div>
    </Gate>
  );
}

const known = (invite: InvitePreview | null) => (invite ? { venue: invite.venue, seal: invite.seal } : undefined);

export function VenueSignIn({ back, invite, clerk }: Local & { back: string; invite: InvitePreview | null }) {
  return (
    <Gate known={known(invite)}>
      <h1>{invite ? `Join ${invite.venue}` : "Sign in to your venue"}</h1>
      <p className="lead">{invite ? `Sign in as ${invite.email}.` : "Use your work email."}</p>
      {clerk
        ? <SignIn routing="path" path={VENUE_SIGN_IN} appearance={venueClerkAppearance} forceRedirectUrl={back} signUpForceRedirectUrl={back} withSignUp={Boolean(invite)} initialValues={invite ? { emailAddress: invite.email } : undefined} />
        : <div className="gate-act"><Link className="btn primary big" href={VENUE_HOME}>Open the console</Link></div>}
    </Gate>
  );
}

const SAYS = {
  gone: "This invitation has been used, cancelled or has run out. Ask for a new link.",
  wrong_person: "This invitation is for another address. Sign in with that one.",
  elsewhere: "This account is already on another venue’s team. Ask for an invitation to a different address.",
  signed_out: "You have been signed out. Sign in and open the link again.",
  try_again: "That didn’t go through. Try again in a minute.",
} as const;

export function JoinVenue({ token, path, invite, signedInAs, right, clerk }: Local & { token: string; path: string; invite: InvitePreview | null; signedInAs: string | null; right: boolean }) {
  const [wrong, setWrong] = useState("");
  const [busy, start] = useTransition();
  if (!invite) return <Gate><h1>This link has finished</h1><p className="lead">{SAYS.gone}</p></Gate>;
  const role = roleOf(invite.role);
  const join = () => start(async () => {
    const said = await joinVenueAction(token).catch(() => "try_again" as const);
    if (said === "joined") window.location.assign(VENUE_HOME); else setWrong(SAYS[said]);
  });
  return (
    <Gate known={known(invite)}>
      <h1>Join {invite.venue}</h1>
      <p className="lead">{invite.by ? `${invite.by} invited you` : "You are invited"} as {/^[aeiou]/i.test(role.label) ? "an" : "a"} {role.label.toLowerCase()}. {role.line}</p>
      <div className="gate-act">
        {right ? <button type="button" className="btn primary big" onClick={join} disabled={busy}>{busy ? "Joining" : `Join ${invite.venue}`}</button>
          : signedInAs ? <><p className="fine">You are signed in as {signedInAs}. This invitation is for {invite.email}.</p>{clerk ? <SignOut to={venueSignInUrl(path)}>Use {invite.email}</SignOut> : null}</>
          : <Link className="btn primary big" href={venueSignInUrl(path)}>Sign in to join</Link>}
        <p className="fine" role="alert">{wrong}</p>
      </div>
    </Gate>
  );
}
