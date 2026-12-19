import { ApiError } from '@/lib/api/errors';
import { buildApplyPayload } from '@/lib/menuImport/mergeImportItems';
import { signedInMock } from './testOwner';

async function codeOf(promise: Promise<unknown>) {
  try {
    await promise;
    return 'ok';
  } catch (error) {
    return error instanceof ApiError ? error.code : String(error);
  }
}

async function setUp() {
  const at = Date.parse('2026-12-19T10:00:00.000Z');
  const mock = await signedInMock(at);
  const venue = await mock.api.getVenue('mamas-kitchen');
  return { ...mock, venueId: venue.id };
}

test('menu source upload enforces 15 MB limit and file import flows through reading, review, and smart merge', async () => {
  const { api, venueId } = await setUp();

  expect(
    await codeOf(
      api.ownerCreateMenuSourceUpload(venueId, {
        filename: 'huge.pdf',
        contentType: 'application/pdf',
        sizeBytes: 20_000_000,
      }),
    ),
  ).toBe('validation');

  const slot = await api.ownerCreateMenuSourceUpload(venueId, {
    filename: 'mamas-menu.pdf',
    contentType: 'application/pdf',
    sizeBytes: 2_400_000,
  });
  expect(slot.mediaId).toMatch(/^src_/);

  const started = await api.ownerCreateMenuImport(venueId, {
    mode: 'files',
    files: [{ mediaId: slot.mediaId, filename: 'mamas-menu.pdf', contentType: 'application/pdf' }],
  });
  expect(started.status).toBe('reading');

  const ready = await api.ownerGetMenuImport(venueId, started.id);
  expect(ready.status).toBe('ready');
  expect(ready.summary.flaggedCount).toBe(1);
  expect(ready.summary.duplicatesCount).toBeGreaterThanOrEqual(1);

  // Fill in the blurry price before applying, matching the Review screen flow.
  const fixedItems = ready.items.map((item) =>
    item.pricePesewas === null ? { ...item, pricePesewas: 14000 } : item,
  );
  const beforeMenu = await api.getMenu('mamas-kitchen');
  const payload = buildApplyPayload(fixedItems, ready.modifierGroups, [
    { questionId: 'q_protein', optionId: 'shared' },
  ]);
  const applied = await api.ownerApplyMenuImport(venueId, ready.id, payload);

  expect(applied.createdCount).toBeGreaterThanOrEqual(3);
  expect(applied.updatedCount).toBeGreaterThanOrEqual(1);
  expect(applied.modifierGroupsCreated).toBeGreaterThanOrEqual(1);

  const afterMenu = await api.getMenu('mamas-kitchen');
  expect(afterMenu.items.length).toBe(beforeMenu.items.length + applied.createdCount);

  // Applying the same import twice returns 409 conflict.
  expect(await codeOf(api.ownerApplyMenuImport(venueId, ready.id, payload))).toBe(
    'already_applied',
  );
});

test('pasted WhatsApp text parses real Ghanaian dishes and flags unclear prices', async () => {
  const { api, venueId } = await setUp();
  const job = await api.ownerCreateMenuImport(venueId, {
    mode: 'text',
    text: ['GRILLS', 'Suya Beef Skewers - GH₵ 40', 'Whole Croaker - Market price'].join('\n'),
  });
  const ready = await api.ownerGetMenuImport(venueId, job.id);
  expect(ready.status).toBe('ready');
  expect(ready.items).toHaveLength(2);
  expect(ready.items[0]).toMatchObject({ name: 'Suya Beef Skewers', pricePesewas: 4000 });
  expect(ready.items[1]).toMatchObject({
    name: 'Whole Croaker',
    pricePesewas: null,
    confidence: 'low',
  });
});

test('Photo Studio creates transparent cutouts, tracks allowance, and reverts to original photo', async () => {
  const { api, venueId } = await setUp();
  const menu = await api.getMenu('mamas-kitchen');
  const dishWithPhoto = menu.items.find((item) => Boolean(item.photo))!;
  const originalUrl = dishWithPhoto.photo!.url;

  const job = await api.ownerCreatePhotoStudioJob(venueId, {
    action: 'cutout',
    itemIds: [dishWithPhoto.id],
  });
  expect(job.allowance.cutoutsRemaining).toBe(199);

  const done = await api.ownerGetPhotoStudioJob(venueId, job.id);
  expect(done.status).toBe('done');
  expect(done.items[0]?.afterPhoto?.cutout).toBe(true);
  expect(done.items[0]?.afterPhoto?.originalUrl).toBe(originalUrl);

  const reverted = await api.ownerRevertItemPhoto(venueId, dishWithPhoto.id);
  expect(reverted.photo?.url).toBe(originalUrl);
  expect(reverted.photo?.cutout).toBeUndefined();
});

test('Photo Studio opt-in sample photo marks sample=true and reverts back to null', async () => {
  const { api, venueId } = await setUp();
  const menu = await api.getMenu('mamas-kitchen');
  const catId = menu.categories[0]!.id;
  const bareDish = await api.ownerCreateItem(venueId, {
    categoryId: catId,
    name: { en: 'Banku & Okro' },
    description: { en: 'Fresh okro soup' },
    pricePesewas: 5500,
    available: true,
    dietary: [],
    badges: [],
  });
  expect(bareDish.photo).toBeNull();

  const job = await api.ownerCreatePhotoStudioJob(venueId, {
    action: 'sample',
    itemIds: [bareDish.id],
  });
  expect(job.allowance.samplesRemaining).toBe(24);
  expect(job.items[0]?.afterPhoto?.sample).toBe(true);

  const reverted = await api.ownerRevertItemPhoto(venueId, bareDish.id);
  expect(reverted.photo).toBeNull();
});
