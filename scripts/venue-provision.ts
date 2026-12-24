/**
 * Sets up a venue in the console and prints the link its owner joins with.
 *
 *   node --import tsx --import ./src/test/register-server-only.mjs scripts/venue-provision.ts \
 *     --slug sample-house --name "Sample House" --owner owner@example.com --allowance 40 \
 *     --kind pilot --ends 2027-12-31 [--test] [--again] [--confirm]
 *
 * Uses TASKS_DATABASE_URL and TASKS_AUTH_TOKEN, or the local tasks.db without
 * them. Nothing is written without --confirm. With --again, a venue
 * already set up gets a new owner link and changes nothing else, which is also
 * how a venue left with no owner gets one back. `--test` marks an invented
 * venue, whose plans never count as customers. The link is shown once; it
 * works for seven days, and only for that address.
 */
import { parseArgs } from "node:util";
import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "@/server/db/schema";
import { APP_ORIGIN } from "@/lib/product-urls";
import { provisionVenue, type NewVenue } from "@/server/venue-console/provision";

const { values: v } = parseArgs({ options: {
  slug: { type: "string" }, name: { type: "string" }, owner: { type: "string" }, allowance: { type: "string" }, kind: { type: "string", default: "pilot" },
  ends: { type: "string" }, test: { type: "boolean", default: false }, again: { type: "boolean", default: false }, confirm: { type: "boolean", default: false },
} });
const url = process.env.TASKS_DATABASE_URL ?? "file:tasks.db";
const missing = (["slug", "name", "owner", "allowance", "ends"] as const).filter((k) => !v[k]);
if (missing.length || !["pilot", "founding", "standard"].includes(v.kind!)) {
  console.error(`Missing or wrong: ${missing.map((k) => `--${k}`).join(", ") || "--kind"}`);
  process.exit(1);
}
const venue: NewVenue = { slug: v.slug!, name: v.name!, owner: v.owner!, allowance: Number(v.allowance), kind: v.kind as NewVenue["kind"], endsOn: v.ends!, again: v.again, environment: v.test ? "internal_test" : "production" };
console.log(`${v.confirm ? "Setting up" : "Would set up"} ${venue.name} (${venue.slug}), ${venue.environment}, ${venue.allowance} plans a year, on ${url.startsWith("file:") ? url : "the remote database"}.`);
async function main() {
  if (!v.confirm) return;
  const client = createClient({ url, authToken: process.env.TASKS_AUTH_TOKEN });
  const made = await provisionVenue(drizzle(client, { schema }), venue);
  console.log(`Owner link, shown once: ${url.startsWith("file:") ? "http://localhost:3000" : APP_ORIGIN}${made.path}`);
  client.close();
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "It did not save.");
  process.exitCode = 1;
});
