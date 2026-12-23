import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { idempotencyKeys, menuItems, modifierGroups, photoStudioJobs } from '../db/schema.ts';
import { body, Problem } from '../http/problem.ts';
import type { MediaStorage } from '../media/storage.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import { resolveDish } from '../shared/addOns.ts';
import type {
  PhotoStudioAllowance,
  PhotoStudioItemResult,
  PhotoStudioJob,
} from '../shared/types.ts';
import { touchMenu } from '../venues/menuVersion.ts';
import { groupFromRow, itemFromRow, venueRowById } from '../venues/venueData.ts';
import { queueChannelMenuSync } from '../connectors/autoSync.ts';
import {
  DEFAULT_STUDIO_LIMITS,
  remainingForAction,
  studioAllowanceOf,
  type PhotoStudioLimits,
} from '../photoStudio/allowance.ts';
import type { PhotoStudioEngine } from '../photoStudio/engine.ts';
import { processPhotoStudioItems, revertedItemDetails } from '../photoStudio/runJob.ts';

const JOB_ID = /^pst_[A-Za-z0-9]+$/;

const createJobBody = z.object({
  action: z.enum(['cutout', 'retouch', 'sample']),
  itemIds: z.array(z.string().min(1).max(80)).min(1).max(100),
  allowSampleOnChannels: z.boolean().optional(),
});

export type OwnerPhotoStudioDeps = OwnerDeps & {
  storage: MediaStorage | null;
  studioEngine?: PhotoStudioEngine | null;
  studioLimits?: PhotoStudioLimits;
  connectorsEnabled?: boolean;
  /** Optional photo fetcher for tests or external dish URLs. */
  fetchPhoto?: typeof fetch;
};

function jobFromRow(
  row: typeof photoStudioJobs.$inferSelect,
  allowance: PhotoStudioAllowance,
): PhotoStudioJob {
  return {
    id: row.id,
    venueId: row.venueId,
    action: row.action,
    status: row.status,
    completedCount: row.completedCount,
    totalCount: row.totalCount,
    items: row.items as PhotoStudioItemResult[],
    allowance,
    error: row.error,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Photo Studio routes (api/openapi.yaml owner-menu, photo-studio + photo/revert).
 * Owners and managers only (`ROLES.menu`). Enforces monthly per-venue allowances and keeps an
 * EXIF-clean original copy so every edit can be undone in one tap.
 */
export function ownerPhotoStudioRoutes(deps: OwnerPhotoStudioDeps) {
  const app = new Hono();
  const { db } = deps;
  const limits = deps.studioLimits ?? DEFAULT_STUDIO_LIMITS;

  const editorAt = async (c: Context) => {
    const venueId = c.req.param('venueId') ?? '';
    roleAt(await signedIn(c, deps), venueId, ROLES.menu);
    await venueRowById(db, venueId);
    return venueId;
  };

  app.post('/owner/venues/:venueId/photo-studio', async (c) => {
    const venueId = await editorAt(c);
    const input = await body(c, createJobBody);

    const idemKey = c.req.header('Idempotency-Key');
    if (idemKey) {
      const [seen] = await db
        .select()
        .from(idempotencyKeys)
        .where(
          and(
            eq(idempotencyKeys.scope, `photo_studio:${venueId}`),
            eq(idempotencyKeys.key, idemKey),
          ),
        );
      if (seen) return c.json(seen.body, seen.status as 201);
    }

    if (!deps.storage) {
      throw new Problem(
        503,
        'uploads_not_ready',
        'Photo storage is not set up on this server yet.',
      );
    }

    const uniqueIds = Array.from(new Set(input.itemIds));
    const itemRows = await db
      .select()
      .from(menuItems)
      .where(
        and(
          eq(menuItems.venueId, venueId),
          isNull(menuItems.deletedAt),
          inArray(menuItems.id, uniqueIds),
        ),
      );
    if (itemRows.length === 0) {
      throw new Problem(400, 'unknown_items', 'None of those dishes were found on this menu.');
    }

    // Preserve the requested order so the UI progress list matches what the owner tapped.
    const rowById = new Map(itemRows.map((r) => [r.id, r]));
    const orderedRows = uniqueIds
      .map((id) => rowById.get(id))
      .filter((r): r is typeof menuItems.$inferSelect => Boolean(r));

    const beforeAllowance = await studioAllowanceOf(db, venueId, deps.now(), limits);
    const remaining = remainingForAction(beforeAllowance, input.action);
    if (remaining < orderedRows.length) {
      throw new Problem(
        429,
        'photo_studio_limit',
        remaining === 0
          ? `You have used this month's Photo Studio allowance for ${input.action}s.`
          : `Only ${remaining} ${input.action} edits left this month. Pick fewer dishes and try again.`,
      );
    }

    const jobId = `pst_${randomUUID().replaceAll('-', '')}`;
    const results = await processPhotoStudioItems({
      db,
      storage: deps.storage,
      engine: deps.studioEngine ?? null,
      venueId,
      jobId,
      action: input.action,
      itemRows: orderedRows,
      allowSampleOnChannels: Boolean(input.allowSampleOnChannels),
      fetchPhoto: deps.fetchPhoto,
    });

    const completedCount = results.filter((r) => r.status === 'done').length;
    const status = completedCount > 0 ? 'done' : 'failed';
    const error =
      status === 'failed'
        ? (results.find((r) => r.error)?.error ?? 'Could not process those photos.')
        : null;
    const at = new Date(deps.now());

    const [inserted] = await db
      .insert(photoStudioJobs)
      .values({
        id: jobId,
        venueId,
        action: input.action,
        status,
        completedCount,
        totalCount: orderedRows.length,
        items: results,
        error,
        createdAt: at,
        updatedAt: at,
      })
      .returning();

    if (completedCount > 0) {
      await touchMenu(db, venueId, deps.now());
      if (deps.connectorsEnabled) {
        await queueChannelMenuSync(db, venueId, deps.now());
      }
    }

    const afterAllowance = await studioAllowanceOf(db, venueId, deps.now(), limits);
    const job = jobFromRow(inserted!, afterAllowance);
    if (idemKey) {
      await db
        .insert(idempotencyKeys)
        .values({ scope: `photo_studio:${venueId}`, key: idemKey, status: 201, body: job })
        .onConflictDoNothing();
    }
    return c.json(job, 201);
  });

  app.get('/owner/venues/:venueId/photo-studio/:jobId', async (c) => {
    const venueId = await editorAt(c);
    const jobId = c.req.param('jobId') ?? '';
    if (!JOB_ID.test(jobId)) {
      throw new Problem(404, 'job_not_found', 'We could not find that Photo Studio job.');
    }
    const [row] = await db
      .select()
      .from(photoStudioJobs)
      .where(and(eq(photoStudioJobs.id, jobId), eq(photoStudioJobs.venueId, venueId)));
    if (!row) throw new Problem(404, 'job_not_found', 'We could not find that Photo Studio job.');
    const allowance = await studioAllowanceOf(db, venueId, deps.now(), limits);
    return c.json(jobFromRow(row, allowance));
  });

  app.post('/owner/venues/:venueId/menu/items/:menuItemId/photo/revert', async (c) => {
    const venueId = await editorAt(c);
    const itemId = c.req.param('menuItemId') ?? '';
    const [row] = await db
      .select()
      .from(menuItems)
      .where(
        and(eq(menuItems.id, itemId), eq(menuItems.venueId, venueId), isNull(menuItems.deletedAt)),
      );
    if (!row) throw new Problem(404, 'item_not_found', 'We could not find that dish.');

    const { details, changed } = revertedItemDetails(row);
    let updatedRow = row;
    if (changed) {
      const [saved] = await db
        .update(menuItems)
        .set({ details })
        .where(and(eq(menuItems.id, itemId), eq(menuItems.venueId, venueId)))
        .returning();
      if (saved) updatedRow = saved;
    }

    const groupRows = await db
      .select()
      .from(modifierGroups)
      .where(eq(modifierGroups.venueId, venueId));
    const library = groupRows.map(groupFromRow);
    return c.json(resolveDish(itemFromRow(updatedRow), library));
  });

  return app;
}
