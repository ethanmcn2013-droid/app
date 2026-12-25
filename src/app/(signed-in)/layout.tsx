import { Suspense } from "react";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { ClerkRuntimeProvider } from "@/components/clerk-runtime-provider";
import { AppShell } from "@/components/shell/app-shell";
import { AppSidebar } from "@/components/shell/app-sidebar";
import { ProductWorkspaceShell } from "@/components/app/product-workspace-shell";
import { SuiteChromeGate } from "@/components/app/suite-chrome-gate";
import { SuiteScrollFrame } from "@/components/app/suite-scroll-frame";
import { SuiteCommandRoot } from "@/components/app/suite-command-root";
import { SuiteLoading } from "@/components/app/suite-loading";
import { ThemeRuntime } from "./theme-runtime";
import { StudioChromeProvider } from "@/components/studio-bar/studio-chrome-context";
import { isDemoMode } from "@/lib/access-mode";
import { SIGNED_IN_PAGE_HEADER } from "@/lib/auth/gate-header";
import { requireAppAccessTasks } from "@/server/app-access";
import { ActiveProjectProvider } from "@/components/app/active-project-provider";
import { ConversationSessionRuntime } from "@/components/app/conversation-session-runtime";
import { ToastRoot } from "@/components/primitives/toast";
import { SignedOutGate } from "@/components/system/signed-out-sheet";
import { KeptOnlyMineOf } from "@/server/wedding/tools/kept-only-mine-of";
import { isActiveProjectV3Enabled } from "@/lib/projects/flags";
import { readActiveProjectCookies } from "@/server/projects/active-project-cookie";
import { readSidebarFirst } from "@/server/projects/sidebar-first";
import { APP_BAR_DARK } from "@/lib/document-paper";
import type { Viewport } from "next";

export const dynamic = "force-dynamic";

/**
 * The browser's own chrome, on the one segment that has two themes.
 *
 * Everything else the resolver reaches lives inside the document; the
 * phone's address bar does not. Next merges viewport exports shallowly, so
 * this replaces the root's single theme-color for signed-in pages only and
 * leaves width, initialScale and viewportFit exactly as the root set them.
 *
 * Dark, because the app is dark unless a person chose light (5 Oct 2026),
 * and that choice is not the operating system's, so a prefers-color-scheme
 * pair here would be wrong for everyone on a light phone. The person who
 * chose light is handled where the choice is known: the pre-paint resolver
 * in theme-runtime.tsx puts its own theme-color meta ahead of this one and
 * keeps it in step with the theme.
 */
export const viewport: Viewport = {
  themeColor: APP_BAR_DARK,
};

async function SharedAppGate({ children }: { children: React.ReactNode }) {
  // Was requireAppAccess(), which is allowlist-only. That bounced every invited
  // and every redeemed user to /waitlist after their token had already been
  // burned — the exact failure app-access.ts was written to prevent, and which
  // its own header comment describes. The membership-aware gate was wired only
  // inside the nested Tasks shell, so this outer gate fired first and won.
  //
  // requireAppAccessTasks is a strict superset: same allowlist fast path, plus
  // a fallback for a user holding a workspace_members row. Both routes in
  // create that row — invite acceptance directly, and redemption via
  // ensureUserProvisioned(), which comp.ts calls before writing the entitlement
  // — so this covers the sponsored couple as well as the invited collaborator.
  await requireAppAccessTasks("layout");
  return children;
}

/**
 * Active Project V3 mount point (WP2, plan §3.4).
 *
 * Off by default and byte-identical when off: the flag path returns `children`
 * untouched, so no provider, no context, and no extra client module reach the
 * tree. On, it mounts the shared provider here — at the signed-in shell, above
 * the chrome — with a **cheap validated-cookie bootstrap only**. No membership
 * query runs to render chrome: the bootstrap is a bare-entry preference, and
 * the provider's projection is written so it can never be painted as a Project
 * name. The authoritative Project arrives per route, from the server, through
 * `ActiveProjectRouteSync`. What the sidebar shows of the wedding in the
 * address before that is proved as the page proves it (`sidebar-first.ts`).
 *
 * The legacy `tasks_active_ws` value is accepted as the bootstrap when the
 * unified cookie is absent — the migration read that ADR 0001 §4 step 3
 * requires, and the reason nobody's last-active preference is lost on cutover.
 */
async function ActiveProjectRuntime({ children }: { children: React.ReactNode }) {
  if (!isActiveProjectV3Enabled()) return children;
  const { unified, legacy } = await readActiveProjectCookies();
  return (
    <ActiveProjectProvider enabled bootstrapProjectId={unified ?? legacy} clerkSession={!isDemoMode()}>
      {children}
    </ActiveProjectProvider>
  );
}

/**
 * The wedding's name, its colour and its three rows belong to the first
 * picture: what comes a moment later moves what stands. The page asks for the
 * same first and has it from there, so this costs one short query. A database
 * that is slow to answer holds nobody up for long: then the frame goes out
 * without it, and it comes behind.
 */
const FIRST_PICTURE_MS = 200;
async function inFirstPicture<T>(answer: Promise<T> | null): Promise<{ now: T } | { later: Promise<T> } | null> {
  if (!answer) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((done) => { timer = setTimeout(done, FIRST_PICTURE_MS, null); });
  const now = await Promise.race([answer.then((value) => ({ now: value })), late]);
  clearTimeout(timer);
  return now ?? { later: answer };
}

/** Which key the search names. The request says it, so the right one stands from the first picture on. */
const onMac = (asked: Headers) => /mac|iphone|ipad/i.test(asked.get("sec-ch-ua-platform") ?? asked.get("user-agent") ?? "");

const SKIP_LINK_CLASS =
  // The label rides an --ink fill, so it takes --paper, not white: in dark
  // the fill IS near-white, and a white label on it is invisible. The first
  // control a keyboard user reaches is not a place to get that wrong.
  "fixed left-3 top-3 z-[200] -translate-y-[calc(100%+1rem)] rounded-md bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-[var(--paper)] shadow-none outline-none transition-transform focus:translate-y-0 focus:shadow-lg focus-visible:ring-2 focus-visible:ring-[var(--x-studio-accent)] focus-visible:ring-offset-2";

/**
 * Shared Signal Studio application frame.
 *
 * This boundary deliberately owns only common access and chrome. Tasks data,
 * providers, first-run logic, panels, and project navigation live in the
 * Tasks-only nested runtime so one product cannot block its siblings.
 *
 * One tree, always. The chrome-free surfaces (today the Timeline owner
 * preview) are handled by SuiteChromeGate, a client component that withholds
 * the navigation on those paths, and by SuiteScrollFrame, which releases the
 * one-viewport window so the document scrolls the way the public /s/[token]
 * route does. Branching the tree here instead would look simpler and be wrong:
 * this layout is a server component shared by every signed-in page, so it does not
 * run again on a client navigation, and whichever branch the first document
 * happened to take would then be stuck for the rest of the session. Everything
 * the gates do not wrap — the access gate, the main landmark, the skip link —
 * is identical on every route.
 *
 * It sits above the wedding's own folder on purpose. Moving to another wedding
 * draws everything under that folder again, and the sidebar, its open list,
 * the "Opening …" label and any toast have to survive it.
 */
export default async function AppLayout({
  children,
  overlay,
}: {
  children: React.ReactNode;
  overlay: React.ReactNode;
}) {
  // The wedding's folder catches any first word at the root. One the gate
  // never checked is not an address of ours.
  const asked = await headers();
  const segment = asked.get(SIGNED_IN_PAGE_HEADER);
  if (!segment) notFound();
  const first = await inFirstPicture(readSidebarFirst(segment));
  const shell = (
    <ToastRoot>
    <StudioChromeProvider>
      {/* Keeps the look the document's head has set, and hears what the
          account says of it. Only documents that render THIS layout carry it. */}
      <ThemeRuntime />
      <ActiveProjectRuntime>
        <SuiteScrollFrame>
          <a href="#app-main-content" className={SKIP_LINK_CLASS}>
            Skip to main content
          </a>
          {/* v3 shell (redesign sprint, 24 Sep 2026): one persistent sidebar
              and top bar for every signed-in page. It renders bare on the
              chrome-free routes, exactly as the old gate did. */}
          <AppShell mac={onMac(asked)} sidebar={<AppSidebar first={first} />}>
            <Suspense fallback={<SuiteLoading />}>
              <SharedAppGate>
                <ConversationSessionRuntime>
                  <ProductWorkspaceShell>{children}</ProductWorkspaceShell>
                  {/* Back closes Settings, and after a change there the router asks the
                      server for the empty page that stands in its place. That one waits
                      for itself, or the whole app would be taken away for as long. */}
                  <Suspense fallback={null}>{overlay}</Suspense>
                </ConversationSessionRuntime>
              </SharedAppGate>
            </Suspense>
          </AppShell>
          <SuiteChromeGate>
            <SuiteCommandRoot />
          </SuiteChromeGate>
          <Suspense fallback={null}>
            <SignedOutGate clerk={!isDemoMode()} />
          </Suspense>
          {/* On a computer that several people use: the wedding tools' copies of the others go. */}
          <Suspense fallback={null}>
            <KeptOnlyMineOf />
          </Suspense>
        </SuiteScrollFrame>
      </ActiveProjectRuntime>
    </StudioChromeProvider>
    </ToastRoot>
  );

  return isDemoMode() ? shell : <ClerkRuntimeProvider>{shell}</ClerkRuntimeProvider>;
}
