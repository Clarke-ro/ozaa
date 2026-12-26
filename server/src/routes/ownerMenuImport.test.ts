import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { media } from '../db/schema.ts';
import { expectContract } from '../contract/contract.ts';
import type { MenuImportJob } from '../shared/types.ts';
import { as, OWNER, ownerSetup } from './ownerTestSetup.ts';

const owner = as('user_owner', OWNER);

test('CSV upload -> deterministic read -> immediate cleanup -> GET -> apply to live menu', async () => {
  const { call, db, mamas, upload, stored } = await ownerSetup();

  const beforeMenu = await call('GET', '/venues/mamas-kitchen/menu');
  const existingItem = beforeMenu.json.items[0];
  assert.ok(existingItem);

  // 1. Request a private upload URL for a CSV file.
  const csv = [
    'Category,Name,Description,Price (GHS)',
    `Mains,"${existingItem.name.en}","Updated description",75`,
    'Grill,Suya Skewers,"Spiced beef skewers with onions",45',
    'Drinks,Fresh Ginger Beer,"Cold pressed ginger",18',
  ].join('\n');
  const csvBytes = new TextEncoder().encode(csv);

  const up = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/uploads`,
    { filename: 'dinner.csv', contentType: 'text/csv', sizeBytes: csvBytes.byteLength },
    owner,
  );
  assert.equal(up.status, 201);
  expectContract('ownerCreateMenuSourceUpload', 201, up.json);
  assert.ok(up.json.uploadUrl.includes('private/menu-sources/'));

  // Simulate the browser PUTting the CSV directly to storage.
  upload(up.json.uploadUrl, csvBytes);
  assert.equal(stored.size, 1);

  // 2. Start reading the uploaded CSV.
  const created = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    {
      mode: 'files',
      files: [{ mediaId: up.json.mediaId, filename: 'dinner.csv', contentType: 'text/csv' }],
    },
    { ...owner, 'Idempotency-Key': 'imp-csv-1' },
  );
  assert.equal(created.status, 201);
  expectContract('ownerCreateMenuImport', 201, created.json);
  const job = created.json as MenuImportJob;
  assert.equal(job.status, 'ready');
  assert.equal(job.summary.totalItems, 3);
  assert.equal(job.summary.duplicatesCount, 1);
  // Source file was deleted right after reading (privacy guardrail).
  assert.equal(stored.size, 0);
  const mediaRows = await db.select().from(media).where(eq(media.id, up.json.mediaId));
  assert.equal(mediaRows.length, 0);

  // Idempotency replay returns the exact same job without re-reading.
  const replay = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    {
      mode: 'files',
      files: [{ mediaId: up.json.mediaId, filename: 'dinner.csv', contentType: 'text/csv' }],
    },
    { ...owner, 'Idempotency-Key': 'imp-csv-1' },
  );
  assert.equal(replay.status, 201);
  assert.equal(replay.json.id, job.id);

  // 3. Poll GET /menu-imports/{importId}.
  const polled = await call(
    'GET',
    `/owner/venues/${mamas}/menu-imports/${job.id}`,
    undefined,
    owner,
  );
  assert.equal(polled.status, 200);
  expectContract('ownerGetMenuImport', 200, polled.json);
  assert.equal(polled.json.items.length, 3);

  // 4. Confirm and apply (update existing dish, create Suya + Ginger Beer, add a shared group).
  const applyBody = {
    modifierGroups: [
      {
        key: 'grp_heat',
        name: 'Heat level',
        min: 0,
        max: 1,
        options: [
          { name: 'Mild', pricePesewas: 0 },
          { name: 'Extra spicy', pricePesewas: 500 },
        ],
      },
    ],
    items: [
      {
        key: job.items[0]!.key,
        categoryName: 'Mains',
        name: existingItem.name.en,
        description: 'Updated description',
        pricePesewas: 7500,
        duplicateOfItemId: existingItem.id,
        mergeAction: 'update',
      },
      {
        key: job.items[1]!.key,
        categoryName: 'Grill',
        name: 'Suya Skewers',
        description: 'Spiced beef skewers with onions',
        pricePesewas: 4500,
        modifierGroupKeys: ['grp_heat'],
        mergeAction: 'create',
      },
      {
        key: job.items[2]!.key,
        categoryName: 'Drinks',
        name: 'Fresh Ginger Beer',
        description: 'Cold pressed ginger',
        pricePesewas: 1800,
        mergeAction: 'create',
      },
    ],
  };

  const applied = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/${job.id}/apply`,
    applyBody,
    { ...owner, 'Idempotency-Key': 'apply-1' },
  );
  assert.equal(applied.status, 200);
  expectContract('ownerApplyMenuImport', 200, applied.json);
  assert.equal(applied.json.createdCount, 2);
  assert.equal(applied.json.updatedCount, 1);
  assert.equal(applied.json.skippedCount, 0);
  assert.equal(applied.json.categoriesCreated, 1); // Grill is new; Mains & Drinks existed.
  assert.equal(applied.json.modifierGroupsCreated, 1);

  // Double-apply with a new key is refused with 409; same key replays cleanly.
  const dupApply = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/${job.id}/apply`,
    applyBody,
    { ...owner, 'Idempotency-Key': 'apply-2' },
  );
  assert.equal(dupApply.status, 409);
  const idemApply = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/${job.id}/apply`,
    applyBody,
    { ...owner, 'Idempotency-Key': 'apply-1' },
  );
  assert.equal(idemApply.status, 200);
  assert.deepEqual(idemApply.json, applied.json);

  // Guest menu now serves the newly created dishes and updated price.
  const afterMenu = await call('GET', '/venues/mamas-kitchen/menu');
  assert.ok(
    afterMenu.json.items.some((i: { name: { en: string } }) => i.name.en === 'Suya Skewers'),
  );
  const updated = afterMenu.json.items.find((i: { id: string }) => i.id === existingItem.id);
  assert.equal(updated.pricePesewas, 7500);
});

test('website link import blocks SSRF targets and reads safe public pages', async () => {
  const { call, mamas } = await ownerSetup({
    menuImport: {
      resolveHost: async (host) =>
        host === 'bad.example.com'
          ? [{ address: '169.254.169.254', family: 4 }]
          : [{ address: '93.184.216.34', family: 4 }],
      fetchWebsite: async () =>
        new Response(
          '<html><body><h2>STARTERS</h2><p>Kelewele Platter - GHS 30</p></body></html>',
          { status: 200, headers: { 'content-type': 'text/html' } },
        ),
    },
  });

  const blocked = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://bad.example.com/menu' },
    owner,
  );
  assert.equal(blocked.status, 400);

  const ok = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://good.example.com/menu' },
    owner,
  );
  assert.equal(ok.status, 201);
  expectContract('ownerCreateMenuImport', 201, ok.json);
  assert.equal(ok.json.items[0]?.name, 'Kelewele Platter');
  assert.equal(ok.json.items[0]?.pricePesewas, 3000);
});

test('website link import rejects JS-rendered app shells with a clear message instead of fake dishes', async () => {
  const { call, mamas } = await ownerSetup({
    menuImport: {
      resolveHost: async () => [{ address: '93.184.216.34', family: 4 }],
      fetchWebsite: async () =>
        new Response(
          `<!doctype html><html><head><title>PLATO Menu | Burgers &amp; More</title></head>
          <body><header><span class="material-icons">location_on</span> Loading..</header>
          <div id="root"></div><script type="module" src="/app.js"></script></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } },
        ),
    },
  });

  const res = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://orderplato.example.com/menu' },
    owner,
  );
  assert.equal(res.status, 400);
  assert.equal(res.json.code, 'js_rendered_url');
  assert.match(res.json.detail, /JavaScript/i);
});

test('website link import uses browserRenderer fallback for JS-rendered menus while keeping SSRF guard first', async () => {
  const renderedUrls: string[] = [];
  const { call, mamas } = await ownerSetup({
    menuImport: {
      resolveHost: async (host) =>
        host === 'private.example.com'
          ? [{ address: '10.0.0.5', family: 4 }]
          : [{ address: '93.184.216.34', family: 4 }],
      fetchWebsite: async () =>
        new Response(
          `<!doctype html><html><head><title>PLATO Menu | Shawarma, Burgers, Pizza &amp; More</title></head>
          <body><header><span class="material-icons">location_on</span> Loading..</header>
          <div id="root"></div><script type="module" src="/app.js"></script></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } },
        ),
      browserRenderer: {
        async renderHtml(url) {
          renderedUrls.push(url);
          return `<!doctype html><html><head><title>PLATO Menu | Shawarma, Burgers, Pizza &amp; More</title></head>
            <body>
              <header><span class="material-icons">location_on</span> Lagos <span class="material-icons">shopping_cart</span> 0</header>
              <main>
                <h2>DRINKS</h2>
                <div><p>Gatorade Zero.</p><p>₦ 6,500<button><span class="material-symbols-outlined">add_2</span></button></p></div>
                <div><p>Salty Matcha</p><p>₦ 7,500<button><span class="material-symbols-outlined">add_2</span></button></p></div>
              </main>
              <footer>© 2026 PLATO</footer>
            </body></html>`;
        },
      },
    },
  });

  // Private host must still be blocked before browserRenderer is ever invoked.
  const ssrf = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://private.example.com/menu' },
    owner,
  );
  assert.equal(ssrf.status, 400);
  assert.equal(renderedUrls.length, 0);

  // Public JS-rendered SPA falls back to browserRenderer and imports the real dishes cleanly.
  const ok = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://orderplato.example.com/menu' },
    owner,
  );
  assert.equal(ok.status, 201);
  assert.equal(ok.json.status, 'ready');
  assert.deepEqual(renderedUrls, ['https://orderplato.example.com/menu']);
  assert.equal(ok.json.items.length, 2);
  assert.equal(ok.json.items[0]?.name, 'Gatorade Zero');
  assert.equal(ok.json.items[0]?.pricePesewas, 650000);
  assert.equal(ok.json.items[1]?.name, 'Salty Matcha');
  assert.equal(ok.json.items[1]?.pricePesewas, 750000);
});

test('website link import never returns 500 if AI text cleanup throws an upstream error', async () => {
  const { call, mamas } = await ownerSetup({
    menuImport: {
      resolveHost: async () => [{ address: '93.184.216.34', family: 4 }],
      fetchWebsite: async () =>
        new Response(
          `<html><body><main><h2>STARTERS</h2><p>Kelewele Platter - GHS 30</p><p>${'Delicious Ghanaian street food made fresh daily. '.repeat(20)}</p></main></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } },
        ),
      aiReader: {
        async readFile() {
          throw new Error('Gemini error (404)');
        },
        async readText() {
          throw new Error('Gemini error (404)');
        },
      },
    },
  });

  const res = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://good.example.com/menu' },
    owner,
  );
  assert.equal(res.status, 201);
  assert.equal(res.json.items[0]?.name, 'Kelewele Platter');
  assert.equal(res.json.items[0]?.pricePesewas, 3000);
});

test('website link import prefers AI text reading on raw HTML when aiReader is configured', async () => {
  let aiCalls = 0;
  const { call, mamas } = await ownerSetup({
    menuImport: {
      resolveHost: async () => [{ address: '93.184.216.34', family: 4 }],
      fetchWebsite: async () =>
        new Response(
          `<html><body><main>
            <div><h3>Naijilla Beef</h3><p>Flame-grilled beef wrap</p><span>₦ 12,000</span></div>
            <div><h3>Don Shawarma</h3><p>Double chicken shawarma</p><span>₦ 9,500</span></div>
            <div><h3>Kabab Platter</h3><p>Mixed grill platter</p><span>₦ 18,000</span></div>
          </main></body></html>`,
          { status: 200, headers: { 'content-type': 'text/html' } },
        ),
      aiReader: {
        async readFile() {
          return { items: [], modifierGroups: [] };
        },
        async readText(_raw, sourceRef) {
          aiCalls += 1;
          return {
            items: [
              {
                categoryName: 'Shawarma & Grill',
                name: 'Naijilla Beef',
                description: 'Flame-grilled beef wrap',
                pricePesewas: 1_200_000,
                confidence: 'high',
                flagReason: null,
                sourceRef,
              },
              {
                categoryName: 'Shawarma & Grill',
                name: 'Don Shawarma',
                description: 'Double chicken shawarma',
                pricePesewas: 950_000,
                confidence: 'high',
                flagReason: null,
                sourceRef,
              },
            ],
            modifierGroups: [],
          };
        },
      },
    },
  });

  const res = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'url', url: 'https://orderplato.example.com/menu' },
    owner,
  );
  assert.equal(res.status, 201);
  assert.equal(aiCalls, 1);
  assert.equal(res.json.items[0]?.categoryName, 'Shawarma & Grill');
  assert.equal(res.json.items[0]?.name, 'Naijilla Beef');
  assert.equal(res.json.items[0]?.pricePesewas, 1_200_000);
});

test('AI photo reader extracts dishes + modifier groups, and daily quota enforces the cap', async () => {
  const { call, mamas, upload, tick } = await ownerSetup({
    menuImport: {
      menuImportDailyLimit: 2,
      aiReader: {
        async readFile(file) {
          return {
            items: [
              {
                categoryName: 'Grill',
                name: 'Charcoal Chicken',
                description: 'Quarter chicken with shito',
                pricePesewas: 5500,
                confidence: 'high',
                flagReason: null,
                sourceRef: file.filename,
              },
            ],
            modifierGroups: [
              {
                key: 'g1',
                name: 'Side choice',
                min: 1,
                max: 1,
                options: [
                  { name: 'Jollof', pricePesewas: 0 },
                  { name: 'Fried yam', pricePesewas: 0 },
                ],
                itemIndexes: [0],
              },
            ],
          };
        },
      },
    },
  });

  const up = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/uploads`,
    { filename: 'board.jpg', contentType: 'image/jpeg', sizeBytes: 12000 },
    owner,
  );
  upload(up.json.uploadUrl);

  const first = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    {
      mode: 'files',
      files: [{ mediaId: up.json.mediaId, filename: 'board.jpg', contentType: 'image/jpeg' }],
    },
    owner,
  );
  assert.equal(first.status, 201);
  assert.equal(first.json.items[0]?.name, 'Charcoal Chicken');
  assert.equal(first.json.modifierGroups.length, 1);

  const second = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: 'SIDES\nYam Chips - GHS 25' },
    owner,
  );
  assert.equal(second.status, 201);

  // 3rd import in the same 24h window hits the daily cap.
  const capped = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: 'SIDES\nPlantain - GHS 20' },
    owner,
  );
  assert.equal(capped.status, 429);

  // Advancing 24h resets the rolling window.
  tick(24 * 60 * 60_000 + 1000);
  const nextDay = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: 'SIDES\nPlantain - GHS 20' },
    owner,
  );
  assert.equal(nextDay.status, 201);
});

test('quick manual CSV text parses cleanly and failed attempts do not burn the daily limit', async () => {
  const { call, mamas } = await ownerSetup({
    menuImport: { menuImportDailyLimit: 2 },
  });

  // A failed import (no dishes found) should not consume the venue's daily quota.
  const empty = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: '   ...   ' },
    owner,
  );
  assert.equal(empty.status, 201);
  assert.equal(empty.json.status, 'failed');

  const manualCsv = 'Category,Name,Price\n"Mains","Jollof & Chicken",65\n"Drinks","Sobolo",15.50';
  const res = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: manualCsv },
    owner,
  );
  assert.equal(res.status, 201);
  assert.equal(res.json.status, 'ready');
  assert.equal(res.json.items.length, 2);
  assert.equal(res.json.items[0]?.categoryName, 'Mains');
  assert.equal(res.json.items[0]?.name, 'Jollof & Chicken');
  assert.equal(res.json.items[0]?.pricePesewas, 6500);
  assert.equal(res.json.items[1]?.categoryName, 'Drinks');
  assert.equal(res.json.items[1]?.name, 'Sobolo');
  assert.equal(res.json.items[1]?.pricePesewas, 1550);

  // Second successful import still passes because the earlier failed job did not count.
  const second = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    { mode: 'text', text: 'SIDES\nKelewele - 25' },
    owner,
  );
  assert.equal(second.status, 201);
  assert.equal(second.json.status, 'ready');
});

test('PDF import extracts allergens and embedded dish photo, and apply saves both on the live dish', async () => {
  const { default: sharp } = await import('sharp');
  const dishJpg = new Uint8Array(
    await sharp({
      create: { width: 360, height: 360, channels: 3, background: '#E25822' },
    })
      .jpeg({ quality: 85 })
      .toBuffer(),
  );
  const fakePdf = new Uint8Array(
    Buffer.concat([
      Buffer.from(
        `%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Filter /DCTDecode /Length ${dishJpg.length} >>\nstream\n`,
        'latin1',
      ),
      dishJpg,
      Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1'),
    ]),
  );

  const { call, mamas, upload } = await ownerSetup({
    menuImport: {
      aiReader: {
        async readFile(file) {
          return {
            items: [
              {
                categoryName: 'Soups',
                name: 'Peanut Soup & Fufu',
                description: 'Slow-cooked groundnut soup with pounded fufu',
                pricePesewas: 8500,
                dietary: ['spicy'],
                allergens: ['peanuts'],
                confidence: 'high',
                flagReason: null,
                sourceRef: file.filename,
              },
            ],
            modifierGroups: [],
          };
        },
        async matchPhotos(dishes, photos) {
          assert.equal(dishes.length, 1);
          assert.equal(photos.length, 1);
          return new Map([[0, 0]]);
        },
      },
    },
  });

  const up = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/uploads`,
    { filename: 'house-menu.pdf', contentType: 'application/pdf', sizeBytes: fakePdf.length },
    owner,
  );
  assert.equal(up.status, 201);
  upload(up.json.uploadUrl, fakePdf);

  const created = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    {
      mode: 'files',
      files: [
        { mediaId: up.json.mediaId, filename: 'house-menu.pdf', contentType: 'application/pdf' },
      ],
    },
    owner,
  );
  assert.equal(created.status, 201);
  expectContract('ownerCreateMenuImport', 201, created.json);
  const draft = created.json.items[0];
  assert.equal(draft?.name, 'Peanut Soup & Fufu');
  assert.deepEqual(draft?.allergens, ['peanuts']);
  assert.ok(draft?.photoMediaId, 'expected extracted PDF dish photoMediaId');
  assert.ok(draft?.photoUrl, 'expected extracted PDF dish photoUrl');

  const applied = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/${created.json.id}/apply`,
    {
      items: [
        {
          key: draft.key,
          categoryName: draft.categoryName,
          name: draft.name,
          description: draft.description,
          pricePesewas: draft.pricePesewas,
          dietary: draft.dietary,
          allergens: draft.allergens,
          photoMediaId: draft.photoMediaId,
          mergeAction: 'create',
        },
      ],
    },
    owner,
  );
  assert.equal(applied.status, 200);
  expectContract('ownerApplyMenuImport', 200, applied.json);

  const liveMenu = await call('GET', '/venues/mamas-kitchen/menu');
  const savedDish = liveMenu.json.items.find(
    (i: { name: { en: string } }) => i.name.en === 'Peanut Soup & Fufu',
  );
  assert.ok(savedDish);
  assert.deepEqual(savedDish.allergens, ['peanuts']);
  assert.ok(savedDish.photo?.url, 'expected extracted PDF photo to be saved on live dish');
});

test('messy uploaded CSV without standard headers falls back to AI reader for descriptions and allergens', async () => {
  let aiTextCalls = 0;
  const { call, mamas, upload } = await ownerSetup({
    menuImport: {
      aiReader: {
        async readFile() {
          return { items: [], modifierGroups: [] };
        },
        async readText(_text, sourceRef) {
          aiTextCalls += 1;
          return {
            items: [
              {
                categoryName: 'Mains',
                name: 'Waakye Royale',
                description: 'Rice and beans with gari, shito and fish',
                pricePesewas: 6000,
                dietary: ['spicy'],
                allergens: ['fish', 'eggs'],
                confidence: 'high',
                flagReason: null,
                sourceRef,
              },
            ],
            modifierGroups: [],
          };
        },
      },
    },
  });

  // Odd CSV layout with no recognized Price/Name headers so deterministic rows lack prices.
  const oddCsv = new TextEncoder().encode(
    'Notes,Info\n"Waakye Royale (GHS 60)","Contains fish and egg"',
  );
  const up = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports/uploads`,
    { filename: 'notes.csv', contentType: 'text/csv', sizeBytes: oddCsv.length },
    owner,
  );
  upload(up.json.uploadUrl, oddCsv);

  const created = await call(
    'POST',
    `/owner/venues/${mamas}/menu-imports`,
    {
      mode: 'files',
      files: [{ mediaId: up.json.mediaId, filename: 'notes.csv', contentType: 'text/csv' }],
    },
    owner,
  );
  assert.equal(created.status, 201);
  assert.equal(aiTextCalls, 1);
  assert.equal(created.json.items[0]?.name, 'Waakye Royale');
  assert.deepEqual(created.json.items[0]?.allergens, ['fish', 'eggs']);
});
