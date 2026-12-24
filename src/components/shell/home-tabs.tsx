"use client";

import { usePathname } from "next/navigation";
import { ShellIcon } from "./shell-icons";
import { HOME_TABS, homeTabForPath } from "./shell-nav";
import { SidebarIntentLink } from "./sidebar-intent-link";
import { useWeddingUrl } from "@/components/app/use-wedding-url";
import switchStyles from "./view-switch.module.css";
import styles from "./home-tabs.module.css";

/**
 * Home's four pages in one row: Overview, Projects, Files and Analytics. Every
 * tab is a link with an address of its own, in the look Tasks uses for Board,
 * List and Calendar.
 */
export function HomeTabs() {
  const current = homeTabForPath(usePathname() ?? "");
  const to = useWeddingUrl();
  return (
    <div className={styles.bar}>
      <nav className={switchStyles.switch} aria-label="Home views" data-words="">
        {HOME_TABS.map((tab) => {
          const Icon = ShellIcon[tab.icon];
          return (
            <SidebarIntentLink
              key={tab.id}
              href={to(tab.page)}
              className={switchStyles.option}
              aria-current={tab === current ? "page" : undefined}
            >
              <Icon size={14} />
              <span className={switchStyles.label}>{tab.label}</span>
            </SidebarIntentLink>
          );
        })}
      </nav>
    </div>
  );
}
