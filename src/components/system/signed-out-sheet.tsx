"use client";

/**
 * Signed out is a sheet over the page you were on, not a page.
 *
 * The scrim is drawn over the whole app and everything private behind it is
 * veiled (text goes to fills), so nothing readable shows while nobody is
 * signed in. The mark is unlit. Sign in returns you to this page.
 *
 * Triggers: under Clerk, the session ending while a signed-in page is open. In
 * demo and review there is no session, so `?state=signed-out` shows it for
 * review.
 */
import { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/nextjs";
import { usePathname, useSearchParams } from "next/navigation";
import { BARE_HOME } from "@/lib/projects/wedding-address";
import { StateMark } from "./state-mark";
import styles from "./signed-out-sheet.module.css";

function Sheet({ email }: { email: string | null }) {
  const headRef = useRef<HTMLHeadingElement>(null);
  const pathname = usePathname() ?? BARE_HOME;
  const back = encodeURIComponent(pathname);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-veiled", "");
    const shell = document.querySelector<HTMLElement>("[data-shell]");
    if (shell) shell.inert = true;
    headRef.current?.focus({ preventScroll: true });
    return () => {
      root.removeAttribute("data-veiled");
      if (shell) shell.inert = false;
    };
  }, []);

  return (
    <div className={styles.scrim}>
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="signed-out-title">
        <span className={styles.slot}><StateMark state="unlit" size="large" /></span>
        <h2 id="signed-out-title" ref={headRef} tabIndex={-1} className={styles.h2}>You have been signed out.</h2>
        <p className={styles.p}>
          It happens after a while away, to keep every wedding private.{" "}
          <span>Everything you saved is safe, and you will come back to this page.</span>
        </p>
        {email ? <span className={styles.who}>{email}</span> : null}
        <div className={styles.acts}>
          <a className={styles.btn} href={`/sign-in?redirect_url=${back}`}>Sign in</a>
          <a className={styles.btn} data-ghost="" href={`/sign-in?redirect_url=${back}&switch=1`}>Use another account</a>
        </div>
      </div>
    </div>
  );
}

function ClerkWatch() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  const was = useRef(false);
  const email = useRef<string | null>(null);
  const [out, setOut] = useState<{ email: string | null } | null>(null);
  useEffect(() => {
    if (!isLoaded) return;
    if (isSignedIn) {
      was.current = true;
      email.current = user?.primaryEmailAddress?.emailAddress ?? email.current;
      return;
    }
    if (!was.current) return;
    const id = window.requestAnimationFrame(() => setOut({ email: email.current }));
    return () => window.cancelAnimationFrame(id);
  }, [isLoaded, isSignedIn, user]);
  return out ? <Sheet email={out.email} /> : null;
}

function ReviewWatch() {
  const params = useSearchParams();
  return params?.get("state") === "signed-out" ? <Sheet email="aoife@theorchard.example" /> : null;
}

export function SignedOutGate({ clerk }: { clerk: boolean }) {
  return clerk ? <ClerkWatch /> : <ReviewWatch />;
}
