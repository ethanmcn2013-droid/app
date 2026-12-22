"use client";

import { useState, useTransition, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  createShareLinkAction,
  listShareLinksAction,
  revokeShareLinkAction,
  type ShareLinkSummary,
  type ShareView,
} from "@/server/actions/share";
import { APP_LOCALE } from "@/lib/locale";
import { copyText } from "@/lib/copy-text";
import { SETTINGS_APP_PATH } from "@/lib/product-urls";
import type { ProjectId } from "@/lib/projects/project-ref";
import { withActiveProject } from "@/lib/projects/project-url";

const EXPIRY_OPTIONS: Array<{ label: string; days: number | null }> = [
  { label: "1 day", days: 1 },
  { label: "1 week", days: 7 },
  { label: "30 days", days: 30 },
  { label: "Never", days: null },
];

/**
 * Item 6, Share is now a first-class surface, not a secondary action.
 * The trigger label is unchanged ("Share") but the popover leads with
 * reassuring copy: anyone with the link can read, no account needed.
 * The "Get a shareable link" CTA is the primary action; the default expiry
 * (7 days) covers most sharing without any configuration.
 *
 * Every link is read-only, and it is for the project named in the dialog: the
 * one on screen, never whichever project another tab moved to.
 */
/**
 * `variant` decides the trigger's register, natively:
 * - "accent" (default) is the standalone primary — indigo ring and wash.
 * - "band" is the project header's ghost register, where Share is one of
 *   three sibling actions that must read as one voice. It used to be a
 *   descendant CSS override reaching into this component from the band;
 *   that costume lost to the dark-theme utility patches and painted
 *   Share indigo in dark only. The register belongs to the component.
 */
export type ShareButtonVariant = "accent" | "band";

const SHARE_TRIGGER_CLASS: Record<ShareButtonVariant, string> = {
  accent:
    "inline-flex items-center gap-1.5 rounded-md border border-brand/30 bg-brand-soft px-2.5 py-1.5 text-[12px] font-medium text-brand transition-colors hover:border-brand/50 hover:bg-brand-soft",
  // h-7 is 32px here, not 28: this repo remaps Tailwind's numeric spacing
  // namespace onto its own --space-* steps (docs/SPACING_SCALE_COLLISION.md).
  // 32px IS the ratified step, so the whole band's chrome sits on it.
  band:
    "inline-flex h-7 items-center gap-1.5 rounded-md border-0 bg-transparent px-2 text-[12px] font-medium text-[var(--x-task-text-secondary)] transition-colors hover:bg-[var(--x-task-hover)] hover:text-[var(--x-task-text)] aria-expanded:bg-[var(--x-task-selected)] aria-expanded:text-[var(--x-accent-ink)]",
};

export function ShareButton({
  view,
  project,
  variant = "accent",
}: {
  view: ShareView;
  /** The project on screen. With no id, no link is made. */
  project: { id: ProjectId | null; name: string };
  variant?: ShareButtonVariant;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"new" | "manage">("new");
  const [expiryDays, setExpiryDays] = useState<number | null>(7);
  const [label, setLabel] = useState("");

  const [token, setToken] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [links, setLinks] = useState<ShareLinkSummary[] | null>(null);
  /** Why the last thing asked for didn't happen, in words. */
  const [problem, setProblem] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // Click-outside / Esc dismissal.
  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (
        wrapRef.current &&
        !wrapRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const projectId = project.id;
  const refreshLinks = useCallback(() => {
    startTransition(async () => {
      const list = await listShareLinksAction(projectId).catch(() => null);
      setLinks(list ?? []);
      if (!list) setProblem("We couldn’t load your links. Reload the page, then try again.");
    });
  }, [projectId]);
  useEffect(() => {
    if (open && tab === "manage") refreshLinks();
  }, [open, tab, refreshLinks]);

  const url =
    typeof window !== "undefined" && token
      ? `${window.location.origin}/share/${token}`
      : "";

  function generate() {
    setProblem(null);
    startTransition(async () => {
      const made = await createShareLinkAction({
        projectId,
        view,
        expiresInDays: expiryDays,
        label: label.trim() || undefined,
      }).catch(() => ({ ok: false as const, message: "That link wasn’t made. Check your connection and try again." }));
      if (made.ok) setToken(made.token);
      else setProblem(made.message);
    });
  }

  async function copy() {
    if (!url) return;
    const done = await copyText(url);
    setCopied(done ? "yes" : "no");
    if (done) window.setTimeout(() => setCopied(null), 1100);
  }

  function reset() {
    setToken(null);
    setCopied(null);
    setLabel("");
    setExpiryDays(7);
  }

  const revoke = (t: string) => {
    setProblem(null);
    startTransition(async () => {
      const result = await revokeShareLinkAction(t).catch(() => ({ ok: false }));
      if (!result.ok) setProblem("That link wasn’t switched off, so it may still open. Try again.");
      refreshLinks();
    });
  };

  return (
    <div ref={wrapRef} className="relative">
      {/* Item 6: prominent Share trigger, indigo-accented ring so it
          reads as the primary collaborative action in the header row —
          unless the caller asks for the band's ghost register. */}
      <button
        type="button"
        // Share was the only control in the band's action cluster with no
        // open state, while both its siblings had one.
        aria-expanded={open}
        aria-haspopup="dialog"
        data-band-action={variant === "band" ? "" : undefined}
        onClick={() => setOpen((o) => !o)}
        className={SHARE_TRIGGER_CLASS[variant]}
      >
        {/* Claude Design icon pack — icon-share (Phase 5). */}
        <svg
          width="13"
          height="13"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="6.75" cy="12" r="2" fill="currentColor" stroke="none" />
          <circle cx="17.25" cy="6.75" r="2" />
          <circle cx="17.25" cy="17.25" r="2" />
          <path d="M8.54 11.11L15.46 7.64" />
          <path d="M8.54 12.89L15.46 16.36" />
        </svg>
        Share
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 top-full z-50 mt-2 w-[380px] overflow-hidden rounded-xl border border-line-soft bg-white shadow-[0_18px_42px_-18px_rgba(20,21,26,0.32)]"
          >
            <div className="flex border-b border-line-soft bg-bg-sunken/30 px-1.5 pt-1.5">
              <TabButton
                active={tab === "new"}
                onClick={() => { setTab("new"); setProblem(null); }}
              >
                New link
              </TabButton>
              <TabButton
                active={tab === "manage"}
                onClick={() => { setTab("manage"); setProblem(null); }}
              >
                Manage
              </TabButton>
            </div>

            {problem ? (
              <p role="alert" className="px-4 pt-3 text-[12px] leading-[1.5] text-rose-700">{problem}</p>
            ) : null}

            {tab === "new" ? (
              <div className="p-4">
                {token ? (
                  <ShareSuccess
                    projectName={project.name}
                    url={url}
                    copied={copied}
                    onCopy={copy}
                    onReset={reset}
                    expiry={
                      expiryDays
                        ? `${expiryDays}d`
                        : "no expiry"
                    }
                  />
                ) : (
                  <NewLinkForm
                    project={project}
                    label={label}
                    onLabel={setLabel}
                    expiryDays={expiryDays}
                    onExpiryDays={setExpiryDays}
                    onGenerate={generate}
                    pending={pending}
                  />
                )}
              </div>
            ) : (
              <div className="max-h-[440px] overflow-y-auto p-2">
                <ManageList
                  links={links}
                  pending={pending}
                  onRevoke={revoke}
                />
              </div>
            )}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={
        "rounded-t-md px-3 py-1.5 text-[12px] font-medium transition-colors " +
        (active
          ? "bg-white text-ink shadow-[0_-1px_0_var(--line-soft)_inset]"
          : "text-ink-quiet hover:text-ink-soft")
      }
    >
      {children}
    </button>
  );
}

function NewLinkForm({
  project,
  label,
  onLabel,
  expiryDays,
  onExpiryDays,
  onGenerate,
  pending,
}: {
  project: { id: ProjectId | null; name: string };
  label: string;
  onLabel: (s: string) => void;
  expiryDays: number | null;
  onExpiryDays: (d: number | null) => void;
  onGenerate: () => void;
  pending: boolean;
}) {
  return (
    <div>
      {/* Item 6: reassuring entry copy, "no account needed" is the key
          trust signal. Plain language, calm tone per Signal brand voice. */}
      <p className="text-[12.5px] leading-[1.55] text-ink-soft">
        Anyone with the link can read{" "}
        <strong className="font-semibold text-ink">{project.name}</strong>{" "}
        straight away, no account needed. They can’t change anything.
      </p>

      <Field label="Label (optional)">
        <input
          type="text"
          value={label}
          onChange={(e) => onLabel(e.target.value)}
          placeholder="e.g. Photographer preview"
          className="block w-full rounded-md border border-line-soft bg-white px-2 py-1.5 text-[12.5px] text-ink placeholder:text-ink-faint focus:border-ink-soft/30 focus:outline-none"
        />
      </Field>

      <Field label="Expires in">
        <div className="flex flex-wrap gap-1">
          {EXPIRY_OPTIONS.map((opt) => {
            const active = opt.days === expiryDays;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onExpiryDays(opt.days)}
                className={
                  "rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium transition-colors " +
                  (active
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-white text-ink-soft hover:border-ink-soft/30 hover:text-ink")
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </Field>

      {/* E06.05: password-protected sharing is NOT built. D-016 forbids
          implying a capability that does not exist, so the absence is stated
          rather than left for a couple to assume from a missing control. The
          sentence is what the couple reads; the reasoning is in the task spec. */}
      <p className="mt-3 text-[11.5px] leading-relaxed text-ink-quiet">
        There is no password on this link. Anyone you send it to can open it,
        and so can anyone they forward it to. Set an expiry, or revoke the link,
        when you want it to stop working.
      </p>
      <p className="mt-2 text-[11.5px] leading-relaxed text-ink-quiet">
        Want someone to make changes?{" "}
        <a href={project.id ? withActiveProject(SETTINGS_APP_PATH, project.id) : SETTINGS_APP_PATH} className="font-medium text-brand hover:underline">
          Invite them in Settings
        </a>
        , under Members.
      </p>

      <button
        type="button"
        onClick={onGenerate}
        disabled={pending}
        className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-brand px-4 py-2 text-[12.5px] font-medium text-white transition-transform hover:-translate-y-px disabled:opacity-60"
      >
        {pending ? "Creating link…" : "Get a shareable link"}
      </button>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mt-3">
      <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-quiet">
        {label}
      </div>
      {children}
    </div>
  );
}

function ShareSuccess({
  projectName,
  url,
  copied,
  onCopy,
  onReset,
  expiry,
}: {
  projectName: string;
  url: string;
  copied: "yes" | "no" | null;
  onCopy: () => void;
  onReset: () => void;
  expiry: string;
}) {
  return (
    <div>
      {/* Item 6: reassurance first. The key fact, no account needed, is
          the main anxiety to resolve. Copy then details. */}
      <div className="mb-3 rounded-lg border border-emerald-100 bg-emerald-50 px-3 py-2.5">
        <p className="text-[12px] font-medium text-emerald-800">
          Link to {projectName} ready. Anyone can open it, no account needed.
        </p>
        <p className="mt-0.5 text-[11px] text-emerald-700">
          Read only. Expires: {expiry}.
        </p>
      </div>
      <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-ink-quiet">
        Your link
      </div>
      <div className="mt-1.5 flex items-center gap-1.5 rounded-md border border-line-soft bg-bg-sunken/40 px-2 py-1.5">
        <input
          type="text"
          readOnly
          value={url}
          aria-label="Your link"
          onFocus={(event) => event.currentTarget.select()}
          className="block min-w-0 flex-1 truncate border-0 bg-transparent p-0 font-mono text-[11px] text-ink-soft focus:outline-none"
        />
        <button
          type="button"
          onClick={onCopy}
          className={
            "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors " +
            (copied === "yes"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-ink text-white hover:opacity-90")
          }
        >
          {copied === "yes" ? (
            <>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              Copied
            </>
          ) : (
            "Copy"
          )}
        </button>
      </div>
      {copied === "no" ? (
        <p role="alert" className="mt-1.5 text-[11.5px] leading-[1.5] text-rose-700">
          That didn’t copy. Select the link above and copy it by hand.
        </p>
      ) : null}
      <div className="mt-3 flex items-center justify-between gap-2">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11.5px] text-brand transition-colors hover:underline"
        >
          Preview as guest
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 3h7v7M10 14L21 3M21 14v7H3V3h7" />
          </svg>
        </a>
        <button
          type="button"
          onClick={onReset}
          className="text-[11.5px] text-ink-quiet transition-colors hover:text-ink-soft"
        >
          Generate another
        </button>
      </div>
    </div>
  );
}

function ManageList({
  links,
  pending,
  onRevoke,
}: {
  links: ShareLinkSummary[] | null;
  pending: boolean;
  onRevoke: (token: string) => void;
}) {
  if (!links) {
    return (
      <div className="px-2 py-6 text-center text-[12px] text-ink-quiet">
        Loading links…
      </div>
    );
  }
  if (links.length === 0) {
    return (
      <div className="px-2 py-8 text-center">
        <div className="text-[13px] font-medium text-ink-soft">
          No share links yet.
        </div>
        <div className="mx-auto mt-1 max-w-[36ch] text-[11.5px] leading-[1.5] text-ink-faint">
          Generate one in the New link tab and it&rsquo;ll show up here.
        </div>
      </div>
    );
  }

  return (
    <ul className="space-y-1.5">
      {links.map((l) => (
        <ShareLinkRow key={l.token} link={l} pending={pending} onRevoke={onRevoke} />
      ))}
    </ul>
  );
}

function ShareLinkRow({
  link,
  pending,
  onRevoke,
}: {
  link: ShareLinkSummary;
  pending: boolean;
  onRevoke: (token: string) => void;
}) {
  const status = link.revokedAt
    ? "revoked"
    : link.expiresAt && new Date(link.expiresAt) < new Date()
      ? "expired"
      : "active";
  const dotColor =
    status === "active"
      ? "#10b981"
      : status === "expired"
        ? "#d97706"
        : "#94a3b8";
  const expiryLabel = link.expiresAt
    ? new Date(link.expiresAt).toLocaleDateString(APP_LOCALE, {
        month: "short",
        day: "numeric",
      })
    : "never";

  return (
    <li className="rounded-md border border-line-soft bg-white px-2.5 py-2">
      <div className="flex items-center gap-2">
        <span
          className="block h-1.5 w-1.5 flex-shrink-0 rounded-full"
          style={{ background: dotColor }}
        />
        <span className="flex-1 truncate text-[12.5px] text-ink">
          {link.label ?? `Shared ${link.view}`}
        </span>
        {status === "active" ? (
          <RevokeButton
            token={link.token}
            onRevoke={onRevoke}
            pending={pending}
          />
        ) : (
          <span className="text-[10px] uppercase tracking-wider text-ink-faint">
            {status}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-center gap-2 text-[10.5px] text-ink-quiet">
        <span>{link.view}</span>
        <span>·</span>
        <span>{link.expiresAt ? `${status === "expired" ? "expired" : "expires"} ${expiryLabel}` : "no expiry"}</span>
      </div>
    </li>
  );
}

/**
 * Two-step revoke: first click arms a 4-second window with red
 * "Confirm revoke?" copy; second click within the window fires.
 * Outside-click and timeout both cancel, feels like the GitHub
 * "delete repository" pattern but with a tighter timer because
 * link-revocation is recoverable (re-mint).
 */
function RevokeButton({
  token,
  onRevoke,
  pending,
}: {
  token: string;
  onRevoke: (token: string) => void;
  pending: boolean;
}) {
  const [armed, setArmed] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-cancel after 4s.
  useEffect(() => {
    if (!armed) return;
    timerRef.current = setTimeout(() => setArmed(false), 4000);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [armed]);

  // Outside-click cancels.
  useEffect(() => {
    if (!armed) return;
    function handle(e: MouseEvent) {
      if (btnRef.current && !btnRef.current.contains(e.target as Node)) {
        setArmed(false);
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [armed]);

  function handleClick() {
    if (!armed) {
      setArmed(true);
      return;
    }
    if (timerRef.current) clearTimeout(timerRef.current);
    setArmed(false);
    onRevoke(token);
  }

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleClick}
      disabled={pending}
      className={
        "inline-flex items-center rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors disabled:opacity-60 " +
        (armed
          ? "bg-rose-600 text-white hover:bg-rose-700"
          : "text-rose-600 hover:bg-rose-50")
      }
    >
      {armed ? "Confirm revoke?" : "Revoke"}
    </button>
  );
}
