"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { SignIn, useClerk } from "@clerk/nextjs";
import { VENUE_HOME, VENUE_SET_UP, VENUE_SIGN_IN, venueSignInUrl } from "@/lib/venue-console/addresses";
import { roleOf, type VenueState } from "@/lib/venue-console/types";
import type { InvitePreview } from "@/server/venue-console/join";
import { fillTestVenueAction, setUpVenueAction, type FilledVenue, type SetUp } from "@/server/actions/venue-setup";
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
/** `mayFill` only decides whether the offer is shown. The server asks everything again when it is taken. */
export function OpenConsole({ initial, clerk, mayFill }: Local & { initial: VenueState; mayFill: boolean }) {
  const fill = mayFill ? fillTestVenueAction : undefined;
  return clerk ? <SignedConsole initial={initial} fill={fill} /> : <Console initial={initial} fill={fill} signOut={() => window.location.assign(VENUE_SIGN_IN)} />;
}
function SignedConsole({ initial, fill }: { initial: VenueState; fill?: () => Promise<FilledVenue> }) {
  const { signOut } = useClerk();
  return <Console initial={initial} fill={fill} signOut={() => signOut({ redirectUrl: VENUE_SIGN_IN })} />;
}

function SignOut({ to, children }: { to: string; children: React.ReactNode }) {
  const { signOut } = useClerk();
  return <button type="button" className="btn big" onClick={() => void signOut({ redirectUrl: to })}>{children}</button>;
}

/** Signed in, but on no venue's team. It never says which venues there are. */
export function NoVenue({ clerk, setUp }: Local & { setUp: boolean }) {
  return (
    <Gate>
      <h1>No venue here yet</h1>
      <p className="lead">This account isn’t on a venue’s team. If you were invited, open the link you were sent, or sign in with the address it was made for.</p>
      <div className="gate-act">{setUp ? <Link className="btn primary big" href={VENUE_SET_UP}>Set up a venue</Link> : null}{clerk ? <SignOut to={VENUE_SIGN_IN}>Use another account</SignOut> : null}</div>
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

export function SetUpVenue() {
  const [form, setForm] = useState<SetUp>({ name: "", owner: "", allowance: 10, kind: "test" });
  const [said, setSaid] = useState<{ link?: string; again?: boolean; wrong?: string; exists?: boolean }>({});
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  const put = <K extends keyof SetUp>(key: K, value: SetUp[K]) => { setSaid({}); setCopied(false); setForm((f) => ({ ...f, [key]: value })); };
  const send = (again: boolean) => {
    start(async () => {
      const made = await setUpVenueAction({ ...form, again }).catch(() => ({ ok: false as const, message: "That did not save. Try again." }));
      setSaid(made.ok ? { link: made.link, again: made.again } : { wrong: made.message, exists: "exists" in made && made.exists === true });
    });
  };
  const submit = (event: React.FormEvent) => { event.preventDefault(); send(false); };
  return (
    <Gate>
      <form onSubmit={submit}>
        <h1>Set up a venue</h1>
        <p className="lead">This makes the link its first owner joins with. It works once, for seven days, and only for their address.</p>
        <label>Venue<input value={form.name} onChange={(e) => put("name", e.target.value)} required maxLength={160} autoComplete="off" /></label>
        <label>Owner’s email<input type="email" value={form.owner} onChange={(e) => put("owner", e.target.value)} required autoComplete="off" /></label>
        <label>Plans a year<input type="number" min={1} max={10000} value={form.allowance} onChange={(e) => put("allowance", Number(e.target.value))} required /></label>
        <label>Kind<select value={form.kind} onChange={(e) => put("kind", e.target.value as SetUp["kind"])}><option value="test">Test, an invented venue</option><option value="pilot">Pilot</option><option value="standard">Customer</option></select></label>
        <button className="btn primary big" disabled={busy}>{busy ? "Setting up" : "Make the owner’s link"}</button>
        <div role="status">
          {said.wrong ? <p className="err">{said.wrong}</p> : null}
          {said.exists ? <button type="button" className="btn" disabled={busy} onClick={() => send(true)}>It is the same venue, make a new link</button> : null}
          {said.link ? <>{said.again ? <p className="fine">{form.name} was already set up. This is a new owner’s link for it.</p> : null}<p className="fine" style={{ overflowWrap: "anywhere" }}>{said.link}</p><button type="button" className="btn" onClick={() => void navigator.clipboard.writeText(new URL(said.link!, window.location.href).href).then(() => setCopied(true))}>{copied ? "Copied" : "Copy the link"}</button></> : null}
        </div>
      </form>
    </Gate>
  );
}
