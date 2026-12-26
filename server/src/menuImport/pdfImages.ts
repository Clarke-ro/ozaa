import { createHash } from 'node:crypto';
import sharp from 'sharp';

export type ExtractedPdfImage = {
  index: number;
  bytes: Uint8Array;
  contentType: 'image/jpeg';
  width: number;
  height: number;
};

const MIN_EDGE_PX = 120;
const MAX_IMAGES_PER_PDF = 24;
const MAX_JPEG_BYTES = 5 * 1024 * 1024;

function findSequence(haystack: Uint8Array, needle: Uint8Array, from: number): number {
  outer: for (let i = from; i <= haystack.length - needle.length; i += 1) {
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

const STREAM_MARKER = Buffer.from('stream', 'latin1');
const ENDSTREAM_MARKER = Buffer.from('endstream', 'latin1');

/**
 * Extracts dish-sized embedded JPEG images from a PDF's DCTDecode XObject streams.
 * Filters out small icons/logos (<120px), extreme banner strips, and duplicate images so
 * only candidate food photos are sent to AI dish matching.
 */
export async function extractPdfJpegs(pdfBytes: Uint8Array): Promise<ExtractedPdfImage[]> {
  const results: ExtractedPdfImage[] = [];
  const seenHashes = new Set<string>();
  let pos = 0;

  while (pos < pdfBytes.length && results.length < MAX_IMAGES_PER_PDF) {
    const streamIdx = findSequence(pdfBytes, STREAM_MARKER, pos);
    if (streamIdx < 0) break;

    // Look back up to 512 bytes for the XObject dictionary describing this stream.
    const dictStart = Math.max(0, streamIdx - 512);
    const dictText = Buffer.from(pdfBytes.subarray(dictStart, streamIdx)).toString('latin1');
    let dataStart = streamIdx + STREAM_MARKER.length;
    if (pdfBytes[dataStart] === 0x0d && pdfBytes[dataStart + 1] === 0x0a) dataStart += 2;
    else if (pdfBytes[dataStart] === 0x0a || pdfBytes[dataStart] === 0x0d) dataStart += 1;

    const endIdx = findSequence(pdfBytes, ENDSTREAM_MARKER, dataStart);
    if (endIdx < 0) break;
    pos = endIdx + ENDSTREAM_MARKER.length;

    // Only inspect DCTDecode (JPEG) image streams whose payload starts with JPEG SOI (FF D8 FF).
    if (!/\/DCTDecode\b/.test(dictText)) continue;
    let dataEnd = endIdx;
    while (
      dataEnd > dataStart &&
      (pdfBytes[dataEnd - 1] === 0x0a || pdfBytes[dataEnd - 1] === 0x0d)
    ) {
      dataEnd -= 1;
    }
    const len = dataEnd - dataStart;
    if (len < 256 || len > MAX_JPEG_BYTES) continue;
    if (
      pdfBytes[dataStart] !== 0xff ||
      pdfBytes[dataStart + 1] !== 0xd8 ||
      pdfBytes[dataStart + 2] !== 0xff
    ) {
      continue;
    }

    const slice = pdfBytes.subarray(dataStart, dataEnd);
    const hash = createHash('sha256').update(slice).digest('hex');
    if (seenHashes.has(hash)) continue;
    seenHashes.add(hash);

    try {
      const meta = await sharp(slice).metadata();
      const width = meta.width ?? 0;
      const height = meta.height ?? 0;
      if (width < MIN_EDGE_PX || height < MIN_EDGE_PX) continue;
      const ratio = width / height;
      if (ratio > 4 || ratio < 0.25) continue;

      results.push({
        index: results.length,
        bytes: new Uint8Array(slice),
        contentType: 'image/jpeg',
        width,
        height,
      });
    } catch {
      // Skip malformed/non-standard streams cleanly.
    }
  }

  return results;
}
