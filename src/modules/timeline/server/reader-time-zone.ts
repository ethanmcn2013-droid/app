import "server-only";

import { getCurrentUser } from "@/server/auth";
import { getUserPreferences } from "@/server/db/preferences";
import { validTimeZone } from "@/server/projects/project-console-facts";

/**
 * The signed-in reader's saved time zone; UTC when it is unset or unreadable.
 * The Project page and Home use this same rule, so "today" is one day on
 * every screen the owner sees. Guest pages keep the publication's own zone.
 */
export async function readerTimeZone(): Promise<string> {
  try {
    return validTimeZone((await getUserPreferences(await getCurrentUser())).timeZone);
  } catch {
    return "UTC";
  }
}
