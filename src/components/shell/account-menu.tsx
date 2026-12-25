"use client";

/**
 * The account menu behind the avatar in the top bar (sprint item 10).
 *
 * Grouped so it reads at a glance: who you are; Settings and Get help;
 * Upgrade; Log out; then View profile. Only rows with a working service
 * behind them are listed (founder decision, 11 Dec 2026).
 *
 * Signed in, the name, photo and Log out come from Clerk. In the demo and
 * review builds there is no Clerk, so the same menu shows the demo operator
 * and Log out explains why it is not available.
 */

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { isDemoMode } from "@/lib/access-mode";
import { IN_APP_UPGRADE_ENABLED } from "@/lib/billing-availability";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { forgetKept, savedKept } from "@/components/app/wedding/tools/kept-here";
import { useToast } from "@/components/primitives/toast";
import { ShellIcon } from "./shell-icons";
import styles from "./shell.module.css";

const HELP_HREF = "mailto:hello@signalstudio.ie?subject=Signal%20Studio%20help";

type Identity = Readonly<{ name: string; email: string | null; imageUrl: string | null }>;

export function AccountMenu() {
  return isDemoMode() ? <AccountMenuView identity={{ name: "Demo operator", email: null, imageUrl: localDemoAvatar() }} onSignOut={null} /> : <ClerkAccountMenu />;
}

/**
 * A local preview can give the demo operator a face: set
 * NEXT_PUBLIC_SIGNAL_LOCAL_DEMO_AVATAR in an untracked .env.local to a path
 * this app serves (for example an untracked file under public/). Unset, the
 * initials show as before. Demo and review only, which production never is.
 */
function localDemoAvatar(): string | null {
  const path = process.env.NEXT_PUBLIC_SIGNAL_LOCAL_DEMO_AVATAR?.trim();
  return path && path.startsWith("/") && !path.startsWith("//") ? path : null;
}

function ClerkAccountMenu() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const identity: Identity = {
    name: user?.fullName?.trim() || user?.username || user?.primaryEmailAddress?.emailAddress || "Your account",
    email: user?.primaryEmailAddress?.emailAddress ?? null,
    imageUrl: user?.hasImage ? user.imageUrl : null,
  };
  const { toast } = useToast();
  const leave = () => {
    const stay = forgetKept();
    signOut({ redirectUrl: "/" }).catch(() => {
      stay();
      toast("Couldn’t log you out", { tone: "error", key: "log-out", body: "Check your connection and try again." });
    });
  };
  // What they changed last in the wedding tools goes to the server first.
  const signOutSaved = async () => {
    const slow = window.setTimeout(() => toast("Saving your last changes", { key: "log-out", body: "You’ll be logged out as soon as they’re saved." }), 500);
    const saved = await savedKept();
    window.clearTimeout(slow);
    if (saved) return leave();
    toast("You’re still logged in", { tone: "error", key: "log-out", body: "Your last changes aren’t saved yet. If you log out now, you lose them.", action: { label: "Log out anyway", onClick: leave } });
  };
  return <AccountMenuView identity={identity} onSignOut={() => void signOutSaved()} />;
}

function initialsOf(name: string): string {
  const parts = name.split(/[\s@.]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}

function Avatar({ identity, size }: { identity: Identity; size: "sm" | "md" }) {
  return (
    <span className={styles.accountAvatar} data-size={size} aria-hidden="true">
      {identity.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Clerk's own avatar URL (or a local preview's), already sized.
        <img src={identity.imageUrl} alt="" width={size === "sm" ? 28 : 36} height={size === "sm" ? 28 : 36} />
      ) : (
        initialsOf(identity.name)
      )}
    </span>
  );
}

function AccountMenuView({ identity, onSignOut }: { identity: Identity; onSignOut: (() => void) | null }) {
  const [open, setOpen] = useState(false);
  const to = useWeddingUrl();
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const close = useCallback((refocus = false) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [open, close]);

  // The menu is gone with the press: logging out can wait for the last changes, and a toast says so.
  const logOut = (go: () => void) => {
    close(true);
    go();
  };

  // Up and down walk the entries, Home and End jump, Escape hands focus back.
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const go = (i: number) => {
      event.preventDefault();
      items[(i + items.length) % items.length]?.focus();
    };
    if (event.key === "ArrowDown") go(index + 1);
    else if (event.key === "ArrowUp") go(index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(items.length - 1);
    else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") close();
  };

  return (
    <div ref={rootRef} className={styles.account}>
      <button
        ref={buttonRef}
        type="button"
        className={styles.accountButton}
        aria-label={`Account: ${identity.name}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Avatar identity={identity} size="sm" />
      </button>
      {open ? (
        <div ref={menuRef} className={`${styles.menu} ${styles.accountMenu}`} role="menu" aria-label="Account" onKeyDown={onMenuKey}>
          <div className={styles.accountHead}>
            <Avatar identity={identity} size="md" />
            <span className={styles.accountWho}>
              <span className={styles.accountName}>{identity.name}</span>
              {identity.email ? <span className={styles.accountEmail}>{identity.email}</span> : null}
            </span>
          </div>
          <div className={styles.menuGroup} role="group" aria-label="Your account">
            <Entry href={to(SETTINGS_APP_PATH)} icon={<ShellIcon.settings />} onDone={close}>
              Settings
            </Entry>
            <Entry href={HELP_HREF} icon={<ShellIcon.help />} onDone={close}>
              Get help
            </Entry>
          </div>
          {IN_APP_UPGRADE_ENABLED ? (
            <div className={styles.menuGroup} role="group" aria-label="Plan">
              <Entry href="/settings/plan" icon={<ShellIcon.arrowRight />} onDone={close}>
                Upgrade
              </Entry>
            </div>
          ) : null}
          <div className={styles.menuGroup} role="group" aria-label="Session">
            {onSignOut ? (
              <button type="button" role="menuitem" onClick={() => logOut(onSignOut)}>
                <ShellIcon.close /> Log out
              </button>
            ) : (
              <button type="button" role="menuitem" aria-disabled="true" className={styles.menuSoon} title="There is no account to leave in the demo.">
                <ShellIcon.close /> Log out <span className={styles.menuHint}>Not in the demo</span>
              </button>
            )}
          </div>
          <div className={styles.menuGroup} role="group" aria-label="Profile">
            <Entry href="/settings/profile" icon={<ShellIcon.checkCircle />} onDone={close}>
              View profile
            </Entry>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Entry({ href, icon, children, onDone }: { href: string; icon: ReactNode; children: ReactNode; onDone: () => void }) {
  if (href.startsWith("mailto:")) {
    return (
      <a href={href} role="menuitem" onClick={() => onDone()}>
        {icon} {children}
      </a>
    );
  }
  return (
    <Link href={href} role="menuitem" onClick={() => onDone()}>
      {icon} {children}
    </Link>
  );
}
