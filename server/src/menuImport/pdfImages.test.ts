import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { extractPdfJpegs } from './pdfImages.ts';

/** Builds a minimal PDF containing the given raw JPEG buffers as DCTDecode image XObjects. */
function buildPdfWithJpegs(jpegs: Uint8Array[]): Uint8Array {
  const parts: Uint8Array[] = [Buffer.from('%PDF-1.4\n', 'latin1')];
  jpegs.forEach((jpg, idx) => {
    parts.push(
      Buffer.from(
        `${idx + 1} 0 obj\n<< /Type /XObject /Subtype /Image /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`,
        'latin1',
      ),
    );
    parts.push(jpg);
    parts.push(Buffer.from('\nendstream\nendobj\n', 'latin1'));
  });
  parts.push(Buffer.from('%%EOF\n', 'latin1'));
  return new Uint8Array(Buffer.concat(parts));
}

test('extractPdfJpegs extracts valid dish-sized embedded JPEGs and filters tiny icons & duplicates', async () => {
  const dishA = new Uint8Array(
    await sharp({
      create: { width: 400, height: 300, channels: 3, background: '#C75B12' },
    })
      .jpeg({ quality: 85 })
      .toBuffer(),
  );
  const dishB = new Uint8Array(
    await sharp({
      create: { width: 320, height: 320, channels: 3, background: '#2E7D32' },
    })
      .jpeg({ quality: 85 })
      .toBuffer(),
  );
  const tinyIcon = new Uint8Array(
    await sharp({
      create: { width: 48, height: 48, channels: 3, background: '#111111' },
    })
      .jpeg({ quality: 85 })
      .toBuffer(),
  );

  // Include dishA twice (duplicate) and tinyIcon (too small for a dish photo).
  const pdf = buildPdfWithJpegs([tinyIcon, dishA, dishA, dishB]);
  const extracted = await extractPdfJpegs(pdf);

  assert.equal(extracted.length, 2);
  assert.equal(extracted[0]?.width, 400);
  assert.equal(extracted[0]?.height, 300);
  assert.equal(extracted[1]?.width, 320);
  assert.equal(extracted[1]?.height, 320);
});
