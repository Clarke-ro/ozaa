import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as schema from '../db/schema.ts';
import { testDbWithOrder } from '../db/testDb.ts';
import type { MediaStorage } from './storage.ts';
import { sweepUnusedUploads, UNUSED_UPLOAD_MS, unusedUploads } from './sweep.ts';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const HOUR = 60 * 60_000;

async function world() {
  const db = await testDbWithOrder();
  const row = (id: string, ageMs: number, used: boolean) => ({
    id,
    venueId: 'ven_1',
    kind: 'dish_photo' as const,
    contentType: used ? 'image/webp' : 'image/jpeg',
    path: `ven_1/${id}.${used ? 'webp' : 'jpg'}`,
    ...(used ? { width: 1080, height: 810 } : {}),
    createdAt: new Date(NOW - ageMs),
  });
  await db.insert(schema.media).values([
    row('med_old_unused', UNUSED_UPLOAD_MS + HOUR, false),
    row('med_new_unused', HOUR, false),
    row('med_old_used', UNUSED_UPLOAD_MS + HOUR, true),
  ]);
  const removed: string[] = [];
  const storage: MediaStorage = {
    signUpload: async () => '',
    publicUrl: (path) => path,
    download: async () => null,
    put: async () => undefined,
    remove: async (path) => {
      removed.push(path);
      return true;
    },
  };
  return { db, storage, removed };
}

test('only uploads never used by a dish, venue or profile, past the upload window, are picked', async () => {
  const { db } = await world();
  // The upload URL lasts 2 hours; an owner may still attach the photo just after that.
  assert.ok(UNUSED_UPLOAD_MS > 2 * HOUR);
  const picked = await unusedUploads(db, NOW);
  assert.deepEqual(
    picked.map((p) => p.id),
    ['med_old_unused'],
  );
});

test('the sweep deletes the file and its row, and leaves everything else', async () => {
  const { db, storage, removed } = await world();
  assert.equal(await sweepUnusedUploads(db, storage, NOW), 1);
  assert.deepEqual(removed, ['ven_1/med_old_unused.jpg']);
  const left = (await db.select({ id: schema.media.id }).from(schema.media)).map((r) => r.id).sort();
  assert.deepEqual(left, ['med_new_unused', 'med_old_used']);
  // Safe to run again: nothing left to do.
  assert.equal(await sweepUnusedUploads(db, storage, NOW), 0);
});

test('a file storage could not delete keeps its row, so the next sweep tries again', async () => {
  const { db, storage } = await world();
  const failing: MediaStorage = { ...storage, remove: async () => false };
  assert.equal(await sweepUnusedUploads(db, failing, NOW), 0);
  assert.equal((await unusedUploads(db, NOW)).length, 1);
});
