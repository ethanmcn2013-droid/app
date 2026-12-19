import type { ReactNode } from "react";
import { ShellIcon } from "@/components/shell/shell-icons";
import { SidebarIcon, type SidebarIconName } from "@/components/shell/sidebar-icon";
import {
  FOOTER_DESTINATIONS,
  PRIMARY_DESTINATIONS,
  SIDEBAR_GROUPS,
  WEDDING_DESTINATIONS,
  WORKSPACE_DESTINATIONS,
  type ShellDestination,
} from "@/components/shell/shell-nav";
import { SIGNAL_INDIGO, suiteMarkMetrics } from "@/lib/brand/suite-mark";
import styles from "@/components/shell/shell.module.css";
import type { TourTool } from "./script";

/**
 * The app's sidebar as the walkthrough shows it: the same rows, groups, icons
 * and styles as AppSidebar (src/components/shell/app-sidebar.tsx), drawn from
 * the same destination lists, with nothing behind it. The live sidebar reads
 * the account (projects, the active Project, the router); a picture of the
 * product needs none of that, so this one is a still of it in review mode,
 * with the row for the tool on screen lit. It is a picture, not a way out of
 * the frame: no links, hidden from assistive tech and inert. At the app's
 * drawer width (under 900px) it is off screen, as the app's is when closed.
 */

const BRAND_MARK = suiteMarkMetrics(24);

/** The approved "solid when selected" set, as AppSidebar maps it. */
const SIDEBAR_ICON: Partial<Record<ShellDestination["icon"], SidebarIconName>> = {
  home: "home",
  projects: "projects",
  tasks: "tasks",
  timeline: "timeline",
  files: "files",
  analytics: "analytics",
  settings: "settings",
};

const TOOL_ROW: Record<TourTool, string> = {
  guests: "wedding-guests",
  money: "wedding-money",
  seating: "wedding-seating",
};

function Row({ destination, current }: { destination: ShellDestination; current: boolean }) {
  const Icon = ShellIcon[destination.icon];
  const sidebarIcon = SIDEBAR_ICON[destination.icon];
  return (
    <span className={styles.item} aria-current={current ? "page" : undefined} data-tour-nav={destination.id}>
      {sidebarIcon ? <SidebarIcon name={sidebarIcon} selected={current} /> : <Icon />}
      <span className={styles.itemLabel}>{destination.label}</span>
    </span>
  );
}

function Group({ id, children }: { id: (typeof SIDEBAR_GROUPS)[number]["id"]; children: ReactNode }) {
  const label = SIDEBAR_GROUPS.find((entry) => entry.id === id)!.label;
  return (
    <div className={styles.section} data-group={id}>
      <div className={styles.label}>
        <span className={styles.labelText}>{label}</span>
      </div>
      <div className={styles.groupBody}>{children}</div>
    </div>
  );
}

export function TourSidebar({ tool }: { tool: TourTool }) {
  const lit = TOOL_ROW[tool];
  return (
    <aside className={styles.sidebar} aria-hidden="true" inert data-tour-sidebar="">
      <div className={styles.brandRow}>
        <span className={styles.brand}>
          <span className={styles.brandMark}>
            <svg width="24" height="24" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r={BRAND_MARK.ring} fill="none" stroke={SIGNAL_INDIGO} strokeWidth={BRAND_MARK.stroke} />
              <circle cx="12" cy="12" r={BRAND_MARK.dot} fill={SIGNAL_INDIGO} />
            </svg>
          </span>
          <span className={styles.brandName}>Signal Studio</span>
        </span>
      </div>
      <div className={styles.scroll}>
        <div className={styles.section} data-group="primary">
          {PRIMARY_DESTINATIONS.map((destination) => <Row key={destination.id} destination={destination} current={false} />)}
        </div>
        <Group id="workspace">
          {WORKSPACE_DESTINATIONS.map((destination) => <Row key={destination.id} destination={destination} current={false} />)}
        </Group>
        <Group id="wedding-hub">
          {WEDDING_DESTINATIONS.map((destination) => <Row key={destination.id} destination={destination} current={destination.id === lit} />)}
        </Group>
      </div>
      <div className={styles.footer}>
        {FOOTER_DESTINATIONS.map((destination) => <Row key={destination.id} destination={destination} current={false} />)}
        <span className={styles.footerTools}>
          <span className={styles.iconButton}><SidebarIcon name="help" /></span>
          <span className={styles.iconButton}><SidebarIcon name="theme" /></span>
        </span>
      </div>
    </aside>
  );
}
