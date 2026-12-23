import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { centerCutoutOnSquare, flattenForChannel, STUDIO_SIZE } from './processor.ts';

test('centerCutoutOnSquare trims transparent margins, scales to ~85% of 1024x1024 and keeps alpha', async () => {
  // Off-center red plate inside a big transparent 800x600 canvas.
  const plate = await sharp({
    create: { width: 160, height: 120, channels: 4, background: { r: 210, g: 64, b: 0, alpha: 1 } },
  })
    .png()
    .toBuffer();

  const offCenter = await sharp({
    create: { width: 800, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: plate, left: 40, top: 30 }])
    .png()
    .toBuffer();

  const out = await centerCutoutOnSquare(new Uint8Array(offCenter));
  assert.equal(out.width, STUDIO_SIZE);
  assert.equal(out.height, STUDIO_SIZE);

  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.format, 'webp');
  assert.equal(meta.width, STUDIO_SIZE);
  assert.equal(meta.height, STUDIO_SIZE);
  assert.equal(meta.hasAlpha, true);

  // Corner pixel must remain transparent; center pixel must be opaque red.
  const { data } = await sharp(out.bytes).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const cornerAlpha = data[3];
  assert.equal(cornerAlpha, 0);
  const centerIdx = (512 * STUDIO_SIZE + 512) * 4;
  assert.equal(data[centerIdx + 3], 255);
  assert.ok((data[centerIdx] ?? 0) > 180);
});

test('flattenForChannel converts a transparent cutout into an opaque white-background JPEG', async () => {
  const transparent = await sharp({
    create: { width: 200, height: 200, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .webp()
    .toBuffer();

  const flat = await flattenForChannel(new Uint8Array(transparent));
  const meta = await sharp(flat.bytes).metadata();
  assert.equal(meta.format, 'jpeg');
  assert.equal(meta.hasAlpha, false);

  const { data } = await sharp(flat.bytes).raw().toBuffer({ resolveWithObject: true });
  // Pure white (#FFFFFF) instead of black when flattened.
  assert.ok((data[0] ?? 0) >= 250);
  assert.ok((data[1] ?? 0) >= 250);
  assert.ok((data[2] ?? 0) >= 250);
});
