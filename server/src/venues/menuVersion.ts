import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { venues } from '../db/tables/venues.ts';

/**
 * Marks a venue's menu as changed: its Menu.updatedAt becomes `now`. Call it after every owner
 * write to sections, dishes or add-on groups. A channel that has an older menuUpdatedAt is then
 * out of date and needs publishing again.
 */
export async function touchMenu(db: Db, venueId: string, now: number): Promise<void> {
  await db
    .update(venues)
    .set({ menuUpdatedAt: new Date(now) })
    .where(eq(venues.id, venueId));
}
