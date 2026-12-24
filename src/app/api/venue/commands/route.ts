import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { sameOriginJsonPost } from "@/server/sponsor-report/proxy";
import { runVenueCommand } from "@/server/venue-console/commands";
import { answer, apiSeat, readJson } from "@/server/venue-console/session";

export const dynamic = "force-dynamic";

/** One change. The command reads the person's place on the team again, inside its own transaction. */
export async function POST(request: Request) {
  if (!sameOriginJsonPost(request)) return answer({ ok: false, reason: "invalid", message: "That change was not understood." }, 400);
  const who = await apiSeat({ name: "venue-command", most: 240 });
  if (who instanceof NextResponse) return who;
  const command = await readJson(request, 256_000);
  if (command === null) return answer({ ok: false, reason: "invalid", message: "That was too large to save." }, 400);
  return answer(await runVenueCommand(db, who.userId, command));
}
