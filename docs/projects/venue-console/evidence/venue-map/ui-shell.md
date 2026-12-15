# Venue console map: signed-in shell, review rendering and UI standards

Area: the v3 app shell, the token layer, reusable UI, review-mode rendering, the checks UI work must pass, copy rules and Next.js 16 route-segment specifics.

Checkout read (read-only): the App's `feat-venue-console` checkout (branch `feat/venue-console`, head `86971d49 feat(venue-console): add the console switch, the pure rules and a review fixture`). Every path below is relative to that root unless it starts with a drive letter. Line numbers are from that head. (Proof-folder copy: only local absolute paths were rewritten, as checkout names or proof-folder paths; nothing else changed.)

Framework: `next 16.3.8`, `react 19.2.4`, Tailwind v4 through `@tailwindcss/postcss`, `signal-ds ^2.1.0`, pnpm 11.9.0 via Corepack, Node 22 (`package.json`, `AGENTS.md`).

Decision state that bounds this work: ADR-009 (`docs/architecture/ADR-009-venue-console.md` in the Studio `docs-venue-console-records` checkout) is accepted with Option 1 approved by the founder on 2 Dec 2026. That approval covers question 1 only. Questions 2 to 9 are open, the section 5 protocol change is not approved, and the release gate (ADR lines 141-143) says no venue console route may be reachable in production until the listed tests, rehearsal, confirmed decision and separate authorisations exist.

What already exists for the console in this checkout: only `src/lib/venue-console/{flags,model,review-fixture}.ts` and their tests. There is no venue console route, component, stylesheet, sidebar row or registry entry yet.

---

## 1. What a new `/app/<segment>` route inherits

### 1.1 Root layout: `src/app/layout.tsx`

- Fonts Geist and Geist Mono with `latin-ext` (17-25).
- `ProductRuntime` wraps children in `MotionProvider` and, in demo mode, renders `<SuiteChromeGate><DevBanner /></SuiteChromeGate>` (59-85). The banner is the bottom-centre pill "In development. You're seeing it early." (`src/components/dev-banner.tsx`).
- `<html suppressHydrationWarning>` because the /app pre-paint script writes `data-theme` (101-109). `<body className="min-h-full flex flex-col">` (136).

### 1.2 The `/app` layout: `src/app/app/layout.tsx` (server component)

- `export const dynamic = "force-dynamic";` (23).
- Props are `{ children, overlay }` (111-117). `overlay` is the `@overlay` parallel slot.
- The tree, exactly (118-155):

```
ToastRoot
  StudioChromeProvider
    ThemeRuntime
    ActiveProjectRuntime
      SuiteScrollFrame
        <a href="#app-main-content">Skip to main content</a>
        AppShell sidebar={<Suspense fallback={<AppSidebar messagesEnabled={false} chatPending />}><ConversationShellSidebar /></Suspense>}
          <Suspense fallback={<SuiteLoading />}>
            SharedAppGate            -> await requireAppAccessTasks("layout")
              ConversationSessionRuntime
                <ProductWorkspaceShell>{children}</ProductWorkspaceShell>
                {overlay}
        <SuiteChromeGate><SuiteCommandRoot /></SuiteChromeGate>
```

- Line 157: `return isDemoMode() ? shell : <ClerkRuntimeProvider>{shell}</ClerkRuntimeProvider>;`
- "One tree, always" (comment 92-110): do not branch this layout per route. It is a server component shared by every /app route and does not run again on client navigation, so a branch taken by the first document would stick for the session. A venue console must not add a conditional to this file.

Consequences for a new page under `src/app/app/`:

1. It renders inside the shell (sidebar and top bar) with no extra work.
2. `ToastRoot` is already mounted, so `useToast()` works in any client component.
3. The access gate `requireAppAccessTasks("layout")` has already run (see 1.5).
4. The `@overlay` slot renders nothing: `src/app/app/@overlay/default.tsx`, `page.tsx` and `[...catchAll]/page.tsx` all return null; only `(.)settings/page.tsx` intercepts.

### 1.3 The main landmark is not supplied for you

`src/components/app/product-workspace-shell.tsx`:

- `isTasksSurface(pathname)` (8-18) is true for every /app path except `/app/notes`, `/app/timeline`, `/app/home`, `/app/signal`.
- The layout calls `<ProductWorkspaceShell>` with no `activeWorkspaceId` or `tree`, so for a "tasks surface" it returns `<>{children}</>` (40-42). Only the four module prefixes get `<main id="app-main-content" tabIndex={-1} ... data-product-canvas="module">` (44-58).

A venue path is a "tasks surface" by this rule, so the page itself must render the skip-link target. Practised precedents:

- `src/components/app/automations/automations-list.tsx:113`: `<main id="app-main-content" tabIndex={-1} className={`${styles.page} thin-scroll`}>`
- `src/app/app/files/page.tsx:33` and `:42`: `<main id="app-main-content" tabIndex={-1} className="flex min-h-0 flex-1 flex-col">`
- `src/app/app/automations/error.tsx:26`: the error boundary also renders the landmark.
- `src/components/app/project/projects-first-run.tsx:67`.

Counter-example, not to copy: the wedding guest list renders `<div className={`${styles.page} thin-scroll`}>` (`src/components/app/wedding/guest-list.tsx:121-122`) and `WeddingHub` renders `<main className={styles.page}>` with no id (`src/components/app/wedding/wedding-hub.tsx:20`), so the skip link has no target on those pages.

Do not edit `product-workspace-shell.tsx` to add a venue case: `src/server/suite-navigation-contract.test.mjs` 455-472 pins exactly two `<main id="app-main-content" tabIndex={-1}` matches in that file.

### 1.4 Default loading and error boundaries are Tasks-branded

If the venue segment ships no `loading.tsx` or `error.tsx`, it inherits:

- `src/app/app/loading.tsx`: a full-screen fixed "tasks" wordmark loader (`position: fixed; inset: 0; zIndex: 9999`, `LongWaitStatus line="Opening the workspace"`).
- `src/app/app/error.tsx`: client boundary with `{ error, reset }`, copy "Something snapped" / "The workspace took a wrong turn." and a "Back to board" link to `/app/tasks`, on legacy Tailwind tokens.

Both are wrong for a venue console. Ship both files in the venue segment.

### 1.5 The access gate and who it admits

`src/server/app-access.ts:35-72`, `export async function requireAppAccessTasks(site: AppGateSite = "other"): Promise<void>`:

- Line 39: `if (!isProductionMode()) return;` so development, demo and review skip it.
- In production mode it passes when the primary email is allowlisted (50) or the user holds at least one `workspace_members` row (55-66); otherwise `redirect("/waitlist")` (68).

Practised convention: every /app page also calls `await requireAppAccessTasks();` as its first line (`src/app/app/tools/page.tsx:16`, `src/app/app/automations/page.tsx:13`, `src/app/app/wedding/guests/page.tsx:26`). `src/server/app-gate-parity.test.mjs` fails if any file under /app calls or imports the allowlist-only `requireAppAccess()`; an inner gate must never admit fewer people than the layout gate.

Proxy: `src/proxy.ts` (Next 16 name for middleware, comment at line 16). Matcher 300-312 includes `/app/:path*`. Non-public routes go through `auth.protect()` with a sign-in return URL (226-237). In demo mode `/app/*` is publicly reachable (201, 280). `isBareArtifactPath` in `src/lib/bare-artifact-path.ts` governs the unauthenticated bypass and must not be widened.

---

## 2. The v3 shell

### 2.1 Components

| File | Exports and role |
|---|---|
| `src/components/shell/app-shell.tsx` ("use client") | `AppShell({ sidebar, children })`, `useShell(): ShellState` (`{collapsed, toggleCollapsed, mobileOpen, setMobileOpen}`), `useShortcutLabel()`, `openPalette(query = "")`, `CHAT_ENABLED_ATTRIBUTE`, `chatEnabled()`, `ThemeCycleButton`, `ThemeSwitch`. |
| `src/components/shell/app-sidebar.tsx` ("use client", 735 lines) | `AppSidebar({ messagesEnabled, chatPending = false, inboxCount = 0, messagesUnread = 0, chatDirectory = null })` (183-198). |
| `src/components/app/conversation-navigation-runtime.tsx` | `ConversationShellSidebar` (73-76): the server wrapper that computes sidebar props with `cache()` and short-circuits in demo mode. This is where a server-decided "show the venue row" prop would be computed. |
| `src/components/shell/shell-nav.ts` | Pure nav model: destinations, active id, breadcrumb (section 2.3). |
| `src/components/shell/shell.module.css` (1164 lines) | All shell styling. |
| `src/components/shell/account-menu.tsx` | `AccountMenu()`; demo identity "Demo operator" at line 28; entries Settings `/app/settings` (121), Upgrade `/settings/plan` (131), profile `/settings/profile` (149). |
| `src/components/shell/shell-icons.tsx` | `ShellIcon` object (32) and `ShellIconName = keyof typeof ShellIcon` (155). Names: home, inbox, myTasks, search, overview, pulse, projects, tasks, notes, messages, timeline, files, archive, settings, help, hash, thread, plus, chevronDown, chevronRight, chevronLeft, sidebar, menu, close, bell, sun, moon, monitor, clock, alert, checkCircle, layers, analytics, apps, whiteboard, automations, setup, arrowRight. Usage: `<ShellIcon.close size={14} />`. |
| `src/components/app/suite-command-root.tsx` | The command palette. It has its own `DESTINATIONS` list at line 37, separate from `shell-nav.ts`. |
| `src/components/app/suite-scroll-frame.tsx`, `suite-chrome-gate.tsx` | App window is one viewport tall (`flex h-dvh w-full flex-col bg-[var(--paper)]`); the page owns its own scroll. |

`AppShell` render (`app-shell.tsx:172-192`): returns bare children when `isBareChromePath(pathname)`; otherwise

```
<div className={`${styles.shell} v3-focus`} data-shell="v3" data-collapsed data-mobile-open>
  {sidebar}
  scrim
  <div className={styles.main}>
    <Topbar />
    <div className={styles.content} data-shell-content="">{children}</div>
  </div>
</div>
```

`.content` is `flex: 1; min-height: 0; min-width: 0; display: flex; flex-direction: column; overflow: auto; position: relative` (`shell.module.css:427-435`). A page therefore fills it with `flex: 1; min-height: 0; overflow: auto` on its own root (see the `.page` rule in 4.3).

`Topbar` (`app-shell.tsx:215-263`): menu button "Open navigation", breadcrumb from `crumbsForPath(pathname)`, search trigger "Search or jump to...", Inbox bell link `/app/inbox`, `AppsLauncher`, `NewMenu`, `AccountMenu`.

`NewMenu` (`app-shell.tsx:276-369`) shows one create button whose kind comes from `createKindForPath(pathname)` in `src/lib/shell-create.ts:21-25`:

```ts
export function createKindForPath(pathname: string): CreateKind {
  if (under(pathname, AUTOMATIONS_APP_PATH)) return "automation";
  if (under(pathname, "/app/project") || under(pathname, "/app/archived")) return "project";
  return "task";
}
```

On a venue path the top bar will therefore show "New task". "One create button per screen (founder, 6 Oct 2026)" is the rule in that file's header, so a console that has its own "make a plan" action conflicts with it until someone decides (see open questions).

### 2.2 Phone and tablet behaviour (`shell.module.css`)

- `DRAWER_QUERY = "(max-width: 899px)"` (`app-shell.tsx:94`). Navigation closes the drawer (143-147); Escape closes it (149-156).
- `.shell { display: flex; height: 100dvh; background: var(--v3-chrome, #141414) }` (4-14). `.sidebar` is ink in both themes with its own scoped dark `--v3-*` tokens (18-51); the collapsed rail is 60px.
- `.main` (273-285): `margin: 8px 8px 8px 0`, a border and `border-radius: var(--v3-radius-lg)`, `overflow: hidden`. `.topbar` height is `var(--v3-topbar-h)` (48px).
- `@media (max-width: 899px)` (442-472): the sidebar becomes a fixed drawer `width: min(300px, 86vw)`, the scrim shows, `.main` loses margin, border and radius, the menu button appears, the top search and New button collapse to icons.
- `@media (max-width: 599px)`: breadcrumb keeps the last two steps. `@media (max-width: 419px)`: only the current crumb.
- 900-1099px: search is icon only (867-870). Drawer rows are 36px (973-976). `@media (pointer: coarse)`: account button and menu rows 44px (1036-1039). Reduced-motion blocks are present.

Page content gets no phone handling from the shell beyond the frame. A page handles its own narrow layout (the guest list uses `@media (max-width: 640px)` and a container query on `.inner`).

### 2.3 The nav model: `src/components/shell/shell-nav.ts`

```ts
export type ShellDestination = Readonly<{
  id: string;
  label: string;
  href: string;
  icon: ShellIconName;
  owns: readonly string[];      // paths owned for active state and breadcrumb
  requiresMessages?: boolean;
  soon?: boolean;               // row carries a quiet "Soon" tag
  preview?: boolean;            // row carries "Preview"
}>;                             // lines 9-22
```

Exported lists: `HOME_DESTINATION`, `PRIMARY_DESTINATIONS` (Home, Analytics, Files), `WORKSPACE_DESTINATIONS` (Projects, Tasks, Timeline), `MORE_DESTINATIONS`, `MORE_CUSTOMIZATION_ITEMS`, `MORE_NAVIGATION_GROUPS`, `visibleMoreNavigationGroups`, `SIDEBAR_GROUPS` (workspace, projects, more, chat), `UTILITY_DESTINATIONS` (inbox, my-tasks, messages, tools), `TOOL_DESTINATIONS` (notes), `WEDDING_DESTINATIONS` (202-206), `FOOTER_DESTINATIONS` (208-210; settings owns `/app/settings` and `/app/import`). Functions: `activeDestinationId(pathname)` (239-242), `sectionStoreKey`, `sectionIsOpen`, `crumbsForPath(pathname): Crumb[]` (262-284), type `Crumb = Readonly<{ label: string; href?: string }>` (260).

Line 212, not exported:

```ts
const ALL = [...PRIMARY_DESTINATIONS, ...WORKSPACE_DESTINATIONS, ...MORE_DESTINATIONS, ...UTILITY_DESTINATIONS, ...TOOL_DESTINATIONS, ...WEDDING_DESTINATIONS, ...FOOTER_DESTINATIONS];
```

`resolveDestinationId` (220-230) picks the destination with the longest owning prefix. `crumbsForPath` starts with `{ label: "Signal Studio", href: "/app/home" }` and returns only that when no destination owns the path (265-266). Wedding rows get an extra unlinked crumb: `if (WEDDING_DESTINATIONS.includes(destination)) crumbs.push({ label: "Wedding tools" });` (269).

So a venue path with no owning destination shows a breadcrumb of only "Signal Studio" and lights no sidebar row. To get a breadcrumb and an active row, a destination that owns the venue prefix must be in `ALL`.

Precedent for a conditional, separately exported list merged into `ALL`: `WEDDING_DESTINATIONS` (202-206), rendered by `weddingTools(row)` in `app-sidebar.tsx:384-414` using `styles.nested` / `styles.nestedItem`.

Sidebar render order (`app-sidebar.tsx:607-734`): brand row, search trigger, `<nav aria-label="Primary" data-group="primary">` with PRIMARY rows, workspace group, projects group (only when there is an active project), more group, chat group, footer (Settings link, help mailto, theme button). Row helper `link(destination, extra?, current?, className?)` (258-293) renders `SidebarIntentLink` with `aria-current`, an icon, `styles.itemLabel`, and "Soon" / "Preview" tags.

### 2.4 Tests that pin the shell

- `src/components/shell/shell-nav.test.ts`: `deepEqual` pins on `SIDEBAR_GROUPS`, the `PRIMARY_DESTINATIONS` rows, `WORKSPACE_DESTINATIONS`, `MORE_DESTINATIONS`, `MORE_NAVIGATION_GROUPS`, `UTILITY_DESTINATIONS`, `FOOTER_DESTINATIONS` ids (`["settings"]`), `TOOL_DESTINATIONS` ids (`["notes"]`), the sidebar source ordering and `createKindForPath` results. It reads `app-sidebar.tsx`, `app-shell.tsx` and `suite-command-root.tsx` as text. Adding a row to a pinned list means editing this test in the same change. A new separately exported list merged into `ALL` is not caught by those assertions.
- `src/components/shell/sidebar-icons-contract.test.mjs`: the sidebar icon set is an approved set of exactly fifteen names that must match the SVG files under `docs/design/sidebar-icons/svg/{default,selected}/`. A new sidebar icon is a design change with assets, not a one-line edit. Reusing an existing `ShellIcon` name avoids it.
- Both run inside `pnpm test` through the `pretest` hook: `pretest` -> `pnpm test:truth` -> `pnpm test:suite-url-and-switcher` (`package.json:56,60,64`).
- `src/server/suite-navigation-contract.test.mjs` (stage in `scripts/app-test-stages.json:120`): pins the skip link and the landmark counts (455-472).

---

## 3. Is there a non-project signed-in section to mirror?

No existing section is both project-free and built as a v3 page with its own list, forms and dialogs. The closest pieces:

| Candidate | Project-free | What to copy | What not to copy |
|---|---|---|---|
| `/app/tools` (`src/app/app/tools/page.tsx`, 26 lines) | Yes. It resolves no project at all. | The page skeleton: `export const dynamic = "force-dynamic"; export const metadata = { title: `${LAUNCHER_NAME} · Signal Studio` }; await requireAppAccessTasks();` then one component. `tools/loading.tsx` shows the page's own shape with `aria-busy="true"` and an sr-only `role="status"` line "Loading apps and tools". | No main landmark, no error file. |
| `/app/automations` (`src/app/app/automations/page.tsx`, 15 lines; `error.tsx`) | Yes. "The page reads nothing from the server and writes nothing to it." | Supplies its own `<main id="app-main-content" tabIndex={-1}>` in list, editor and error. Error boundary signature with `retry` and `reset`. | State lives in the browser only. |
| `/app/wedding/guests` (`page.tsx` 65 lines, `error.tsx`, `loading.tsx`; components in `src/components/app/wedding/`) | No. It resolves the active project with `resolveProjectForRoute`. | The closest list, toolbar, inline edit, form and dialog analog on v3 tokens; the demo pattern `const sample = isDemoMode();`; optimistic change with rollback and notice (`guest-list.tsx:83-100`, `change()`); error boundary on its own small stylesheet. | `ActiveProjectRouteSync`, project resolution, the missing main landmark. |
| `/app/settings` (`src/app/app/settings/layout.tsx`, `page.tsx`) | No. Project-scoped (`requireRouteProjectId()`), mounted inside the Tasks runtime (`TasksRuntimeLayoutMount` / `TasksRuntimePageMount`). | The demo read-only pattern: `SettingsApp readOnly` from synthetic data with the status pill "Review preview, settings are read-only." | Everything structural. `AppPageHeader` (`src/components/app/page-header.tsx`) calls `useDomain()` and only works inside the Tasks runtime. |
| `/settings/*` (`src/app/settings/layout.tsx`) | Outside /app, older `SettingsChrome`. | In demo, children are wrapped in `<div inert aria-disabled="true">`. | It is not inside the v3 shell. |
| `/app/home` (`src/app/app/home/page.tsx`) | No (resolves a project for sync). | `home/loading.tsx` uses `ArrivalSettle` plus CSS-module bones with `role="status" aria-label="Opening Home"`; `home/error.tsx` shows `Reference {error.digest}`. | Module canvas landmark handling. |

Recommendation for the console: the `/app/tools` page skeleton (no project), the `/app/automations` landmark practice, and the wedding guest list's component, stylesheet, dialog and state conventions.

---

## 4. Tokens and how styles are written

### 4.1 Layers

`src/app/globals.css:1-5`:

```css
@import "tailwindcss";
@import "signal-ds/tokens.css";
@import "../ds/theme-overrides.css";
@import "../ds/v3.css";
@import "signal-ds/tailwind.css";
```

- `signal-ds` 2.1.0 (`node_modules/signal-ds`) exports `.` (React primitives: Badge, Button, ButtonGroup, Card, Checkbox, Dot, Eyebrow, Field, Hairline, Input, Radio, Select, Switch, Tabs, Textarea, Wordmark), `./styles.css`, `./tokens.css`, `./tailwind.css`. A grep of `src` for `signal-ds` found only the two CSS imports above and comments. No React primitive from signal-ds is imported anywhere in `src`, so "use signal-ds" in practice means its tokens, not its components.
- `globals.css` also holds `@theme inline` legacy bindings (515-565), leading tokens `--x-lead-flush/tight/ui/read` (281-284), and a few global classes: `.thin-scroll` (904-922), `.signal-toast-viewport` / `.signal-toast` with `data-tone` (943-959), `.h-display/.h-title/.h-section`, `sr-only` from Tailwind.

### 4.2 `src/ds/v3.css` (267 lines): the semantic tokens for v3 surfaces

- `html:root` block (17-118): `--v3-shell, --v3-chrome, --v3-canvas, --v3-surface, --v3-sunken, --v3-hover, --v3-selected, --v3-border, --v3-border-strong, --v3-text, --v3-text-2, --v3-text-3, --v3-accent (#4f46e5), --v3-accent-hover, --v3-accent-soft, --v3-on-accent, --v3-solid, --v3-on-solid, --v3-danger, --v3-notify, --v3-warning, --v3-warning-text, --v3-success, --v3-review`, tone pairs with `-soft` and `-text`, `--v3-fill`, `--v3-control-border` (3:1 edge for controls), `--v3-row-selected`, `--v3-scrim`, kind and project hues, `--v3-tap: 44px`, `--v3-shadow-1`, `--v3-shadow-pop`, `--v3-radius-sm` 6px, `--v3-radius` 8px, `--v3-radius-lg` 12px, `--v3-radius-xl` 16px, `--v3-sidebar-w: 248px`, `--v3-page-w: 100%`, `--v3-topbar-h: 48px`, `--v3-ease`. It also re-points the legacy `--paper/--ink*/--hairline*/--accent*`.
- Dark block `html:root[data-theme="dark"]` (120-192). In-app light block `html:root[data-theme="light"]` (203-224). `data-theme` is written only on /app documents (comment at 195). The app is dark unless a person chose light (`src/app/app/layout.tsx:33-38`).
- Focus ring: `:where(.v3-focus) :focus-visible { outline: 2px solid var(--v3-accent); outline-offset: 2px; }` (254-257). The shell root carries `v3-focus`, so everything inside the shell gets it.

### 4.3 How component styles are written, as practised

Two conventions coexist:

1. v3 surfaces (everything since the redesign): one CSS Module per feature, tokens only from `v3.css`. Header of `src/components/app/wedding/wedding.module.css:1`: "Tokens only from src/ds/v3.css." Classes are imported as `styles` and composed with template strings, plus the global `thin-scroll`.
2. Older and shared primitives (`dialog.tsx`, `toast.tsx`, the /app layout skip link, `src/app/app/error.tsx`): Tailwind utilities with arbitrary values such as `bg-[var(--paper)]`, `z-[200]`, `h-[44px]`.

For the venue console use convention 1: `src/components/app/venue/venue.module.css` (name is a proposal), tokens only from `v3.css`.

The page frame every v3 page uses (`wedding.module.css:5-29`):

```css
.page { flex: 1; min-height: 0; overflow: auto; background: var(--v3-canvas); color: var(--v3-text); }
.inner { container-type: inline-size; max-width: var(--v3-page-w); margin: 0 auto; padding: 28px 32px 64px; }
@media (max-width: 640px) { .inner { padding: 20px 16px 48px; } }
```

Feature-local tokens are declared on `.page` (for example `--wed-yes: var(--v3-success);`). `check-v3-tokens.mjs` only polices names starting `--v3-`, so a console alias should not use the `--v3-` prefix unless it is defined.

Type and measure as practised in that stylesheet: page title 24px weight 640; eyebrow 12px weight 600; body 13.5 to 14px; sheet heading 18px weight 640 with `letter-spacing: -0.01em`; empty title 18px weight 640; empty body max-width 520px. `docs/brand.md:39`: sizes are 11/12/13/13.5/14/15/20/24/40 px and "We don't ship a 16px body".

---

## 5. Reusable UI, with paths

There is no shared v3 component kit for buttons, fields, tables or empty states. Those are CSS-module classes owned by each feature. What is genuinely shared is listed first.

### 5.1 Shared, import directly

| Symbol | File | Signature and notes |
|---|---|---|
| `Dialog` | `src/components/primitives/dialog.tsx:12-30` | `Dialog({ open, onClose, children, labelledBy?, ariaLabel?, width = 480, motionMode = "standard" \| "instant" })`. Portal to body, `role="dialog" aria-modal="true"`, Escape closes, focuses the first input/textarea/button (skip with `data-dialog-skip-focus`), Tab trap, focus restore, reduced-motion aware, styled with `--v3-radius-xl`, `--v3-border`, `--v3-surface`, `--v3-shadow-pop`. Imports `motion/react`. |
| `useToast` | `src/components/primitives/toast.tsx:242` | `useToast(): { toast(title: string, opts?: { body?: string; tone?: "info" \| "success" \| "warn" \| "error"; duration?: number; action?: { href: string; label: string; external?: boolean } }): void }` (types at 15-43). `ToastRoot` (54) is already mounted by the /app layout. Errors are sticky; at most four stacked. Tone eyebrow labels are hard-coded: "Done", "Heads up", "Something broke", "FYI". |
| `ToastBridge` | `src/components/primitives/toast.tsx:262` | Listens for the `tasks:toast` CustomEvent. |
| `Hint` | `src/components/primitives/hint.tsx:27` | `Hint({ children, align = "center", text })`; hover and focus description wired with `aria-describedby`. |
| `hasOpenLayer` | `src/components/primitives/open-layer.ts` | `hasOpenLayer(container?)`. |
| `ShellIcon` | `src/components/shell/shell-icons.tsx:32` | Icon set, names in 2.1. |
| `LongWaitStatus` | `src/components/system/long-wait-status.tsx:29` | `LongWaitStatus({ line }: { line: string })`. |
| `ArrivalSettle` | `src/components/system/arrival-settle.tsx:136` | `ArrivalSettle()`, rendered first in `loading.tsx` (`src/app/app/wedding/guests/loading.tsx:12`). |
| `SuiteLoading` | `src/components/app/suite-loading.tsx` | Product-neutral `<main id="app-main-content" aria-busy="true">` with `LongWaitStatus line="Opening Signal Studio"`. |
| `.thin-scroll` | `src/app/globals.css:904-922` | Global class for the page scroll container. |
| `isDemoMode`, `isReviewMode`, `isProductionMode`, `getAccessMode` | `src/lib/access-mode.ts` | Section 6. |

Present in `src/components/primitives/` but not read: `context-actions.tsx`, `anchored-layer.ts`.

### 5.2 Feature-local patterns to copy into the console's own stylesheet

All in `src/components/app/wedding/wedding.module.css` (1318 lines):

| Need | Classes | Lines | Key values |
|---|---|---|---|
| Page frame | `.page`, `.inner` | 5-29 | Section 4.3. |
| Header | `.head`, `.headText`, `.eyebrow`, `.titleRow`, `.title`, `.summary` | from 33 | Markup in `wedding-states.tsx:5-24` (`Frame`). |
| Buttons | `.btn`, `.btnPrimary`, `.dangerBtn` | 129-178 | `min-height: 36px; padding: 0 14px; border-radius: 10px; font-size: 13.5px; font-weight: 550`; primary `background: var(--v3-accent); color: var(--v3-on-accent)`; active `transform: scale(0.98)`; transitions on `var(--v3-ease)`. Also `.ghostBtn`, `.ghostDanger`, `.iconBtn` (32px), `.linkBtn` up to about 262. |
| Notices | `.notice`, `.noticeError`, `.noticeClose` | 264-310 | Inline page notice, tone info or error. |
| Toolbar | `.toolbar`, `.search`, `.filterSelect`, `.segmented` | after 310 | Search, select filters and a segmented control. |
| Empty and no-match | `.empty`, `.noMatch`, `.emptyArt`, `.emptyTitle`, `.emptyBody`, `.emptyActions`, `.emptyHint` | 806-890 | Title 18px/640, body max 520px. |
| Sheet (modal) | `.sheet`, `.sheet::backdrop`, `.sheetBody`, `.sheetHead`, `.sheetFoot` | 892-949 and 1132-1170 | `width: min(560px, calc(100vw - 24px)); max-height: calc(100dvh - 48px); border-radius: var(--v3-radius-xl); box-shadow: var(--v3-shadow-pop)`; backdrop `var(--v3-scrim)`; `sheet-in` 200ms, `animation: none` under reduced motion. |
| Form | `.form`, `.formError`, `.softNote`, `.confirm` | 951-994, 1132-1170 | `display: grid; gap: 18px`; inputs `min-height: 38px; padding: 8px 11px; border: 1px solid var(--v3-control-border); border-radius: 9px; font-size: 14px`; focus `border-color: var(--v3-accent); box-shadow: 0 0 0 3px var(--v3-accent-soft)`; legend 12.5px/600 `var(--v3-text-2)`. |
| Skeleton | `.skelLine`, `.skelBlock`, `.skelRow` | 1286-1318 | Static blocks in `var(--v3-fill)`, no shimmer. |

The native-dialog sheet component to copy (`src/components/app/wedding/guest-dialogs.tsx:60-97`), a local function, not exported:

```tsx
function Sheet({ open, title, lead, onClose, children, busy }: { open: boolean; title: string; lead?: ReactNode; onClose: () => void; children: ReactNode; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (open && !node.open) node.showModal();
    if (!open && node.open) node.close();
  }, [open]);
  return (
    <dialog ref={ref} className={styles.sheet} aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      {open ? ( ...sheetBody with <h2 id={titleId}> and a close button aria-label="Close"... ) : null}
    </dialog>
  );
}
```

Two dialog options therefore exist: the shared `Dialog` primitive (portal, focus trap, pulls in `motion/react`) and the native `<dialog>` sheet (no library, the newer practice on v3 pages). For the console, the native sheet costs less client JavaScript, which matters under 7.2.

Other state components worth copying as shapes:

- Unavailable and empty: `WeddingUnavailable({ kind, projectName })` (`wedding-states.tsx:26-53`): a `Frame`, then `<section className={styles.empty}>` with an `h2`, one paragraph and one primary action.
- Loading: `GuestListSkeleton()` (`wedding-states.tsx:55` on): the settled page's own header with `aria-busy="true" aria-label="Loading the guest list"` and `aria-hidden` skeleton blocks. Rule from `guests/loading.tsx:1-5`: "No shimmer and no invented names; static blocks satisfy reduced motion."
- Error: `src/app/app/wedding/guests/error.tsx` (41 lines) on its own stylesheet `wedding-error.module.css`, "so the client bundle does not carry the whole guest list's class map twice" (a measured reduction, see 7.2).
- Optimistic change with rollback (`guest-list.tsx`, `change()`): show the change, save, on `!result.ok` restore and set `{ tone: "error", text: result.message }`, on success `startRefresh(() => router.refresh())`. Server actions return a result object (`WeddingGuestResult<unknown>` with `ok` and `message`) from `src/server/actions/wedding-guests`. In the sample: `setNotice({ tone: "info", text: "This is a sample guest list. Changes show here but aren't saved." })` and no save.

---

## 6. Review mode and fixture rendering without a database

### 6.1 Modes: `src/lib/access-mode.ts` and `DEMO_MODE.md`

- Four modes: production, development, demo, review. Exports `getAccessMode()`, `isDemoMode()` (true for demo and review), `isReviewMode()`, `isProductionMode()`, `authGateEnforced()`, `showDevBanner()`, `clerkPublishableKey()`, `accessModeLabel()`.
- Enable with both `SIGNAL_ACCESS_MODE` and `NEXT_PUBLIC_SIGNAL_ACCESS_MODE` set to `demo` or `review` (`DEMO_MODE.md`).
- A production deployment (`NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV === "production"`, or unset under `NODE_ENV=production`) can never be demo or review (52-59, 71-78).
- Safety invariant (23-27, and `DEMO_MODE.md`): demo and review never query the real database.

In demo mode: the /app layout skips Clerk (`layout.tsx:157`), the proxy lets `/app/*` through (`src/proxy.ts:201, 280`), `requireAppAccessTasks` returns early (`app-access.ts:39`), `AccountMenu` shows "Demo operator", and the dev banner pill is shown.

### 6.2 How pages render from fixtures

Pattern A, branch in the server page on `isDemoMode()`:

- `src/app/redeem/[code]/page.tsx`: `const result = isDemoMode() ? reviewResult(code) : await redeemCompCodeAction(code);` with fixture codes REVIEW-SUCCESS, REVIEW-EXPIRED, REVIEW-USED chosen by the URL.
- `src/app/app/wedding/guests/page.tsx:43`: `const sample = isDemoMode();` passed to the client component, which then keeps changes on screen only.
- `src/app/app/files/page.tsx`: `sample={isDemoMode()}`.
- Settings: `SettingsApp readOnly` from synthetic data with a "Review preview, settings are read-only." pill.

Pattern B, concept routes that exist only in demo and review:

- `src/app/app/concepts/page.tsx:24` and `src/app/app/concepts/[view]/[n]/page.tsx:13`: `if (!isDemoMode()) notFound();`
- `next.config.ts:325-334` aliases `@/components/concepts/registry` to `registry.production.ts` (empty) when `VERCEL_ENV === "production"` or (production `NODE_ENV` with no `VERCEL_ENV`), so concept chunks are not emitted or counted against the client JS budget.
- `scripts/design/concepts-boundary.test.mjs` pins the alias and the `if (!isDemoMode()) notFound();` literal in both concept pages.
- `src/app/lab/*` gates with `if (process.env.NODE_ENV === "production") notFound();`.

The console is a real product route, not a concept, so pattern A applies.

### 6.3 The console's own fixture and switch (already in the checkout)

`src/lib/venue-console/flags.ts`:

```ts
export const VENUE_CONSOLE_ENV_KEY = "VENUE_CONSOLE_ENABLED";                         // 21
export type VenueConsoleGate = Readonly<{ entryVisible: boolean; writesAllowed: boolean }>; // 28-33
export function isVenueConsoleEnabled(env = process.env): boolean                    // 35-39, default: env.NODE_ENV !== "production"
export function resolveVenueConsoleGate(env = process.env): VenueConsoleGate         // 46-51
export function canVenueConsoleIssue(env = process.env): boolean                     // 58-67
```

`entryVisible` is documented as "Show the way in, and render the console." `canVenueConsoleIssue` needs `writesAllowed`, `VENUE_ISSUANCE_ENABLED === "true"` and `VENUE_ISSUANCE_ENVIRONMENT` of `internal_test` or `production`; when it is false "the console says so plainly instead of failing on submit" (53-57). Redemption must never read this switch; `flags.test.ts` pins that.

`src/lib/venue-console/review-fixture.ts`:

- `REVIEW_NOW = "2027-04-14T10:40:00+01:00"` (26).
- `type VenueConsoleView` (33): `{ now, venue: { name, slug, standing, since, allowance }, viewer: { name, initials, role }, issuingAvailable, emailAvailable, plans, usage, totals, staff, invitations, events }`. Also `VenueConsoleStaff` (28), `VenueConsoleEvent` (31).
- `REVIEW_STATES = ["resting", "first-run", "payment-due", "cancelled", "issuing-unavailable", "email-unavailable", "viewer", "owner"]` (138), `type ReviewState` (141).
- `reviewVenueConsole(state: ReviewState = "resting"): VenueConsoleView` (152).
- `reviewPlanHandover(planId: string): { code: string; link: string } | null` (184).
- Header comment: every console screen renders from this in demo and review mode without a database, a session or a sign-in. The venue is invented (Glenmara House) because the repository is public.

`src/lib/venue-console/model.ts` supplies the pure rules the UI needs: `venueRoleCan(role, action)`, `VENUE_PLAN_STATES` (`ready, sent, send_failed, redeemed, withdrawn`), `deriveVenuePlanState`, `canWithdrawPlan`, `RESEND_COOLDOWN_MS`, `resendAvailableAtMs`, `MAX_PLANS_PER_REQUEST = 25`, `PLAN_LABEL_MAX = 80`, `normalisePlanLabel`, `VenuePlanView`, `toVenuePlanView`, `shownAllowance`, `VENUE_STANDINGS`, `wouldLeaveNoOwner`, `behaviourTotal`, `venueRate`, `WITHHOLD_BEHAVIOUR_UNDER = 3`, `WITHHOLD_RATE_UNDER = 5`. The viewer role holds only `totals.view`.

These three files run as `pnpm test:venue-console` (`package.json:80`), which is a stage of `pnpm test` (`scripts/app-test-stages.json:340-343`).

### 6.4 How to select a review state

Nothing in the checkout selects a `ReviewState` from a request yet. The existing precedents are a path parameter (redeem) and, in the browser fixture harness, `?state=<name>` (`experience/home-overview/harness.mjs:105`). A `searchParams` key read only inside the `isDemoMode()` branch and validated against `REVIEW_STATES` fits both. This is a recommendation, not an existing convention for product routes.

---

## 7. The checks UI work must pass

Nothing was run for this map; the checkout is read-only and a test run was in progress. Commands are from `package.json`, `AGENTS.md`, `.github/workflows/verify.yml` and `.github/workflows/design-quality.yml`.

### 7.1 `pnpm first-contact:language` (`scripts/check-first-contact-language.mjs`)

- Scans `src/**/*.tsx` only, excluding `EXCLUDE = /(\.test\.|\.spec\.|[/\\]showcase[/\\]|\.d\.ts$|[/\\]__)/` (44). Copy held in `.ts` files, such as `review-fixture.ts`, is not scanned.
- Strips comments; candidates are JSX text, quoted strings and static template segments that read as prose. `className` values are dropped. Identifiers and types are out of scope.
- Forbidden discipline terms (24-29): backlog, sprint, kanban, epic, swimlane, standup, stand-up, velocity, burndown, burn-down, story point, scrum, retrospective, triage, wip, work in progress, throughput, cycle time, lead time, iteration, blocker, blocked by.
- Forbidden technical terms (33-37): payload, endpoint, webhook, boolean, null, undefined, schema, query string, config, deprecated, serialize, mutation, idempotent, 4xx, 5xx, stack trace, nan.
- Word-boundary match. A sentence containing a refusal word (no, not, never, without, ...) is exempt (`REFUSAL`, 131).
- `BASELINE` (87-118) is a ratchet in both directions: a new occurrence fails (192) and a baselined occurrence that disappears also fails until the list is updated (193).
- Runs inside `pnpm test` (`scripts/app-test-stages.json:107`).
- `docs/FIRST_CONTACT_TEST.md` adds a human half (an eight-step walk with a newcomer); no walk has been run (line 117). It also notes the script cannot see copy assembled at runtime by server modules.

### 7.2 `pnpm perf:budgets` (`scripts/check-performance-budgets.mjs`, `contracts/venue-surface-performance-budgets.v1.json`)

- Needs a production build (`.next/build-manifest.json`). In CI it runs after `pnpm build` (`verify.yml:93, 108-111`).
- Measures gzip of: `shared_runtime` (budget 170, ceiling 247 KB; contract 12-13), `total_client_js` (budget 936, ceiling 1198; contract 24-25), `largest_chunk` (budget 63, ceiling 63.1; contract 36-37), `repo_images` (200; currently an empty population).
- `total_client_js` sums every `.js` file under `.next/static/chunks` (`check-performance-budgets.mjs:288`), eager or lazy, so code splitting relocates bytes and does not reduce the number.
- Headroom: the last recorded measurements are 1196.6 KiB (Linux CI) and 1196.9 KiB (Windows) across 126 chunks against the 1198 ceiling, "1.1-1.4 KiB measured platform margin" (contract line 32). Any new client component code for the console will breach it.
- "A raise requires a recorded founder or delegated programme decision with its reason and scope; it is never an unrecorded edit." (contract line 8). Exit 2 on a ceiling breach, 3 when nothing was measured.
- Per-route first-load JS is declared unmeasured (contract 89-92).
- What reduces the number in practice: server components (no client JS), not importing a big CSS-module class map into more than one client entry (the wedding error boundary's own stylesheet, a measured saving recorded in contract line 32), not pulling server-side models into client files.

### 7.3 The token check (`scripts/check-v3-tokens.mjs`)

- Default mode compiles `src/app/globals.css` through `@tailwindcss/postcss` with `NODE_ENV=production`; it is a stage of `pnpm test` (`scripts/app-test-stages.json:388-391`).
- `--built [dir]` reads the CSS under `.next/static` (39-40, 74-78) and is part of `pnpm build`: `"build": "next build && node scripts/check-v3-tokens.mjs --built"` (`package.json:9`).
- Fails when (1) a token defined in `src/ds/v3.css` is missing from the output (106-110), (2) the light, dark or in-app light block is missing (122), or (3) any `var(--v3-*)` used in the output or in any non-test `.css`, `.tsx` or `.ts` under `src/` names a token defined nowhere (125-144).
- So a typo such as `var(--v3-surfce)` in a console stylesheet fails the test and the build.

### 7.4 Other static gates in `pnpm test` that touch UI work

| Check | File | What it means for the console |
|---|---|---|
| Tap-target scale | `scripts/check-tap-target-scale.mjs:57-58` (stage at `app-test-stages.json:95`) | No `min-h|min-w|max-h|max-w|size|h|w` utilities with `-11` anywhere in product code: on this scale `--spacing-11` is 80px. Write `h-[44px]`, or use CSS with `var(--v3-tap)`. |
| Route manifest | `scripts/check-route-manifest.mjs` (stage 83) | One-directional: removing a listed route fails; adding a route is not an error. |
| Module boundaries | `scripts/check-module-boundaries.mjs` (stage 69) | `src/modules/<m>` may only be imported by its own route segment; module pages must contain a literal `requireAppAccessTasks()` call. A console under `src/components/app/venue` and `src/app/app/<segment>` must not import from `src/modules/*`. |
| App gate parity | `src/server/app-gate-parity.test.mjs` | No file under /app may call or import the allowlist-only `requireAppAccess()`. |
| Suite navigation contract | `src/server/suite-navigation-contract.test.mjs:455-472` | Skip link and landmark pins (1.3). |
| Shell nav and sidebar icons | 2.4 | Pinned lists and the fifteen-icon set. |
| Concepts boundary | `scripts/design/concepts-boundary.test.mjs` (stage 5) | Only relevant if a concept route is added. |
| Venue never a collaborator | `src/server/venue-never-a-collaborator.test.ts` (stage 150) | Not read for this map; it is a venue-specific contract and belongs to another area. |
| Frame headers | `scripts/check-frame-headers.mjs` | Static check on `next.config.ts` headers; no action for a new /app route. |

`pnpm lint` is `eslint` (next core-web-vitals plus typescript; "New module code starts lint-clean"). `pnpm typecheck` is `tsc --noEmit --incremental false`; `tsconfig.json` maps `@/*` to `./src/*` and excludes `scripts` and `experience/output`.

### 7.5 The experience registry (a required status on every PR)

`.github/workflows/design-quality.yml` runs on every pull request and runs `pnpm experience:self-test`, `pnpm experience:validate`, `pnpm experience:fixtures`, then the browser matrix `pnpm experience:test` and several `test:*:browser` suites.

`scripts/experience/validate.mjs`:

- `discoverRoutes` (233-278) walks `src/app` and treats every `page`, `loading`, `error` and `not-found` file (`SPECIAL_FILES`, 21-26) as an experience.
- Ids: `tasks.page.<slug>` for a page, `tasks.state.<slug>-loading` / `-error` for the others, where the slug joins route segments with `-`, and dynamic segments become `by-<name>` (206-221, 243-246). Example already registered: `tasks.page.app-tools`, `tasks.state.app-tools-loading`, `tasks.state.app-wedding-guests-error` (`experience/registry.json:4163, 4258, 4698`).
- `compareRouteCoverage` (336-358): "discovered experience is not registered" fails the run (344), as does an obsolete registered route.
- Each entry carries `materialityHash`, the first 16 hex characters of the sha256 of the LF-normalised source (136-147). A changed file without a refreshed hash fails: "changed materiality hash requires an explicit reviewed hash refresh" (328-334).

So a new `src/app/app/<segment>/page.tsx`, `loading.tsx` and `error.tsx` each need an entry in `experience/registry.json`, and each later edit to those files needs its hash refreshed. Template (from `experience/registry.json:4163-4204`, the `/app/tools` page):

```json
{
  "id": "tasks.page.app-tools", "product": "tasks", "surfaceType": "page", "route": "/app/tools",
  "source": "tasks/src/app/app/tools/page.tsx", "parentJourney": "signed-in-work",
  "archetype": "dashboard-or-command-centre",
  "primaryJob": "...", "primaryAction": "...",
  "roles": ["owner", "member"],
  "requiredStates": ["default", "populated", "loading", "keyboard-only", "reduced-motion"],
  "requiredBreakpoints": ["mobile", "tablet", "desktop", "wide"],
  "componentDependencies": [], "patternDependencies": [],
  "reviewTier": "core", "designOwner": "product-taste-design-integrity",
  "engineeringOwner": "engineering-systems-architecture",
  "implementationStatus": "preview", "auditStatus": "registered", "auditScore": null,
  "openFindingIds": [], "automatedTestCoverage": "none", "screenshotCoverage": "none",
  "accessibilityCoverage": "none", "fixtureCoverage": "none", "lastReviewedAt": "2026-09-25",
  "approvedBaselineReference": null, "intentionalExceptions": [], "materialityHash": "f5fcafc6bcf8b073"
}
```

Allowed values are enumerated in `validate.mjs:37-108` (surface types, archetypes such as `list-and-data-table` and `settings-and-administration`, states, `reviewTier` of critical, core or supporting, `implementationStatus` of live, preview, legacy or planned).

`scripts/experience/critical-fixtures.mjs:361, 440-441`: only entries with `reviewTier: "critical"` must have a mapping in `experience/critical-fixtures.json`. A `core` or `supporting` entry needs none.

### 7.6 Rendered-browser checks

Two kinds exist.

1. The built-app matrix: `pnpm experience:test` = `playwright test --config experience/playwright.config.ts && node scripts/experience/attest-playwright.mjs --verify-receipts` (`package.json:24`). `experience/playwright.config.ts` builds and starts the app (`next build && next start`, 61-62) with `SIGNAL_ACCESS_MODE` and `NEXT_PUBLIC_SIGNAL_ACCESS_MODE` from `experience/browser-contract.json` (`accessMode: "demo"`, `deploymentEnvironment: "preview"`, locale `en-GB`, timezone `Europe/London`, light scheme, reduced motion). Projects: mobile 390x844, tablet 768x1024, desktop 1280x900, wide 1440x960. Specs live in `experience/tests/critical-experiences.spec.ts`. The env block (67-79) sets no `VENUE_CONSOLE_ENABLED`.

2. Bundled fixture runners, no server and no database: for example `pnpm test:home-overview:browser` = `node experience/home-overview/home.mjs` (`package.json:96`), `test:files-analytics:browser`, `test:project-console:browser`, `test:sidebar-fixture:browser`. `experience/home-overview/harness.mjs` exports:
   - `root`, `VIEWPORTS` (wide 1920x1080, desk 1440x900, tablet 768x1024, phone 390x844) (20-25),
   - `BANNED = /\b(sprint|epic|backlog|stakeholder|kanban|burndown|velocity|workflow|dashboard|deliverable|okr|swimlane|ledger|milestone|roadmap|overdue)\b|!|—/i` (28),
   - `captureArgs(defaultDir)` (35), `bundleFixture(entry, stubs)` (41; esbuild, `@` alias to `src`, `.module.css` as local CSS, `process.env.NODE_ENV` production), `createRunner({ js, css, origin, title, capture, outDir })` (71) with `run.launch`, `run.open({ viewport, theme, state, query, reducedMotion, timezoneId })` (80, loads `/?state=<state>&theme=<theme>`), `run.noSidewaysScroll`, `run.axe` (122), `run.shot`, and `text(value)` (145).
   - A runner bundles a `fixture.tsx` with the real components and styles, stubs only server seams (`next/navigation`, `next/link`, analytics), then checks headings, links, the banned list, sideways scroll and axe at four sizes in dark and light (`experience/home-overview/home.mjs:1-60`).

   These runners are not wired into `pnpm test` or the two workflows that were read, except the ones `design-quality.yml` names. They are the practised way to produce rendered evidence for one surface and to capture screenshots (`--capture [dir]`).

Also present: `pnpm check:contrast` (`scripts/check-contrast.mjs`), a WCAG 1.4.3 gate that computes ratios itself against a live page. It is not in `app-test-stages.json` or either workflow that was read; how it is invoked for a new surface was not read.

The workspace contract adds: UI work requires a rendered browser check from the real source after the final code state, with no framework overlay and no unexplained console errors.

### 7.7 CI summary

`verify.yml` (required status "typecheck · test"): `pnpm db:contract`, migration rehearsal, `pnpm lint`, `pnpm typecheck`, `pnpm test` (with a pinned Studio checkout), venue rehearsal, browser suites for Timeline and Ping, `pnpm build`, journey coverage, `pnpm perf:budgets:self-test`, `pnpm perf:budgets`. `design-quality.yml`: section 7.5 and 7.6.

---

## 8. Copy rules for interface strings

Sources read: `docs/brand.md` (142 lines, titled "Tasks · brand kit"), `docs/FIRST_CONTACT_TEST.md`, the check scripts, and strings in shipped pages. Not read: `node_modules/signal-ds/docs/06-voice.md` and Studio's `BRAND.md`, which the workspace contract names as the banned-language source.

From `docs/brand.md`:

- Voice (7): "Dry. Observational. Occasionally funny in the way a clean sentence is funny". Never (9): thrilled, excited, launching today, huge, amazing, game-changer, revolutionize, disrupt, committed to your privacy, paramount, industry-leading, and the rocket and party emoji.
- "No emoji anywhere." (117). "No metric tile that doesn't earn its pixels." (115).
- Type sizes 11/12/13/13.5/14/15/20/24/40 px, no 16px body (39). Tracking `-0.02em` display, `-0.01em` h2/h3, `0.12em` uppercase eyebrows (41). Leading tokens (46-51): `--x-lead-flush` 1 for single-line chips, buttons, table cells; `--x-lead-tight` 1.2 for headings; `--x-lead-ui` 1.35 for interface text over one or two lines; `--x-lead-read` 1.55 for paragraphs and empty-state body.
- 36px row height (108). Motion is gated off under `prefers-reduced-motion: reduce` (104).

A conflict to name rather than resolve silently: `docs/brand.md:7` says "Em-dashes welcome", while the rendered Home and Overview checks ban the em dash and the exclamation mark in on-screen text (`experience/home-overview/harness.mjs:28`), and the workspace contract says no exclamation marks. The machine-checked rule is the stricter and newer one. For console strings: no em dashes, no exclamation marks.

Vocabulary: the two machine lists in 7.1, plus the Home harness list (sprint, epic, backlog, stakeholder, kanban, burndown, velocity, workflow, dashboard, deliverable, okr, swimlane, ledger, milestone, roadmap, overdue). "dashboard" and "ledger" are the two a venue console is most likely to reach for. The harness list is enforced only on fixtures that use that harness.

Conventions visible in shipped strings:

- Sentence case everywhere, including buttons and headings ("Try again", "See projects", "No project open").
- Page titles: `"<Page> · Signal Studio"` (`tools/page.tsx:8`, `guests/page.tsx:15`).
- Typographic apostrophes (`&rsquo;` or the character itself): "The guest list didn&rsquo;t load".
- Error shape (`guests/error.tsx:30-36`): a heading that says what did not load, one sentence that says what is safe and what to do ("Nothing was changed and every guest is still on the list. Try again in a moment."), `Reference {error.digest}` when present, a primary "Try again" and one secondary link.
- Empty shape (`wedding-states.tsx:29-36`): what is missing, one sentence on why and how to proceed, one primary action.
- Loading: an sr-only status line or `aria-label` that names the thing ("Loading apps and tools", "Loading the guest list", "Opening Home").
- Sample notice: "This is a sample guest list. Changes show here but aren't saved." Settings in review: "Review preview, settings are read-only."
- Toast tone labels are fixed ("Done", "Heads up", "Something broke", "FYI"), so a toast title should read well after them.

Console-specific constraints from ADR-009: section 4 lists what a venue may and may never see; section 5 (ADR line 126) says the interface must not tell a coordinator that adding the wedding date makes the plan last until three months after the day, because the manifest fixes the term at 548 days and that change is not approved.

---

## 9. Next.js 16 specifics for a new route segment

Read from `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/` and checked against repo usage.

- `params` and `searchParams` are Promises. `page.md:36-71`: "Since the `params` prop is a promise, you must use `async/await` or React's `use`". `searchParams` is a plain object, not `URLSearchParams`, and using it opts the page into dynamic rendering (`page.md:119-121`). Repo practice: `searchParams?: Promise<Record<string, string | string[] | undefined>>` then `const params = await searchParams ?? {};` (`guests/page.tsx:23-27`).
- Typed helpers `PageProps<'/route'>` and `LayoutProps<'/route'>` are global and generated by `next dev`, `next build` or `next typegen` (`page.md:123-138`, `layout.md:91-110`). The pages read in this repo type props inline instead.
- `error.tsx` must be a Client Component and receives `error` and `retry`; `retry` became stable in 16.3.0 (`error.md:21, 117-121, 331`). `reset` still exists: "In most cases, you should use `retry()` instead" (`error.md:155-157`). Repo practice accepts both as optional and calls `(retry ?? reset)?.()` (`src/app/app/analytics/error.tsx:13-21, 47`; `guests/error.tsx:12-20, 34`; `automations/error.tsx:12-20, 31`).
- `error.tsx` wraps `loading`, `not-found`, `page` and nested layouts, but not the `layout` or `template` of its own segment (`error.md:96`).
- `loading.tsx` is a Server Component by default, takes no parameters, and wraps `page` and children in Suspense; it does not wrap the `layout`, `template` or `error` of its own segment (`loading.md:32, 38, 86`).
- A layout that reads uncached or request-time data blocks navigation and the `loading` fallback is not shown for it (`loading.md:88-93`, `layout.md` "Interaction with loading.js"). Keep data reads in `page.tsx`, or wrap them in their own Suspense. Do not add a data-reading `layout.tsx` to the venue segment.
- Layouts do not re-render on navigation and cannot read `searchParams` or the pathname (`layout.md:178-180` "Query params", `layout.md:238-240` "Pathname"; the loading interaction is at `layout.md:316-327`). `src/components/app/tasks-runtime-mount.tsx` documents the same limit in this repo.
- Streaming and status codes: once a Suspense fallback such as `loading.tsx` renders, the status is 200 and cannot change; a streamed not-found carries a `noindex` meta instead. "Place `notFound()` before those boundaries and before any `await` that may suspend" (`loading.md:101-118`). With a `loading.tsx` in the segment, a flag-off `notFound()` in the page will be a 200 with the not-found UI, not a 404 status.
- `middleware` is deprecated and renamed `proxy` (`middleware.md:11`; `proxy.md:11`). The file is `src/proxy.ts` and must export one function, default or named `proxy`.
- Route segment config: the documented options are `dynamicParams`, `runtime` (`edge` deprecated), `preferredRegion`, `maxDuration`. `dynamic`, `revalidate` and `fetchCache` are removed only when Cache Components is enabled (`02-route-segment-config/index.md:8-19`). `next.config.ts` has no `cacheComponents` key, and pages here use `export const dynamic = "force-dynamic";` (`tools/page.tsx:7`, `guests/page.tsx:14`, `automations/page.tsx:4`), which the previous-model guide still documents (`02-guides/caching-without-cache-components.md:87-97`).
- Parallel routes: an unmatched slot renders `default.js` on a hard navigation, or 404 without one (`parallel-routes.md:76-101`; `default.md`). The `@overlay` slot here has `default.tsx` and a catch-all, so a new /app route needs nothing in `@overlay`.
- Server versus client: pages and layouts are Server Components by default; add `"use client"` to specific interactive components rather than large parts of the UI to keep bundles small; import `server-only` in server-only modules (`01-getting-started/05-server-and-client-components.md`, "Reducing JS bundle size" at 186-188 and "Preventing environment poisoning" at 528-604).
- `next.config.ts` notes: `devIndicators: false`; `experimental.turbopackFileSystemCacheForBuild: false`; `optimizePackageImports: ["@clerk/nextjs", "motion"]`.

Not read: `forbidden.md`, `unauthorized.md`, `not-found.md`, `template.md`, `route-groups.md`, `instant.md`, `prefetch.md`.

---

## 10. Step list: mounting the venue console in this area

The route path is not fixed by any source read here. `<segment>` below stands for it (for example `venue`).

1. Create `src/app/app/<segment>/page.tsx` as an async Server Component:
   - `export const dynamic = "force-dynamic";` and `export const metadata = { title: "<Name> · Signal Studio" };`
   - first line `await requireAppAccessTasks();`
   - then the console switch: `if (!resolveVenueConsoleGate().entryVisible) notFound();`
   - props `{ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }`, awaited.
2. Branch on `isDemoMode()` before any database import is reached: in demo and review build the view with `reviewVenueConsole(state)` (state validated against `REVIEW_STATES`, default `"resting"`); otherwise call the real loader (owned by the data area). Pass `sample={isDemoMode()}` to client components so writes stay on screen in review, as the guest list does.
3. Put components in a new `src/components/app/venue/` folder with one CSS Module that uses only `--v3-*` tokens. Keep the page a Server Component and make only the interactive parts client components (forms, sheets, row actions). Avoid `motion/react` and the shared `Dialog` unless needed; prefer the native `<dialog>` sheet.
4. Root element of page, loading and error: `<main id="app-main-content" tabIndex={-1} className={`${styles.page} thin-scroll`}>` with `.page { flex: 1; min-height: 0; overflow: auto; background: var(--v3-canvas); color: var(--v3-text); }` and an `.inner` wrapper.
5. Add `src/app/app/<segment>/loading.tsx` (server component; the settled page's own header plus static skeleton blocks, `aria-busy="true"`, a status line; optionally `<ArrivalSettle />` first) and `src/app/app/<segment>/error.tsx` (`"use client"`, props `{ error, retry, reset }` with both callbacks optional, `(retry ?? reset)?.()`, `role="alert"`, `Reference {error.digest}`, its own small stylesheet).
6. Do not add a `layout.tsx` that reads data, and do not branch `src/app/app/layout.tsx`.
7. Navigation: add a destination that owns the venue prefix to `src/components/shell/shell-nav.ts`, in a new exported list merged into `ALL` (the `WEDDING_DESTINATIONS` pattern), so the breadcrumb and active state work. Reuse an existing `ShellIcon` name. If a sidebar row is wanted, render it conditionally in `app-sidebar.tsx` from a prop computed on the server in `ConversationShellSidebar` (visible only when `entryVisible` and the viewer belongs to a venue; in demo, a fixed answer). Update `shell-nav.test.ts` for anything it pins.
8. Decide what the top bar's create button does on venue paths (`createKindForPath` returns "task" today). Any change goes through `src/lib/shell-create.ts` and its pins in `shell-nav.test.ts`.
9. Register the three new files in `experience/registry.json` with ids `tasks.page.app-<segment>`, `tasks.state.app-<segment>-loading`, `tasks.state.app-<segment>-error`, correct `source`, and `materialityHash` values; refresh the hashes after every later edit to those files.
10. Write strings to section 8: sentence case, no exclamation marks or em dashes, none of the listed terms, typographic apostrophes, and nothing that promises the three-months-after-the-day term.
11. Add a bundled fixture runner under `experience/` modelled on `experience/home-overview/` that renders every `ReviewState` at phone 390, tablet 768, desk 1440 and wide 1920 in dark and light, with the banned-word check, sideways-scroll check and axe, and `--capture` for screenshots.
12. Run, in a checkout where running is permitted: `corepack pnpm typecheck`, `corepack pnpm lint`, `corepack pnpm test` (covers `test:venue-console`, shell-nav, first-contact language, tap targets, token check, contracts), `corepack pnpm build` (built-token check), `corepack pnpm perf:budgets`, `corepack pnpm experience:validate`, and the fixture runner. Then check the real route in a browser in review mode.

---

## 11. Risks

1. Client JS budget. About 1.1 to 1.4 KiB of headroom under the 1198 ceiling. A console with client forms, sheets and row actions will breach `perf:budgets`; a raise needs a recorded founder or delegated programme decision.
2. Access gate. In production mode `/app` admits only allowlisted emails or holders of a `workspace_members` row. A venue staff member with neither is redirected to `/waitlist` before the console renders. Fixing that touches the gate and its parity tests and is an access decision.
3. Flag default under production builds. `isVenueConsoleEnabled` defaults to off when `NODE_ENV === "production"`. `next build && next start` (the Playwright matrix) and hosted preview builds run with production `NODE_ENV`, so a route gated on the flag will be not-found there unless `VENUE_CONSOLE_ENABLED` is set in that environment. `experience/playwright.config.ts` does not set it.
4. Inherited boundaries. Without its own `loading.tsx` and `error.tsx` the console shows the Tasks wordmark loader and "Back to board" error.
5. Missing landmark. Without its own `<main id="app-main-content">` the skip link has no target; the shell will not supply one.
6. Registry drift. Any new or edited `page`, `loading` or `error` file fails `experience:validate` in the required Design quality workflow until `experience/registry.json` is updated.
7. Pinned shell lists. Adding a row to a pinned destination list, or a new sidebar icon, fails `shell-nav.test.ts` or `sidebar-icons-contract.test.mjs`.
8. Wrong create button. The top bar will offer "New task" on venue pages unless `createKindForPath` is changed.
9. Token typos fail the build. Any `var(--v3-*)` naming an undefined token fails both `pnpm test` and `pnpm build`.
10. Copy outside `.tsx` is unscanned. Strings in `review-fixture.ts` or other `.ts` files bypass `first-contact:language`; they still need a manual read.
11. Review data leaking into production paths. The demo branch must not import database modules, and the real branch must not fall back to the fixture; `access-mode.ts` guarantees production cannot be demo, but a page-level mistake in the branch order could still read the wrong source.
12. Release gate. ADR-009 forbids production reachability until its listed conditions are met; the flag default supports that, but a sidebar row or palette entry must also be hidden when `entryVisible` is false.

---

## 12. Not read, or not decided

- The console's URL path and where its entry sits (sidebar row, account menu, Apps and tools). No source read here fixes either.
- `node_modules/signal-ds/docs/06-voice.md` and Studio `BRAND.md` (the banned-language source named by the workspace contract).
- `experience/QUALITY_COUNCIL_EVIDENCE.md` and how the 9.5 gate applies to a new surface.
- `scripts/experience/critical-fixtures.mjs` beyond the critical-tier rule, `scripts/experience/review-materiality.mjs` beyond its usage line, and whether a script writes registry entries and hashes for new routes or they are edited by hand.
- `scripts/check-contrast.mjs` invocation for a new surface, and `scripts/check-ambient-workspace-ratchet.mjs` beyond its header.
- `src/components/primitives/context-actions.tsx`, `anchored-layer.ts`; `src/components/settings/section.tsx`, `save-ribbon.tsx`, `settings-ui.tsx`; `src/components/shell/launcher/launcher-panel.tsx` and `launcher.module.css`; `sidebar-icon.tsx`.
- `src/lib/review-suite-fixture` beyond the `reviewToday` field used by the guest list.
- `src/server/venue-never-a-collaborator.test.ts`.
- Next docs `forbidden.md`, `unauthorized.md`, `not-found.md`, `template.md`, and whether `authInterrupts` is enabled.
- Whether `VENUE_CONSOLE_ENABLED` is set in any hosted preview environment.
