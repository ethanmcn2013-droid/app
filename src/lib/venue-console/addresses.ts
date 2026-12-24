/** The console's own addresses. A venue has no wedding in front of its pages. */
export const VENUE_HOME = "/venue";
export const VENUE_SIGN_IN = "/venue/sign-in";
export const VENUE_SET_UP = "/venue/set-up";
export const VENUE_JOIN = "/venue/join";

/** Only an exact, local join address may be carried through sign-in. */
export function venueJoinReturn(value: unknown): string | null {
  const match = typeof value === "string" ? /^\/venue\/join\/(org-[A-Za-z0-9_-]{43})\/?$/.exec(value) : null;
  return match ? `${VENUE_JOIN}/${match[1]}` : null;
}
export const venueSignInUrl = (join?: string | null) => (join ? `${VENUE_SIGN_IN}?${new URLSearchParams({ redirect_url: join })}` : VENUE_SIGN_IN);
