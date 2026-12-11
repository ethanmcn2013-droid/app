/**
 * The shape of a venue staff invitation token (decision 11).
 *
 * `org-` and 43 base64url characters, from `generateShareSecret()`. A project
 * invite token is 43 characters with no prefix (`src/server/actions/settings.ts`,
 * `mintInviteToken`), so the 47-character shape cannot be taken for one, and
 * `/invite/<token>` still fits `inviteReturnPath` (`src/lib/auth/invite-intent.ts`).
 * Only the token's SHA-256 is ever stored; the token itself leaves the server
 * only inside the invitation email.
 *
 * Pure: imports nothing from the server (pin P12 console).
 */
export const ORGANISATION_INVITATION_TOKEN = /^org-[A-Za-z0-9_-]{43}$/;

export function isOrganisationInvitationToken(value: unknown): value is string {
  return typeof value === "string" && ORGANISATION_INVITATION_TOKEN.test(value);
}
