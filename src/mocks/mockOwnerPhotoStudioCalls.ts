import type { ApiClient } from '@/lib/api/client';
import type { Image, Menu, MenuItem, PhotoStudioAllowance, PhotoStudioJob } from '@/lib/api/types';
import { ApiError } from '@/lib/api/errors';
import { defaultPhotoAllowance, sampleDishPhotoUrl, studioVariantUrl } from './menuImportSeed';
import { nextId, venueById } from './world';
import type { MockContext } from './mockContext';

/** Mock engine for Photo Studio: transparent cutouts, studio retouch, sample photos, and revert. */
export function mockOwnerPhotoStudioCalls(ctx: MockContext) {
  const { world, gate, now } = ctx;

  const menuOf = (venueId: string): Menu => {
    const menu = world.menus[venueById(world, venueId).slug];
    if (!menu) throw new ApiError(404, 'not_found', 'Menu not found');
    return menu;
  };

  const allowanceOf = (venueId: string): PhotoStudioAllowance => {
    world.photoAllowance[venueId] ??= defaultPhotoAllowance();
    return world.photoAllowance[venueId]!;
  };

  return {
    async ownerCreatePhotoStudioJob(venueId, body) {
      await gate();
      const menu = menuOf(venueId);
      if (body.itemIds.length === 0) {
        throw new ApiError(400, 'validation', 'Pick at least one dish.');
      }

      const allowance = allowanceOf(venueId);
      const bucket =
        body.action === 'cutout'
          ? 'cutoutsRemaining'
          : body.action === 'retouch'
            ? 'retouchesRemaining'
            : 'samplesRemaining';
      if (allowance[bucket] < body.itemIds.length) {
        throw new ApiError(
          400,
          'allowance_exceeded',
          'Not enough Photo Studio credits left this month.',
        );
      }

      const items: PhotoStudioJob['items'] = [];
      let used = 0;

      for (let i = 0; i < body.itemIds.length; i += 1) {
        const itemId = body.itemIds[i]!;
        const dishIdx = menu.items.findIndex((d) => d.id === itemId);
        if (dishIdx < 0) continue;
        const dish = menu.items[dishIdx]!;
        const beforeUrl = dish.photo?.originalUrl ?? dish.photo?.url ?? null;

        let afterPhoto: Image;
        if (body.action === 'sample') {
          afterPhoto = {
            url: sampleDishPhotoUrl(dish.name.en, i),
            width: 1024,
            height: 1024,
            cutout: true,
            aiEdited: true,
            sample: true,
          };
        } else {
          if (!beforeUrl) {
            items.push({
              menuItemId: dish.id,
              itemName: dish.name.en,
              status: 'failed',
              beforeUrl: null,
              afterPhoto: null,
              error: 'Add a dish photo first.',
            });
            continue;
          }
          afterPhoto = {
            ...(dish.photo ?? { width: 1024, height: 1024 }),
            url: studioVariantUrl(beforeUrl),
            width: 1024,
            height: 1024,
            cutout: true,
            aiEdited: body.action === 'retouch',
            sample: false,
            originalUrl: beforeUrl,
          };
        }

        menu.items[dishIdx] = { ...dish, photo: afterPhoto };
        used += 1;
        items.push({
          menuItemId: dish.id,
          itemName: dish.name.en,
          status: 'done',
          beforeUrl,
          afterPhoto,
          error: null,
        });
      }

      allowance[bucket] = Math.max(0, allowance[bucket] - used);
      const stamp = new Date(now()).toISOString();
      const id = nextId(world, 'pst');
      const job: PhotoStudioJob = {
        id,
        venueId,
        action: body.action,
        status: 'processing',
        completedCount: Math.max(1, Math.floor(items.length / 2)),
        totalCount: Math.max(1, items.length),
        items,
        allowance: { ...allowance },
        error: null,
        createdAt: stamp,
        updatedAt: stamp,
      };
      world.photoStudioJobs.set(id, { job, polls: 0 });
      return job;
    },

    async ownerGetPhotoStudioJob(venueId, jobId) {
      await gate();
      const entry = world.photoStudioJobs.get(jobId);
      if (!entry || entry.job.venueId !== venueId) {
        throw new ApiError(404, 'not_found', 'Photo Studio job not found.');
      }
      if (entry.job.status === 'processing') {
        entry.polls += 1;
        entry.job = {
          ...entry.job,
          status: 'done',
          completedCount: entry.job.items.length,
          updatedAt: new Date(now()).toISOString(),
        };
      }
      return entry.job;
    },

    async ownerRevertItemPhoto(venueId, itemId) {
      await gate();
      const menu = menuOf(venueId);
      const idx = menu.items.findIndex((d) => d.id === itemId);
      if (idx < 0) throw new ApiError(404, 'not_found', 'Dish not found.');
      const dish = menu.items[idx]!;
      const photo = dish.photo;
      if (!photo) return dish;

      const restored: Image | null = photo.originalUrl
        ? {
            url: photo.originalUrl,
            width: photo.width,
            height: photo.height,
            blurhash: photo.blurhash,
            alt: photo.alt,
          }
        : photo.sample
          ? null
          : {
              url: photo.url,
              width: photo.width,
              height: photo.height,
              blurhash: photo.blurhash,
              alt: photo.alt,
            };

      const next: MenuItem = { ...dish, photo: restored };
      menu.items[idx] = next;
      return next;
    },
  } satisfies Partial<ApiClient>;
}
