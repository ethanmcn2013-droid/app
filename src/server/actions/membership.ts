"use server";

import { answered } from "@/server/action-refusal";
import {
  acceptInviteAction,
  deleteWorkspaceAction,
  inviteMemberByEmailAction,
  removeMemberAction,
  revokePendingInviteAction,
  setMemberRoleAction,
} from "@/server/actions/settings";

/**
 * What the invite page and Settings call to change who is on a Project, or to
 * delete it. Each passes straight to the action in `settings.ts`, which does
 * all the authorizing, and returns a refusal as an answer the page can show.
 */

export async function acceptInvite(token: string) {
  return answered(() => acceptInviteAction(token));
}

export async function inviteMember(email: string, role: "member" | "owner", projectId?: string) {
  return answered(() => inviteMemberByEmailAction(email, role, projectId));
}

export async function removeMember(userId: string, projectId?: string) {
  return answered(() => removeMemberAction(userId, projectId));
}

export async function setMemberRole(userId: string, role: "owner" | "member", projectId?: string) {
  return answered(() => setMemberRoleAction(userId, role, projectId));
}

export async function revokeInvite(token: string, projectId?: string) {
  return answered(() => revokePendingInviteAction(token, projectId));
}

export async function deleteWorkspace(projectId?: string) {
  return answered(() => deleteWorkspaceAction(projectId));
}
