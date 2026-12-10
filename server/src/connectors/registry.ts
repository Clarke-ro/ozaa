import type { Connector, OutsideChannel } from './outbox.ts';

/**
 * Registry of active external channel adapters keyed by channel id.
 * Keeps the outbox runner and server bootstrap decoupled from individual delivery providers so
 * adding Glovo, Bolt Food or Uber Eats only registers a new Connector implementation.
 */
export function createConnectorRegistry(adapters: readonly Connector[]) {
  const byChannel: Partial<Record<OutsideChannel, Connector>> = {};
  for (const adapter of adapters) {
    if (byChannel[adapter.channel]) {
      throw new Error(`Duplicate connector registered for channel "${adapter.channel}"`);
    }
    byChannel[adapter.channel] = adapter;
  }

  return {
    /** Plain record passed directly to `runDueJobs`. */
    all(): Partial<Record<OutsideChannel, Connector>> {
      return { ...byChannel };
    },
    get(channel: OutsideChannel): Connector | null {
      return byChannel[channel] ?? null;
    },
    channels(): OutsideChannel[] {
      return Object.keys(byChannel) as OutsideChannel[];
    },
  };
}
