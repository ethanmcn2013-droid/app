"use client";

import { isDemoMode } from "@/lib/access-mode";
/**
 * v3 sidebar: the one persistent navigation for the whole suite.
 *
 * Top to bottom: the brand, the open project's name, then Home, Tasks and
 * Timeline, then Wedding hub: Guests, Money and Seating for the open wedding,
 * the same names in demo and real. The project's name is the switcher
 * (project-switcher.tsx). It opens the list of every project the reader can
 * open, each with its own colour, an indigo ring on the open one, and a status
 * dot only when it is late or at risk. Projects, Files and Analytics are tabs
 * of Home (home-tabs.tsx). A group folds, and the choice is remembered per
 * browser. One row at a time is the page you are on. The footer is one row:
 * Settings, help and the theme.
 */

import { Fragment, Suspense, use, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { SidebarIntentLink } from "./sidebar-intent-link";
import { useActiveProject } from "@/components/app/active-project-provider";
import { useOpenWedding, useWeddingUrl } from "@/components/app/use-wedding-url";
import { useLitPathname, useShownPathname } from "@/components/app/wedding/tools/shown-page";
import { rowPress, useSidebarLight } from "@/components/app/wedding/tools/sidebar-light";
import { useToolKey } from "@/components/app/wedding/tools/tool-key";
import { useToolsAhead } from "@/components/app/wedding/tools/tools-ahead";
import { toolIn } from "@/components/app/wedding/tools/tools-address";
import { TOOLS_ON } from "@/components/app/wedding/tools/which";
import { useToast } from "@/components/primitives/toast";
import { loadSidebarProjectsAction, loadSidebarWeddingAction, type SidebarWedding } from "@/server/actions/sidebar-projects";
import type { SidebarFirst } from "@/server/projects/sidebar-first";
import { switchDestinationFor, type ChooserRow } from "@/lib/projects/project-chooser";
import type { ProjectSummary } from "@/lib/projects/project-ref";
import { buildProjectUrl } from "@/lib/projects/project-url";
import { splitWeddingPath, weddingSegment, weddingUrl } from "@/lib/projects/wedding-address";
import { PROJECT_APP_PATH, PROJECTS_ARCHIVED_ANCHOR } from "@/lib/product-urls";
import { CREATE_PROJECT_PAGE, CREATE_PROJECT_READY_ATTRIBUTE, SHELL_CREATE_PROJECT_EVENT } from "@/lib/shell-create";
import { SIDEBAR_MARK_LABEL, type SidebarProjectMark } from "@/lib/projects/sidebar-mark";
import { ShellIcon } from "./shell-icons";
import { useFaviconBadge } from "./favicon-badge";
import { LockupMark } from "@/components/system/connection-status";
import { ThemeCycleButton, useShell } from "./app-shell";
import { SidebarIcon, type SidebarIconName } from "./sidebar-icon";
import { sayHub } from "./hub-pages";
import { ProjectContextMenu } from "./project-context-menu";
import { ProjectSwitcher } from "./project-switcher";
import { RenameProjectDialog } from "./rename-project-dialog";
import { PROJECT_ROWS_CHANGED_EVENT, PROJECT_COLOR_CHANGED_EVENT, parseProjectColorIndex, projectColorToken, type ProjectColorIndex } from "@/lib/projects/project-appearance";
import {
  activeDestinationId,
  FOOTER_DESTINATIONS,
  HOME_DESTINATION,
  HOME_TABS,
  PRIMARY_DESTINATIONS,
  PROJECTS_TAB,
  sectionIsOpen,
  sectionStoreKey,
  SIDEBAR_GROUPS,
  WEDDING_DESTINATIONS,
  weddingHubRows,
  type ShellDestination,
} from "./shell-nav";
import styles from "./shell.module.css";
import list from "./project-switcher.module.css";

/** Stable project colour from its id: identity, never status. */
/* v3 identity tokens: white initials pass AA on every hue (src/ds/v3.css).
   Amber (5), orange (6), red (7) and pink (8) are left out so an assigned
   colour never reads as a warning or as late work next to a red count;
   people can still pick them by hand. */
const PROJECT_HUES = [1, 2, 3, 4, 9].map((n) => `var(--v3-project-${n})`);
/** Sidebar rows drawn with the approved "solid when selected" set. */
const SIDEBAR_ICON: Partial<Record<ShellDestination["icon"], SidebarIconName>> = {
  home: "home",
  projects: "projects",
  tasks: "tasks",
  timeline: "timeline",
  files: "files",
  analytics: "analytics",
  automations: "automations",
  whiteboard: "whiteboard",
  messages: "chat",
  settings: "settings",
};

export function projectColor(id: string): string {
  let hash = 0;
  for (let index = 0; index < id.length; index += 1) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return PROJECT_HUES[hash % PROJECT_HUES.length]!;
}

/** Said where the open wedding's name would be, until someone who can gives it one. */
const NAME_YOUR_WEDDING = "Name your wedding";

/** Rows listed before "All projects" takes over. */
const PROJECT_LIMIT = 8;

type SidebarGroup = (typeof SIDEBAR_GROUPS)[number];
function groupById(id: SidebarGroup["id"]): SidebarGroup {
  return SIDEBAR_GROUPS.find((entry) => entry.id === id)!;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts.at(-1)![0] : "")).toUpperCase();
}

/* ── Foldable groups, remembered per browser ─────────────────────── */

const SECTIONS_KEY = "signal:v3:sidebar-folded";
let folded: ReadonlySet<string> | null = null;
const foldListeners = new Set<() => void>();

function readFolded(): ReadonlySet<string> {
  if (folded) return folded;
  try {
    const raw = window.localStorage.getItem(SECTIONS_KEY);
    folded = new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    folded = new Set();
  }
  return folded;
}

/** Writes a group's state: the list holds only the groups someone folded. */
function setSectionOpen(id: string, open: boolean) {
  const next = new Set(readFolded());
  const key = sectionStoreKey(id);
  if (open) next.delete(key);
  else next.add(key);
  folded = next;
  try {
    window.localStorage.setItem(SECTIONS_KEY, JSON.stringify([...next]));
  } catch {
    // Private windows: the fold still works for this visit.
  }
  for (const listener of foldListeners) listener();
}

const EMPTY_FOLDED: ReadonlySet<string> = new Set();
function subscribeFolded(listener: () => void) {
  foldListeners.add(listener);
  return () => {
    foldListeners.delete(listener);
  };
}
function useFolded(): ReadonlySet<string> {
  return useSyncExternalStore(subscribeFolded, readFolded, () => EMPTY_FOLDED);
}

const EMPTY_IDS: ReadonlySet<string> = new Set();

function useProjectRows(enabled: boolean) {
  const [rows, setRows] = useState<readonly ChooserRow[] | null>(null);
  const [marks, setMarks] = useState<Readonly<Record<string, SidebarProjectMark>>>({});
  const [weddingIds, setWeddingIds] = useState<ReadonlySet<string>>(EMPTY_IDS);
  const [failed, setFailed] = useState(false);
  const [colors, setColors] = useState<Readonly<Record<string, ProjectColorIndex>>>({});
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let revision = 0;
    const load = async () => {
      const reading = ++revision;
      try {
        const result = await loadSidebarProjectsAction();
        if (cancelled || reading !== revision) return;
        if (result.ok) {
          setColors(result.colors ?? {});
          setFailed(false);
          setRows(result.rows);
          setMarks(result.marks);
          setWeddingIds(new Set(result.weddingIds));
        } else setFailed(true);
      } catch { if (!cancelled && reading === revision) setFailed(true); }
    };
    const changed = () => { void load(); };
    const colorChanged = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      const color = parseProjectColorIndex(detail?.colorIndex);
      if (typeof detail?.projectId === "string" && color !== null) setColors(previous => ({ ...previous, [detail.projectId]: color }));
    };
    void load();
    window.addEventListener(PROJECT_ROWS_CHANGED_EVENT, changed);
    window.addEventListener(PROJECT_COLOR_CHANGED_EVENT, colorChanged);
    return () => { cancelled = true; window.removeEventListener(PROJECT_ROWS_CHANGED_EVENT, changed); window.removeEventListener(PROJECT_COLOR_CHANGED_EVENT, colorChanged); };
  }, [enabled]);
  return { rows, marks, weddingIds, failed, colors };
}

/**
 * The wedding in the address, for the Wedding hub when the Project list cannot
 * say (the active-Project flag off). Read again when the address names another.
 */
function useRouteWedding(segment: string | null, skip: boolean): SidebarWedding {
  const [read, setRead] = useState<{ key: string; wedding: SidebarWedding } | null>(null);
  useEffect(() => {
    if (skip || !segment) return;
    let live = true;
    loadSidebarWeddingAction(segment).then(
      (wedding) => { if (live) setRead({ key: segment, wedding }); },
      () => { if (live) setRead({ key: segment, wedding: null }); },
    );
    return () => { live = false; };
  }, [segment, skip]);
  return read && read.key === segment ? read.wedding : null;
}

/** With the first picture, or behind it where the database was slow to answer. */
type First = { now: SidebarFirst | null } | { later: Promise<SidebarFirst | null> } | null;

/**
 * What the server says of the wedding in the address (`sidebar-first.ts`). The
 * page and the list say the same later, one after the other, and count for more
 * once they do. Until this is there the children draw as they do without it.
 */
function Said({ by, segment, children }: { by: First; segment: string | null; children: (said: SidebarFirst | null) => ReactNode }) {
  const as = (said: SidebarFirst | null) => children(said && said.segment === segment ? said : null);
  // Without a boundary: the server may send what is in one behind the first
  // picture, even when it is ready.
  if (!by || "now" in by) return as(by && by.now);
  return <Suspense fallback={children(null)}><Heard later={by.later}>{as}</Heard></Suspense>;
}

function Heard({ later, children }: { later: Promise<SidebarFirst | null>; children: (said: SidebarFirst | null) => ReactNode }) {
  return children(use(later));
}

export function AppSidebar({
  waitingCount = 0,
  first = null,
}: {
  waitingCount?: number;
  first?: First;
} = {}) {
  useFaviconBadge(waitingCount);
  // The layout answers anew at every refresh, and quicker or slower than before.
  // `Said` would throw its rows away and make them again, with the keyboard on
  // one of them. By then the page and the list have said the same.
  const [by] = useState(first);
  const pathname = useShownPathname();
  const activeId = activeDestinationId(useLitPathname(pathname));
  const toolKey = useToolKey();
  const activeProject = useActiveProject();
  const to = useWeddingUrl();
  const segment = useOpenWedding();
  const { toast } = useToast();
  const { collapsed, toggleCollapsed, setMobileOpen } = useShell();
  useSidebarLight(activeId, collapsed);
  const { rows, marks, weddingIds, failed, colors } = useProjectRows(Boolean(activeProject));
  const foldedSections = useFolded();
  const chrome = activeProject?.chrome;
  const openProject = chrome?.kind === "verified" ? chrome.project : chrome?.kind === "pending" ? chrome.showing : null;
  const currentProjectId = openProject?.id ?? null;

  // Navigating closes the list, as it closes the phone drawer (adjusted during
  // render, not in an effect).
  const [listOpen, setListOpen] = useState(false);
  const [listPath, setListPath] = useState(pathname);
  if (listPath !== pathname) {
    setListPath(pathname);
    setListOpen(false);
  }

  // A Project the list has not heard of yet (just created, or joined from an
  // invite) reads the list again, once per Project, so it appears without a
  // reload.
  const reloadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!rows || !currentProjectId || rows.some((row) => row.id === currentProjectId)) return;
    if (reloadedFor.current === currentProjectId) return;
    reloadedFor.current = currentProjectId;
    window.dispatchEvent(new Event(PROJECT_ROWS_CHANGED_EVENT));
  }, [rows, currentProjectId]);

  // The list has closed by the time a switch fails, so the reason is a toast.
  const switchError = activeProject?.lastError ?? null;
  useEffect(() => {
    if (switchError) toast(switchError, { tone: "error", key: "project-switch" });
  }, [switchError, toast]);

  const closeList = () => {
    setListOpen(false);
    setMobileOpen(false);
  };

  // Choosing is an explicit switch, through the guarded action. It keeps the
  // kind of page you are on where the action allows it, and lands on Home
  // where it does not.
  const landing = switchDestinationFor(pathname);
  const chooseProject = (event: React.MouseEvent, row: ChooserRow) => {
    // A new-tab click follows the link, which names the same place.
    if (!activeProject || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    closeList();
    if (row.id === currentProjectId) return;
    if (activeProject.selectProject(row.project, landing).kind === "unsaved-work") {
      toast("Save your work first", { body: "Finish or save the open draft before opening another project.", tone: "warn" });
    }
  };

  // The Projects page opens its form where it stands; anywhere else the link
  // goes there.
  const newProject = (event: React.MouseEvent) => {
    closeList();
    if (!document.documentElement.hasAttribute(CREATE_PROJECT_READY_ATTRIBUTE)) return;
    event.preventDefault();
    window.dispatchEvent(new CustomEvent(SHELL_CREATE_PROJECT_EVENT));
  };

  const colorOf = (id: string, said: SidebarFirst | null = null) => {
    const own = colors[id] ?? (said?.project.id === id ? said.color : null);
    return own ? projectColorToken(own) : projectColor(id);
  };
  const opening = activeProject?.pending ?? null;
  const shownId = opening?.projectId ?? currentProjectId;
  // A page that opens no project never says one. Once the list has answered
  // there is nothing left to wait for, so the button names the list instead.
  // Where the address has a project the page is about to say its name.
  const toName = openProject?.unnamed && openProject.capabilities.manageProject ? openProject : null;
  const labelOf = (project: ProjectSummary) => (project.unnamed && project.capabilities.manageProject ? NAME_YOUR_WEDDING : project.name);
  const switcherLabel = opening?.label ?? (openProject ? labelOf(openProject) : (rows || failed) && !segment ? "Projects" : null);

  const [naming, setNaming] = useState(false);
  const closeNaming = useCallback(() => setNaming(false), []);
  // The row that opened the box goes once the wedding has a name.
  const named = () => {
    setListOpen(false);
    document.querySelector<HTMLElement>("[data-sidebar-switcher] > button")?.focus();
  };

  const link = (destination: ShellDestination, href = to(destination.page)) => {
    const Icon = ShellIcon[destination.icon];
    const sidebarIcon = SIDEBAR_ICON[destination.icon];
    const current = activeId === destination.id;
    const key = toolKey(destination.id);
    const tool = TOOLS_ON && WEDDING_DESTINATIONS.includes(destination);
    return (
      <SidebarIntentLink
        key={destination.id}
        href={href}
        here={Boolean(key) || tool}
        onPointerDown={rowPress.onPointerDown}
        className={styles.item}
        aria-current={current ? "page" : undefined}
        aria-keyshortcuts={key?.shortcut}
        title={collapsed ? destination.label : undefined}
        onClick={(event) => { rowPress.onClick(event); setMobileOpen(false); }}
      >
        {sidebarIcon ? <SidebarIcon name={sidebarIcon} selected={current} /> : <Icon />}
        <span className={styles.itemLabel}>{destination.label}</span>
        {key?.mark}
      </SidebarIntentLink>
    );
  };

  /** A named group. One that folds has a real disclosure for its name. */
  const group = ({ id, label, folds }: SidebarGroup, children: React.ReactNode) => {
    // The rail has no headers to fold with, so it shows every group.
    const open = !folds || collapsed || sectionIsOpen(foldedSections, id);
    const bodyId = `shell-group-${id}`;
    return (
      <nav className={styles.section} aria-label={label} data-group={id} data-folded={open ? undefined : ""}>
        <div className={styles.label}>
          {folds ? (
            <button
              type="button"
              className={styles.labelToggle}
              aria-expanded={open}
              aria-controls={open ? bodyId : undefined}
              onClick={() => setSectionOpen(id, !open)}
            >
              <span>{label}</span>
              <ShellIcon.chevronDown size={12} className={styles.labelChevron} />
            </button>
          ) : (
            <span className={styles.labelText} aria-hidden="true">{label}</span>
          )}
        </div>
        {open ? (
          <div id={bodyId} className={styles.groupBody}>
            {children}
          </div>
        ) : null}
      </nav>
    );
  };

  const projectRow = (row: ChooserRow) => {
    const current = row.id === currentProjectId;
    const mark = marks[row.id];
    const tile = (
      <span className={list.mark} aria-hidden="true">
        <span className={list.markCore} style={{ backgroundColor: colorOf(row.id) }} />
      </span>
    );
    const dot = mark ? <span className={list.status} data-tone={mark} title={SIDEBAR_MARK_LABEL[mark]} aria-hidden="true" /> : null;
    const name = `${row.accessibleName}${mark ? `, ${SIDEBAR_MARK_LABEL[mark].toLowerCase()}` : ""}${current ? ", open now" : ""}`;
    if (!row.selectable) {
      return (
        <span key={row.id} className={list.row} data-blocked="" role="link" aria-disabled="true" aria-label={name} title={row.blockedReason ?? row.name}>
          {tile}
          <span className={list.name}>{row.name}</span>
          {dot}
        </span>
      );
    }
    return (
      <ProjectContextMenu key={row.id} projectId={row.id} projectName={row.name} unnamed={row.project.unnamed} wedding={weddingIds.has(row.id)} role={row.role} colorIndex={colors[row.id]}>
        <SidebarIntentLink
          href={buildProjectUrl(landing, row.project)}
          className={list.row}
          data-project-row=""
          data-current-project={current ? "" : undefined}
          data-mark={mark}
          aria-label={name}
          title={mark ? SIDEBAR_MARK_LABEL[mark] : row.subtitle}
          onClick={(event) => chooseProject(event, row)}
        >
          {tile}
          <span className={list.name}>{row.name}</span>
          {dot}
        </SidebarIntentLink>
      </ProjectContextMenu>
    );
  };

  // The wedding the hub's tools open: the open Project when it is one,
  // otherwise the first wedding in the list. With no list, the server says
  // whether the one in the address is a wedding. Only a wedding has Guests,
  // Money and Seating, so on one of these the address says it before anybody
  // else can, and the rows are there from the first picture on.
  const routeWedding = useRouteWedding(splitWeddingPath(pathname).wedding, isDemoMode() || Boolean(activeProject));
  const listedWedding = openProject && weddingIds.has(openProject.id) ? openProject : rows?.find((row) => weddingIds.has(row.id));
  const addressed = toolIn({ pathname }) && (!openProject || !rows) ? segment : null;
  const hubWedding = addressed ?? listedWedding ?? routeWedding;
  const hubSegment = !hubWedding ? null : typeof hubWedding === "string" ? hubWedding : weddingSegment(hubWedding);
  useToolsAhead(segment && !toolIn({ pathname }) ? hubSegment : null);
  // A wedding's Home has no row of tabs. What stands in the top bar instead has
  // no room there on a phone, so it is in the drawer (home-pages-links.tsx).
  const pictured = TOOLS_ON && (isDemoMode() || (openProject ? weddingIds.has(openProject.id) : routeWedding !== null));
  // The search lists what the hub does, once it is known which wedding that is.
  const hubKnown = Boolean(hubSegment) || !activeProject || rows !== null || failed;
  useEffect(() => {
    sayHub(hubKnown ? { demo: isDemoMode(), wedding: hubSegment } : null);
  }, [hubKnown, hubSegment]);

  return (
    <aside className={styles.sidebar} aria-label="Signal Studio">
      <div className={styles.brandRow}>
        <SidebarIntentLink href={to(HOME_DESTINATION.page)} className={styles.brand} aria-label="Signal Studio home">
          <span className={styles.brandMark} aria-hidden="true">
            {/* The Signal Studio mark, the same ring and dot as the tab icon.
                It holds the page's state: drawing while a wait runs, apart
                while offline, whole only when the page is. */}
            <LockupMark />
          </span>
          <span className={styles.brandName}>Signal Studio</span>
        </SidebarIntentLink>
        <button
          type="button"
          className={`${styles.iconButton} ${styles.collapseButton ?? ""}`}
          onClick={toggleCollapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-pressed={collapsed}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <SidebarIcon name="collapse" />
        </button>
      </div>

      {activeProject ? <Said by={by} segment={segment}>{(said) => {
        const id = shownId ?? said?.project.id;
        return <ProjectSwitcher
          label={switcherLabel ?? (said && labelOf(said.project))}
          color={id ? colorOf(id, said) : null}
          opening={opening?.label ?? null}
          open={listOpen}
          onOpenChange={setListOpen}
        >
          {toName ? (
            <div className={list.first}>
              <button type="button" className={list.row} onClick={() => setNaming(true)}>
                <ShellIcon.pencil />
                <span className={list.name}>{NAME_YOUR_WEDDING}</span>
              </button>
            </div>
          ) : null}
          <div className={list.list}>
            {rows === null && !failed ? <div className={list.note} role="status">Loading projects…</div> : null}
            {failed ? <div className={list.note}>Projects are unavailable right now.</div> : null}
            {rows?.length === 0 ? (
              <div className={list.note}>
                <span>No projects yet</span>
                <SidebarIntentLink href={to(PROJECT_APP_PATH)} onClick={closeList}>Start one</SidebarIntentLink>
              </div>
            ) : null}
            {rows?.slice(0, PROJECT_LIMIT).map((row) => projectRow(row))}
            {rows && rows.length > PROJECT_LIMIT ? (
              <SidebarIntentLink href={to(PROJECTS_TAB.page)} className={list.row} onClick={closeList}>
                <ShellIcon.chevronRight />
                <span className={list.name}>All {rows.length} projects</span>
              </SidebarIntentLink>
            ) : null}
          </div>
          <div className={list.more}>
            {rows?.length === 0 ? null : (
              <SidebarIntentLink href={to(CREATE_PROJECT_PAGE)} className={list.row} onClick={newProject}>
                <ShellIcon.plus />
                <span className={list.name}>New project</span>
              </SidebarIntentLink>
            )}
            <SidebarIntentLink href={to(`${PROJECT_APP_PATH}#${PROJECTS_ARCHIVED_ANCHOR}`)} className={list.row} onClick={closeList}>
              <ShellIcon.archive />
              <span className={list.name}>Archived projects</span>
            </SidebarIntentLink>
          </div>
        </ProjectSwitcher>;
      }}</Said> : null}
      {toName ? <RenameProjectDialog open={naming} project={toName} unnamed onClose={closeNaming} onSaved={named} /> : null}

      {/* Search lives once, in the top bar (live QA H1): one box, one Ctrl K. */}
      <div className={styles.scroll}>
        <nav className={styles.section} aria-label="Primary" data-group="primary">
          {PRIMARY_DESTINATIONS.map((destination) => destination === HOME_DESTINATION && pictured ? (
            <Fragment key={destination.id}>
              {link(destination)}
              <div className={styles.homePages}>
                {HOME_TABS.filter((tab) => tab.page !== HOME_DESTINATION.page).map((tab) => <SidebarIntentLink key={tab.id} href={to(tab.page)} onClick={() => setMobileOpen(false)}>{tab.label}</SidebarIntentLink>)}
              </div>
            </Fragment>
          ) : link(destination))}
        </nav>

        <Said by={by} segment={segment}>{(said) => {
          const wedding = hubWedding ?? (said?.wedding ? said.project : null);
          return group(groupById("wedding-hub"), weddingHubRows({
            demo: isDemoMode(),
            hasWedding: Boolean(wedding),
          }).map((destination) => link(destination, wedding ? weddingUrl(wedding, destination.page) : undefined)));
        }}</Said>
      </div>

      <div className={styles.footer}>
        {FOOTER_DESTINATIONS.map((destination) => link(destination))}
        <div className={styles.footerTools}>
          <a
            className={styles.iconButton}
            href="mailto:hello@signalstudio.ie?subject=Signal%20Studio%20help"
            aria-label="Help and feedback"
            title="Help and feedback"
          >
            <SidebarIcon name="help" />
          </a>
          <ThemeCycleButton className={styles.iconButton} sidebar />
        </div>
      </div>
    </aside>
  );
}
