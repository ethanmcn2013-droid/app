import { ARCHIVED_APP_PATH, MY_WORK_APP_PATH, SETTINGS_APP_PATH } from "@/lib/product-urls";
import { splitWeddingPath } from "@/lib/projects/wedding-address";

export function pageHeaderTitle(pathname: string | null, projectName: string): string {
  const { page } = splitWeddingPath(pathname ?? "");
  if (page === SETTINGS_APP_PATH) return "Settings";
  if (page === MY_WORK_APP_PATH) return "My tasks";
  if (page === ARCHIVED_APP_PATH) return "Archived";
  return projectName;
}
