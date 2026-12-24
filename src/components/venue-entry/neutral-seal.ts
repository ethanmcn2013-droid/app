import type { SealSpec } from "@/lib/venue-console/types";

/** A venue that has not chosen its seal yet uses its first letter. */
export const neutralSeal = (venue: string): SealSpec => {
  const letter = /\p{L}/u.exec(venue.replace(/^the\s+/i, ""))?.[0]?.toUpperCase() ?? "S";
  return { mark: { id: "initial", name: letter, text: letter }, border: "line", line: "", name: venue };
};
