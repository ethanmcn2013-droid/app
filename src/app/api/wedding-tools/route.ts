import { isDemoMode } from "@/lib/access-mode";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { answerTools } from "@/server/wedding/tools/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** What an open page of Guests, Money or Seating sends, and what it asks for. */
export const POST = (request: Request) => answerTools(request, { database: db, who: getCurrentUser, demo: isDemoMode() });
