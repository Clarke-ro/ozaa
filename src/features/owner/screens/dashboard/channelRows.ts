import type { Channel } from '@/lib/api/types';

export type ChannelRowId = 'table' | 'counter' | 'online' | 'chowdeck';

export type ChannelRowStatus =
  'live' | 'ready' | 'off' | 'synced' | 'pending' | 'dirty' | 'failed' | 'notConnected';

export type ChannelRowTone = 'success' | 'info' | 'bill' | 'alert' | 'neutral';

export type ChannelRow = {
  id: ChannelRowId;
  status: ChannelRowStatus;
  tone: ChannelRowTone;
  href: string;
};

/**
 * Turns the venue's channel list into the four fixed rows shown on Overview: Table QR, Counter
 * POS, Online menu, and Chowdeck. Built-in Table QR and Counter POS are always ready; Online menu
 * and Chowdeck reflect their live connection and sync state.
 */
export function buildChannelRows(channels: Channel[]): ChannelRow[] {
  const online = channels.find((c) => c.kind === 'online');
  const chowdeck = channels.find((c) => c.kind === 'chowdeck');
  const chowdeckRow = chowdeckStatus(chowdeck);

  return [
    { id: 'table', status: 'live', tone: 'success', href: '/owner/tables' },
    { id: 'counter', status: 'ready', tone: 'success', href: '/owner/pos' },
    {
      id: 'online',
      status: online?.enabled ? 'live' : 'off',
      tone: online?.enabled ? 'success' : 'neutral',
      href: '/owner/links',
    },
    {
      id: 'chowdeck',
      status: chowdeckRow.status,
      tone: chowdeckRow.tone,
      href: '/owner/integrations/chowdeck',
    },
  ];
}

function chowdeckStatus(channel: Channel | undefined): {
  status: ChannelRowStatus;
  tone: ChannelRowTone;
} {
  if (!channel?.chowdeck) return { status: 'notConnected', tone: 'neutral' };
  if (!channel.enabled) return { status: 'off', tone: 'neutral' };
  const { state, at, menuUpdatedAt } = channel.sync;
  switch (state) {
    case 'synced':
      if (menuUpdatedAt && (!at || menuUpdatedAt > at)) {
        return { status: 'dirty', tone: 'bill' };
      }
      return { status: 'synced', tone: 'success' };
    case 'pending':
      return { status: 'pending', tone: 'info' };
    case 'failed':
      return { status: 'failed', tone: 'alert' };
    default:
      return { status: 'off', tone: 'neutral' };
  }
}
