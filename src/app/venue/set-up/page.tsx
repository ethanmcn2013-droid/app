import { notFound } from "next/navigation";
import { SetUpVenue } from "@/components/venue-entry/client";
import { getCurrentUserOrNull } from "@/server/auth";
import { maySetUpVenues } from "@/server/venue-console/operator";
import { consoleOpen } from "@/server/venue-console/session";

/** For the people who run Signal Studio. Anyone else is told there is no such page. */
export default async function SetUpPage() {
  if (!consoleOpen()) notFound();
  if (!(await maySetUpVenues(await getCurrentUserOrNull()))) notFound();
  return <SetUpVenue />;
}
