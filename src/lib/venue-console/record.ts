import { roleOf, type Role } from "./types";

/**
 * The venue's record. An event keeps its kind and a few plain facts, never a
 * couple's name or an email address; the sentence is made when it is read, so
 * erasing a person or a couple leaves nothing of theirs behind.
 */
export type RecordDetail = { name?: string; version?: number; n?: number; role?: Role; how?: string };
const a = (r?: Role) => (r === "owner" ? "an owner" : `a ${roleOf(r ?? "viewer").label.toLowerCase()}`);
const SAY: Record<string, (d: RecordDetail) => string> = {
  plan_given: () => "gave a plan", plan_withdrawn: () => "withdrew a plan", plan_link: () => "copied the link for|for",
  couple_saved: () => "changed a couple’s details", couple_carer: () => "changed who looks after a couple",
  count_set: (d) => `set the final number to ${d.n}|for`, count_asked: (d) => (d.n === 1 ? "asked for the final number" : `asked ${d.n} couples for their final number`),
  count_sent: (d) => `sent their final number, ${d.n}`,
  couple_chose: (d) => `chose ${d.name}`, couple_yes: () => "said yes to a changed room", couple_no: () => "kept the room they had",
  offer_yes: () => "recorded a yes by phone, for the changed room sent", offer_back: () => "took back a room change", own_sent: () => "sent a changed room", own_deleted: () => "deleted a changed room",
  layout_started: () => "started a layout", layout_published: (d) => `published ${d.name}, version ${d.version}`, layout_stopped: (d) => `stopped offering ${d.name}`, layout_offered: (d) => `offered ${d.name} again`,
  layout_asked: (d) => `asked for ${d.name} to be published`, layout_deleted: (d) => `deleted ${d.name}`,
  room_added: (d) => `added ${d.name}`, room_changed: (d) => `changed ${d.name}`, room_deleted: (d) => `deleted ${d.name}`,
  seal_used: () => "published the seal",
  invited: (d) => (d.n === 1 ? `invited someone as ${a(d.role)}` : `invited ${d.n} people as ${roleOf(d.role ?? "viewer").label.toLowerCase()}s`), invite_link: () => "made a new invitation link", invite_cancelled: () => "cancelled an invitation",
  joined: (d) => `joined as ${a(d.role)}`, role_changed: (d) => `made someone ${a(d.role)}`, paused: () => "paused someone’s access", unpaused: () => "gave someone their access back", removed: () => "removed someone from the team",
};
export const RECORD_KINDS = Object.keys(SAY);
/** The sentence, then the couple it is about and the word that joins them: `gave a plan|op_…|to`. */
export function recordLine(kind: string, detail: RecordDetail, planId: string | null): string {
  const [what = "", join] = (SAY[kind]?.(detail) ?? "made a change").split("|");
  return planId ? `${what}|${planId}${join ? `|${join}` : ""}` : what;
}
