import { isRedirectError } from "next/dist/client/components/redirect-error";
import { routeKey } from "@/lib/projects/route-snapshot";

/** Next rejects a client Server Action promise with this control-flow error
 * while following redirect(). Only the destination this selection requested
 * may continue waiting for its server-verified route snapshot. The server uses
 * the Project's current name, which may be newer than the one on screen, so the
 * two are compared as routes and not as text. */
export function isExpectedProjectSwitchRedirect(error: unknown, destination: string): boolean {
  if (!isRedirectError(error)) return false;
  const went = error.digest.split(";").slice(2, -2).join(";");
  return went.startsWith("/") && routeKey(went) === routeKey(destination);
}
