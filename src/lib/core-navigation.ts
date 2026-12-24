import {
  HOME_APP_PATH,
  PRODUCT_APP_PATHS,
  PROJECT_APP_PATH,
} from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

/** The four everyday destinations. */
export const CORE_DESTINATIONS = [
  { id: "home", label: "Home", path: HOME_APP_PATH },
  { id: "project", label: "Projects", path: PROJECT_APP_PATH },
  { id: "tasks", label: "Tasks", path: PRODUCT_APP_PATHS.tasks },
  { id: "timeline", label: "Timeline", path: PRODUCT_APP_PATHS.timeline },
] as const;

export type CoreDestinationId = (typeof CORE_DESTINATIONS)[number]["id"];

function owns(pathname: string, path: string): boolean {
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function activeCoreDestination(pathname: string): CoreDestinationId | null {
  const { page } = splitWeddingPath(pathname);
  if (page === HOME_APP_PATH) return "home";
  if (owns(page, PROJECT_APP_PATH)) return "project";
  if (owns(page, PRODUCT_APP_PATHS.timeline)) return "timeline";
  if (owns(page, PRODUCT_APP_PATHS.tasks)) return "tasks";
  return null;
}
