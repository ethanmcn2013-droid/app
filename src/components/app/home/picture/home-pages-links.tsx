"use client";

/**
 * Projects, Files and Analytics, while a wedding's Home is open. They were tabs
 * over it, and the picture has no row of tabs. So they stand in the top bar
 * after the page's name, quietly. A phone has no room for them there: they are
 * under Home in the drawer (app-sidebar.tsx).
 */

import { useWeddingUrl } from "@/components/app/use-wedding-url";
import { HOME_TABS } from "@/components/shell/shell-nav";
import { SidebarIntentLink } from "@/components/shell/sidebar-intent-link";
import { TopbarPortal } from "@/components/shell/topbar-slots";
import { HOME_APP_PATH } from "@/lib/product-urls";
import styles from "./home-picture.module.css";

export function HomePagesLinks() {
  const to = useWeddingUrl();
  return (
    <TopbarPortal slot="crumb">
      <span className={styles.pages} role="group" aria-label="More pages" data-home-pages="">
        {HOME_TABS.filter((tab) => tab.page !== HOME_APP_PATH).map((tab) => <SidebarIntentLink key={tab.id} href={to(tab.page)}>{tab.label}</SidebarIntentLink>)}
      </span>
    </TopbarPortal>
  );
}
