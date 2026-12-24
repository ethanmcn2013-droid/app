import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { createClient } from '@libsql/client';
import { defaultRoot } from './migration-ledger.mjs';
import { migrationStatus, runMigrations } from './migrate.mjs';
import { testDatabaseUrl, withTempDatabaseDir } from './test-temp-database.mjs';

/*
 * 0053 goes live before the code that uses it, and for some minutes both the
 * old and the new code run on it. So: rows made before it come through as they
 * were, and the inserts of the code that never heard of it still work after.
 */
const DIR = path.join(defaultRoot, 'drizzle');
const FILES = fs.readdirSync(DIR).filter(f => /^\d{4}_.+\.sql$/.test(f) && f >= '0014_').sort();
const TABLES = ['wedding_settings', 'wedding_households', 'wedding_guests', 'wedding_costs', 'wedding_payments', 'wedding_quotes', 'wedding_sources', 'wedding_tables'];
const NEW = { wedding_settings: { more: null, revision: 0, recent_saves: null }, wedding_households: { more: null, reply_token_sealed: null, reply_token_hash_before: null, reply_link_off_at: null } };

/** The statements the code of 24 December 2026 sends, by the columns it names. */
const oldRows = n => [
  [`INSERT INTO wedding_households(id,workspace_id,name,email,phone,address,group_label,invited_to,invitation,notes,created_by,created_at,updated_at,looking_after,last_reminder,reply_via,reply_token_hash,reply_link_at,reply_note,replied_at) VALUES(?,'w1','The Kellys','aoife@example.com','+353 85 000 0000','1 Main Street','Mara’s family','day','sent','By the door, please','u1',1,2,'u1','2026-12-01','link',?,3,'Can’t wait',4)`, [`wh-${n}`, `hash-${n}`]],
  ["INSERT INTO wedding_guests(id,workspace_id,household_id,first_name,last_name,rsvp,meal,dietary,is_child,plus_one_of,sort_order,created_at,updated_at) VALUES(?,'w1',?,'Aoife','Kelly','attending','vegan','nuts',0,NULL,0,1,2)", [`wg-${n}`, `wh-${n}`]],
  ["INSERT INTO wedding_costs(id,workspace_id,name,category,state,amount_cents,supplier,phone,email,looking_after,hours,note,per_adult_cents,per_child_cents,sort_order,created_at,updated_at) VALUES(?,'w1','Dinner','Venue and food','booked',840000,'Ballyhale House','1','a@example.com','u1','6 hours','Menu B',9500,3000,0,1,2)", [`wc-${n}`]],
  ["INSERT INTO wedding_payments(id,workspace_id,cost_id,label,amount_cents,due,paid,recorded_by,sort_order,created_at,updated_at) VALUES(?,'w1',?,'Deposit',100000,'2026-12-01','2026-12-01','u1',0,1,2)", [`wp-${n}`, `wc-${n}`]],
  ["INSERT INTO wedding_quotes(id,workspace_id,cost_id,supplier,amount_cents,note,created_at) VALUES(?,'w1',?,'The Barn',700000,'Too far',1)", [`wq-${n}`, `wc-${n}`]],
  ["INSERT INTO wedding_sources(id,workspace_id,name,promised_cents,arrived_cents,arrives,covers,covers_cost_id,sort_order,created_at,updated_at) VALUES(?,'w1','Mara’s parents',500000,100000,'2027-01-01','the band',NULL,0,1,2)", [`ws-${n}`]],
  ["INSERT INTO wedding_tables(id,workspace_id,number,name,shape,places,x,y,one_side,created_at,updated_at) VALUES(?,'w1',1,'Top table','long',8,0.5,0.1,1,1,2)", [`w1~t${n}`]],
];

test('0053 keeps every row as it was, and the code from before it goes on writing', () => withTempDatabaseDir(async dir => {
  const client = createClient({ url: testDatabaseUrl(dir, 'before-and-after.db') });
  const all = async () => Object.fromEntries(await Promise.all(TABLES.map(async t => [t, (await client.execute(`SELECT * FROM ${t}`)).rows.map(r => ({ ...r }))])));
  try {
    for (const f of FILES.filter(f => f < '0053_')) await client.executeMultiple(fs.readFileSync(path.join(DIR, f), 'utf8'));
    await client.execute("INSERT INTO users(id,clerk_id,name,color,initials) VALUES('u1','synthetic','Mara Byrne','#111','MB')");
    await client.execute("INSERT INTO workspaces(id,slug,name,owner_user_id) VALUES('w1','w1','Mara & Finn','u1')");
    await client.execute("INSERT INTO wedding_settings(workspace_id,currency,meals_on,dinner_places,reply_by,venue,place,ceremony_time,evening_time,budget_cents,updated_at,seating_revision,seating_by) VALUES('w1','EUR',1,150,'2027-05-01','Ballyhale House','Kilkenny','2 o’clock','8 o’clock',2500000,1,7,'u1')");
    for (const [sql, args] of oldRows('one')) await client.execute({ sql, args });
    const before = await all();

    await client.executeMultiple(fs.readFileSync(path.join(DIR, '0053_wedding_tools_saved.sql'), 'utf8'));
    const after = await all();
    for (const t of TABLES) assert.deepEqual(after[t], before[t].map(r => ({ ...r, ...(NEW[t] ?? { more: null }) })), t);

    for (const [sql, args] of oldRows('two')) await client.execute({ sql, args });
    await client.execute("UPDATE wedding_settings SET seating_revision = 8, seating_by = 'u1', updated_at = 3 WHERE workspace_id = 'w1' AND seating_revision = 7");
    const later = await all();
    for (const t of TABLES.slice(1)) assert.equal(later[t].length, 2, t);
    assert.equal(later.wedding_settings[0].seating_revision, 8);

    await assert.rejects(client.execute("UPDATE wedding_guests SET more = 'not json' WHERE id = 'wg-one'"), /CHECK/);
    await assert.rejects(client.execute("UPDATE wedding_settings SET recent_saves = '[' WHERE workspace_id = 'w1'"), /CHECK/);
    await client.execute("UPDATE wedding_households SET reply_token_hash_before = 'sent' WHERE id = 'wh-one'");
    await assert.rejects(client.execute("UPDATE wedding_households SET reply_token_hash_before = 'sent' WHERE id = 'wh-two'"), /UNIQUE/);
  } finally { client.close(); }
}));

test('the receipt’s proofs hold on a new database, and a second run changes nothing', () => withTempDatabaseDir(async dir => {
  const url = testDatabaseUrl(dir, 'chain.db'), client = createClient({ url });
  try {
    await runMigrations({ client, databaseUrl: url });
    const rows = async () => (await client.execute("SELECT * FROM signal_schema_migrations")).rows.length;
    const n = await rows();
    await runMigrations({ client, databaseUrl: url });
    assert.equal(await rows(), n);
    assert.ok(await migrationStatus({ client }));
    assert.equal(Number((await client.execute("SELECT COUNT(*) AS n FROM signal_schema_migrations WHERE id = '0053_wedding_tools_saved'")).rows[0].n), 1);
  } finally { client.close(); }
}));
