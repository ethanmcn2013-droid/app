"use client";

/**
 * Signal Studio v3 app shell: one persistent sidebar + top bar for every
 * signed-in page. Replaces the per-product studio bar, icon rail, bottom tab bar and the
 * Tasks floor's own spine and dock (redesign sprint, 24 Sep 2026).
 *
 * Chrome-free routes (/s/*, the Timeline owner preview) still render bare.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavigationWaitProvider, useWaitingRouter } from "@/lib/connection/navigation-wait";
import { isBareChromePath } from "@/lib/bare-artifact-path";
import { APP_FRAME_ID } from "@/lib/document-paper";
import {
  STUDIO_CREATE_EVENT,
  STUDIO_PALETTE_EVENT,
} from "@/components/studio-bar/studio-chrome-context";
import { AccountMenu } from "./account-menu";
import { SidebarIcon } from "./sidebar-icon";
import {
  CREATE_AUTOMATION_PAGE,
  CREATE_AUTOMATION_READY_ATTRIBUTE,
  CREATE_LABEL,
  CREATE_PROJECT_PAGE,
  CREATE_PROJECT_READY_ATTRIBUTE,
  CREATE_TASK_PAGE,
  createKindForPath,
  SHELL_CREATE_ATTRIBUTE,
  SHELL_CREATE_AUTOMATION_EVENT,
  SHELL_CREATE_PROJECT_EVENT,
} from "@/lib/shell-create";
import {
  applyThemeChoice,
  readThemeChoice,
  subscribeThemeChoice,
  type ThemeChoice,
} from "@/lib/theme-mode";
import { updateUserPreferencesAction } from "@/server/actions/preferences";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { useGroundMenu, useShownPathname, useToolsHere } from "@/components/app/wedding/tools/shown-page";
import { OPEN_FROM } from "@wedding-tools/host/widths.mjs";
import { ShellIcon } from "./shell-icons";
import { crumbsForPath } from "./shell-nav";
import { pointerRests } from "./pointer-rests";
import { ConnectionLine, TopbarLockup } from "@/components/system/connection-status";
import { TOPBAR_SLOT_ATTRIBUTE, isTasksFloorPath } from "./topbar-slots";
import styles from "./shell.module.css";

/**
 * What the shell shares with what is in it. Whether the drawer is open is not
 * part of it: a page whose code is still on its way would hold the change up
 * until it is there, and the drawer has to open before that.
 */
type ShellState = {
  collapsed: boolean;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
};

const ShellContext = createContext<ShellState | null>(null);

export function useShell(): ShellState {
  const value = useContext(ShellContext);
  if (!value) {
    return { collapsed: false, toggleCollapsed: () => {}, setMobileOpen: () => {} };
  }
  return value;
}

const COLLAPSE_KEY = "signal:v3:sidebar-collapsed";
const COLLAPSE_EVENT = "signal:v3:sidebar";

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

function subscribeCollapsed(onChange: () => void) {
  window.addEventListener(COLLAPSE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Below 900px the sidebar is a drawer, and a drawer is always the full
 * sidebar: a rail saved on a wide window must not hide the drawer's labels.
 */
const DRAWER_AT = "(max-width: 899px)";
const DRAWER = windowIs(DRAWER_AT);
/**
 * Guests, Money and Seating need the room an open sidebar takes in a window up
 * to this wide. It is folded there while they are up, and has no button for it.
 */
const TIGHT_AT = `(min-width: 900px) and (max-width: ${OPEN_FROM - 1}px)`;
const TIGHT = windowIs(TIGHT_AT);
const CALM = windowIs("(prefers-reduced-motion: reduce)");
function windowIs(query: string) {
  return {
    read: () => window.matchMedia(query).matches,
    subscribe: (onChange: () => void) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
  };
}

const noSubscribe = () => () => {};

/** ⌘K on a Mac, Ctrl K everywhere else. The server has it from the request, so it is right from the first picture on. */
function useShortcutLabel(mac: boolean): string {
  const onMac = useSyncExternalStore(noSubscribe, () => /Mac|iPhone|iPad/.test(navigator.platform), () => mac);
  return onMac ? "⌘K" : "Ctrl K";
}

/**
 * Only this browser knows that the bar is folded. The server sends it open, so
 * it is folded here before the first picture, by the rule AppShell goes by, and
 * a load doesn't begin with a bar that folds. The parser runs it as soon as the
 * shell's own tag is read; a client navigation never inserts it.
 */
const FOLDED_FIRST = `(function(s){try{var is=function(q){return matchMedia(q).matches},tight=s.hasAttribute("data-tools")&&is("${TIGHT_AT}");if(tight)s.setAttribute("data-tight","");if(tight||!is("${DRAWER_AT}")&&localStorage.getItem("${COLLAPSE_KEY}")==="1")s.setAttribute("data-collapsed","")}catch(e){}})(document.currentScript.parentNode)`;
function FoldedFirst() {
  const client = useSyncExternalStore(noSubscribe, () => true, () => false);
  return client ? null : <script dangerouslySetInnerHTML={{ __html: FOLDED_FIRST }} />;
}

/**
 * Whether this viewer can use Chat. The sidebar is told by the server and
 * marks itself; anything else in the shell reads that mark when it opens, so
 * a Chat link is offered on exactly the condition the Chat row is.
 */
export const CHAT_ENABLED_ATTRIBUTE = "data-chat-enabled";
export function chatEnabled(): boolean {
  return document.querySelector(`[data-shell="v3"] [${CHAT_ENABLED_ATTRIBUTE}]`) !== null;
}

export function openPalette(query = "") {
  window.dispatchEvent(new CustomEvent(STUDIO_PALETTE_EVENT, { detail: { query } }));
}

export function AppShell({
  mac,
  sidebar,
  children,
}: {
  /** What the request says of the machine. */
  mac: boolean;
  sidebar: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const bare = isBareChromePath(pathname);
  // Saved per browser. The server renders it open, and FoldedFirst puts it right before the first picture.
  const savedCollapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);
  const drawer = useSyncExternalStore(DRAWER.subscribe, DRAWER.read, () => false);
  const small = useSyncExternalStore(TIGHT.subscribe, TIGHT.read, () => false);
  const tools = useToolsHere();
  const tight = tools && small;
  const collapsed = (savedCollapsed || tight) && !drawer;
  const calm = useSyncExternalStore(CALM.subscribe, CALM.read, () => false);
  const frame = useRef<HTMLDivElement>(null);
  // It folds and opens in one movement (shell.module.css) when somebody presses
  // for it, or when Guests, Money or Seating comes or goes in a small window.
  // Not in the first picture, and not while the window itself changes.
  const [moving, setMoving] = useState(false);
  const [toolsBefore, setToolsBefore] = useState(tools);
  if (toolsBefore !== tools) {
    setToolsBefore(tools);
    if (small && !savedCollapsed) setMoving(true);
  }
  useEffect(() => {
    if (!moving) return;
    const bar = frame.current?.querySelector(":scope > aside"), there = () => setMoving(false);
    const ended = (event: Event) => { if (event.target === bar && (event as TransitionEvent).propertyName === "width") there(); };
    bar?.addEventListener("transitionend", ended);
    // A window nobody sees doesn't say when.
    const late = window.setTimeout(there, 700);
    return () => { bar?.removeEventListener("transitionend", ended); window.clearTimeout(late); };
  }, [moving, collapsed]);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Navigating closes the mobile drawer (adjusted during render, not in an effect).
  const [drawerPath, setDrawerPath] = useState(pathname);
  if (drawerPath !== pathname) {
    setDrawerPath(pathname);
    setMobileOpen(false);
  }

  // The three have a line of their own on a phone, with the drawer's button in it.
  useGroundMenu(useCallback(() => setMobileOpen(true), []));

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  const toggleCollapsed = useCallback(() => {
    pointerRests();
    setMoving(true);
    try {
      window.localStorage.setItem(COLLAPSE_KEY, readCollapsed() ? "0" : "1");
    } catch {
      /* storage unavailable: the toggle cannot persist */
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  }, []);

  const state = useMemo(
    () => ({ collapsed, toggleCollapsed, setMobileOpen }),
    [collapsed, toggleCollapsed],
  );

  if (bare) return <>{children}</>;

  return (
    <ShellContext.Provider value={state}>
      {/* router.push and router.replace mark a wait here, as sidebar links do. */}
      <NavigationWaitProvider>
        <div
          // The first picture waits for this one to be read whole (the root layout).
          id={APP_FRAME_ID}
          ref={frame}
          className={`${styles.shell} v3-focus`}
          data-shell="v3"
          // Gone for as long as the pointer rests (pointer-rests.ts).
          data-lights=""
          data-moving={moving && !calm ? "" : undefined}
          data-tools={tools ? "" : undefined}
          data-collapsed={collapsed ? "" : undefined}
          data-tight={tight ? "" : undefined}
          data-mobile-open={mobileOpen ? "" : undefined}
          // FoldedFirst may have folded it before React came.
          suppressHydrationWarning
        >
          <FoldedFirst />
          {sidebar}
          <div className={styles.scrim} onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <div className={styles.main} data-work-panel="">
            <Topbar mac={mac} />
            <div className={styles.content} data-shell-content="">
              {children}
            </div>
          </div>
        </div>
      </NavigationWaitProvider>
    </ShellContext.Provider>
  );
}

function useDismiss(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);
  return ref;
}

function Topbar({ mac }: { mac: boolean }) {
  const pathname = useShownPathname();
  const { setMobileOpen } = useShell();
  const to = useWeddingUrl();
  const crumbs = crumbsForPath(pathname);
  const shortcut = useShortcutLabel(mac);
  const tools = useToolsHere();
  // On the Tasks floor the field gives its place to the project's progress
  // and actions; Ctrl K, Ctrl Space and / still open the same palette.
  const tasksFloor = isTasksFloorPath(pathname);

  return (
    <header className={styles.topbar}>
      <button
        type="button"
        className={`${styles.iconButton} ${styles.menuButton}`}
        aria-label="Open navigation"
        onClick={() => setMobileOpen(true)}
      >
        <ShellIcon.menu />
      </button>
      <nav className={styles.crumbs} aria-label="Breadcrumb">
        {crumbs.map((crumb, index) => {
          // A page the app no longer names has only the way home, so that
          // stays a link and is never called the page you are on.
          const last = index === crumbs.length - 1 && crumbs.length > 1;
          return (
            <span key={`${crumb.label}-${index}`} className={styles.crumbItem}>
              {index > 0 ? <span className={styles.crumbSep} aria-hidden="true">/</span> : null}
              {last || !crumb.page ? (
                <span className={last ? styles.crumbCurrent : undefined} aria-current={last ? "page" : undefined}>
                  {crumb.label}
                </span>
              ) : (
                <Link href={to(crumb.page)}>{crumb.label}</Link>
              )}
            </span>
          );
        })}
        {/* The page can name what it is about here, such as the project a
            Tasks view belongs to. Hidden while empty. */}
        <span className={styles.crumbSlot}>
          <span className={styles.crumbSep} aria-hidden="true">/</span>
          <span className={styles.crumbSlotTarget} {...{ [TOPBAR_SLOT_ATTRIBUTE]: "crumb" }} />
        </span>
      </nav>
      <TopbarLockup />
      <ConnectionLine />
      <div className={styles.topActions}>
        {tasksFloor ? null : (
          <button type="button" className={styles.topSearch} onClick={() => openPalette()} aria-label="Search or jump to">
            <ShellIcon.search />
            <span>Search or jump to…</span>
            <kbd className={styles.kbd}>{shortcut}</kbd>
          </button>
        )}
        <div className={styles.pageActions} {...{ [TOPBAR_SLOT_ATTRIBUTE]: "actions" }} />
        {/* A new one for the tools: it is quiet there from the first frame, and doesn't fade from one to the other. */}
        <NewMenu key={tools ? "quiet" : "loud"} />
        <AccountMenu />
      </div>
    </header>
  );
}

/** True when the Tasks runtime (and its add-task dialog) is mounted. */
function createHandlerReady(): boolean {
  return document.documentElement.hasAttribute("data-create-ready");
}

/**
 * The one create button (founder, 6 Oct 2026). Its main half starts what the
 * page you are on is about: an automation on Automations, a project on
 * Projects, otherwise a task. The small half beside it lists everything that
 * can be started, so no create path depends on where you are.
 */
function NewMenu() {
  const [open, setOpen] = useState(false);
  // Read when the menu opens, so Message is offered only where Chat is.
  const [chat, setChat] = useState(false);
  const router = useWaitingRouter();
  const to = useWeddingUrl();
  const pathname = usePathname() ?? "";
  const kind = createKindForPath(pathname);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismiss(open, close);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const newTask = () => {
    setOpen(false);
    if (createHandlerReady()) {
      window.dispatchEvent(new CustomEvent(STUDIO_CREATE_EVENT));
    } else {
      router.push(to(CREATE_TASK_PAGE));
    }
  };

  const newProject = () => {
    setOpen(false);
    if (document.documentElement.hasAttribute(CREATE_PROJECT_READY_ATTRIBUTE)) {
      window.dispatchEvent(new CustomEvent(SHELL_CREATE_PROJECT_EVENT));
    } else {
      router.push(to(CREATE_PROJECT_PAGE));
    }
  };

  // The Automations list makes the blank draft (kept in this browser like
  // every other) and opens its canvas, here or on arrival.
  const newAutomation = () => {
    setOpen(false);
    if (document.documentElement.hasAttribute(CREATE_AUTOMATION_READY_ATTRIBUTE)) {
      window.dispatchEvent(new CustomEvent(SHELL_CREATE_AUTOMATION_EVENT));
    } else {
      router.push(to(CREATE_AUTOMATION_PAGE));
    }
  };

  const start = { task: newTask, project: newProject, automation: newAutomation }[kind];

  return (
    <div
      ref={ref}
      className={styles.newSplit}
      onKeyDown={(event) => {
        // Escape hands focus back to the button the menu belongs to.
        if (event.key === "Escape" && open) buttonRef.current?.focus();
      }}
    >
      <button type="button" className={styles.newButton} aria-label={CREATE_LABEL[kind]} onClick={start} {...{ [SHELL_CREATE_ATTRIBUTE]: kind }}>
        <ShellIcon.plus />
        <span>{CREATE_LABEL[kind]}</span>
      </button>
      <button
        ref={buttonRef}
        type="button"
        className={styles.newMore}
        aria-label="New"
        title="Everything you can start"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => {
          setChat(chatEnabled());
          setOpen((value) => !value);
        }}
      >
        <ShellIcon.chevronDown size={12} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu">
          <button type="button" role="menuitem" onClick={newTask}>
            <ShellIcon.tasks /> Task <span className={styles.menuHint}>C</span>
          </button>
          <button type="button" role="menuitem" onClick={newProject}>
            <ShellIcon.projects /> Project
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Applies the choice to the page at once, then saves it to the account. */
function chooseTheme(next: ThemeChoice) {
  applyThemeChoice(next);
  void updateUserPreferencesAction({ themeMode: next }).catch(() => {});
}

const THEME_NAMES: Record<ThemeChoice, string> = { dark: "Dark", light: "Light" };

/**
 * The theme as one small button. The app is Dark unless you choose Light;
 * each press switches to the other, and the icon shows the one in use. A
 * set-once preference, so it takes an icon's room, not a row.
 */
export function ThemeCycleButton({ className, sidebar = false }: { className?: string; sidebar?: boolean }) {
  const theme = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, () => "dark" as ThemeChoice);
  const next: ThemeChoice = theme === "dark" ? "light" : "dark";
  const Icon = theme === "light" ? ShellIcon.sun : ShellIcon.moon;
  const label = `Theme: ${THEME_NAMES[theme]}. Switch to ${THEME_NAMES[next]}`;
  return (
    <button type="button" className={className} onClick={() => chooseTheme(next)} aria-label={label} title={label}>
      {/* The sidebar uses the approved set's single theme icon; the label says which theme is on. */}
      {sidebar ? <SidebarIcon name="theme" /> : <Icon />}
    </button>
  );
}

/** Dark or Light, applied instantly and saved to preferences. */
export function ThemeSwitch() {
  const theme = useSyncExternalStore(subscribeThemeChoice, readThemeChoice, () => "dark" as ThemeChoice);

  const options: { value: ThemeChoice; label: string; icon: React.ReactNode }[] = [
    { value: "dark", label: "Dark", icon: <ShellIcon.moon size={14} /> },
    { value: "light", label: "Light", icon: <ShellIcon.sun size={14} /> },
  ];

  return (
    <div className={styles.segmented} role="group" aria-label="Theme">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={theme === option.value}
          onClick={() => chooseTheme(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}
