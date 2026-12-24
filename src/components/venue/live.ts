import type { VenueState } from "@/lib/venue-console/types";

/**
 * The facts of this venue that every page reads: set once before the console
 * first draws, and again whenever the server is asked for a fresh copy.
 */
export let TODAY = "";
export let VENUE = "";
export let YEAR_START = "";
export let YEAR_END = "";
export let RENEWS = "";
export let ALLOWANCE = 0;

export function setLive(s: Pick<VenueState, "today" | "venue" | "year" | "allowance">) {
  TODAY = s.today;
  VENUE = s.venue.name;
  YEAR_START = s.year.start;
  YEAR_END = s.year.end;
  RENEWS = s.year.renews;
  ALLOWANCE = s.allowance;
}
