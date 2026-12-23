import sharp from 'sharp';

/** Output size of every Photo Studio cutout so every dish shares the same optical scale. */
export const STUDIO_SIZE = 1024;
/** Dish occupies ~85% of the square canvas so soft UI shadows never clip against card edges. */
const FIT_BOX = Math.round(STUDIO_SIZE * 0.85);

export type ProcessedImage = {
  bytes: Uint8Array;
  width: number;
  height: number;
};

/**
 * Takes a transparent PNG/WebP from background removal, trims empty transparent margins, scales
 * the dish to fit ~85% of a 1024x1024 transparent canvas, centers it, and exports WebP with alpha.
 */
export async function centerCutoutOnSquare(input: Uint8Array): Promise<ProcessedImage> {
  // Trim empty margins first; if the image is completely uniform (e.g. blank test input), fall back cleanly.
  let trimmed: Buffer;
  try {
    trimmed = await sharp(input).rotate().ensureAlpha().trim({ threshold: 10 }).png().toBuffer();
  } catch {
    trimmed = await sharp(input).rotate().ensureAlpha().png().toBuffer();
  }

  const resized = await sharp(trimmed)
    .resize({ width: FIT_BOX, height: FIT_BOX, fit: 'inside', withoutEnlargement: false })
    .png()
    .toBuffer();

  const bytes = await sharp({
    create: {
      width: STUDIO_SIZE,
      height: STUDIO_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: resized, gravity: 'center' }])
    .webp({ quality: 85 })
    .toBuffer();

  return { bytes: new Uint8Array(bytes), width: STUDIO_SIZE, height: STUDIO_SIZE };
}

/**
 * Flattens a transparent cutout onto solid white (#FFFFFF) as JPEG for third-party delivery apps
 * like Chowdeck that otherwise convert transparent pixels to black.
 */
export async function flattenForChannel(input: Uint8Array): Promise<ProcessedImage> {
  const { data, info } = await sharp(input)
    .flatten({ background: '#FFFFFF' })
    .jpeg({ quality: 88, mozjpeg: true })
    .toBuffer({ resolveWithObject: true });

  return { bytes: new Uint8Array(data), width: info.width, height: info.height };
}

/** Shrinks and normalizes an AI sample photo into a clean 1024x1024 WebP with no EXIF. */
export async function normalizeSamplePhoto(input: Uint8Array): Promise<ProcessedImage> {
  const { data, info } = await sharp(input)
    .rotate()
    .resize({ width: STUDIO_SIZE, height: STUDIO_SIZE, fit: 'cover' })
    .webp({ quality: 85 })
    .toBuffer({ resolveWithObject: true });

  return { bytes: new Uint8Array(data), width: info.width, height: info.height };
}
