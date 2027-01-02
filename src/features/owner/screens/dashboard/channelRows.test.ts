import type { Channel } from '@/lib/api/types';
import { buildChannelRows } from './channelRows';

const menuPrice = { percent: 0, roundToPesewas: 1 as const };
const synced = { state: 'synced' as const, at: null, menuUpdatedAt: null, problems: [] };
const connected = {
  mode: 'test' as const,
  merchantReference: 'cd_1',
  secretKeyHint: '…1234',
  webhookUrl: 'https://api.cravins.app/webhooks/chowdeck',
  connectedAt: '2026-12-01T10:00:00Z',
};

const makeChannel = (kind: Channel['kind'], overrides: Partial<Channel> = {}): Channel => ({
  kind,
  enabled: true,
  priceRule: menuPrice,
  hiddenItemIds: [],
  sync: synced,
  chowdeck: null,
  ...overrides,
});

describe('buildChannelRows', () => {
  test('hides Chowdeck on Overview by default while delivery apps are Coming soon', () => {
    const rows = buildChannelRows([
      makeChannel('table', { enabled: true }),
      makeChannel('online', { enabled: true }),
      makeChannel('chowdeck', { enabled: true, chowdeck: connected }),
    ]);
    expect(rows).toEqual([
      { id: 'table', status: 'live', tone: 'success', href: '/owner/tables' },
      { id: 'counter', status: 'ready', tone: 'success', href: '/owner/pos' },
      { id: 'online', status: 'live', tone: 'success', href: '/owner/links' },
    ]);
  });

  test('returns Table QR, Counter POS, Online menu, and Chowdeck when delivery apps are enabled', () => {
    const channels: Channel[] = [
      makeChannel('table', { enabled: true }),
      makeChannel('online', { enabled: false }),
      makeChannel('chowdeck', {
        enabled: true,
        sync: {
          state: 'synced',
          at: '2026-12-10T10:00:00Z',
          menuUpdatedAt: '2026-12-10T11:00:00Z',
          problems: [],
        },
        chowdeck: connected,
      }),
    ];

    const rows = buildChannelRows(channels, true);
    expect(rows).toEqual([
      { id: 'table', status: 'live', tone: 'success', href: '/owner/tables' },
      { id: 'counter', status: 'ready', tone: 'success', href: '/owner/pos' },
      { id: 'online', status: 'off', tone: 'neutral', href: '/owner/links' },
      { id: 'chowdeck', status: 'dirty', tone: 'bill', href: '/owner/integrations/chowdeck' },
    ]);
  });

  test('maps chowdeck synced, pending, failed, and not connected states cleanly', () => {
    const syncedRows = buildChannelRows(
      [
        makeChannel('online', { enabled: true }),
        makeChannel('chowdeck', {
          enabled: true,
          sync: {
            state: 'synced',
            at: '2026-12-10T10:00:00Z',
            menuUpdatedAt: '2026-12-10T09:00:00Z',
            problems: [],
          },
          chowdeck: connected,
        }),
      ],
      true,
    );
    expect(syncedRows[2]).toMatchObject({ id: 'online', status: 'live', tone: 'success' });
    expect(syncedRows[3]).toMatchObject({ id: 'chowdeck', status: 'synced', tone: 'success' });

    const pendingRows = buildChannelRows(
      [
        makeChannel('chowdeck', {
          enabled: true,
          sync: { state: 'pending', at: null, menuUpdatedAt: null, problems: [] },
          chowdeck: connected,
        }),
      ],
      true,
    );
    expect(pendingRows[3]).toMatchObject({ id: 'chowdeck', status: 'pending', tone: 'info' });

    const failedRows = buildChannelRows(
      [
        makeChannel('chowdeck', {
          enabled: true,
          sync: {
            state: 'failed',
            at: null,
            menuUpdatedAt: null,
            problems: [{ code: 'rejected', message: 'Bad key' }],
          },
          chowdeck: connected,
        }),
      ],
      true,
    );
    expect(failedRows[3]).toMatchObject({ id: 'chowdeck', status: 'failed', tone: 'alert' });

    const unconnectedRows = buildChannelRows([], true);
    expect(unconnectedRows[3]).toMatchObject({
      id: 'chowdeck',
      status: 'notConnected',
      tone: 'neutral',
    });
  });
});
