/**
 * Milestone details (time, place, a note for guests) live in the plan's
 * existing presentation settings, keyed by milestone id. No new column and no
 * migration: these tests run the store against a temp SQLite file built from
 * the committed baseline and the approved 0002 presentation schema only.
 *
 * Run:
 *   node --import tsx --import ./src/test/register-server-only.mjs --test \
 *     src/modules/timeline/server/milestone-details.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './db/timeline-schema';
import { validateMaster3ItemPresentation, validateMaster3ProjectSettings } from '../lib/master3-presentation';
process.env.TIMELINE_DATABASE_URL = 'file::memory:';

test('validation: place is one short line, time is HH:MM, notes keep their limit', () => {
  assert.deepEqual(validateMaster3ItemPresentation({ time: '14:00', place: ' The Orchard · Ballinvale ', note: 'Bring a coat.' }),
    { time: '14:00', place: 'The Orchard · Ballinvale', note: 'Bring a coat.' });
  assert.throws(() => validateMaster3ItemPresentation({ place: 'x'.repeat(121) }), /one short line/);
  assert.throws(() => validateMaster3ItemPresentation({ place: 'Line one\nLine two' }), /one short line/);
  assert.throws(() => validateMaster3ItemPresentation({ time: '2pm' }), /Invalid event time/);
  assert.throws(() => validateMaster3ItemPresentation({ note: 'x'.repeat(241) }), /Invalid presentation text/);
  assert.throws(() => validateMaster3ItemPresentation({ venue: 'Not a field' }), /unsupported fields/);
});

test('merge: other keys stay, empty values clear, an emptied item is dropped', async () => {
  const { mergeMilestoneDetails } = await import('./master3-settings');
  const start = validateMaster3ProjectSettings({ presentation: { onDayNote: 'Kept' }, items: { a: { final: true, time: '14:00' }, b: { note: 'Other' } } });
  const placed = mergeMilestoneDetails(start, 'a', { place: 'The Orchard' });
  assert.deepEqual(placed.items?.a, { final: true, time: '14:00', place: 'The Orchard' });
  assert.deepEqual(placed.items?.b, { note: 'Other' });
  assert.equal(placed.presentation?.onDayNote, 'Kept');
  const cleared = mergeMilestoneDetails(placed, 'a', { time: '', place: null });
  assert.deepEqual(cleared.items?.a, { final: true });
  const gone = mergeMilestoneDetails(cleared, 'b', { note: '   ' });
  assert.equal(gone.items?.b, undefined);
  const fresh = mergeMilestoneDetails({}, 'c', { note: 'Reply using the card in your invitation.' });
  assert.deepEqual(fresh, { items: { c: { note: 'Reply using the card in your invitation.' } } });
  assert.throws(() => mergeMilestoneDetails({}, 'c', { time: '25:00' }), /Invalid event time/);
});

test('merge: For you is a flag in the same item, stored only when on', async () => {
  const { mergeMilestoneDetails } = await import('./master3-settings');
  const start = validateMaster3ProjectSettings({ items: { a: { final: true, note: 'Reply by post.' } } });
  const on = mergeMilestoneDetails(start, 'a', { forYou: true });
  assert.deepEqual(on.items?.a, { final: true, note: 'Reply by post.', forYou: true });
  const off = mergeMilestoneDetails(on, 'a', { forYou: false });
  assert.deepEqual(off.items?.a, { final: true, note: 'Reply by post.' });
  assert.equal(mergeMilestoneDetails({}, 'b', { forYou: false }).items, undefined);
  assert.deepEqual(mergeMilestoneDetails({}, 'b', { forYou: true }), { items: { b: { forYou: true } } });
  assert.throws(() => mergeMilestoneDetails({}, 'b', { forYou: 'yes' as never }), /Invalid milestone details/);
});

test('store: owner-scoped, plan-scoped, atomic merge into the existing settings row', async () => {
  const { createMaster3SettingsStore } = await import('./master3-settings');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'timeline-milestone-details-'));
  const client = createClient({ url: pathToFileURL(path.join(dir, 'fixture.db')).href });
  try {
    const database = drizzle(client, { schema });
    const store = createMaster3SettingsStore(database);
    await client.executeMultiple(fs.readFileSync('drizzle-timeline/0000_timeline_baseline.sql', 'utf8'));
    await client.execute("INSERT INTO workspaces(slug,name,owner_user_id) VALUES('owned','Synthetic','owner'),('foreign','Other','other')");
    await client.execute("INSERT INTO projects(workspace_slug,slug,name,one_liner,accent,sort_order) VALUES('owned','plan','Plan','','blue',0),('owned','second','Second','','blue',1),('foreign','plan','Other','','blue',0)");
    await client.execute("INSERT INTO node_overlays(workspace_slug,node_id,source,manual_title,hidden) VALUES('owned','manual:plan:day','manual','The day',0),('owned','manual:plan:hen','manual','Hidden',1),('owned','manual:second:other','manual','Elsewhere',0)");
    // Before the presentation tables exist the editor cannot save, and says so.
    await assert.rejects(store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:day', { place: 'X' }), /not available yet/);
    await client.executeMultiple(fs.readFileSync('drizzle-timeline/0002_master3_presentation.sql', 'utf8').replace(/^﻿/, ''));

    await store.saveProject('owner', 'owned', 'plan', { presentation: { onDayNote: 'Smart dress.' }, items: { 'manual:plan:day': { final: true } } });
    const saved = await store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:day', { time: '14:00', place: 'The Orchard · Ballinvale' });
    assert.deepEqual(saved, { final: true, time: '14:00', place: 'The Orchard · Ballinvale' });
    await store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:day', { note: 'Ceremony starts on time.' });
    const settings = await store.project('owned', 'plan');
    assert.equal(settings?.presentation?.onDayNote, 'Smart dress.');
    assert.deepEqual(settings?.items?.['manual:plan:day'], { final: true, time: '14:00', place: 'The Orchard · Ballinvale', note: 'Ceremony starts on time.' });

    // Hidden milestones may hold details; publishing never copies them.
    await store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:hen', { note: 'Private plans' });
    assert.equal((await store.project('owned', 'plan'))?.items?.['manual:plan:hen']?.note, 'Private plans');

    await assert.rejects(store.setProjectItemDetails('other', 'owned', 'plan', 'manual:plan:day', { place: 'X' }), /not found/);
    await assert.rejects(store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:second:other', { place: 'X' }), /outside/);
    await assert.rejects(store.setProjectItemDetails('owner', 'owned', 'plan', 'unknown', { place: 'X' }), /outside/);
    await assert.rejects(store.setProjectItemDetails('owner', 'owned', 'missing', 'manual:plan:day', { place: 'X' }), /not found/);
    await assert.rejects(store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:day', { place: 'x'.repeat(200) }), /one short line/);
    assert.equal((await store.project('owned', 'plan'))?.items?.['manual:plan:day']?.place, 'The Orchard · Ballinvale');

    // Clearing everything but the flag leaves the flag.
    await store.setProjectItemDetails('owner', 'owned', 'plan', 'manual:plan:day', { time: null, place: '', note: null });
    assert.deepEqual((await store.project('owned', 'plan'))?.items?.['manual:plan:day'], { final: true });
  } finally {
    client.close();
    try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }); } catch { /* the OS will reap it */ }
  }
});
