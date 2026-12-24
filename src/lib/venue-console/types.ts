import type { Plan, Room } from "./room";

/** What travels between the venue console and the server. Pure: shared by both. */

export type Role = "owner" | "manager" | "coordinator" | "viewer";
export type Action = "couples" | "give" | "draft" | "publish" | "seal" | "team" | "owners";
export const ROLES: { id: Role; label: string; line: string; can: Action[] }[] = [
  { id: "owner", label: "Owner", line: "Everything, including other owners and the account.", can: ["couples", "give", "draft", "publish", "seal", "team", "owners"] },
  { id: "manager", label: "Manager", line: "Runs the console day to day. Cannot change owners.", can: ["couples", "give", "draft", "publish", "seal", "team"] },
  { id: "coordinator", label: "Coordinator", line: "Gives plans, looks after couples and drafts layouts.", can: ["couples", "give", "draft"] },
  { id: "viewer", label: "Viewer", line: "Sees activity and published layouts. No couples.", can: [] },
];
export const roleOf = (id: Role) => ROLES.find((r) => r.id === id)!;
export const can = (role: Role, action: Action) => roleOf(role).can.includes(action);

export type SealLayer = { d: string; clear?: boolean; twin?: boolean };
export type SealMark = { id: string; name: string; why?: string; text?: string; art?: SealLayer[]; fit?: { x: number; y: number; k: number } };
export type SealBorder = "line" | "pearls" | "laurel" | "name";
export type SealSpec = { mark: SealMark; border: SealBorder; line: string; name: string; blank?: boolean };

export type Person = { id: string; name: string; email: string; role: Role; joined: string; seen: string; paused?: boolean };
export type Invite = { id: string; email: string; role: Role; by: string; sent: string };
export type LayoutRef = { id: string; version: number; on: string };
/** `state` is all a venue learns about a plan's use: given and waiting, or started. */
export type Couple = {
  id: string; a: string; b: string; date: string | null; email: string; phone?: string; notes?: string;
  state: "waiting" | "started"; given: string; started?: string; carer: string;
  layout?: LayoutRef; offer?: LayoutRef; coming?: number; asked?: string; sent?: { n: number; on: string; was?: number };
};
export type Snapshot = { version: number; on: string; plan: Plan; room: Room; name: string; note: string; canMove: boolean };
export type Layout = {
  id: string; roomId: string; name: string; note: string; canMove: boolean; plan: Plan; revision: number;
  published: Snapshot | null; versions: Snapshot[]; offered: boolean; hand?: boolean; asked?: { who: string; on: string }; guests?: number; only?: string;
};
/** `what` is the sentence, then optionally `|plan id|joining word`. `who` is a person's id, or `couple:<plan id>`. */
export type LogEntry = { id: string; who: string; what: string; on: string };

export const TOOLS = ["guests", "tasks", "timeline", "seating", "money"] as const;
export type Tool = (typeof TOOLS)[number];
export type ToolId = Tool | "all";
/** A count of fewer couples than this is never given as a number. It arrives as 1. */
export const FEWEST = 3;
/** Totals across every couple. `days` holds only days somebody used something. */
export type UseTotals = { days: Record<string, Partial<Record<ToolId, number>>>; week: Record<ToolId, number>; month: Record<ToolId, number> };

export type VenueState = {
  me: string; people: Person[]; invites: Invite[]; couples: Couple[]; rooms: Room[]; layouts: Layout[]; log: LogEntry[];
  seal: SealSpec | null; sealLive: SealSpec | null; sealVersion: number;
  venue: { name: string; joined: string }; today: string;
  year: { start: string; end: string; renews: string }; allowance: number; given: number;
  /** Null while use is not counted, or while too few couples are planning to hide in a total. */
  use: UseTotals | null;
  may: { give: boolean; draw: boolean };
};

export type LayoutDraft = { id: string; roomId: string; name: string; note: string; canMove: boolean; plan: Plan; guests?: number; hand?: boolean; only?: string };
export type VenueCommand =
  | { do: "give"; key: string; a: string; b: string; date: string | null; email?: string; phone?: string; notes?: string; carer: string }
  | { do: "plan_link"; id: string }
  | { do: "withdraw"; id: string }
  | { do: "couple_save"; id: string; a: string; b: string; date: string | null; email: string; phone: string }
  | { do: "couple_notes"; id: string; notes: string }
  | { do: "couple_carer"; id: string; carer: string }
  | { do: "count_set"; id: string; n: number }
  | { do: "count_ask"; ids: string[] }
  | { do: "offer_yes"; id: string }
  | { do: "offer_back"; id: string }
  | { do: "layout_save"; layout: LayoutDraft; revision: number | null }
  | { do: "layout_publish"; id: string; name: string; tell: boolean; revision: number }
  | { do: "own_send"; id: string; revision: number }
  | { do: "layout_offer"; id: string; on: boolean }
  | { do: "layout_ask"; id: string }
  | { do: "layout_delete"; id: string }
  | { do: "room_save"; room: Room }
  | { do: "room_delete"; id: string }
  | { do: "seal_save"; seal: SealSpec }
  | { do: "seal_use"; seal: SealSpec }
  | { do: "invite"; emails: string[]; role: Role }
  | { do: "invite_link"; id: string }
  | { do: "invite_cancel"; id: string }
  | { do: "member_role"; id: string; role: Role }
  | { do: "member_pause"; id: string; on: boolean }
  | { do: "member_remove"; id: string; to: string };

/** `made` is what only the server could make: a new plan's id and link, invitation links, or a layout's new revision. */
export type VenueMade = { id?: string; link?: string; links?: { email: string; link: string }[]; revision?: number; version?: number };
export type VenueReply = { ok: true; made?: VenueMade } | { ok: false; reason: "invalid" | "forbidden" | "stale" | "limit" | "started" | "unavailable"; message: string };
