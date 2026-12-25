import { HomeTabs } from "@/components/shell/home-tabs";

/**
 * Projects, Files and Analytics share one tab row with Home, which stays put
 * while you move between them. The brackets keep this folder out of every
 * address. Home itself lives beside it (`(overview)`): a wedding's has no row,
 * and any other draws its own. One project's own page (`/overview`) is no tab.
 */
export default function HomeTabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HomeTabs />
      {children}
    </>
  );
}
