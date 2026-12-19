"use client";

import { isDemoMode } from "@/lib/access-mode";
/**
 * v3 sidebar: the one persistent navigation for the whole suite.
 *
 * Top to bottom: the brand, search, Home, Analytics and Files, then the
 * Workspace trio and named groups with room between them. Workspace is the
 * places of the work. Projects lists every Project the reader can open,
 * each with its own project-coloured identity, an indigo ring on the active
 * Project, and a status dot only when it is late or at risk.
 * Wedding hub is a named group like the others: Guests, Money and Seating
 * for the open wedding, the same names in demo and real. Every group folds, and the choice is
 * remembered per browser. One row at a time is the page you are on. The
 * footer is one row: Settings, help and the theme.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SidebarIntentLink } from "./sidebar-intent-link";
import { usePathname, useSearchParams } from "next/navigation";
import { useActiveProject } from "@/components/app/active-project-provider";
import { useSuiteContext } from "@/components/app/use-suite-context";
import { withSuiteContext } from "@/lib/suite-context";
import { loadSidebarProjectsAction, loadSidebarWeddingAction, type SidebarWedding } from "@/server/actions/sidebar-projects";
import type { ChooserRow } from "@/lib/projects/project-chooser";
import { buildProjectUrl, withActiveProject } from "@/lib/projects/project-url";
import { PROJECT_APP_PATH, PROJECTS_ARCHIVED_ANCHOR } from "@/lib/product-urls";
import { SIDEBAR_MARK_LABEL, type SidebarProjectMark } from "@/lib/projects/sidebar-mark";
import { ShellIcon } from "./shell-icons";
import { useFaviconBadge } from "./favicon-badge";
import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import { ThemeCycleButton, useShell } from "./app-shell";
import { SidebarIcon, type SidebarIconName } from "./sidebar-icon";
import { ProjectContextMenu } from "./project-context-menu";
import { PROJECT_ROWS_CHANGED_EVENT, PROJECT_COLOR_CHANGED_EVENT, parseProjectColorIndex, projectColorToken, type ProjectColorIndex } from "@/lib/projects/project-appearance";
import {
  activeDestinationId,
  FOOTER_DESTINATIONS,
  PRIMARY_DESTINATIONS,
  sectionIsOpen,
  sectionStoreKey,
  SIDEBAR_GROUPS,
  WEDDING_DESTINATIONS,
  weddingHubRows,
  WORKSPACE_DESTINATIONS,
  type ShellDestination,
} from "./shell-nav";
import styles from "./shell.module.css";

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

/** Rows listed before "All projects" takes over; the rail shows fewer. */
const PROJECT_LIMIT = 8;
const PROJECT_RAIL_LIMIT = 5;
const BRAND_MARK = suiteMarkMetrics(24);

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
  const [seatingIds, setSeatingIds] = useState<ReadonlySet<string>>(EMPTY_IDS);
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
          setSeatingIds(new Set(result.seatingIds ?? []));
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
  return { rows, marks, weddingIds, seatingIds, failed, colors };
}

/**
 * The wedding the route boundary proves for this reader, for the Wedding hub
 * when the Project list cannot say (the active-Project flag off). Read again
 * when the address names another Project.
 */
function useRouteWedding(requested: string | null, skip: boolean): SidebarWedding {
  const [read, setRead] = useState<{ key: string | null; wedding: SidebarWedding } | null>(null);
  useEffect(() => {
    if (skip) return;
    let live = true;
    loadSidebarWeddingAction(requested).then(
      (wedding) => { if (live) setRead({ key: requested, wedding }); },
      () => { if (live) setRead({ key: requested, wedding: null }); },
    );
    return () => { live = false; };
  }, [requested, skip]);
  return read && read.key === requested ? read.wedding : null;
}

export function AppSidebar({
  inboxCount = 0,
}: {
  inboxCount?: number;
} = {}) {
  useFaviconBadge(inboxCount);
  const pathname = usePathname() ?? "";
  const searchParams = useSearchParams();
  const here = `${pathname}${searchParams?.toString() ? `?${searchParams.toString()}` : ""}`;
  const resolvedActiveId = activeDestinationId(pathname);
  const activeId = resolvedActiveId;
  const suiteContext = useSuiteContext();
  const activeProject = useActiveProject();
  const verifiedProjectName = suiteContext?.version === 3 && activeProject?.enabled && activeProject.chrome.kind === "verified" && suiteContext.workspaceId === activeProject.chrome.project.id
    ? activeProject.chrome.project.name
    : undefined;
  const { collapsed, toggleCollapsed, setMobileOpen } = useShell();
  const { rows, marks, weddingIds, seatingIds, failed, colors } = useProjectRows(Boolean(activeProject));
  const foldedSections = useFolded();
  const currentProjectId =
    activeProject?.chrome.kind === "verified"
      ? activeProject.chrome.project.id
      : activeProject?.chrome.kind === "pending"
        ? activeProject.chrome.showing.id
        : null;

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

  const openProject = useCallback(
    (event: React.MouseEvent, row: ChooserRow) => {
      setMobileOpen(false);
      // A plain click goes through the guarded switch (it holds unsaved
      // work); a new-tab click follows the link.
      if (!activeProject || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      // Already the active Project: nothing to switch, so the link just
      // goes to its page.
      if (row.id === currentProjectId) return;
      event.preventDefault();
      activeProject.selectProject(row.project, { surface: "project" });
    },
    [activeProject, setMobileOpen, currentProjectId],
  );

  // The list's archived section, on the Project already open so the list
  // does not have to redirect (and drop the anchor) to name one.
  const archivedHref = currentProjectId
    ? withActiveProject(`${PROJECT_APP_PATH}#${PROJECTS_ARCHIVED_ANCHOR}`, currentProjectId)
    : `${PROJECT_APP_PATH}#${PROJECTS_ARCHIVED_ANCHOR}`;

  const count = (value: number, noun: string) =>
    value > 0 ? (
      <>
        <span className={styles.sidebarUnreadDot} aria-hidden="true" />
        {" "}<span className="sr-only">{value} {noun}</span>
      </>
    ) : null;

  const link = (destination: ShellDestination, extra?: React.ReactNode, current = activeId === destination.id, className = styles.item) => {
    const Icon = ShellIcon[destination.icon];
    const sidebarIcon = SIDEBAR_ICON[destination.icon];
    const projectSurface = destination.id === "tasks" ? { surface: "tasks" as const }
      : destination.id === "timeline" ? { surface: "timeline" as const }
          : destination.id === "projects" ? { surface: "projects" as const }
            : null;
    // Keep the V2 emitter intact for its period/filter context. Readable names
    // are added only when the active Project is the verified V3 route target.
    const href = suiteContext?.version === 3 && verifiedProjectName && projectSurface && activeProject?.chrome.kind === "verified"
      ? buildProjectUrl(projectSurface, activeProject.chrome.project.id, verifiedProjectName)
      : destination.id === "tasks" || destination.id === "timeline" || destination.id === "projects"
        ? withSuiteContext(destination.href, suiteContext)
        : destination.href;
    return (
      <SidebarIntentLink
        key={destination.id}
        href={href}
        className={className}
        aria-current={current ? "page" : undefined}
        title={collapsed ? destination.label : undefined}
        onClick={() => setMobileOpen(false)}
      >
        {sidebarIcon ? <SidebarIcon name={sidebarIcon} selected={current} /> : <Icon />}
        <span className={styles.itemLabel}>{destination.label}</span>
        {extra}
      </SidebarIntentLink>
    );
  };

  /** A named group. One that folds has a real disclosure for its name. */
  const group = ({ id, label, folds }: SidebarGroup, children: React.ReactNode, actions?: React.ReactNode) => {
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
              aria-label={id === "projects" && rows !== null && !failed ? `Projects, ${rows.length} total` : undefined}
              onClick={() => setSectionOpen(id, !open)}
            >
              <span>{id === "projects" ? "Projects" : label}</span>
              {id === "projects" && rows !== null && !failed ? (
                <span className={styles.projectGroupCount} aria-hidden="true">{rows.length}</span>
              ) : null}
              <ShellIcon.chevronDown size={12} className={styles.labelChevron} />
            </button>
          ) : (
            <span className={styles.labelText} aria-hidden="true">{label}</span>
          )}
          {actions ? <span className={styles.labelActions}>{actions}</span> : null}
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
    // SidebarProjectMark currently contains status only; it has no authorized
    // completed/total task counts. The ring is decorative and must not imply
    // completion or an empty project without those counts.
    const tile = (
      <span className={styles.projectProgress} aria-hidden="true">
        <span className={styles.projectProgressCore} style={{ backgroundColor: colors[row.id] ? projectColorToken(colors[row.id]) : projectColor(row.id) }} />
      </span>
    );
    const dot = mark ? <span className={styles.statusDot} data-tone={mark} title={SIDEBAR_MARK_LABEL[mark]} aria-hidden="true" /> : null;
    const name = `${row.accessibleName}${mark ? `, ${SIDEBAR_MARK_LABEL[mark].toLowerCase()}` : ""}${current ? ", open now" : ""}`;
    if (!row.selectable) {
      return (
        <span key={row.id} className={styles.item} data-blocked="" role="link" aria-disabled="true" aria-label={name} title={row.blockedReason ?? row.name}>
          {tile}
          <span className={styles.itemLabel}>{row.name}</span>
          {dot}
        </span>
      );
    }
    const readableName = suiteContext?.version === 3 && verifiedProjectName && suiteContext.workspaceId === row.id
      ? row.name
      : undefined;
    return (
      <ProjectContextMenu key={row.id} projectId={row.id} projectName={row.name} role={row.role} colorIndex={colors[row.id]}>
        <SidebarIntentLink
          href={buildProjectUrl({ surface: "project" }, row.id, readableName)}
          className={styles.item}
          data-project-row=""
          data-current-project={current ? "" : undefined}
          data-mark={mark}
          aria-label={name}
          title={collapsed ? row.name : mark ? SIDEBAR_MARK_LABEL[mark] : row.subtitle}
          onClick={(event) => openProject(event, row)}
        >
          {tile}
          <span className={styles.itemLabel}>{row.name}</span>
          {dot}
        </SidebarIntentLink>
      </ProjectContextMenu>
    );
  };

  /** Wedding tools, nested under the open wedding Project. Only built tools are listed. */
  const weddingTools = (row: ChooserRow) => {
    if (collapsed || row.id !== currentProjectId || !weddingIds.has(row.id)) return null;
    return (
      <div key={`${row.id}-wedding`} className={styles.nested} role="group" aria-label={`Wedding tools for ${row.name}`}>
        {WEDDING_DESTINATIONS.filter((destination) => destination.id !== "wedding-seating" || seatingIds.has(row.id)).map((destination) => {
          const current = destination.owns.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
          return (
            <SidebarIntentLink
              key={destination.id}
              href={`${destination.href}?workspaceId=${encodeURIComponent(row.id)}`}
              className={styles.nestedItem}
              aria-current={current ? "page" : undefined}
              onClick={() => setMobileOpen(false)}
            >
              <span className={styles.itemLabel}>{destination.label}</span>
            </SidebarIntentLink>
          );
        })}
      </div>
    );
  };

  // The wedding the hub's tools open: the open Project when it is one, then
  // the Project in the address, otherwise the first wedding in the list.
  const routeProjectId = suiteContext?.workspaceId ?? searchParams?.get("workspaceId") ?? null;
  // With the Project list available it already says which are weddings.
  const routeWedding = useRouteWedding(routeProjectId, isDemoMode() || Boolean(activeProject));
  const listedWeddingId = currentProjectId && weddingIds.has(currentProjectId)
    ? currentProjectId
    : routeProjectId && weddingIds.has(routeProjectId)
      ? routeProjectId
      : null;
  const hubWeddingId = listedWeddingId
    ?? routeWedding?.id
    ?? rows?.find((row) => weddingIds.has(row.id))?.id
    ?? null;
  const hubHasGuests = hubWeddingId !== null && (seatingIds.has(hubWeddingId) || (routeWedding?.id === hubWeddingId && routeWedding.hasGuests));

  const projectLimit = collapsed ? PROJECT_RAIL_LIMIT : PROJECT_LIMIT;
  return (
    <aside className={styles.sidebar} aria-label="Signal Studio">
      <div className={styles.brandRow}>
        <SidebarIntentLink href="/app/home" className={styles.brand} aria-label="Signal Studio home">
          <span className={styles.brandMark} aria-hidden="true">
            {/* The Signal Studio mark, the same backgroundless ring and dot as
                the tab icon, from the same geometry. */}
            <svg width="24" height="24" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r={BRAND_MARK.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={BRAND_MARK.stroke} />
              <circle cx="12" cy="12" r={BRAND_MARK.dot} fill={SIGNAL_INDIGO} />
            </svg>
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

      {/* Search lives once, in the top bar (live QA H1): one box, one Ctrl K. */}
      <div className={styles.scroll}>
        <nav className={styles.section} aria-label="Primary" data-group="primary">
          {PRIMARY_DESTINATIONS.map((destination) => link(destination))}
        </nav>

        {group(groupById("workspace"), WORKSPACE_DESTINATIONS.map((destination) => link(destination)))}

        {activeProject
          ? group(
              groupById("projects"),
              <>
                {rows === null && !failed ? (
                  <div className={styles.projectsEmpty} role="status">Loading projects…</div>
                ) : null}
                {failed ? <div className={styles.projectsEmpty}>Projects are unavailable right now.</div> : null}
                {rows?.length === 0 ? (
                  <div className={styles.groupEmpty}>
                    <span>No projects yet</span>
                    <SidebarIntentLink href="/app/project" onClick={() => setMobileOpen(false)}>Start one</SidebarIntentLink>
                  </div>
                ) : null}
                {rows?.slice(0, projectLimit).flatMap((row) => [projectRow(row), weddingTools(row)])}
                {rows && rows.length > projectLimit ? (
                  <SidebarIntentLink
                    href="/app/project"
                    className={`${styles.item} ${styles.quietRow}`}
                    title={collapsed ? `All ${rows.length} projects` : undefined}
                    onClick={() => setMobileOpen(false)}
                  >
                    <ShellIcon.chevronRight />
                    <span className={styles.itemLabel}>All {rows.length} projects</span>
                  </SidebarIntentLink>
                ) : null}
              </>,
              <>
                <SidebarIntentLink href={archivedHref} aria-label="Archived projects" title="Archived projects" onClick={() => setMobileOpen(false)}>
                  <ShellIcon.archive size={13} />
                </SidebarIntentLink>
                <SidebarIntentLink href="/app/project" aria-label="All projects" title="All projects" onClick={() => setMobileOpen(false)}>
                  <ShellIcon.arrowRight size={13} />
                </SidebarIntentLink>
              </>,
            )
          : null}

        {group(groupById("wedding-hub"), weddingHubRows({
          demo: isDemoMode(),
          weddingId: hubWeddingId,
          hasGuests: hubHasGuests,
        }).map((destination) => link(destination)))}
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
