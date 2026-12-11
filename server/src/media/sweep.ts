import { and, asc, eq, isNull, lt } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { media } from '../db/schema.ts';
import type { MediaStorage } from './storage.ts';

/**
 * How long an upload may sit unused before it is deleted. The app's upload URL lasts 2 hours
 * (routes/media.ts), and the owner saves the dish or venue just after, so an hour more is spare.
 */
export const UNUSED_UPLOAD_MS = 3 * 60 * 60_000;
const SWEEP_BATCH = 100;

/**
 * Uploads no dish, venue or profile ever used. The first use makes the clean copy and records its
 * width (media/images.ts), so a row with no width was never used. Its file is the phone's
 * original: public to read and maybe carrying EXIF, GPS included. Oldest first, at most `limit`.
 */
export async function unusedUploads(
  db: Db,
  now: number,
  limit = SWEEP_BATCH,
): Promise<{ id: string; path: string }[]> {
  return db
    .select({ id: media.id, path: media.path })
    .from(media)
    .where(and(isNull(media.width), lt(media.createdAt, new Date(now - UNUSED_UPLOAD_MS))))
    .orderBy(asc(media.createdAt))
    .limit(limit);
}

/**
 * Deletes unused uploads: the file, then its row. A file storage couldn't delete keeps its row,
 * so the next sweep tries again. Safe to repeat on any schedule. Returns how many went.
 */
export async function sweepUnusedUploads(db: Db, storage: MediaStorage, now: number): Promise<number> {
  let deleted = 0;
  for (const upload of await unusedUploads(db, now)) {
    if (!(await storage.remove(upload.path))) continue;
    // Only while still unused: an owner may have used it a moment ago.
    const gone = await db
      .delete(media)
      .where(and(eq(media.id, upload.id), isNull(media.width)))
      .returning({ id: media.id });
    deleted += gone.length;
  }
  return deleted;
}
