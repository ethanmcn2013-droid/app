import "server-only";
import { randomBytes, createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import type * as schema from "@/server/db/schema";
import { organisationMembers, organisations } from "@/server/db/schema";
import { can, type Action } from "@/lib/venue-console/types";

/**
 * A venue is its own tenant. Everything the console reads or writes starts
 * from the one membership of the signed-in person, and carries that venue's id
 * from there on. An id sent by a browser is only ever matched inside it.
 */
export type VenueDb = LibSQLDatabase<typeof schema>;
export type VenueTx = Parameters<Parameters<VenueDb["transaction"]>[0]>[0];
export type VenueReader = Pick<VenueDb, "select">;
export type Organisation = typeof organisations.$inferSelect;
export type Member = typeof organisationMembers.$inferSelect;
export type Seat = Readonly<{ organisation: Organisation; member: Member }>;

export class VenueRefusal extends Error {
  constructor(public readonly reason: "invalid" | "forbidden" | "stale" | "limit" | "started" | "unavailable", message: string) { super(message); }
}
export const refuse = (reason: VenueRefusal["reason"], message: string): never => { throw new VenueRefusal(reason, message); };

/** The venue this person works for, or null. Paused people have none. */
export async function seatOf(reader: VenueReader, userId: string): Promise<Seat | null> {
  const [row] = await reader.select({ organisation: organisations, member: organisationMembers }).from(organisationMembers)
    .innerJoin(organisations, eq(organisations.id, organisationMembers.organisationId))
    .where(and(eq(organisationMembers.userId, userId))).limit(1);
  return row && row.member.pausedAt === null ? row : null;
}
export function need(seat: Seat, action: Action): void {
  if (!can(seat.member.role, action)) refuse("forbidden", "That is not part of your role. An owner can change it.");
}

export const newId = (prefix: "org" | "om" | "oi" | "op" | "oe") => `${prefix}_${randomBytes(12).toString("hex")}`;
/** 47 characters, so it can never be taken for a project invitation. Only its hash is kept. */
export const newInviteToken = () => `org-${randomBytes(32).toString("base64url")}`;
export const isInviteToken = (v: unknown): v is string => typeof v === "string" && /^org-[A-Za-z0-9_-]{43}$/.test(v);
export const hashInviteToken = (token: string) => createHash("sha256").update(`venue-invite:v1:${token}`).digest("hex");
