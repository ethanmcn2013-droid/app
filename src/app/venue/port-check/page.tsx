import { readFileSync } from "node:fs";
import { OpenConsole, NoVenue, SetUpVenue } from "@/components/venue-entry/client";
export default async function P({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const f = (await searchParams).f ?? "full";
  if (f === "gate") return <NoVenue clerk={false} setUp />;
  if (f === "setup") return <SetUpVenue />;
  return <OpenConsole clerk={false} initial={JSON.parse(readFileSync(`C:/Users/ethan/AppData/Local/Temp/claude/s/622912141881/scratchpad/port/${f.replace(/\W/g, "")}.json`, "utf8"))} />;
}
