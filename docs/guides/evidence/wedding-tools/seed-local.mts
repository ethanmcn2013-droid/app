// Usage (from the worktree root): node --import tsx docs/guides/evidence/wedding-tools/seed-local.mts <file.db>
// A local database for the rendered checks: the dev user "david" planning an
// invented wedding with 150 dinner guests, a payment coming due and one live
// reply link whose secret is printed. Invented names only; never production.
import { createHash, randomBytes } from "node:crypto";
import { readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@libsql/client";

const file = process.argv[2];
if (!file) throw new Error("Give a database file path.");
rmSync(file, { force: true });
const db = createClient({ url: pathToFileURL(file).href });
await db.execute("PRAGMA foreign_keys = OFF");
for (const f of readdirSync("drizzle").filter((n) => /^\d{4}_.+\.sql$/.test(n) && n >= "0014_").sort()) {
  await db.executeMultiple(readFileSync(join("drizzle", f), "utf8"));
}
const now = Math.floor(Date.now() / 1000);
const ws = "p-mara-finn-wedding";
const run = (sql: string, args: (string | number | null)[] = []) => db.execute({ sql, args });
await run("INSERT OR IGNORE INTO users (id, clerk_id, handle, name, email, initials, color) VALUES ('david','david','david','Mara Quinlan','mara@example.test','MQ','fixture'), ('finn','finn','finn','Finn Ferris','finn@example.test','FF','fixture')");
await run("INSERT INTO workspaces (id, slug, name, owner_user_id, active_domain, primary_date) VALUES (?, 'mara-finn', 'Mara & Finn', 'david', 'wedding', '2027-06-12')", [ws]);
await run("INSERT INTO workspace_members (workspace_id, user_id, role) VALUES (?, 'david', 'owner'), (?, 'finn', 'member')", [ws, ws]);
await run("INSERT INTO wedding_settings (workspace_id, currency, meals_on, dinner_places, reply_by, venue, place, ceremony_time, evening_time, budget_cents, updated_at) VALUES (?, 'EUR', 1, 170, '2027-04-30', 'Glenmore House', 'Co. Wicklow', '2 o’clock', '8 o’clock', 2400000, ?)", [ws, now]);
const firsts = ["Orla", "Tadhg", "Ríona", "Cathal", "Saoirse", "Donnacha", "Áine", "Fiachra", "Clodagh", "Odhrán", "Bláthnaid", "Ruairí", "Niamh", "Colm", "Gráinne"];
const lasts = ["Quinlan", "Ferris", "Tolan", "Mulvey", "Garrihy", "Breslin", "Costigan", "Hegarty", "Lenihan", "Mackey", "Nolan", "Prendergast", "Rafferty", "Scanlon", "Treacy", "Whelan", "Brannigan"];
let g = 0;
for (let h = 0; h < 52; h++) {
  const last = lasts[h % lasts.length]! + (h >= lasts.length ? ` ${["Óg", "Beag", "Mór"][Math.floor(h / lasts.length) - 1]}` : "");
  const id = `wh-${h}`;
  const size = h < 46 ? 3 : 2;
  const replied = h < 40;
  await run("INSERT INTO wedding_households (id, workspace_id, name, invited_to, invitation, created_by, created_at, updated_at, reply_via, replied_at) VALUES (?, ?, ?, ?, ?, 'david', ?, ?, ?, ?)",
    [id, ws, `${last} household`, "day", h < 48 ? "sent" : "not_sent", now + h, now + h, replied ? "link" : null, replied ? now : null]);
  for (let i = 0; i < size; i++, g++) {
    await run("INSERT INTO wedding_guests (id, workspace_id, household_id, first_name, last_name, rsvp, meal, dietary, is_child, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [`wg-${g}`, ws, id, firsts[g % firsts.length]!, last, replied ? "attending" : "awaiting", replied ? "no_preference" : "not_provided", g % 23 === 0 ? "Coeliac" : null, i === 2 && h % 4 === 0 ? 1 : 0, i, now, now]);
  }
}
await run("INSERT INTO wedding_costs (id, workspace_id, name, category, state, amount_cents, supplier, sort_order, created_at, updated_at) VALUES ('wc-venue', ?, 'Venue', 'Venue and food', 'booked', 1200000, 'Glenmore House', 0, ?, ?)", [ws, now, now]);
await run("INSERT INTO wedding_payments (id, workspace_id, cost_id, label, amount_cents, due, sort_order, created_at, updated_at) VALUES ('wp-1', ?, 'wc-venue', 'Second payment', 400000, '2027-01-15', 0, ?, ?)", [ws, now, now]);
// A cost whose category is none of the five groups (it lists under "Other"),
// with a payment due today so the Calendar shows it in this week.
const today = new Date().toISOString().slice(0, 10);
await run("INSERT INTO wedding_costs (id, workspace_id, name, category, state, amount_cents, supplier, sort_order, created_at, updated_at) VALUES ('wc-boat', ?, 'Boat to the island', 'Boat trip', 'booked', 60000, 'Inis Ferries', 1, ?, ?)", [ws, now, now]);
await run("INSERT INTO wedding_payments (id, workspace_id, cost_id, label, amount_cents, due, sort_order, created_at, updated_at) VALUES ('wp-2', ?, 'wc-boat', 'Deposit', 15000, ?, 0, ?, ?)", [ws, today, now, now]);
const secret = randomBytes(32).toString("base64url");
await run("UPDATE wedding_households SET reply_token_hash = ?, reply_link_at = ? WHERE id = 'wh-41'", [createHash("sha256").update(secret, "utf8").digest("hex"), now]);
console.log(JSON.stringify({ file, workspace: ws, guests: g, replySecret: secret }));
db.close();
