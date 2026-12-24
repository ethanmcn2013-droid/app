import { HomeTabs } from "@/components/shell/home-tabs";

/**
 * Home's four pages share one tab row, which stays put while you move between
 * them. The brackets keep this folder out of every address: each page keeps its
 * own, and one project's own page (`project/overview`) is not a tab, so it
 * lives outside.
 */
export default function HomeTabsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <HomeTabs />
      {children}
    </>
  );
}
