/**
 * The venue console's switches. All are read on the server.
 *
 * `VENUE_CONSOLE_ENABLED` shows the console and lets it write. Unset, it is on
 * only in a local build with a file database, so a preview pointed at a real
 * database never opens it by accident. Turning it off never touches a plan a
 * couple already has: redeeming does not read this switch.
 *
 * `VENUE_USE_COUNTS_ENABLED` counts the days couples use each tool, as totals.
 * It stays off until what couples are told about it is settled.
 *
 * `VENUE_SEAL_ANTHROPIC_API_KEY` lets a venue ask for a drawn seal. It is its
 * own key, so its spend has its own limit.
 */
type Env = Readonly<Record<string, string | undefined>>;
const blank = (value: string | undefined) => !value?.trim();
const on = (value: string | undefined) => ["1", "true", "yes", "on"].includes(value?.trim().toLowerCase() ?? "");

export function venueConsoleOn(env: Env = process.env): boolean {
  if (!blank(env.VENUE_CONSOLE_ENABLED)) return on(env.VENUE_CONSOLE_ENABLED);
  if (env.NODE_ENV === "production" || !blank(env.TASKS_AUTH_TOKEN)) return false;
  return blank(env.TASKS_DATABASE_URL) || env.TASKS_DATABASE_URL!.trim().startsWith("file:");
}
/** The switch that stops all venue plans being made stops the console's too. */
export const venuePlansOn = (env: Env = process.env) =>
  venueConsoleOn(env) && (blank(env.VENUE_ISSUANCE_ENABLED) || on(env.VENUE_ISSUANCE_ENABLED));
export const venueUseCountsOn = (env: Env = process.env) => on(env.VENUE_USE_COUNTS_ENABLED);
export const venueSealDrawingOn = (env: Env = process.env) => venueConsoleOn(env) && !blank(env.VENUE_SEAL_ANTHROPIC_API_KEY);
