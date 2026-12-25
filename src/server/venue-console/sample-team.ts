import type { Role } from "@/lib/venue-console/types";
import type { Organisation } from "./access";

/**
 * The invented people who work at a test venue once it has been filled with a
 * sample season. Each has a place on the team like anybody's, but it names
 * nobody who can sign in: `sample:<venue>:<key>` is not a user, and no user
 * can have that id. What they are called is kept here and nowhere else.
 *
 * `joined` and `seen` are days in the season as it was written; see `sample-season.ts`.
 */
export const SAMPLE_TEAM = {
  tomas: { name: "Tomás Brennan", mail: "tomas", role: "owner", joined: "2027-03-22", seen: "2027-10-11" },
  dara: { name: "Dara Flynn", mail: "dara", role: "manager", joined: "2027-03-02", seen: "2027-10-14" },
  siobhan: { name: "Siobhán Lacey", mail: "siobhan", role: "coordinator", joined: "2027-04-19", seen: "2027-10-13" },
  eoghan: { name: "Eoghan Mulcair", mail: "eoghan", role: "coordinator", joined: "2027-06-08", seen: "2027-10-12" },
  pauline: { name: "Pauline Hayes", mail: "accounts", role: "viewer", joined: "2027-03-09", seen: "2027-09-30" },
} as const satisfies Record<string, { name: string; mail: string; role: Role; joined: string; seen: string }>;
export type SampleKey = keyof typeof SAMPLE_TEAM;

export const sampleUser = (organisationId: string, key: SampleKey) => `sample:${organisationId}:${key}`;
export const isSampleUser = (userId: string) => userId.startsWith("sample:");
export const sampleMail = (o: Pick<Organisation, "slug">, name: string) => `${name}@${o.slug}.example`;

/** Who a sample place on the team belongs to. Always null in a real venue, whatever its rows say. */
export function samplePerson(o: Pick<Organisation, "id" | "slug" | "environment">, userId: string): { name: string; email: string } | null {
  if (o.environment !== "internal_test") return null;
  const key = (Object.keys(SAMPLE_TEAM) as SampleKey[]).find((k) => sampleUser(o.id, k) === userId);
  return key ? { name: SAMPLE_TEAM[key].name, email: sampleMail(o, SAMPLE_TEAM[key].mail) } : null;
}
