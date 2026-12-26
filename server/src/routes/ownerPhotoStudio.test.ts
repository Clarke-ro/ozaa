import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { expectContract } from '../contract/contract.ts';
import { chowdeckConnector } from '../connectors/chowdeck/connector.ts';
import { venueChowdeck } from '../venues/venueChowdeck.ts';
import { TEST_KEY } from './testHelpers.ts';
import type { PhotoStudioJob } from '../shared/types.ts';
import { as, NOW, OWNER, ownerSetup } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);

/** Transparent PNG with a centered orange plate, simulating Bria RMBG 3.0 output. */
async function fakeCutoutPng(): Promise<Uint8Array> {
  const plate = await sharp({
    create: { width: 220, height: 220, channels: 4, background: { r: 210, g: 64, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();
  const canvas = await sharp({
    create: { width: 500, height: 500, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: plate, left: 60, top: 40 }])
    .png()
    .toBuffer();
  return new Uint8Array(canvas);
}

/** Opaque sample dish PNG, simulating Gemini Image output. */
async function fakeSamplePng(): Promise<Uint8Array> {
  const buf = await sharp({
    create: { width: 600, height: 600, channels: 3, background: '#C75B12' },
  })
    .png()
    .toBuffer();
  return new Uint8Array(buf);
}

test('cutout job -> transparent WebP + white Chowdeck JPEG -> GET job -> revert restores EXIF-clean original', async () => {
  const cutoutPng = await fakeCutoutPng();
  const { call, db, mamas, upload, stored } = await ownerSetup({
    photoStudio: {
      studioEngine: {
        async removeBackground() {
          return cutoutPng;
        },
        async relight(bytes) {
          return bytes;
        },
      },
    },
  });

  // Upload a real dish photo via POST /media and attach it to the first dish.
  const menuBefore = await call('GET', '/venues/mamas-kitchen/menu');
  const dish = menuBefore.json.items[0];
  assert.ok(dish);

  const up = await call(
    'POST',
    `/owner/venues/${mamas}/media`,
    { kind: 'dish_photo', contentType: 'image/jpeg', sizeBytes: 50_000 },
    owner,
  );
  assert.equal(up.status, 201);
  upload(up.json.uploadUrl);

  const savedDish = await call(
    'PATCH',
    `/owner/venues/${mamas}/menu/items/${dish.id}`,
    { photoMediaId: up.json.mediaId },
    owner,
  );
  assert.equal(savedDish.status, 200);
  const originalUrl = savedDish.json.photo.url as string;
  assert.ok(originalUrl.endsWith('.webp'));

  // 1. Run a Photo Studio cutout job (with Idempotency-Key).
  const created = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'cutout', itemIds: [dish.id] },
    { ...owner, 'Idempotency-Key': 'pst-cutout-1' },
  );
  assert.equal(created.status, 201);
  expectContract('ownerCreatePhotoStudioJob', 201, created.json);
  const job = created.json as PhotoStudioJob;
  assert.equal(job.status, 'done');
  assert.equal(job.completedCount, 1);
  assert.equal(job.allowance.cutoutsRemaining, 49);
  const resItem = job.items[0]!;
  assert.equal(resItem.beforeUrl, originalUrl);
  assert.equal(resItem.afterPhoto?.cutout, true);
  assert.equal(resItem.afterPhoto?.aiEdited, false);
  assert.equal(resItem.afterPhoto?.sample, false);
  assert.equal(resItem.afterPhoto?.originalUrl, originalUrl);

  // Verify both the transparent 1024x1024 WebP AND the flattened #FFFFFF Chowdeck JPEG were stored.
  const studioKey = [...stored.keys()].find((k) => k.endsWith(`-${dish.id}.webp`));
  const flatKey = [...stored.keys()].find((k) => k.endsWith(`-${dish.id}-flat.jpg`));
  assert.ok(studioKey, 'expected transparent studio cutout WebP in storage');
  assert.ok(flatKey, 'expected flattened white-background JPEG in storage');
  const flatMeta = await sharp(stored.get(flatKey) as Uint8Array).metadata();
  assert.equal(flatMeta.format, 'jpeg');
  assert.equal(flatMeta.hasAlpha, false);

  // Idempotency replay returns the exact same job without charging allowance twice.
  const replay = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'cutout', itemIds: [dish.id] },
    { ...owner, 'Idempotency-Key': 'pst-cutout-1' },
  );
  assert.equal(replay.status, 201);
  assert.equal(replay.json.id, job.id);

  // 2. Poll GET /photo-studio/{jobId}.
  const polled = await call(
    'GET',
    `/owner/venues/${mamas}/photo-studio/${job.id}`,
    undefined,
    owner,
  );
  assert.equal(polled.status, 200);
  expectContract('ownerGetPhotoStudioJob', 200, polled.json);
  assert.equal(polled.json.allowance.cutoutsRemaining, 49);

  // Internal metadata must never leak into the public MenuItem response.
  const guestMenu = await call('GET', '/venues/mamas-kitchen/menu');
  const guestDish = guestMenu.json.items.find((i: { id: string }) => i.id === dish.id);
  assert.equal(guestDish.photo.cutout, true);
  assert.equal('channelPhotoUrl' in guestDish, false);
  assert.equal('originalPhoto' in guestDish, false);

  // Verify Chowdeck publish receives the flattened JPEG instead of the transparent WebP.
  const uploadedItems = await publishToChowdeck(db, mamas);
  const cdDish = uploadedItems.find(
    (i) => i.reference === dish.id || i.reference.startsWith(`${dish.id}--`),
  );
  assert.ok(
    cdDish?.images[0]?.path.endsWith('-flat.jpg'),
    'Chowdeck must receive flattened white JPEG',
  );

  // 3. Revert restores the EXIF-clean original photo.
  const reverted = await call(
    'POST',
    `/owner/venues/${mamas}/menu/items/${dish.id}/photo/revert`,
    undefined,
    owner,
  );
  assert.equal(reverted.status, 200);
  expectContract('ownerRevertItemPhoto', 200, reverted.json);
  assert.equal(reverted.json.photo.url, originalUrl);
  assert.equal(reverted.json.photo.cutout, undefined);
  assert.equal(reverted.json.photo.originalUrl, undefined);
});

async function publishToChowdeck(
  db: Awaited<ReturnType<typeof ownerSetup>>['db'],
  venueId: string,
): Promise<{ reference: string; images: { path: string }[] }[]> {
  const sentPayloads: unknown[] = [];
  const store = venueChowdeck({ db, key: TEST_KEY });
  await store.saveKeys(
    venueId,
    {
      mode: 'test',
      merchantReference: 'mamas-osu',
      secretKey: 'sk_test_cd',
      webhookSecret: 'wh_1',
    },
    NOW,
  );
  const conn = chowdeckConnector({
    db,
    store,
    api: {
      bulkUpload: async (_keys, payload) => {
        sentPayloads.push(payload);
      },
      accept: async () => undefined,
      reject: async () => undefined,
      ready: async () => undefined,
    },
    now: () => NOW,
  });
  await conn.send(venueId, { kind: 'publish_menu' });
  return (sentPayloads[0] as { items: { reference: string; images: { path: string }[] }[] }).items;
}

test('sample photos stay off Chowdeck by default, honor monthly allowance and reset next month', async () => {
  const samplePng = await fakeSamplePng();
  const { call, db, mamas, tick } = await ownerSetup({
    photoStudio: {
      studioLimits: { cutouts: 2, retouches: 1, samples: 1 },
      studioEngine: {
        async generateSample() {
          return samplePng;
        },
      },
    },
  });

  // Create a new dish with no photo.
  const cats = await call('GET', `/owner/venues/${mamas}/menu/categories`, undefined, owner);
  const catId = cats.json.items[0].id;
  const newDish = await call(
    'POST',
    `/owner/venues/${mamas}/menu/items`,
    { categoryId: catId, name: { en: 'Omo Tuo' }, pricePesewas: 5500 },
    owner,
  );
  assert.equal(newDish.status, 201);
  const dishId = newDish.json.id as string;

  // Generate opt-in sample photo (allowSampleOnChannels omitted -> false).
  const job = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'sample', itemIds: [dishId] },
    owner,
  );
  assert.equal(job.status, 201);
  expectContract('ownerCreatePhotoStudioJob', 201, job.json);
  assert.equal(job.json.items[0]?.afterPhoto?.sample, true);
  assert.equal(job.json.allowance.samplesRemaining, 0);

  // Chowdeck publish omits sample photo by default.
  const uploadedItems = await publishToChowdeck(db, mamas);
  const cdSample = uploadedItems.find((i) => i.reference === dishId);
  assert.deepEqual(cdSample?.images, []);

  // Second sample job in the same month hits the monthly cap (429).
  const capped = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'sample', itemIds: [dishId] },
    owner,
  );
  assert.equal(capped.status, 429);

  // Reverting a sample photo on a dish that had no original clears the photo back to null.
  const reverted = await call(
    'POST',
    `/owner/venues/${mamas}/menu/items/${dishId}/photo/revert`,
    undefined,
    owner,
  );
  assert.equal(reverted.status, 200);
  assert.equal(reverted.json.photo, null);

  // Moving into next month resets the monthly allowance.
  tick(35 * 24 * 60 * 60_000);
  const nextMonth = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'sample', itemIds: [dishId] },
    owner,
  );
  assert.equal(nextMonth.status, 201);
});

test('retouch and cutout work with Gemini relight alone when fal.ai background removal is not configured', async () => {
  const cleanedPng = await fakeSamplePng();
  let relightCalls = 0;
  const { call, mamas, upload } = await ownerSetup({
    photoStudio: {
      studioEngine: {
        // Only Gemini relight configured (no removeBackground / FAL_API_KEY).
        async relight() {
          relightCalls += 1;
          return cleanedPng;
        },
      },
    },
  });

  const menuBefore = await call('GET', '/venues/mamas-kitchen/menu');
  const dish = menuBefore.json.items[0];
  assert.ok(dish);

  const up = await call(
    'POST',
    `/owner/venues/${mamas}/media`,
    { kind: 'dish_photo', contentType: 'image/jpeg', sizeBytes: 40_000 },
    owner,
  );
  upload(up.json.uploadUrl);
  await call(
    'PATCH',
    `/owner/venues/${mamas}/menu/items/${dish.id}`,
    { photoMediaId: up.json.mediaId },
    owner,
  );

  const retouched = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'retouch', itemIds: [dish.id] },
    owner,
  );
  assert.equal(retouched.status, 201);
  expectContract('ownerCreatePhotoStudioJob', 201, retouched.json);
  assert.equal(retouched.json.status, 'done');
  assert.equal(retouched.json.completedCount, 1);
  assert.equal(retouched.json.items[0]?.afterPhoto?.aiEdited, true);
  assert.equal(relightCalls, 1);

  const cutoutFallback = await call(
    'POST',
    `/owner/venues/${mamas}/photo-studio`,
    { action: 'cutout', itemIds: [dish.id] },
    owner,
  );
  assert.equal(cutoutFallback.status, 201);
  assert.equal(cutoutFallback.json.status, 'done');
  assert.equal(relightCalls, 2);
});
