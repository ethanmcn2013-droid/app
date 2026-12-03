/**
 * The venue console switch.
 *
 * Server-controlled, in the same shape as `src/lib/planning/flags.ts`. An
 * explicit `VENUE_CONSOLE_ENABLED` always wins. Unset, it is on only in a local
 * build that is not production, has no `TASKS_AUTH_TOKEN` and uses a file
 * database or none, so the surface can be built and rehearsed there and
 * nowhere else by accident (decision 9, D39).
 *
 * What "off" means, exactly:
 *   - the entry to the console is hidden, and
 *   - every new console write is rejected.
 *
 * What "off" never means: an issued plan stops working, or a couple cannot
 * start theirs. Redemption does not read this switch and must never learn to.
 * `flags.test.ts` pins that by reading the redemption and issuance sources and
 * failing if either one mentions it.
 *
 * This switch is separate from `VENUE_ISSUANCE_ENABLED`, which stays the one
 * switch that stops all issuance, the console's included. The console needs
 * both to make a plan. It needs only this one to be seen.
 */
export const VENUE_CONSOLE_ENV_KEY = "VENUE_CONSOLE_ENABLED";

type Env = Readonly<Record<string, string | undefined>>;

function isBlank(value: string | undefined): boolean {
  return value === undefined || value.trim() === "";
}

function envBoolean(value: string | undefined, fallback: boolean): boolean {
  if (isBlank(value)) return fallback;
  return ["1", "true", "yes", "on"].includes((value as string).trim().toLowerCase());
}

export type VenueConsoleGate = Readonly<{
  /** Show the way in, and render the console. */
  entryVisible: boolean;
  /** Accept a new plan, a resend, a withdrawal or a staff change. */
  writesAllowed: boolean;
}>;

/**
 * The default when nobody has set the switch (decision 9, D39): on only in a
 * build that is not production, with no `TASKS_AUTH_TOKEN`, and with a local
 * file database or none. A preview or hosted test deployment built in
 * development mode against a remote database therefore does not open the
 * console by accident. Only whether a setting is present is read, and the
 * database address only for its `file:` prefix; no secret's value is used.
 */
function defaultOn(env: Env): boolean {
  if (env.NODE_ENV === "production") return false;
  if (!isBlank(env.TASKS_AUTH_TOKEN)) return false;
  const databaseUrl = env.TASKS_DATABASE_URL;
  return isBlank(databaseUrl) || (databaseUrl as string).trim().startsWith("file:");
}

/** An explicit `VENUE_CONSOLE_ENABLED` always wins, either way. */
export function isVenueConsoleEnabled(env: Env = process.env): boolean {
  return envBoolean(env[VENUE_CONSOLE_ENV_KEY], defaultOn(env));
}

/**
 * One answer for both questions today. They are kept as two fields so a
 * read-only wind-down (console visible, writes closed) is a change here and
 * not a hunt through every action.
 */
export function resolveVenueConsoleGate(env: Env = process.env): VenueConsoleGate {
  const enabled = isVenueConsoleEnabled(env);
  return { entryVisible: enabled, writesAllowed: enabled };
}

export type VenueIssuanceSwitch = { on: false } | { on: true; environment: "internal_test" | "production" };

/**
 * The issuance switch, read exactly as the signed issuance route reads it
 * (`src/app/api/internal/venue-issuance/route.ts`): on only when
 * `VENUE_ISSUANCE_ENABLED` is exactly "true" and `VENUE_ISSUANCE_ENVIRONMENT`
 * names a known environment. It never reads a secret or a key epoch.
 */
export function resolveVenueIssuanceSwitch(env: Env = process.env): VenueIssuanceSwitch {
  const environment = env.VENUE_ISSUANCE_ENVIRONMENT;
  if (env.VENUE_ISSUANCE_ENABLED === "true" && (environment === "internal_test" || environment === "production")) {
    return { on: true, environment };
  }
  return { on: false };
}

/**
 * Whether a plan can be made right now. The console being on is not enough:
 * issuance has its own switch and its own environment, and when either is
 * missing the console says so plainly instead of failing on submit.
 */
export function canVenueConsoleIssue(env: Env = process.env): boolean {
  return resolveVenueConsoleGate(env).writesAllowed && resolveVenueIssuanceSwitch(env).on;
}
