import { Hono } from 'hono';
import { formatSseEvent, SSE_PING, type VenueEventHub } from '../live/venueEvents.ts';
import { roleAt, ROLES, signedIn, type OwnerDeps } from '../owner/staff.ts';
import { venueRowById } from '../venues/venueData.ts';

// Send a comment line every 25 s so Heroku's 55 s idle router timeout keeps the stream open.
const DEFAULT_PING_MS = 25_000;

export type OwnerEventsDeps = OwnerDeps & {
  events: VenueEventHub;
  /** Tests pass a short interval to prove keepalive pings arrive. */
  pingMs?: number;
};

/**
 * Live updates stream (api/openapi.yaml ownerWatchVenue, BUILD.md 9.7b).
 * Sends an immediate `ready` event, then lightweight `{ kind, at }` nudges filtered by the
 * caller's role whenever orders, waiter calls or notifications change. Never carries PII.
 */
export function ownerEventsRoutes(deps: OwnerEventsDeps) {
  const app = new Hono();
  const encoder = new TextEncoder();
  const pingMs = deps.pingMs ?? DEFAULT_PING_MS;

  app.get('/owner/venues/:venueId/events', async (c) => {
    const venueId = c.req.param('venueId');
    const role = roleAt(await signedIn(c, deps), venueId, ROLES.orders);
    await venueRowById(deps.db, venueId);

    let cleanup = () => {};
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let closed = false;
        const write = (chunk: string) => {
          if (closed) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            stop();
          }
        };
        const unsubscribe = deps.events.subscribe(venueId, role, (event) => {
          write(formatSseEvent(event));
        });
        const ping = setInterval(() => write(SSE_PING), pingMs);
        ping.unref?.();

        const stop = () => {
          if (closed) return;
          closed = true;
          clearInterval(ping);
          unsubscribe();
          try {
            controller.close();
          } catch {
            // Already closed by the client.
          }
        };
        cleanup = stop;
        c.req.raw.signal.addEventListener('abort', stop, { once: true });

        // First message is always `ready`, so the app knows the stream is live and catches up once.
        write(formatSseEvent({ kind: 'ready', at: new Date(deps.now()).toISOString() }));
      },
      cancel() {
        cleanup();
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  });

  return app;
}
