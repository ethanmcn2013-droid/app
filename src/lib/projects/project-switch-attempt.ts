/**
 * One explicit Project switch, retried once — the client half of
 * `switchActiveProjectAction`, kept pure so the retry rule can be driven
 * directly (live QA P1, 10 Dec 2026).
 *
 * ── Why a retry at all ─────────────────────────────────────────────────────
 *
 * The first switch after a page has idled could fail with "Couldn't open B.
 * You're still in the current project." and the same click a moment later
 * worked, with no console error and every request answering 200. The action
 * is the only place that fails that way without a redirect: it reauthenticates
 * on every call, and an expired Clerk session token makes that fail in one of
 * two shapes —
 *
 *   - the proxy's `auth.protect()` sees a signed-out non-document request and
 *     redirects it to sign-in; the action fetch follows that to an HTML page,
 *     and Next rejects with "An unexpected response was received from the
 *     server" (a non-redirect throw);
 *   - or, past the proxy, `getCurrentUser()` (which also makes a Clerk API
 *     call and a provisioning read) throws, and the action's catch returns
 *     `{ ok: false, reason: "unavailable" }`.
 *
 * By the retry, Clerk's browser runtime has refreshed the token. So on exactly
 * those two outcomes the switch refreshes the session and asks once more.
 * Every other refusal (`archived`, `disabled`, `invalid-*`) is deterministic
 * and is reported at once. The action is idempotent: it validates, writes the
 * cookie last and redirects, so asking twice can never commit two Projects.
 */

/** The action's failure reasons, as the client sees them. */
export type SwitchFailureReason =
  | "disabled"
  | "invalid-project"
  | "invalid-destination"
  | "unavailable"
  | "archived";

export type SwitchAttemptOutcome =
  /** The action redirected to the requested destination; wait for its snapshot. */
  | Readonly<{ kind: "redirected" }>
  | Readonly<{ kind: "failed"; reason: SwitchFailureReason; attempts: number }>
  /** A newer selection took over between attempts; report nothing. */
  | Readonly<{ kind: "superseded" }>;

export const SWITCH_ATTEMPTS = 2;

export async function attemptProjectSwitch(input: {
  /** Calls the Server Action once. Resolves to a failure, or to nothing on a resolved redirect. */
  run: () => Promise<Readonly<{ reason: SwitchFailureReason }> | null | undefined | void>;
  /** True only for the redirect to this selection's own destination. */
  isExpectedRedirect: (error: unknown) => boolean;
  /** Refreshes the browser's session before the retry. Optional; failures are ignored. */
  refreshSession?: () => Promise<unknown>;
  /** False once a newer selection owns the guard. */
  isCurrent: () => boolean;
}): Promise<SwitchAttemptOutcome> {
  for (let attempt = 1; ; attempt += 1) {
    let reason: SwitchFailureReason;
    try {
      const result = await input.run();
      if (!result) return { kind: "redirected" };
      reason = result.reason;
    } catch (error) {
      if (input.isExpectedRedirect(error)) return { kind: "redirected" };
      reason = "unavailable";
    }
    if (reason !== "unavailable" || attempt >= SWITCH_ATTEMPTS) {
      return { kind: "failed", reason, attempts: attempt };
    }
    if (!input.isCurrent()) return { kind: "superseded" };
    try {
      await input.refreshSession?.();
    } catch {
      // A refresh that fails leaves the retry to report the real outcome.
    }
    if (!input.isCurrent()) return { kind: "superseded" };
  }
}
