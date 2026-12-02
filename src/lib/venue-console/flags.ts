/**
 * The venue console switch.
 *
 * Server-controlled, in the same shape as `src/lib/planning/flags.ts`: off in
 * production unless `VENUE_CONSOLE_ENABLED` says otherwise, on in test and
 * development so the surface can be built and rehearsed.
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

function envBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value.trim() === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

export type VenueConsoleGate = Readonly<{
  /** Show the way in, and render the console. */
  entryVisible: boolean;
  /** Accept a new plan, a resend, a withdrawal or a staff change. */
  writesAllowed: boolean;
}>;

export function isVenueConsoleEnabled(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  return envBoolean(env[VENUE_CONSOLE_ENV_KEY], env.NODE_ENV !== "production");
}

/**
 * One answer for both questions today. They are kept as two fields so a
 * read-only wind-down (console visible, writes closed) is a change here and
 * not a hunt through every action.
 */
export function resolveVenueConsoleGate(
  env: Readonly<Record<string, string | undefined>> = process.env,
): VenueConsoleGate {
  const enabled = isVenueConsoleEnabled(env);
  return { entryVisible: enabled, writesAllowed: enabled };
}

/**
 * Whether a plan can be made right now. The console being on is not enough:
 * issuance has its own switch and its own environment, and when either is
 * missing the console says so plainly instead of failing on submit.
 */
export function canVenueConsoleIssue(
  env: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const environment = env.VENUE_ISSUANCE_ENVIRONMENT;
  return (
    resolveVenueConsoleGate(env).writesAllowed &&
    env.VENUE_ISSUANCE_ENABLED === "true" &&
    (environment === "internal_test" || environment === "production")
  );
}
