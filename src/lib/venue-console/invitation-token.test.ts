import assert from "node:assert/strict";
import { test } from "node:test";
import { inviteReturnPath } from "../auth/invite-intent";
import { isOrganisationInvitationToken, ORGANISATION_INVITATION_TOKEN } from "./invitation-token";

// Invented tokens with the real shapes. A project invite token is 32 random
// bytes in base64url: 43 characters, no prefix (`mintInviteToken`).
const BODY = "Ab3_dEf-Gh1jKlMn0pQrStUvWxYz012345678-_abcd";
const ORGANISATION_TOKEN = `org-${BODY}`;
const PROJECT_TOKEN = "Zy9-xWv_Ut8sRqPo7nMlKj6iHgFe5dCb4aZ3yX2w1V0";
const PROJECT_SHAPE = /^[A-Za-z0-9_-]{43}$/;

test("the invented tokens have the shapes they stand for", () => {
  assert.equal(BODY.length, 43);
  assert.equal(ORGANISATION_TOKEN.length, 47);
  assert.match(PROJECT_TOKEN, PROJECT_SHAPE);
});

test("a project invite token is not an organisation token, and the reverse", () => {
  assert.equal(isOrganisationInvitationToken(PROJECT_TOKEN), false);
  assert.equal(isOrganisationInvitationToken(ORGANISATION_TOKEN), true);
  assert.doesNotMatch(ORGANISATION_TOKEN, PROJECT_SHAPE, "an organisation token is never taken for a project token");
  // A project-length token that happens to begin "org-" is still a project token.
  const lookalike = `org-${BODY.slice(0, 39)}`;
  assert.match(lookalike, PROJECT_SHAPE);
  assert.equal(isOrganisationInvitationToken(lookalike), false);
});

test("only the exact organisation shape passes", () => {
  for (const value of [
    `org-${BODY}x`, `org-${BODY.slice(1)}`, `ORG-${BODY}`, `org_${BODY}`, `org-${BODY.slice(0, 42)}=`, `org-${BODY.slice(0, 42)}.`,
    ` org-${BODY}`, `org-${BODY}\n`, "", null, undefined, 47, { token: ORGANISATION_TOKEN }, [ORGANISATION_TOKEN],
  ]) {
    assert.equal(isOrganisationInvitationToken(value), false, JSON.stringify(value));
  }
  assert.equal(ORGANISATION_INVITATION_TOKEN.source, "^org-[A-Za-z0-9_-]{43}$");
});

test("an organisation token's path survives inviteReturnPath", () => {
  assert.equal(inviteReturnPath(`/invite/${ORGANISATION_TOKEN}`), `/invite/${ORGANISATION_TOKEN}`);
  assert.equal(inviteReturnPath(`/invite/${ORGANISATION_TOKEN}/`), `/invite/${ORGANISATION_TOKEN}`);
  assert.equal(inviteReturnPath(`/invite/${PROJECT_TOKEN}`), `/invite/${PROJECT_TOKEN}`);
});
