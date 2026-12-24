/**
 * A signed-out visitor may resume only an address this app has: a wedding's
 * page, the same page with no wedding in front, or an old `/app` one. This is a
 * navigation hint, never authorization; the destination still proves Clerk
 * identity, Project membership, and access to any selected Task.
 */
import { isBarePage, readOldAddress } from "@/lib/projects/old-addresses";
import { BARE_HOME, parseWeddingSegment, splitWeddingPath, weddingUrl } from "@/lib/projects/wedding-address";
import { inviteAuthUrl, inviteReturnPath } from "./invite-intent";

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

type Known = Readonly<{ path: string; page: string; names: "wedding" | "nothing" }>;

/** The address, made again from the parts this app knows, or null. */
function knownAddress(pathname: string): Known | null {
  const { wedding, page } = splitWeddingPath(pathname);
  if (wedding) {
    const asked = parseWeddingSegment(wedding);
    if (!asked || !(page === "/welcome" || pageOf(page))) return null;
    const segment = asked.kind === "named" ? `${asked.name}-${asked.code}` : asked.id;
    return { path: weddingUrl(segment, page), page, names: "wedding" };
  }
  const old = pathname === BARE_HOME || pathname.startsWith(`${BARE_HOME}/`);
  if (!old && !isBarePage(pathname)) return null;
  const opens = pageOf(old ? pathname.slice(BARE_HOME.length) : pathname);
  return opens ? { path: pathname, page: opens, names: "nothing" } : null;
}

/**
 * The page a path opens. Every part is a plain word or an ID: nothing encoded,
 * empty or dotted, which could change what the address means.
 */
function pageOf(path: string): string | null {
  const parts = path === "" || path === "/" ? [] : path.slice(1).split("/");
  return parts.every((part) => SAFE_ID.test(part)) ? (readOldAddress(parts, {})?.page ?? null) : null;
}

function allowedQuery({ page, names }: Known, key: string, value: string): boolean {
  // Only an address with no wedding in it could name one after its question mark.
  if (key === "workspaceId" || key === "projectId") return names === "nothing" && SAFE_ID.test(value);
  if (key === "task") return page.startsWith("/tasks") && SAFE_ID.test(value);
  if (!page.startsWith("/timeline")) return false;
  if (key === "mode") return value === "view" || value === "edit";
  return (key === "view" && value === "guest") || (key === "share" && value === "open");
}

export function appAuthReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || value.length > 1024) return null;
  if (/[\\#\u0000-\u001f\u007f]/.test(value)) return null;
  const question = value.indexOf("?");
  const rawQuery = question === -1 ? "" : value.slice(question + 1);
  const known = knownAddress(question === -1 ? value : value.slice(0, question));
  if (!known || rawQuery.includes("?")) return null;
  if (!rawQuery) return known.path;
  const params = new URLSearchParams(rawQuery);
  const seen = new Set<string>();
  for (const [key, item] of params) {
    if (seen.has(key) || !allowedQuery(known, key, item)) return null;
    seen.add(key);
  }
  return `${known.path}?${params.toString()}`;
}

export function signInUrlForAppReturn(value: unknown): string {
  const path = appAuthReturnPath(value);
  return path ? `/sign-in?${new URLSearchParams({ redirect_url: path })}` : "/sign-in";
}

/** A present but rejected redirect must not be left to Clerk's URL parser. */
export function signInRedirectProps(value: unknown): {
  forceRedirectUrl?: string;
  signUpForceRedirectUrl?: string;
  signUpUrl?: string;
} {
  const invitePath = inviteReturnPath(value);
  if (invitePath) return {
    forceRedirectUrl: invitePath,
    signUpForceRedirectUrl: invitePath,
    signUpUrl: inviteAuthUrl("sign-up", invitePath),
  };
  if (value === undefined) return {};
  return { forceRedirectUrl: appAuthReturnPath(value) ?? BARE_HOME };
}
