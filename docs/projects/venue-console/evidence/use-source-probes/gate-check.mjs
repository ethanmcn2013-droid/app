/* Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the App path was changed: it is now
 * worked out from this file's place in docs/projects/venue-console/evidence/use-source-probes/. The folder
 * was renamed from use-source-scratch/ and this comment no longer calls the file scratch. */
/* Probe for prove-use-source.md: what the App's static tenant gate
 * says about three ways of writing the venue use read. Reads the App's rules
 * file; writes nothing. Run with plain node. */
import { fileURLToPath, pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

const APP = fileURLToPath(new URL("../../../../../", import.meta.url)).replace(/[\\/]$/, "");
const { classifyRead, TENANT_SURFACES, statements } = await import(pathToFileURL(`${APP}/src/server/tenant-scope-rules.mjs`).href);
const tasks = TENANT_SURFACES.find((s) => s.id === "tasks");

const shapes = {
  "A. chain starts at the usage table, grant only joined": `
    const rows = await database.select({ at: sponsoredUseIntents.createdAt })
      .from(sponsoredUseIntents)
      .innerJoin(entitlements, eq(entitlements.id, sponsoredUseIntents.entitlementId))
      .where(eq(sponsoredUseIntents.kind, "event"))`,
  "B. chain starts at the grant, no waiver, left join on the choice": `
    const rows = await database.select({ at: sponsoredUseIntents.createdAt })
      .from(entitlements)
      .innerJoin(sponsoredUseIntents, eq(sponsoredUseIntents.entitlementId, entitlements.id))
      .leftJoin(userPreferences, eq(userPreferences.userId, entitlements.userId))
      .where(and(eq(entitlements.source, "comp"), eq(sponsoredUseIntents.kind, "event")))`,
  "C. as B, with the written justification": `
    // isolation-ok: venue-scoped total over this venue's own plans.
    const rows = await database.select({ at: sponsoredUseIntents.createdAt })
      .from(entitlements)
      .innerJoin(sponsoredUseIntents, eq(sponsoredUseIntents.entitlementId, entitlements.id))
      .leftJoin(userPreferences, eq(userPreferences.userId, entitlements.userId))
      .where(and(eq(entitlements.source, "comp"), eq(sponsoredUseIntents.kind, "event")))`,
  "D. raw SQL through client.execute": `
    const rows = await client.execute({ sql: "SELECT ... FROM sponsored_use_intents i JOIN entitlements e ON e.id = i.entitlement_id", args })`,
};
for (const [name, stmt] of Object.entries(shapes)) console.log(name, "=>", JSON.stringify(classifyRead(stmt, tasks)));

/* The existing census read in provenance.ts, as the gate sees it today. */
const src = readFileSync(`${APP}/src/server/sponsored-use/provenance.ts`, "utf8");
for (const stmt of statements(src)) {
  const read = classifyRead(stmt, tasks);
  if (read && read.table === "entitlements") console.log("provenance.ts entitlements read =>", JSON.stringify(read));
}
