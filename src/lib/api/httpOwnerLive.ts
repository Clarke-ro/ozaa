import { fetch as expoFetch } from 'expo/fetch';
import type { LiveHandlers, TokenSource } from './client';
import type { VenueEvent, VenueEventKind } from './types';
import { parseSseChunk } from '../live/sse';
import { nextRetryMs } from '../live/retry';

/** The bit of fetch the stream needs, so tests can pass their own. */
export type FetchLike = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{ ok: boolean; body: ReadableStream<Uint8Array> | null }>;

const KINDS: readonly VenueEventKind[] = ['ready', 'orders', 'waiterCalls', 'notifications'];

/**
 * Checks one message against the contract's VenueEvent. A plain check, not zod: zod was taken out
 * of the app because it added about 96 KB to every guest page (src/lib/env.ts).
 */
function toVenueEvent(data: string): VenueEvent | null {
  let value: unknown;
  try {
    value = JSON.parse(data);
  } catch {
    return null;
  }
  if (typeof value !== 'object' || value === null) return null;
  const { kind, at } = value as { kind?: unknown; at?: unknown };
  if (!KINDS.includes(kind as VenueEventKind) || typeof at !== 'string') return null;
  return { kind: kind as VenueEventKind, at };
}

/**
 * The live stream from the real server (GET /owner/venues/{venueId}/events). Not EventSource:
 * it can't send headers, and the token must never go in the address (Act 843, AGENTS.md rule 6).
 * `expo/fetch` can read a body as it arrives on phones; on the web it is the browser's fetch.
 */
export function httpOwnerLive(
  baseUrl: string,
  tokens: TokenSource,
  fetchFn: FetchLike = expoFetch as unknown as FetchLike,
) {
  return {
    ownerWatchVenue(venueId: string, { onEvent, onState }: LiveHandlers): () => void {
      const url = `${baseUrl}/owner/venues/${encodeURIComponent(venueId)}/events`;
      let stopped = false;
      let attempt = 0;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let controller: AbortController | null = null;

      const handle = (data: string) => {
        const event = toVenueEvent(data);
        if (!event) return;
        if (event.kind === 'ready') {
          attempt = 0;
          onState('live');
        }
        onEvent(event);
      };

      const read = async (signal: AbortSignal) => {
        const token = tokens.access();
        if (!token) return;
        const response = await fetchFn(url, {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          signal,
        });
        if (!response.ok || !response.body) return;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let rest = '';
        for (;;) {
          const { done, value } = await reader.read();
          if (done || stopped) return;
          const parsed = parseSseChunk(rest + decoder.decode(value, { stream: true }));
          rest = parsed.rest;
          parsed.messages.forEach((message) => handle(message.data));
        }
      };

      const connect = async () => {
        if (stopped) return;
        onState('connecting');
        controller = new AbortController();
        try {
          await read(controller.signal);
        } catch {
          // A dropped connection, no network, or our own abort: all mean "try again later".
        }
        if (stopped) return;
        onState('down');
        timer = setTimeout(() => void connect(), nextRetryMs(attempt));
        attempt += 1;
      };

      void connect();
      return () => {
        stopped = true;
        if (timer) clearTimeout(timer);
        controller?.abort();
      };
    },
  };
}
