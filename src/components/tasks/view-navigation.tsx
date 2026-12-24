"use client";

import { createContext, useContext, useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { TASKS_VIEW_PATHS, type TasksViewId } from "@/lib/product-urls";
import { splitWeddingPath, weddingUrl } from "@/lib/projects/wedding-address";

/** Mirrors each Tasks view page's server metadata title. */
const VIEW_TITLES: Readonly<Record<TasksViewId, string>> = {
  board: "Board · Tasks · Signal Studio",
  list: "List · Tasks · Signal Studio",
  calendar: "Calendar · Tasks · Signal Studio",
};

function viewInAddress(pathname: string): TasksViewId | null {
  const { page } = splitWeddingPath(pathname);
  return (Object.keys(TASKS_VIEW_PATHS) as TasksViewId[]).find((view) => TASKS_VIEW_PATHS[view] === page) ?? null;
}

const ViewNavigation = createContext<{ view: TasksViewId; navigate: (href: string) => void } | null>(null);

/** Native history is integrated with Next's pathname hooks without requesting
 * a new page payload. The verified project and its Tasks providers stay mounted. */
export function TasksViewNavigation({ initialView, children }: { initialView: TasksViewId; children: ReactNode }) {
  const inAddress = viewInAddress(usePathname() ?? "");
  const view = inAddress ?? initialView;
  // pushState skips Next's metadata update, so keep the tab title in step,
  // including on Back and Forward.
  useEffect(() => {
    if (inAddress) document.title = VIEW_TITLES[inAddress];
  }, [inAddress]);
  return <ViewNavigation.Provider value={{ view, navigate: (href) => {
    // Keep the wedding as this address has it. If its name has just changed, a
    // new first part would draw the whole board again.
    const { wedding } = splitWeddingPath(window.location.pathname);
    const next = new URL(href, window.location.href);
    window.history.pushState(null, "", weddingUrl(wedding, `${splitWeddingPath(next.pathname).page}${next.search}`));
  } }}>{children}</ViewNavigation.Provider>;
}

export function useTasksViewNavigation() {
  const value = useContext(ViewNavigation);
  if (!value) throw new Error("Tasks view navigation requires its workspace");
  return value;
}
