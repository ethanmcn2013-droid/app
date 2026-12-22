import * as Sentry from "@sentry/nextjs";

const reported = new WeakMap<object, string>();

/**
 * Reports an error once and answers with the reference support can look up.
 *
 * React may run an error screen's first render more than once. Sentry sends an
 * error it has already seen only the first time, yet still answers the second
 * call with a new id, so the screen would show a reference nobody received.
 * The first id is remembered with the error itself.
 */
export function errorReference(error: unknown, report: (error: unknown) => string = Sentry.captureException): string {
  if (typeof error !== "object" || error === null) return report(error);
  const known = reported.get(error);
  if (known) return known;
  const id = report(error);
  reported.set(error, id);
  return id;
}
