import { and, eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { menuItems } from '../db/schema.ts';
import type { MediaStorage } from '../media/storage.ts';
import type { Image, MenuItem, PhotoStudioAction, PhotoStudioItemResult } from '../shared/types.ts';
import { itemFromRow } from '../venues/venueData.ts';
import type { PhotoStudioEngine } from './engine.ts';
import { centerCutoutOnSquare, flattenForChannel, normalizeSamplePhoto } from './processor.ts';

/**
 * Extra internal fields stored inside `menu_items.details` (never exposed on the public MenuItem
 * contract): preserves the EXIF-clean original photo for Revert, plus the white-background
 * Chowdeck JPEG URL and sample-channel opt-in flag.
 */
export type StudioPhotoMeta = {
  originalPhoto?: Image | null;
  channelPhotoUrl?: string | null;
  allowSampleOnChannels?: boolean;
};

/** Extracts the storage path from a storage public URL when the photo lives in our own bucket. */
function storagePathFor(storage: MediaStorage, url: string): string | null {
  const prefix = storage.publicUrl('');
  return url.startsWith(prefix) ? url.slice(prefix.length) : null;
}

async function readDishPhotoBytes(
  storage: MediaStorage,
  url: string,
  fetchFn?: typeof fetch,
): Promise<Uint8Array | null> {
  const path = storagePathFor(storage, url);
  if (path) {
    const local = await storage.download(path);
    if (local) return local;
  }
  if (/^https?:\/\//i.test(url) && fetchFn) {
    const res = await fetchFn(url).catch(() => null);
    if (res?.ok) return new Uint8Array(await res.arrayBuffer());
  }
  return null;
}

/**
 * Runs a Photo Studio action (`cutout`, `retouch`, or `sample`) across the requested venue dishes.
 * Saves transparent 1024x1024 WebP cutouts AND white-background Chowdeck JPEGs, while preserving
 * the EXIF-clean original photo so owners can always Revert in one tap.
 */
export async function processPhotoStudioItems(input: {
  db: Db;
  storage: MediaStorage;
  engine: PhotoStudioEngine | null;
  venueId: string;
  jobId: string;
  action: PhotoStudioAction;
  itemRows: (typeof menuItems.$inferSelect)[];
  allowSampleOnChannels: boolean;
  fetchPhoto?: typeof fetch;
}): Promise<PhotoStudioItemResult[]> {
  const { db, storage, engine, venueId, jobId, action, itemRows, allowSampleOnChannels } = input;
  const results: PhotoStudioItemResult[] = [];

  for (const row of itemRows) {
    const item = itemFromRow(row);
    const details = (row.details ?? {}) as Record<string, unknown> & StudioPhotoMeta;
    const itemName = item.name.en;
    const currentPhoto = item.photo ?? null;
    // Always preserve the EXIF-stripped original before any studio edit, never overwrite it on re-edits.
    const originalPhoto: Image | null =
      details.originalPhoto !== undefined
        ? details.originalPhoto
        : currentPhoto && !currentPhoto.sample
          ? {
              url: currentPhoto.originalUrl ?? currentPhoto.url,
              width: currentPhoto.width,
              height: currentPhoto.height,
              ...(currentPhoto.alt ? { alt: currentPhoto.alt } : {}),
              ...(currentPhoto.blurhash ? { blurhash: currentPhoto.blurhash } : {}),
            }
          : null;
    const beforeUrl = originalPhoto?.url ?? currentPhoto?.url ?? null;

    try {
      if (action === 'cutout' || action === 'retouch') {
        if (!beforeUrl) {
          results.push({
            menuItemId: item.id,
            itemName,
            status: 'failed',
            beforeUrl: null,
            afterPhoto: null,
            error: 'Upload a dish photo first.',
          });
          continue;
        }
        const canCutout = Boolean(engine?.removeBackground);
        const canRelight = Boolean(engine?.relight);
        if (action === 'cutout' && !canCutout && !canRelight) {
          results.push({
            menuItemId: item.id,
            itemName,
            status: 'failed',
            beforeUrl,
            afterPhoto: null,
            error: 'Background removal AI is not configured on this server yet.',
          });
          continue;
        }
        if (action === 'retouch' && !canRelight) {
          results.push({
            menuItemId: item.id,
            itemName,
            status: 'failed',
            beforeUrl,
            afterPhoto: null,
            error: 'Studio retouch AI is not configured on this server yet.',
          });
          continue;
        }

        const sourceBytes = await readDishPhotoBytes(storage, beforeUrl, input.fetchPhoto);
        if (!sourceBytes) {
          results.push({
            menuItemId: item.id,
            itemName,
            status: 'failed',
            beforeUrl,
            afterPhoto: null,
            error: 'Could not read the current dish photo.',
          });
          continue;
        }

        const useRelight = action === 'retouch' || !canCutout;
        const workingBytes = useRelight
          ? await engine!.relight!(sourceBytes, 'image/webp', itemName)
          : sourceBytes;
        const processed = canCutout
          ? await centerCutoutOnSquare(await engine!.removeBackground!(workingBytes, 'image/png'))
          : await normalizeSamplePhoto(workingBytes);
        const flat = await flattenForChannel(processed.bytes);

        const studioPath = `${venueId}/studio-${jobId}-${item.id}.webp`;
        const flatPath = `${venueId}/studio-${jobId}-${item.id}-flat.jpg`;
        await storage.put(studioPath, processed.bytes, 'image/webp');
        await storage.put(flatPath, flat.bytes, 'image/jpeg');

        const afterPhoto: Image = {
          url: storage.publicUrl(studioPath),
          width: processed.width,
          height: processed.height,
          ...(currentPhoto?.alt ? { alt: currentPhoto.alt } : {}),
          cutout: canCutout,
          aiEdited: useRelight,
          sample: false,
          originalUrl: beforeUrl,
        };

        await db
          .update(menuItems)
          .set({
            details: {
              ...details,
              photo: afterPhoto,
              originalPhoto,
              channelPhotoUrl: storage.publicUrl(flatPath),
              allowSampleOnChannels: false,
            },
          })
          .where(and(eq(menuItems.id, item.id), eq(menuItems.venueId, venueId)));

        results.push({
          menuItemId: item.id,
          itemName,
          status: 'done',
          beforeUrl,
          afterPhoto,
          error: null,
        });
      } else {
        // Opt-in AI sample photo for dishes with no photo yet.
        if (!engine?.generateSample) {
          results.push({
            menuItemId: item.id,
            itemName,
            status: 'failed',
            beforeUrl,
            afterPhoto: null,
            error: 'Sample photo AI is not configured on this server yet.',
          });
          continue;
        }
        const rawSample = await engine.generateSample(itemName, item.description.en ?? '');
        const normalized = await normalizeSamplePhoto(rawSample);
        const samplePath = `${venueId}/studio-${jobId}-${item.id}-sample.webp`;
        await storage.put(samplePath, normalized.bytes, 'image/webp');

        const afterPhoto: Image = {
          url: storage.publicUrl(samplePath),
          width: normalized.width,
          height: normalized.height,
          cutout: false,
          aiEdited: true,
          sample: true,
          ...(originalPhoto ? { originalUrl: originalPhoto.url } : {}),
        };

        await db
          .update(menuItems)
          .set({
            details: {
              ...details,
              photo: afterPhoto,
              originalPhoto,
              channelPhotoUrl: null,
              allowSampleOnChannels,
            },
          })
          .where(and(eq(menuItems.id, item.id), eq(menuItems.venueId, venueId)));

        results.push({
          menuItemId: item.id,
          itemName,
          status: 'done',
          beforeUrl,
          afterPhoto,
          error: null,
        });
      }
    } catch {
      results.push({
        menuItemId: item.id,
        itemName,
        status: 'failed',
        beforeUrl,
        afterPhoto: null,
        error: 'Could not process this photo. Try again.',
      });
    }
  }

  return results;
}

/**
 * Restores a dish's EXIF-clean original photo (or clears an AI sample photo that had no original).
 * Leaves the dish unchanged if it was never edited in Photo Studio.
 */
export function revertedItemDetails(row: typeof menuItems.$inferSelect): {
  details: Record<string, unknown>;
  changed: boolean;
} {
  const details = { ...((row.details ?? {}) as Record<string, unknown> & StudioPhotoMeta) };
  const current = (details.photo ?? null) as Image | null;
  if (!current) return { details, changed: false };
  if (!current.cutout && !current.aiEdited && !current.sample && !details.originalPhoto) {
    return { details, changed: false };
  }

  const restored: Image | null = details.originalPhoto
    ? {
        url: details.originalPhoto.url,
        width: details.originalPhoto.width,
        height: details.originalPhoto.height,
        ...(details.originalPhoto.alt ? { alt: details.originalPhoto.alt } : {}),
        ...(details.originalPhoto.blurhash ? { blurhash: details.originalPhoto.blurhash } : {}),
      }
    : current.originalUrl
      ? {
          url: current.originalUrl,
          width: current.width,
          height: current.height,
          ...(current.alt ? { alt: current.alt } : {}),
        }
      : null;

  details.photo = restored;
  delete details.originalPhoto;
  delete details.channelPhotoUrl;
  delete details.allowSampleOnChannels;
  return { details, changed: true };
}
