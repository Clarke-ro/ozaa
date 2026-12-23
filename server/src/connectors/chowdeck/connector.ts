import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../../db/client.ts';
import { menuItems } from '../../db/schema.ts';
import { channelMenu } from '../../shared/channelMenu.ts';
import type { StudioPhotoMeta } from '../../photoStudio/runJob.ts';
import { menuOf } from '../../venues/venueData.ts';
import type { VenueChowdeckStore } from '../../venues/venueChowdeck.ts';
import type { ConnectorJob } from '../jobs.ts';
import type { Connector } from '../outbox.ts';
import type { ChowdeckApi } from './client.ts';
import { bulkUploadBody } from './rules.ts';

/** The venue has no Chowdeck keys (it disconnected): retrying cannot fix it until they reconnect. */
class ChowdeckNotConnected extends Error {
  readonly permanent = true;
  constructor() {
    super('Chowdeck is not connected for this venue');
    this.name = 'ChowdeckNotConnected';
  }
}

/**
 * Chowdeck's adapter for the outbox (docs/connectors-plan.md section 3). It opens the venue's
 * sealed key for each job, so keys never sit in a job row. Publishing sends the whole menu
 * (bulk-upload) every time: Chowdeck upserts by our references and switches off what's left
 * out, so one call keeps it exactly like our menu, sold-out dishes included.
 */
export function chowdeckConnector(deps: {
  db: Db;
  store: VenueChowdeckStore;
  api: ChowdeckApi;
  now: () => number;
}): Connector {
  const { db, store, api, now } = deps;

  async function publish(venueId: string, keys: Parameters<ChowdeckApi['bulkUpload']>[0]) {
    const menu = await menuOf(db, venueId, now());
    const state = await store.read(venueId, '');
    const sent = channelMenu(menu, state, now());
    // Delivery apps can turn transparent cutouts black, so send the flattened white-background
    // JPEG instead, and only send sample photos when the owner explicitly opted in.
    const itemRows = await db
      .select({ id: menuItems.id, details: menuItems.details })
      .from(menuItems)
      .where(and(eq(menuItems.venueId, venueId), isNull(menuItems.deletedAt)));
    const metaById = new Map(itemRows.map((r) => [r.id, (r.details ?? {}) as StudioPhotoMeta]));
    const itemById = new Map(menu.items.map((i) => [i.id, i]));
    for (const dish of sent.dishes) {
      const item = itemById.get(dish.itemId);
      const meta = metaById.get(dish.itemId);
      if (item?.photo?.cutout && meta?.channelPhotoUrl) {
        dish.photoUrl = meta.channelPhotoUrl;
      } else if (item?.photo?.sample && meta?.allowSampleOnChannels) {
        dish.photoUrl = item.photo.url;
      }
    }
    const settings = {
      enabled: state.enabled,
      priceRule: state.priceRule,
      hiddenItemIds: state.hiddenItemIds,
    };
    try {
      await api.bulkUpload(keys, bulkUploadBody(sent));
    } catch (error) {
      await store.saveSettings(
        venueId,
        {
          ...settings,
          sync: {
            state: 'failed',
            at: new Date(now()).toISOString(),
            menuUpdatedAt: state.sync.menuUpdatedAt,
            problems: [
              {
                code: 'rejected',
                message: 'Chowdeck didn’t take the menu. We’ll try again in a moment.',
              },
            ],
          },
        },
        now(),
      );
      throw error;
    }
    await store.saveSettings(
      venueId,
      {
        ...settings,
        sync: {
          state: 'synced',
          at: new Date(now()).toISOString(),
          menuUpdatedAt: menu.updatedAt,
          problems: sent.problems,
        },
      },
      now(),
    );
  }

  return {
    channel: 'chowdeck',
    async send(venueId: string, job: ConnectorJob) {
      const opened = await store.openKeys(venueId);
      if (!opened) throw new ChowdeckNotConnected();
      const keys = { merchantReference: opened.merchantReference, secretKey: opened.secretKey };
      if (job.kind === 'publish_menu') return publish(venueId, keys);
      if (job.kind === 'accept') return api.accept(keys, job.ref, job.prepMinutes);
      if (job.kind === 'ready') return api.ready(keys, job.ref);
      return api.reject(keys, job.ref, job.reason);
    },
  };
}
