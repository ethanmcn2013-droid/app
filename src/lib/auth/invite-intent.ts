/** Only an exact, local invite path may override the normal auth destination. */
export function inviteReturnPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^\/invite\/([A-Za-z0-9_-]{1,128})\/?$/.exec(value);
  return match ? `/invite/${match[1]}` : null;
}

/**
 * A gift link, exactly. Someone new signs up from it, and the gift is only
 * theirs once they are back on its page, so signing up must end there and not
 * at the ordinary welcome.
 */
export function giftReturnPath(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match = /^\/redeem\/([A-Za-z0-9-]{1,64})\/?(\?open=1)?$/.exec(value);
  return match ? `/redeem/${match[1]}${match[2] ?? ""}` : null;
}

/** The two places signing in or up must always go back to: an invitation and a gift. */
export const mustReturnPath = (value: unknown): string | null => inviteReturnPath(value) ?? giftReturnPath(value);

export function inviteAuthUrl(mode: "sign-in" | "sign-up", invitePath: string): string {
  const path = mustReturnPath(invitePath);
  if (!path) throw new Error("Invalid invite return path.");
  return `/${mode}?${new URLSearchParams({ redirect_url: path })}`;
}
